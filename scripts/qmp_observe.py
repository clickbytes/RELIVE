#!/usr/bin/env python3
"""Capture QEMU QMP events/status and periodic screenshots; optionally send one timed key
and record read-only CPU register dumps.

QMP is reached through a Unix socket (--socket) or, where QEMU offers no Unix socket such as
on Windows, through TCP (--tcp HOST:PORT). Every record carries elapsed_seconds from the
monotonic clock and, since D-0006, wall_utc from the wall clock: in WSL the monotonic clock
was seen to run about 8% slow (I-0002, A-33 and A-36)."""

import argparse
import json
import socket
import time
from pathlib import Path


def connect(path=None, tcp=None):
    """A connected stream socket to QMP: a Unix socket PATH, or TCP "HOST:PORT"."""
    if tcp is not None:
        host, _, port = tcp.rpartition(":")
        return socket.create_connection((host or "127.0.0.1", int(port)), timeout=60)
    sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    sock.connect(str(path))
    return sock


def wall_utc():
    now = time.time()
    return time.strftime("%Y-%m-%dT%H:%M:%S", time.gmtime(now)) + f".{int(now % 1 * 1000):03d}Z"


class Qmp:
    def __init__(self, path, log_path: Path, tcp=None):
        self.sock = connect(path, tcp)
        self.sock.settimeout(None)
        self.stream = self.sock.makefile("rwb", buffering=0)
        self.started = time.monotonic()
        self.log = log_path.open("w", encoding="utf-8", buffering=1)
        greeting = self._read_json()
        if "QMP" not in greeting:
            raise RuntimeError(f"Missing QMP greeting: {greeting!r}")
        self.command("qmp_capabilities")

    def _record(self, obj):
        record = {"elapsed_seconds": round(time.monotonic() - self.started, 3), "wall_utc": wall_utc(), **obj}
        self.log.write(json.dumps(record, sort_keys=True) + "\n")

    def _read_json(self):
        line = self.stream.readline()
        if not line:
            raise EOFError("QMP socket closed")
        obj = json.loads(line)
        self._record(obj)
        return obj

    def command(self, name, arguments=None):
        command_id = f"cmd-{time.monotonic_ns()}"
        request = {"execute": name, "id": command_id}
        if arguments is not None:
            request["arguments"] = arguments
        self.stream.write((json.dumps(request) + "\r\n").encode())
        while True:
            response = self._read_json()
            if response.get("id") == command_id:
                if "error" in response:
                    raise RuntimeError(f"QMP {name} failed: {response['error']}")
                return response.get("return")

    def close(self):
        self.log.close()
        self.stream.close()
        self.sock.close()


def should_resume(status, enabled):
    """True if the observer should send `cont`: resuming was asked for and the VM is paused."""
    return bool(enabled) and status.get("status") == "paused"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    where = parser.add_mutually_exclusive_group(required=True)
    where.add_argument("--socket", type=Path, help="QMP Unix socket")
    where.add_argument("--tcp", help="QMP TCP address HOST:PORT")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--duration", type=int, default=180)
    parser.add_argument("--interval", type=int, default=15)
    parser.add_argument("--send-key-at", type=float, help="send one QMP qcode at this elapsed second")
    parser.add_argument("--key", default="ret", help="QMP qcode for the single optional key event")
    parser.add_argument("--send-key-times", help="comma-separated elapsed seconds, one qcode key press at each")
    parser.add_argument("--resume-on-pause", action="store_true",
                        help="at each sample, send QMP cont if the VM is paused, and record it (A-60)")
    parser.add_argument("--probe-registers-from", type=float,
                        help="from this elapsed second, also record HMP 'info registers -a' at each sample (read-only)")
    args = parser.parse_args()
    if args.duration < 1 or args.interval < 1:
        parser.error("duration and interval must be positive")
    if args.send_key_at is not None and not 0 <= args.send_key_at <= args.duration:
        parser.error("send-key-at must fall within the observation window")
    key_times = [] if args.send_key_at is None else [args.send_key_at]
    if args.send_key_times:
        key_times += [float(t) for t in args.send_key_times.split(",")]
    key_times = sorted(key_times)
    if any(not 0 <= t <= args.duration for t in key_times):
        parser.error("every key time must fall within the observation window")
    args.output.mkdir(parents=True, exist_ok=True)
    qmp = Qmp(args.socket, args.output / "qmp.jsonl", tcp=args.tcp)
    try:
        deadline = time.monotonic() + args.duration
        pending = [qmp.started + t for t in key_times]
        sample = 0
        while True:
            target = qmp.started + min(sample * args.interval, args.duration)
            if pending and pending[0] <= target:
                time.sleep(max(0, pending.pop(0) - time.monotonic()))
                qmp.command("send-key", {"keys": [{"type": "qcode", "data": args.key}], "hold-time": 100})
                qmp._record({"action": "send-key", "key": args.key})
                continue
            time.sleep(max(0, target - time.monotonic()))
            status = qmp.command("query-status")
            qmp._record({"sample": sample, "status": status})
            if should_resume(status, args.resume_on_pause):
                qmp.command("cont")
                qmp._record({"sample": sample, "action": "cont (VM was paused)"})
                status = qmp.command("query-status")
                qmp._record({"sample": sample, "status": status, "after": "cont"})
            if args.probe_registers_from is not None and time.monotonic() - qmp.started >= args.probe_registers_from:
                registers = qmp.command("human-monitor-command", {"command-line": "info registers -a"})
                qmp._record({"sample": sample, "probe": "info registers -a", "output": registers})
            screenshot = args.output / f"screen-{sample:02d}.ppm"
            # QMP screendump (PPM): unlike the HMP command line, it takes any path verbatim.
            qmp.command("screendump", {"filename": str(screenshot.resolve())})
            qmp._record({"sample": sample, "screenshot": screenshot.name})
            sample += 1
            if time.monotonic() >= deadline:
                break
    finally:
        qmp.close()


if __name__ == "__main__":
    main()
