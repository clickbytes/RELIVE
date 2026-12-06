"""Minimal ISO 9660 writer and reader with a Joliet tree, standard library only (D-0006 item 4).

Writes one flat root directory of small files, enough for an answer disc. The primary tree
uses interchange level 1 names (8.3, upper case, ";1"); the Joliet tree (UCS-2, escape
sequence %/E, level 3) keeps the original names, and Windows reads the Joliet tree.
References: ECMA-119 4th edition (2019) sections 8.4, 8.5, 9.1 and 9.4; the Joliet
specification (Microsoft, 1995) for the supplementary volume descriptor.

    python scripts/iso9660.py write OUT.iso VOLUME FILE...
    python scripts/iso9660.py list IN.iso
"""
import datetime
import struct
import sys
from pathlib import Path

SECTOR = 2048
JOLIET_ESCAPE = b"%/E"


def both16(n):
    return struct.pack("<H", n) + struct.pack(">H", n)


def both32(n):
    return struct.pack("<I", n) + struct.pack(">I", n)


def sectors(n):
    return (n + SECTOR - 1) // SECTOR


def dir_date(t):
    return bytes([t.year - 1900, t.month, t.day, t.hour, t.minute, t.second, 0])


def vd_date(t):
    return t.strftime("%Y%m%d%H%M%S00").encode("ascii") + b"\x00"


def dir_record(ident, extent, size, t, is_dir):
    length = 33 + len(ident) + (1 if len(ident) % 2 == 0 else 0)
    rec = bytes([length, 0]) + both32(extent) + both32(size) + dir_date(t)
    rec += bytes([2 if is_dir else 0, 0, 0]) + both16(1) + bytes([len(ident)]) + ident
    return rec + b"\x00" * (length - len(rec))


def level1_name(name):
    """An interchange level 1 identifier (8.3, d-characters) for NAME, with version ;1."""
    stem, _, ext = name.upper().rpartition(".") if "." in name else (name.upper(), "", "")
    clean = lambda s: "".join(c if c.isalnum() or c == "_" else "_" for c in s if c.isascii())
    return f"{clean(stem)[:8]}.{clean(ext)[:3]};1".encode("ascii")


def joliet_name(name):
    return (name + ";1").encode("utf-16-be")


def path_table(root_extent, little):
    fmt = "<" if little else ">"
    return bytes([1, 0]) + struct.pack(fmt + "I", root_extent) + struct.pack(fmt + "H", 1) + b"\x00\x00"


def directory(entries, self_extent, parent_extent, t, name_of):
    data = dir_record(b"\x00", self_extent, SECTOR, t, True)
    data += dir_record(b"\x01", parent_extent, SECTOR, t, True)
    for name, extent, size in sorted(entries, key=lambda e: name_of(e[0])):
        data += dir_record(name_of(name), extent, size, t, False)
    if len(data) > SECTOR:
        raise ValueError("too many files for a one-sector directory")
    return data + b"\x00" * (SECTOR - len(data))


