#!/usr/bin/env python3
"""Write a gzip-compressed newc cpio archive (Linux initramfs format) reproducibly.

Usage: make_newc_cpio.py OUTPUT.gz SRC:DEST[:MODE] ...
Every file is owned by 0:0 with mtime 0; MODE is octal (default 0644).
"""

import gzip
import sys
from pathlib import Path


def entry(name: str, data: bytes, mode: int, ino: int) -> bytes:
    encoded = name.encode() + b"\0"
    fields = [ino, mode, 0, 0, 1, 0, len(data), 0, 0, 0, 0, len(encoded), 0]
    header = b"070701" + b"".join(f"{value:08x}".encode() for value in fields)
    out = header + encoded
    out += b"\0" * (-len(out) % 4)
    out += data
    out += b"\0" * (-len(out) % 4)
    return out


def main() -> None:
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    output = Path(sys.argv[1])
    archive = b""
    for ino, spec in enumerate(sys.argv[2:], start=1):
        parts = spec.split(":")
        if len(parts) not in (2, 3):
            sys.exit(f"bad spec: {spec}")
        src, dest = parts[0], parts[1].lstrip("/")
        mode = int(parts[2], 8) if len(parts) == 3 else 0o644
        archive += entry(dest, Path(src).read_bytes(), 0o100000 | mode, ino)
    archive += entry("TRAILER!!!", b"", 0, 0)
    with open(output, "wb") as handle:
        with gzip.GzipFile(fileobj=handle, mode="wb", mtime=0) as compressed:
            compressed.write(archive)


if __name__ == "__main__":
    main()
