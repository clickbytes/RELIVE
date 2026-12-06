#!/usr/bin/env python3
"""RELIVE lab profile (D-0006): validate lab/lab.json and inspect the host.

    python scripts/lab.py validate [--profile PATH]
    python scripts/lab.py check [--profile PATH] [--probe]

`check` reports the host OS, the QEMU build and its accelerators, and where the lab
volume is mounted. With --probe it also starts a paused, diskless, network-less VM for
each accelerator in the profile's order and reports the first one that keeps running.
Nothing is written anywhere. Standard library only.
"""
import argparse
import json
import os
import platform
import subprocess
import sys
import time
from pathlib import Path, PurePosixPath

FORMAT = "relive-lab/1"
REPO = Path(__file__).resolve().parent.parent
DEFAULT_PROFILE = REPO / "lab" / "lab.json"
# Maximum volume-label length per file system.
FILESYSTEMS = {"NTFS": 32, "FAT32": 11, "exFAT": 15}
ACCELERATORS = {"whpx", "kvm", "hvf", "tcg"}
HOSTS = {"windows", "linux"}
# Key tokens that would name a per-unit identifier (AGENTS.md, D-0005 item 1).
FORBIDDEN_TOKENS = {"serial", "uuid", "mac", "asset"}
GIB = 1024 ** 3
HOST_KEYS = ("qemu", "qemu_img", "firmware_dir", "media_dir")


def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def _keys(obj, prefix=""):
    if isinstance(obj, dict):
        for key, value in obj.items():
            yield prefix + key, key
            yield from _keys(value, prefix + key + ".")
    elif isinstance(obj, list):
        for i, value in enumerate(obj):
            yield from _keys(value, f"{prefix}{i}.")


def _is_int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def _is_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def validate(p):
    """Return a list of error strings; an empty list means the profile is valid."""
    if not isinstance(p, dict):
        return ["profile is not a JSON object"]
    errors = []
    if p.get("format") != FORMAT:
        errors.append(f"format must be {FORMAT!r}")
    for path, key in _keys(p):
        tokens = set(key.lower().replace("-", "_").split("_"))
        if tokens & FORBIDDEN_TOKENS:
            errors.append(f"per-unit identifier key not allowed: {path}")

    labels = []
    media = p.get("media")
    if not isinstance(media, dict):
        errors.append("media must be an object")
        media = {}
    for key in ("bus", "model", "partition_style"):
        if not isinstance(media.get(key), str) or not media.get(key):
            errors.append(f"media.{key} must be a non-empty string")
    size = media.get("size_bytes")
    if not _is_int(size) or size <= 0:
        errors.append("media.size_bytes must be a positive integer")
        size = None
    numbers = set()
    for i, part in enumerate(media.get("keep", [])):
        where = f"media.keep.{i}"
        if not isinstance(part, dict):
            errors.append(f"{where} must be an object")
            continue
        if not _is_int(part.get("number")) or part["number"] < 1:
            errors.append(f"{where}.number must be a positive integer")
        elif part["number"] in numbers:
            errors.append(f"{where}.number repeats {part['number']}")
        else:
            numbers.add(part["number"])
        if "label" in part:
            labels.append(part["label"])
        if "filesystem" in part and part["filesystem"] not in FILESYSTEMS:
            errors.append(f"{where}.filesystem must be one of {sorted(FILESYSTEMS)}")
        if "verify" in part and "label" not in part:
            errors.append(f"{where}.verify needs a label")
    total = 0
    adds = media.get("add", [])
    if not isinstance(adds, list) or not adds:
        errors.append("media.add must be a non-empty list")
        adds = []
    for i, part in enumerate(adds):
        where = f"media.add.{i}"
        if not isinstance(part, dict):
            errors.append(f"{where} must be an object")
            continue
        fs = part.get("filesystem")
        label = part.get("label")
        if fs not in FILESYSTEMS:
            errors.append(f"{where}.filesystem must be one of {sorted(FILESYSTEMS)}")
        if not isinstance(label, str) or not label:
            errors.append(f"{where}.label must be a non-empty string")
        else:
            labels.append(label)
            if fs in FILESYSTEMS and len(label) > FILESYSTEMS[fs]:
                errors.append(f"{where}.label is longer than {FILESYSTEMS[fs]} characters for {fs}")
        gib = part.get("size_gib")
        if not _is_number(gib) or gib <= 0:
            errors.append(f"{where}.size_gib must be a positive number")
        else:
            total += gib * GIB
    if size is not None and total >= size:
        errors.append("media.add sizes do not fit on the disk")
    upper = [label.upper() for label in labels if isinstance(label, str)]
    if len(upper) != len(set(upper)):
        errors.append("partition labels must be unique (case-insensitive)")

    lab_label = p.get("lab_volume_label")
    add_labels = [part.get("label") for part in adds if isinstance(part, dict)]
    if lab_label not in add_labels:
        errors.append("lab_volume_label must name one of the media.add partitions")

    layout = p.get("layout")
    if not isinstance(layout, dict) or not layout:
        errors.append("layout must be a non-empty object")
        layout = {}
    for key, rel in layout.items():
        if not isinstance(rel, str) or not rel:
            errors.append(f"layout.{key} must be a non-empty string")
            continue
        parts = PurePosixPath(rel.replace("\\", "/")).parts
        if rel.startswith(("/", "\\")) or ":" in rel or ".." in parts:
            errors.append(f"layout.{key} must be a relative path inside the lab volume")
        elif parts and parts[0].lower() == "relive":
            # The I-0004 stick scripts look for \relive\RELIVE.TAG on every file system.
            errors.append(f"layout.{key} must not start with a top-level 'relive' directory")

    hosts = p.get("hosts")
    if not isinstance(hosts, dict) or not hosts:
        errors.append("hosts must be a non-empty object")
        hosts = {}
    for name, host in hosts.items():
        if name not in HOSTS:
            errors.append(f"hosts.{name}: unknown host, expected one of {sorted(HOSTS)}")
            continue
        if not isinstance(host, dict):
            errors.append(f"hosts.{name} must be an object")
            continue
        for key in HOST_KEYS:
            if not isinstance(host.get(key), str) or not host.get(key):
                errors.append(f"hosts.{name}.{key} must be a non-empty string")
        accels = host.get("accelerators")
        if not isinstance(accels, list) or not accels:
            errors.append(f"hosts.{name}.accelerators must be a non-empty list")
        else:
            unknown = [a for a in accels if a not in ACCELERATORS]
            if unknown:
                errors.append(f"hosts.{name}.accelerators: unknown {unknown}")
    return errors


