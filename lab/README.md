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

## Windows guests under WHPX

On the lab's Windows 10 host (build 19044), QEMU 11.1 runs WHPX on its *legacy-host* path. Every WHPX start prints `WHPX: Failed to get performance monitoring features`. On that path QEMU uses its own userspace APIC unless told otherwise, and Hyper-V enlightenments are unavailable (`-accel whpx,hyperv=on` is refused). Windows 11 then stalls with more than one vCPU. The settings that work, with their evidence in [I-0002](../iterations/I-0002.md) (A-52 to A-58) and [S-0018](../sources/S-0018.md):

| Setting | Why |
|---|---|
| `-accel whpx,kernel-irqchip=on` (`--accel-opts kernel-irqchip=on`) | The Hyper-V local APIC. Without it, two to four vCPUs stall at the boot manager. `kernel-irqchip` is an accelerator property here, and `-machine …,kernel-irqchip=` has no effect |
| Plain firmware `OVMF_CODE_4M.fd` with `OVMF_VARS_4M.fd`, `-machine q35` (`--plain-firmware`) | WHPX refuses the SMM (Secure Boot) build |
| `-smp 2` | Setup refuses one vCPU ("two or more cores") |
| `ret` repeated in the first seconds (`--key-times`) | One key at a fixed time misses the DVD prompt when the host is busy |

Linux guests (Debian 13) boot with two vCPUs in either APIC mode (A-56e, A-56f). A Windows guest under WHPX with these settings **does not shut down on the ACPI power button at the lock screen** (A-58), but it does at the desktop (A-65). Run disks from overlays.

**Base v2.** A-64 and A-65 showed that with `-smp 1` the first sign-in and an ACPI shutdown at the desktop work. The settled disk is `images/windows11-whpx-v2.qcow2` (SHA-256 `25d4e8ea7fed4118be9e213f5d7752ecbc28aa53301867a86aef90a24866eadc`), with its variables `images/windows11-whpx-v2.vars.fd` (`2b82bfd6d57af1a8aae6c205bfc3ba390455adc7741dbbbe3b927a27a5140528`). Use it as the base of W3 and W4. On base v2 the lock screen appears at 10 s (one vCPU) or 15 s (two vCPUs, A-66). **Use `-smp 1`, or `-smp 2` with `--cold-restarts N`** ([D-0007](../decisions/D-0007.md)). With two vCPUs and `kernel-irqchip=on`, a warm reset faults WHPX (exit code 4) at any phase, because the second vCPU is not parked (H-R1); `--cold-restarts` turns each reset into a shutdown that pauses QEMU (`-action reboot=shutdown,shutdown=pause`), and the runner starts QEMU again on the same overlay and vars, which avoids it for forced resets (A-77) and for restarts Windows asks for (A-79). `--key-sequence 'SECONDS:qcode+qcode,…'` sends key combinations, for example `150:meta_l+x,154:u,158:r` to restart from the desktop. Without it, a QMP `system_reset` faults and guest-requested resets did in 2 of 6 cases (A-59, A-62); after the fault QMP `cont` faults again at once, so do not use `--resume-on-pause`. `kernel-irqchip=off` avoids it but Windows then stalls at the boot logo (A-75). A Debian guest aborts QEMU (exit code 3) at a forced reset once its kernel has run (A-69 to A-73), so do not use `--reset-at` with it. To type a password, use `scripts/qmp_observe.py --type-file` (through `lab_boot.py`), which logs only the number of characters. `--powerdown-at` sends the ACPI power button, which shuts Windows down at the desktop but not at the lock screen.

The installed Windows disk of A-58 (`runs/a58-windows-install-whpx-irqchip/windows.qcow2`, SHA-256 `629ff737c073104bf3c46a8e40612cd755b42aa2f947b464522f3e4202bc31ea`, variables `57726b09…`) is the base for W3 and W4. It stays on the lab volume and is never committed.

## Changing the lab

Edit `lab.json`, run `python scripts/lab.py validate`, and record the change in a pull request. A change of media or host tools that affects a recorded result needs new baselines (D-0006 item 5).
