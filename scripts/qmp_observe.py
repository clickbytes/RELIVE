#!/usr/bin/env python3
"""Capture QEMU QMP events, status, and periodic screenshots without guest input."""

import argparse
import json
import socket
import time
from pathlib import Path


class Qmp:
    def __init__(self, path: Path, log_path: Path):
        self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.sock.connect(str(path))
        self.stream = self.sock.makefile("rwb", buffering=0)
        self.started = time.monotonic()
        self.log = log_path.open("w", encoding="utf-8", buffering=1)
        greeting = self._read_json()
        if "QMP" not in greeting:
            raise RuntimeError(f"Missing QMP greeting: {greeting!r}")
        self.command("qmp_capabilities")

    def _record(self, obj):
        record = {"elapsed_seconds": round(time.monotonic() - self.started, 3), **obj}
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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--socket", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--duration", type=int, default=180)
    parser.add_argument("--interval", type=int, default=15)
    args = parser.parse_args()
    if args.duration < 1 or args.interval < 1:
        parser.error("duration and interval must be positive")
    args.output.mkdir(parents=True, exist_ok=True)
    qmp = Qmp(args.socket, args.output / "qmp.jsonl")
    try:
        deadline = time.monotonic() + args.duration
        sample = 0
        while True:
            target = qmp.started + min(sample * args.interval, args.duration)
            time.sleep(max(0, target - time.monotonic()))
            status = qmp.command("query-status")
            qmp._record({"sample": sample, "status": status})
            screenshot = args.output / f"screen-{sample:02d}.png"
            qmp.command("human-monitor-command", {"command-line": f"screendump {screenshot}"})
            qmp._record({"sample": sample, "screenshot": screenshot.name})
            sample += 1
            if time.monotonic() >= deadline:
                break
    finally:
        qmp.close()


if __name__ == "__main__":
    main()
