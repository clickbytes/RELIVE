# UEFI code

Experimental EDK II code for the read-only 0.2 experiments. It is not a release or a compatibility claim. Nothing here performs an update: every FMP image and package write method returns `EFI_UNSUPPORTED`. The fixtures and the machine driver are for virtual machines only. The boot-stick files serve the read-only physical session under [D-0004](../decisions/D-0004.md).

| File | Module type | What it does | Built with | Used in |
|---|---|---|---|---|
| `ReliveInventory` | UEFI application | Enumerates PCI identity, SMBIOS types 0 to 3 (whitelisted model-level strings only, from 0.3.0), FMP descriptors and the ESRT independently and prints them; read-only | `RelivePkg.dsc`, [`scripts/build_inventory.sh`](../scripts/build_inventory.sh) | I-0002, I-0004, I-0005 |
| `ReliveReadOnlyFmp` | UEFI driver | The earlier standalone read-only FMP protocol fixture | `RelivePkg.dsc` | A-03 |
| `RelivePciFmpEsrt` | UEFI driver | Attaches a fictional read-only FMP descriptor to QEMU EDU (`1234:11E8`) and publishes a mapped fictional ESRT resource. The ESRT class matches the FMP image type, the in-use attribute is reported, and the ESRT memory comes from `EfiBootServicesData` | `RelivePkg.dsc` with `-m` | A-07, A-08, A-10 |
| `ReliveMalformedFmp` | UEFI driver | Reports a deliberately oversized image-info buffer (64 KiB + 1 byte) to exercise the reader's allocation bound | `RelivePkg.dsc` with `-m` | A-09 |
| `ReliveMachineDxe` | DXE driver inside OVMF | Reads a machine profile from fw_cfg (`opt/org.relive/machine`), installs one read-only FMP instance per ESRT entry and publishes the ESRT. Installs nothing without a valid profile | [`scripts/build_relive_ovmf.sh`](../scripts/build_relive_ovmf.sh) | I-0005 T2 ([machine profiles](../machines/README.md)) |
| [`l2/`](l2/) | UEFI Shell script | VM only (PROCESS L2): runs the inventory, then starts the installed Debian loader in the same boot, from a separate read-only FAT disk | [`scripts/make_l2_disk.sh`](../scripts/make_l2_disk.sh) | I-0002 (A-37, A-38) |
| [`usb/`](usb/) | UEFI Shell scripts, Linux collection script | Boot stick for the physical read-only session: the inventory (H4), then the Debian netinst early-command collection (H5) | [`scripts/stage_usb.sh`](../scripts/stage_usb.sh) | I-0004 |

Build a fixture in the EDK II tree using `uefi/RelivePkg.dsc`, with `RelivePkg` available as the package directory:

```sh
build -p /path/to/RELIVE/uefi/RelivePkg.dsc \
  -m RelivePkg/RelivePciFmpEsrt.inf -a X64 -t GCC5
```

`scripts/build_inventory.sh` builds `ReliveInventory` (or another module named as its first argument) from the same pinned checkout and prints the output hash.

**Inventory output from 0.3.0 (PROCESS I2).**
- **SMBIOS.** The table is found through the EFI configuration table, the 3.0 entry point first, then 2.1 ([S-0015](../sources/S-0015.md)). It is read only within the entry point's table size, at most 1 MiB and 4,096 structures, and it stops at type 127.
  - One line per type 0, 1, 2 and 3 structure.
  - Printed fields:
    - type 0: vendor, version, date and the major.minor release;
    - type 1: manufacturer, product, version and family;
    - type 2: manufacturer, product and version;
    - type 3: manufacturer, chassis type and version.
  - Serial numbers, UUIDs, asset tags and SKU numbers are never read.
  - Strings are cut at 64 characters, and characters outside printable ASCII, as well as `"`, become `?`.
  - A field beyond the structure's length prints `absent`; string number 0, or a number with no matching string, prints `none`.
  - A malformed table prints `SMBIOS status=invalid …` and stops the SMBIOS part only.
- **FMP.** Each descriptor line adds `lowest=` (descriptor version 2 or later) and `last_attempt_version=` and `last_attempt_status=` (version 3 or later), next to `hardware_instance=`. Older descriptors print `unknown` ([S-0016](../sources/S-0016.md)).

The RELIVE OVMF image with `ReliveMachineDxe` is built by `scripts/build_relive_ovmf.sh DEBUG` from a pinned `edk2-stable202411` checkout with all submodules. The image builds reproducibly; its hashes are in [I-0005](../iterations/I-0005.md).

The recorded QEMU/OVMF commands and observed results are in [EMULATED_ALPHA_RUNS.md](../docs/EMULATED_ALPHA_RUNS.md) and [I-0002](../iterations/I-0002.md). Always use a copied OVMF variables image. Normal Linux/Windows handoff is a separate alpha gate and was not demonstrated by A-07.
