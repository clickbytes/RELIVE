#!/usr/bin/env python3
"""RELIVE machine profile, format version 1 (D-0005).

A profile is ASCII text: one `key=value` per line, `#` starts a comment line.
The first non-comment line must be `relive-machine-profile=1`.

Usage:
  machine_profile.py check PROFILE...      validate; print one line per profile
  machine_profile.py qemu-args PROFILE     QEMU arguments, one per line
  machine_profile.py normalized PROFILE    canonical text (what fw_cfg will carry in E3)
"""

import re
import sys
from pathlib import Path

FORMAT_LINE = "relive-machine-profile=1"
META_KEYS = ("name", "kind", "source", "note")
KINDS = ("twin", "fictional")
# Only model-level fields. Per-unit identifiers are not representable (D-0005 item 1).
SMBIOS_FIELDS = {
    0: ("vendor", "version", "date", "release"),
    1: ("manufacturer", "product", "version", "family"),
    2: ("manufacturer", "product", "version"),
    3: ("manufacturer", "version"),
}
ESRT_REQUIRED = ("class", "type", "version", "lowest", "last_attempt_version", "last_attempt_status")
ESRT_OPTIONAL = ("flags",)
FORBIDDEN_WORDS = ("serial", "uuid", "asset", "mac", "sku")
MAX_VALUE = 64
MAX_ESRT = 16
GUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
DATE = re.compile(r"^(0[1-9]|1[0-2])/(0[1-9]|[12][0-9]|3[01])/[0-9]{4}$")
RELEASE = re.compile(r"^([0-9]{1,3})\.([0-9]{1,3})$")
NAME = re.compile(r"^[a-z0-9][a-z0-9-]{0,47}$")


class ProfileError(ValueError):
    pass


def parse(text):
    """Return (values, esrt) after full validation; raise ProfileError."""
    values = {}
    seen_format = False
    for number, raw in enumerate(text.splitlines(), start=1):
        line = raw.rstrip("\r")
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if any(ord(c) < 0x20 or ord(c) > 0x7E for c in line):
            raise ProfileError(f"line {number}: only printable ASCII is allowed")
        if not seen_format:
            if line != FORMAT_LINE:
                raise ProfileError(f"line {number}: expected '{FORMAT_LINE}' first")
            seen_format = True
            continue
        if "=" not in line:
            raise ProfileError(f"line {number}: expected key=value")
        key, value = line.split("=", 1)
        if any(word in key for word in FORBIDDEN_WORDS):
            raise ProfileError(f"line {number}: per-unit identifiers are not allowed ({key})")
        if not re.fullmatch(r"[a-z0-9_.]+", key):
            raise ProfileError(f"line {number}: bad key '{key}'")
        if key in values:
            raise ProfileError(f"line {number}: duplicate key '{key}'")
        if value != value.strip() or not value:
            raise ProfileError(f"line {number}: empty value or surrounding spaces in '{key}'")
        if len(value) > MAX_VALUE:
            raise ProfileError(f"line {number}: value longer than {MAX_VALUE} characters in '{key}'")
        values[key] = value
    if not seen_format:
        raise ProfileError(f"missing '{FORMAT_LINE}'")
    return values, _validate(values)


def _uint32(key, value):
    if not re.fullmatch(r"[0-9]+", value) or int(value) > 0xFFFFFFFF:
        raise ProfileError(f"{key}: expected an unsigned 32-bit decimal number")
    return int(value)


