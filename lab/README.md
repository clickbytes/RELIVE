# Lab profile

The lab profile describes where and how RELIVE runs its VMs ([D-0006](../decisions/D-0006.md)). It is one versioned JSON file, [`lab.json`](lab.json), with the format `relive-lab/1`. Scripts read it, so nothing about the lab media or the host tools is hard-coded elsewhere.

| Key | Meaning |
|---|---|
| `media` | The lab USB disk. `bus`, `model` and `size_bytes` are the guards a disk must match exactly; `partition_style` must match too. `keep` lists the partitions that lab scripts never change. A `keep` entry with `verify` names a checksum file whose entries are checked before and after any change. `add` lists the partitions to create in free space, by label, file system and size in GiB |
| `lab_volume_label` | The label of the partition that holds the lab. Scripts find it by this label, not by drive letter |
| `layout` | Directories inside the lab volume: VM disk images, run work directories, media |
| `hosts` | One entry per host OS (`windows`, `linux`). Each gives the QEMU binary, `qemu-img`, the firmware directory, the media directory and the accelerators in order of preference. The first one that works is used; `tcg` is the recorded fallback |

The profile holds model-level values only. The validator rejects keys that would name a per-unit identifier (`serial`, `uuid`, `mac`, `asset`). It also rejects a top-level `relive` directory in `layout`, because the I-0004 stick scripts look for `\relive\RELIVE.TAG` on every file system.

## Commands

```sh
python scripts/lab.py validate                 # check lab/lab.json
python scripts/lab.py check --probe            # host, QEMU, usable accelerator, lab volume
```

On Windows, the lab partition is added by a guarded script. With `-CheckOnly` it changes nothing and needs no elevation; without it, it must run elevated:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\lab_media.ps1 -Log <transcript> -CheckOnly
```

The script only creates the `add` partitions that are missing. It never clears the disk and never changes an existing partition. Afterwards it checks that every `keep` partition still has its offset and size, and that the files listed in `SHA256SUMS` on the stick still match.

## Changing the lab

Edit `lab.json`, run `python scripts/lab.py validate`, and record the change in a pull request. A change of media or host tools that affects a recorded result needs new baselines (D-0006 item 5).
