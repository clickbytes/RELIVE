# Machine profiles

A machine profile describes one emulated RELIVE machine ([D-0005](../decisions/D-0005.md)). It is a small, versioned text format, checked by [`scripts/machine_profile.py`](../scripts/machine_profile.py), with tests in [`scripts/test_machine_profile.py`](../scripts/test_machine_profile.py).

Everything observed on an emulated machine is a **VM observation of the model**. A twin copies recorded identity values. It does not reproduce the vendor's update engine, the management engine, capsule processing or recovery. How close a twin comes is question [Q-0007](../questions/Q-0007.md).

## Profiles

| File | Kind | Values from |
|---|---|---|
| [`twin-z690-gaming-x-ddr4.profile`](twin-z690-gaming-x-ddr4.profile) | twin of the owner's PC | [I-0004](../iterations/I-0004.md) H3 (Windows view). Fields not yet observed are left out on purpose |
| [`fictional-board-a.profile`](fictional-board-a.profile) | fictional | invented; random class GUIDs |
| [`fictional-board-a-rev11.profile`](fictional-board-a-rev11.profile) | fictional | the same as `fictional-board-a` except the SMBIOS type 2 version (I3) |

## Format, version 1

- ASCII text. One `key=value` per line. Lines starting with `#` and blank lines are ignored.
- The first other line is exactly `relive-machine-profile=1`.
- Values are printable ASCII, at most 64 characters, without leading or trailing spaces. Keys are unique.

| Key | Meaning |
|---|---|
| `name` | required; lower-case letters, digits and `-`; equals the file name without `.profile` |
| `kind` | required; `twin` or `fictional` |
| `source` | required for a twin: the records its values come from |
| `note` | optional |
| `smbios.0.vendor`, `.version`, `.date` (MM/DD/YYYY), `.release` (major.minor) | SMBIOS type 0, BIOS information |
| `smbios.1.manufacturer`, `.product`, `.version`, `.family` | SMBIOS type 1, system information |
| `smbios.2.manufacturer`, `.product`, `.version` | SMBIOS type 2, baseboard information |
| `smbios.3.manufacturer`, `.version` | SMBIOS type 3, chassis information |
| `esrt.N.class` | ESRT entry N (1 to 16, no gaps): firmware class GUID, lower case |
| `esrt.N.type` | firmware type 0 to 3 (1 system firmware, 2 device firmware) |
| `esrt.N.version`, `.lowest`, `.last_attempt_version`, `.last_attempt_status` | unsigned 32-bit decimals; `lowest` is not above `version` |
| `esrt.N.flags` | optional capsule flags, default 0 |

Per-unit identifiers cannot be expressed. Any key containing `serial`, `uuid`, `asset`, `mac` or `sku` is rejected, and unknown keys are rejected too.

## Use

```sh
python scripts/machine_profile.py check machines/*.profile
python scripts/machine_profile.py qemu-args machines/twin-z690-gaming-x-ddr4.profile    # -smbios options
python scripts/machine_profile.py normalized machines/fictional-board-a.profile        # canonical text
FAT_TOOLS_ROOT=... scripts/rehearse_usb.sh WORKDIR usb plain machines/twin-z690-gaming-x-ddr4.profile
```

QEMU needs commas inside option values doubled, and `qemu-args` does that.

## ESRT and FMP: the RELIVE OVMF image (PROCESS E3)

`scripts/build_relive_ovmf.sh` builds stock `OvmfPkgX64` at the pinned EDK II revision plus one driver, [`uefi/ReliveMachineDxe.c`](../uefi/ReliveMachineDxe.c).

- The driver reads the normalized profile from fw_cfg (`opt/org.relive/machine`). For each `esrt.N` entry it installs one read-only FMP instance, then it publishes the ESRT.
- It is fail-closed. Without the fw_cfg file, or with any malformed line, it installs nothing and the image behaves like stock OVMF. [`tests/malformed-lowest-above-version.txt`](tests/malformed-lowest-above-version.txt) is the fixture for that check; the host validator rejects it too.
- `SetImage`, `SetPackageInfo`, `GetImage` and `CheckImage` all return `EFI_UNSUPPORTED`.

```sh
scripts/build_relive_ovmf.sh DEBUG
FAT_TOOLS_ROOT=... scripts/rehearse_usb.sh WORKDIR usb relive machines/twin-z690-gaming-x-ddr4.profile
```

The build needs every EDK II submodule at its pinned commit, OpenSSL and mbedtls included, even though Secure Boot is off.