def volume_descriptor(kind, volume, total, pt_l, pt_m, root_extent, t, joliet):
    if joliet:
        vol = volume[:16].ljust(16).encode("utf-16-be")
        blank = lambda n: (" " * (n // 2)).encode("utf-16-be")
    else:
        vol = volume.upper().encode("ascii")[:32].ljust(32, b" ")
        blank = lambda n: b" " * n
    d = bytes([kind]) + b"CD001" + bytes([1, 0])
    d += blank(32) + vol + b"\x00" * 8 + both32(total)
    d += (JOLIET_ESCAPE.ljust(32, b"\x00") if joliet else b"\x00" * 32)
    d += both16(1) + both16(1) + both16(SECTOR) + both32(10)
    d += struct.pack("<I", pt_l) + b"\x00" * 4 + struct.pack(">I", pt_m) + b"\x00" * 4
    d += dir_record(b"\x00", root_extent, SECTOR, t, True)
    d += blank(128) * 4 + blank(36) + (b" " if not joliet else b"\x00")
    d += blank(36) + (b" " if not joliet else b"\x00") + blank(36) + (b" " if not joliet else b"\x00")
    d += vd_date(t) * 2 + b"0" * 16 + b"\x00" + vd_date(t) + bytes([1, 0])
    assert len(d) == 883, len(d)
    return d + b"\x00" * (SECTOR - len(d))


def write(out, volume, files, when=None):
    """Write an ISO image with FILES (paths) in its root directory."""
    t = (when or datetime.datetime.now(datetime.timezone.utc)).replace(microsecond=0)
    names = [Path(f).name for f in files]
    if len({level1_name(n) for n in names}) != len(names):
        raise ValueError("two files map to the same level 1 name")
    pt_l, pt_m, jpt_l, jpt_m, root, jroot = 19, 20, 21, 22, 23, 24
    extent, entries, blobs = 25, [], []
    for f, name in zip(files, names):
        data = Path(f).read_bytes()
        entries.append((name, extent, len(data)))
        blobs.append(data + b"\x00" * (sectors(len(data)) * SECTOR - len(data)))
        extent += max(1, sectors(len(data)))
        if not data:
            blobs[-1] = b"\x00" * SECTOR
    total = extent
    image = b"\x00" * 16 * SECTOR
    image += volume_descriptor(1, volume, total, pt_l, pt_m, root, t, False)
    image += volume_descriptor(2, volume, total, jpt_l, jpt_m, jroot, t, True)
    image += (bytes([255]) + b"CD001" + bytes([1])).ljust(SECTOR, b"\x00")
    for table in (path_table(root, True), path_table(root, False),
                  path_table(jroot, True), path_table(jroot, False)):
        image += table.ljust(SECTOR, b"\x00")
    image += directory(entries, root, root, t, level1_name)
    image += directory(entries, jroot, jroot, t, joliet_name)
    image += b"".join(blobs)
    assert len(image) == total * SECTOR
    Path(out).write_bytes(image)
    return total


def read(path):
    """{"volume": str, "primary": {name: bytes}, "joliet": {name: bytes}} from an image."""
    img = Path(path).read_bytes()
    result = {"primary": {}, "joliet": {}}
    n = 16
    while True:
        vd = img[n * SECTOR:(n + 1) * SECTOR]
        if vd[1:6] != b"CD001":
            raise ValueError(f"no volume descriptor at sector {n}")
        kind = vd[0]
        if kind == 255:
            break
        joliet = kind == 2 and vd[88:91] == JOLIET_ESCAPE
        if kind == 1 or joliet:
            enc = "utf-16-be" if joliet else "ascii"
            if kind == 1:
                result["volume"] = vd[40:72].decode("ascii").rstrip()
            root = vd[156:190]
            extent = struct.unpack("<I", root[2:6])[0]
            size = struct.unpack("<I", root[10:14])[0]
            data = img[extent * SECTOR:extent * SECTOR + size]
            i = 0
            while i < len(data) and data[i]:
                rec = data[i:i + data[i]]
                ident = rec[33:33 + rec[32]]
                if ident not in (b"\x00", b"\x01") and not rec[25] & 2:
                    fe = struct.unpack("<I", rec[2:6])[0]
                    fs = struct.unpack("<I", rec[10:14])[0]
                    name = ident.decode(enc).split(";")[0]
                    result["joliet" if joliet else "primary"][name] = img[fe * SECTOR:fe * SECTOR + fs]
                i += data[i]
        n += 1
    return result


def main(argv):
    if len(argv) >= 4 and argv[1] == "write":
        print(f"{argv[2]}: {write(argv[2], argv[3], argv[4:])} sectors")
    elif len(argv) == 3 and argv[1] == "list":
        r = read(argv[2])
        print(f"volume {r['volume']}")
        for tree in ("primary", "joliet"):
            for name, data in sorted(r[tree].items()):
                print(f"{tree} {name} {len(data)} bytes")
    else:
        print(__doc__)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
