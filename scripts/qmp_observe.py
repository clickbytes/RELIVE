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


LOWER = set("abcdefghijklmnopqrstuvwxyz")
DIGITS = set("0123456789")
SPECIAL = {"-": "minus"}


def password_key_steps(text):
    """QMP qcode steps for text made of letters, digits and '-': one list of qcodes per character,
    with shift held for capitals. Any other character is refused, so nothing is typed by accident."""
    steps = []
    for ch in text:
        if ch in LOWER or ch in DIGITS:
            steps.append([ch])
        elif ch.lower() in LOWER:
            steps.append(["shift", ch.lower()])
        elif ch in SPECIAL:
            steps.append([SPECIAL[ch]])
        else:
            raise ValueError("character outside letters, digits and '-' is not typed")
    return steps


def should_resume(status, enabled):
    """True if the observer should send `cont`: resuming was asked for and the VM is paused."""
    return bool(enabled) and status.get("status") == "paused"


def should_stop(status, enabled):
    """True if the observer should end early: asked to, and the guest has shut down (QEMU paused it, A-79)."""
    return bool(enabled) and status.get("status") == "shutdown"


def key_sequence(spec):
    """Parse 'SECONDS:qcode+qcode,...' into [(seconds, [qcodes])] for key combinations (A-78)."""
    steps = []
    for item in spec.split(","):
        when, _, keys = item.strip().partition(":")
        codes = keys.split("+")
        if not keys or not all(c and all(ch.isalnum() or ch == "_" for ch in c) for c in codes):
            raise ValueError(f"bad key-sequence item: {item!r}")
        steps.append((float(when), codes))
    return steps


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
    parser.add_argument("--type-file", type=Path,
                        help="type the first line of this file as key presses (a password: never logged, only its length)")
    parser.add_argument("--type-at", type=float, help="elapsed second at which --type-file is typed")
    parser.add_argument("--powerdown-at", type=float,
                        help="send the ACPI power button (system_powerdown) at this elapsed second (A-65)")
    parser.add_argument("--reset-at", type=float,
                        help="send QMP system_reset (a hard guest reset) at this elapsed second (A-67)")
    parser.add_argument("--key-sequence",
                        help="key combinations at given seconds, e.g. '110:meta_l+x,113:u,116:r' (A-78)")
    parser.add_argument("--stop-on-shutdown", action="store_true",
                        help="end the observation when the VM's run state is 'shutdown' (A-79)")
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
    if any(not 0 <= t <= args.duration for t in key_times):
        parser.error("every key time must fall within the observation window")
    if (args.type_file is None) != (args.type_at is None):
        parser.error("--type-file and --type-at go together")
    if args.type_at is not None and not 0 <= args.type_at <= args.duration:
        parser.error("type-at must fall within the observation window")
    if args.powerdown_at is not None and not 0 <= args.powerdown_at <= args.duration:
        parser.error("powerdown-at must fall within the observation window")
    typed = None
    events = [(t, "key") for t in key_times]
    if args.powerdown_at is not None:
        events.append((args.powerdown_at, "powerdown"))
    if args.reset_at is not None:
        if not 0 <= args.reset_at <= args.duration:
            parser.error("reset-at must fall within the observation window")
        events.append((args.reset_at, "reset"))
    combos = {}
    if args.key_sequence:
        for i, (when, codes) in enumerate(key_sequence(args.key_sequence)):
            if not 0 <= when <= args.duration:
                parser.error("every key-sequence time must fall within the observation window")
            combos[f"combo{i}"] = codes
            events.append((when, f"combo{i}"))
    if args.type_file is not None:
        typed = password_key_steps(args.type_file.read_text(encoding="ascii").split(chr(10))[0])
        events.append((args.type_at, "type"))
    events.sort()
    args.output.mkdir(parents=True, exist_ok=True)
    qmp = Qmp(args.socket, args.output / "qmp.jsonl", tcp=args.tcp)
    try:
        deadline = time.monotonic() + args.duration
        pending = [(qmp.started + t, kind) for t, kind in events]
        sample = 0
        while True:
            target = qmp.started + min(sample * args.interval, args.duration)
            if pending and pending[0][0] <= target:
                when, kind = pending.pop(0)
                time.sleep(max(0, when - time.monotonic()))
                if kind == "key":
                    qmp.command("send-key", {"keys": [{"type": "qcode", "data": args.key}], "hold-time": 100})
                    qmp._record({"action": "send-key", "key": args.key})
                elif kind == "reset":
                    qmp.command("system_reset")
                    qmp._record({"action": "system_reset (hard guest reset)"})
                elif kind in combos:
                    qmp.command("send-key", {"keys": [{"type": "qcode", "data": q} for q in combos[kind]],
                                             "hold-time": 100})
                    qmp._record({"action": "send-key", "keys": combos[kind]})
                elif kind == "powerdown":
                    qmp.command("system_powerdown")
                    qmp._record({"action": "system_powerdown (ACPI power button)"})
                else:
                    for combo in typed:
                        qmp.command("send-key", {"keys": [{"type": "qcode", "data": q} for q in combo], "hold-time": 50})
                        time.sleep(0.15)
                    qmp._record({"action": "typed", "characters": len(typed)})
                continue
            time.sleep(max(0, target - time.monotonic()))
            status = qmp.command("query-status")
            qmp._record({"sample": sample, "status": status})
            if should_stop(status, args.stop_on_shutdown):
                qmp._record({"sample": sample, "action": "stop: the guest shut down"})
                break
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
    except (EOFError, ConnectionError):
        # QEMU exited while observing, for example after a guest shutdown: not an observer failure.
        qmp._record({"action": "QMP socket closed (QEMU exited)"})
    finally:
        qmp.close()


if __name__ == "__main__":
    main()