def _validate(values):
    for key in ("name", "kind"):
        if key not in values:
            raise ProfileError(f"missing '{key}'")
    if not NAME.match(values["name"]):
        raise ProfileError("name: lower-case letters, digits and '-' only")
    if values["kind"] not in KINDS:
        raise ProfileError(f"kind: one of {', '.join(KINDS)}")
    if values["kind"] == "twin" and "source" not in values:
        raise ProfileError("a twin profile needs 'source': the records its values come from")
    esrt = {}
    for key, value in values.items():
        parts = key.split(".")
        if key in META_KEYS:
            continue
        if parts[0] == "smbios" and len(parts) == 3 and parts[1].isdigit():
            kind = int(parts[1])
            if kind not in SMBIOS_FIELDS or parts[2] not in SMBIOS_FIELDS[kind]:
                raise ProfileError(f"unknown SMBIOS field '{key}'")
            if key == "smbios.0.date" and not DATE.match(value):
                raise ProfileError("smbios.0.date: MM/DD/YYYY")
            if key == "smbios.0.release":
                match = RELEASE.match(value)
                if not match or int(match.group(1)) > 255 or int(match.group(2)) > 255:
                    raise ProfileError("smbios.0.release: major.minor, each 0 to 255")
            continue
        if parts[0] == "esrt" and len(parts) == 3 and parts[1].isdigit():
            index = int(parts[1])
            field = parts[2]
            if not 1 <= index <= MAX_ESRT:
                raise ProfileError(f"{key}: ESRT index 1 to {MAX_ESRT}")
            if field not in ESRT_REQUIRED + ESRT_OPTIONAL:
                raise ProfileError(f"unknown ESRT field '{key}'")
            if field == "class":
                if not GUID.match(value):
                    raise ProfileError(f"{key}: lower-case GUID expected")
                esrt.setdefault(index, {})[field] = value
            else:
                number = _uint32(key, value)
                if field == "type" and number > 3:
                    raise ProfileError(f"{key}: firmware type 0 to 3")
                esrt.setdefault(index, {})[field] = number
            continue
        raise ProfileError(f"unknown key '{key}'")
    if sorted(esrt) != list(range(1, len(esrt) + 1)):
        raise ProfileError("ESRT entries must be numbered 1, 2, 3 ... without gaps")
    classes = []
    for index in sorted(esrt):
        missing = [f for f in ESRT_REQUIRED if f not in esrt[index]]
        if missing:
            raise ProfileError(f"esrt.{index}: missing {', '.join(missing)}")
        esrt[index].setdefault("flags", 0)
        if esrt[index]["lowest"] > esrt[index]["version"]:
            raise ProfileError(f"esrt.{index}: lowest is above version")
        classes.append(esrt[index]["class"])
    if len(set(classes)) != len(classes):
        raise ProfileError("ESRT classes must be unique")
    return [esrt[index] for index in sorted(esrt)]


def qemu_args(values):
    """QEMU -smbios arguments; commas inside values are doubled, as QEMU requires."""
    args = []
    for kind, fields in SMBIOS_FIELDS.items():
        parts = [f"type={kind}"]
        for field in fields:
            key = f"smbios.{kind}.{field}"
            if key in values:
                parts.append(f"{field}={values[key].replace(',', ',,')}")
        if len(parts) > 1:
            args += ["-smbios", ",".join(parts)]
    return args


def normalized(values, esrt):
    lines = [FORMAT_LINE]
    lines += [f"{key}={values[key]}" for key in META_KEYS if key in values]
    for kind, fields in SMBIOS_FIELDS.items():
        lines += [f"smbios.{kind}.{f}={values[f'smbios.{kind}.{f}']}" for f in fields if f"smbios.{kind}.{f}" in values]
    for index, entry in enumerate(esrt, start=1):
        lines += [f"esrt.{index}.{f}={entry[f]}" for f in ESRT_REQUIRED + ESRT_OPTIONAL]
    return "\n".join(lines) + "\n"


def main(argv):
    if len(argv) < 3 or argv[1] not in ("check", "qemu-args", "normalized"):
        sys.exit(__doc__)
    command, paths = argv[1], argv[2:]
    if command != "check" and len(paths) != 1:
        sys.exit(__doc__)
    failed = False
    for path in paths:
        try:
            values, esrt = parse(Path(path).read_text(encoding="ascii"))
        except (ProfileError, UnicodeDecodeError) as error:
            print(f"INVALID {path}: {error}", file=sys.stderr)
            failed = True
            continue
        if command == "check":
            print(f"ok {path}: {values['name']} ({values['kind']}), {len(esrt)} ESRT entries")
        elif command == "qemu-args":
            print("\n".join(qemu_args(values)))
        else:
            sys.stdout.write(normalized(values, esrt))
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main(sys.argv)