def host_os(sys_platform=None):
    sys_platform = sys.platform if sys_platform is None else sys_platform
    if sys_platform.startswith("win"):
        return "windows"
    if sys_platform.startswith("linux"):
        return "linux"
    return None


def is_wsl(release=None):
    release = platform.release() if release is None else release
    return "microsoft" in release.lower()


def mount_point(mounts_text, device):
    """Mount point of DEVICE in /proc/mounts text, or None."""
    for line in mounts_text.splitlines():
        fields = line.split()
        if len(fields) >= 2 and fields[0] == device:
            return fields[1].replace("\\040", " ")
    return None


def find_lab_root(label, os_name=None):
    """Root directory of the volume with this label, or None if it is not mounted."""
    os_name = host_os() if os_name is None else os_name
    if os_name == "windows":
        cmd = ["powershell.exe", "-NoProfile", "-Command",
               f"(Get-Volume -FileSystemLabel '{label}' -ErrorAction SilentlyContinue).DriveLetter"]
        try:
            out = subprocess.run(cmd, capture_output=True, text=True, timeout=60).stdout.strip()
        except (OSError, subprocess.TimeoutExpired):
            return None
        letters = [c for c in out.split() if len(c) == 1 and c.isalpha()]
        return Path(f"{letters[0]}:/") if len(letters) == 1 else None
    if os_name == "linux":
        link = Path("/dev/disk/by-label") / label
        if not link.exists():
            return None
        try:
            mounts = Path("/proc/mounts").read_text()
        except OSError:
            return None
        point = mount_point(mounts, str(link.resolve()))
        return Path(point) if point else None
    return None


def qemu_info(qemu):
    """(version line, accelerators listed by the binary) or (None, []) if it cannot run."""
    try:
        version = subprocess.run([qemu, "--version"], capture_output=True, text=True,
                                 timeout=30).stdout.splitlines()
        listed = subprocess.run([qemu, "-accel", "help"], capture_output=True, text=True,
                                timeout=30).stdout.split()
    except (OSError, subprocess.TimeoutExpired):
        return None, []
    return (version[0] if version else None), [a for a in listed if a in ACCELERATORS]


def probe_accel(qemu, accel, seconds=4.0):
    """Start a paused, diskless VM with ACCEL; True if it is still running after SECONDS."""
    cmd = [qemu, "-accel", accel, "-machine", "q35", "-m", "256", "-display", "none",
           "-nodefaults", "-net", "none", "-S"]
    try:
        proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except OSError:
        return False
    time.sleep(seconds)
    alive = proc.poll() is None
    if alive:
        proc.kill()
    proc.wait()
    return alive


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("command", choices=["validate", "check"])
    ap.add_argument("--profile", default=str(DEFAULT_PROFILE))
    ap.add_argument("--probe", action="store_true", help="probe the accelerators (check only)")
    args = ap.parse_args(argv)
    profile = load(args.profile)
    errors = validate(profile)
    for e in errors:
        print("error:", e)
    if errors or args.command == "validate":
        print("profile", "INVALID" if errors else "valid", args.profile)
        return 1 if errors else 0

    os_name = host_os()
    wsl = is_wsl() if os_name == "linux" else False
    print(f"host={os_name} wsl={'yes' if wsl else 'no'}")
    if wsl:
        print("note: D-0006 item 1: no VM runs inside WSL")
    host = profile["hosts"].get(os_name)
    if host is None:
        print(f"profile has no entry for host {os_name}")
        return 1
    version, listed = qemu_info(os.path.expanduser(host["qemu"]))
    print(f"qemu={host['qemu']} version={version or 'not runnable'} listed={','.join(listed) or 'none'}")
    if args.probe and version:
        chosen = None
        for accel in host["accelerators"]:
            if accel not in listed:
                print(f"accel {accel}: not in this build")
                continue
            ok = probe_accel(os.path.expanduser(host["qemu"]), accel)
            print(f"accel {accel}: {'usable' if ok else 'failed'}")
            if ok:
                chosen = accel
                break
        print(f"accelerator={chosen or 'none'}")
    root = find_lab_root(profile["lab_volume_label"], os_name)
    print(f"lab volume {profile['lab_volume_label']}: {root if root else 'not mounted'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
