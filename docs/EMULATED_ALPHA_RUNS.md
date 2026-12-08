# Emulated alpha execution record

This record ends with A-24. A-25 to A-30 are recorded in [I-0002](../iterations/I-0002.md). The later read-only work has its own iterations: [I-0004](../iterations/I-0004.md) for the physical session and [I-0005](../iterations/I-0005.md) for the emulated machines. The current summary is in the [README](../README.md#project-state).

## Environment (2026-12-05)

- Host: WSL Ubuntu 24.04 on Windows; QEMU package `qemu-system-x86` 1:8.2.2+ds-0ubuntu1.20; OVMF package `2024.02-2ubuntu0.10`.
- EDK II source: `https://github.com/tianocore/edk2.git`, tag `edk2-stable202411`, revision `0f3867fa6ef0553e26c42f7d71ff6bdb98429742`. Source read level: FMP and ESRT structure headers plus build files; this is a build source, not a result of a firmware test.
- OVMF code: `/usr/share/OVMF/OVMF_CODE_4M.fd`, SHA-256 `ad23261d43116abc3747d59a7837fbf578c9586a8993f4eeba064cd07eccb083`.
- Initial OVMF variables: `/usr/share/OVMF/OVMF_VARS_4M.fd`, SHA-256 `5d2ac383371b408398accee7ec27c8c09ea5b74a0de0ceea6513388b15be5d1e`. Copy before each run; never write the package original.

Baseline boot command, before any RELIVE image was built:

```sh
cp /usr/share/OVMF/OVMF_VARS_4M.fd ~/relive-tools/baseline/vars.fd
timeout 15s qemu-system-x86_64 -machine q35 -m 256M -display none -monitor none -net none \
  -serial file:$HOME/relive-tools/baseline/serial.log \
  -drive if=pflash,format=raw,readonly=on,file=/usr/share/OVMF/OVMF_CODE_4M.fd \
  -drive if=pflash,format=raw,file=$HOME/relive-tools/baseline/vars.fd
```

Observed: serial log contained OVMF BDS loading the internal shell, `UEFI Interactive Shell v2.2`, and a `Shell>` prompt. QEMU was intentionally stopped by the 15-second timeout; this establishes a baseline shell boot, not completion of any RELIVE case. The baseline serial file remains in the local WSL tool directory.

## Alpha 0.2

Predictions and falsifiers are fixed in [I-0002](../iterations/I-0002.md). A-01 through A-03 are required to close the gate.

### A-01: no network

```sh
cp /usr/share/OVMF/OVMF_VARS_4M.fd ~/relive-tools/a01/vars.fd
timeout 20s qemu-system-x86_64 -machine q35 -m 256M -display none -monitor none -net none \
  -serial file:$HOME/relive-tools/a01/serial.log \
  -drive if=pflash,format=raw,readonly=on,file=/usr/share/OVMF/OVMF_CODE_4M.fd \
  -drive if=pflash,format=raw,file=$HOME/relive-tools/a01/vars.fd \
  -drive format=raw,file=fat:rw:$HOME/relive-tools/a01/esp
```

ESP `startup.nsh` launches `ReliveInventory.efi`, then exits the shell script. Serial log: [A-01](../iterations/logs/A-01.serial.log). Observed five PCI functions, FMP count zero, ESRT absent; reader returned to shell and script exited. The boot manager then opened its UI because no OS target was configured. No network device was added.

### A-02: PCI device without update resource

Same command and ESP, with `-device edu` added and a fresh variables copy at `~/relive-tools/a02/vars.fd`. Serial log: [A-02](../iterations/logs/A-02.serial.log). QEMU EDU appeared as PCI `1234:11E8`, revision `10`, subsystem `1AF4:1100`; FMP zero, ESRT absent, update unknown. This is a PCI fixture without a firmware update provider.

### A-03: deliberately exposed FMP protocol

Fresh variables at `~/relive-tools/a03/vars.fd`; same offline QEMU command, ESP containing both EFI images, and `startup.nsh` loading `ReliveReadOnlyFmp.efi` before `ReliveInventory.efi`. Serial log: [A-03](../iterations/logs/A-03.serial.log). Reader observed one FMP descriptor (version 1, attributes zero), FMP descriptor version 3, and ESRT absent. `ReliveReadOnlyFmp.efi` is a software UEFI protocol fixture that refuses update calls. It is not bound to the EDU PCI function and publishes no ESRT. Thus FMP enumeration distinguishes A-03 from A-02, but the plan's stronger PCI-attached/readable-resource and ESRT behavior remains unverified.

Observed hashes: inventory app `f73fbff1dc7746a5616dd9ed442c8679016eada23e940f3b281d5405cf1da777`; FMP fixture `29e71b8f85285bc6a16ec406802fcbdf37f9dbdc1dbdbaba8b92b3c2c31a1669`.

At the end of the original A-01/A-02/A-03 run set, the 0.2 gate remained open because there was no normal OS handoff and the FMP provider was not PCI-linked or an ESRT publisher. A-04 through A-06 were then unrun. This is the earlier status, before the A-07 through A-09 follow-ups below.

The requested repository checks were recorded separately from VM observations: `node --test prototype/model.test.js` on Node.js v24.19.0 passed 16 tests; offline headless Edge rendering of the local HTML was visually inspected in its initial state; 46 local Markdown/HTML links were checked with none missing; and `git diff --check` passed. The browser check did not exercise every button. These are software/UI checks only and do not close Q-0001 or the 0.2 gate.

### A-07: QEMU EDU with PCI-linked FMP and ESRT

Built `RelivePciFmpEsrt.efi` from the repository's `uefi/` sources with EDK II `edk2-stable202411` revision `0f3867fa6ef0553e26c42f7d71ff6bdb98429742`, then ran it with QEMU `8.2.2 (Debian 1:8.2.2+ds-0ubuntu1.20)` and OVMF package `2024.02-2ubuntu0.10`. The exact build, launch command, hashes and limits are in [I-0002](../iterations/I-0002.md); the raw serial output is [A-07](../iterations/logs/A-07.serial.log).

Observed: the fixture installed read-only FMP on PCI `1234:11E8`; RELIVE independently enumerated one FMP descriptor and one ESRT resource. All image update methods are unsupported. QEMU remained offline, and the startup script returned to the UEFI shell. No Linux or Windows boot target was configured or observed. This diagnostic verifies FMP linkage and ESRT visibility for a fictional QEMU fixture only. Because no A-07-specific prediction/falsifier was recorded before running it, it is not preregistered evidence. At the time of A-07, A-04 through A-06 were unrun; alpha 0.3 had not started.

A later reading of UEFI 2.11 §23.4 found that A-07's ESRT class GUID did not map to the FMP `ImageTypeId`, and its static fixture storage was not explicitly allocated as `EfiBootServicesData`. A-07 remains useful as an exploratory reader observation, but A-10 below is the corrected spec-aligned fixture result.

### A-08: fresh boot without the previous PCI fixture (A-05)

With a fresh copy of the OVMF variables image, QEMU started without the EDU device. The read-only inventory found five PCI functions, no EDU identity, zero FMP protocols and no ESRT. A-07's earlier fresh boot with EDU found the PCI function, one FMP protocol and one ESRT resource. This supports that no cached inventory survives across these fresh OVMF boots. The exact invocation, image hashes and [serial output](../iterations/logs/A-08.serial.log) are in [I-0002](../iterations/I-0002.md). No OS target was present; QEMU returned to the UEFI shell.

### A-09: oversized FMP descriptor data (A-06)

A read-only software provider reported an image-info buffer size of 65,537 bytes, above the reader's 64 KiB limit. The reader reported the FMP state as unknown, rejected the oversized record before allocating it, printed its normal end message and returned to the UEFI shell. No crash or firmware write occurred. This is a controlled software robustness observation, not physical-device evidence. See [the A-09 serial log](../iterations/logs/A-09.serial.log) and [I-0002](../iterations/I-0002.md).

### A-10: corrected FMP/ESRT mapping and allocation

After the UEFI 2.11 §23.1 and §23.4 review, the fixture attached FMP to the EDU PCI handle, used the same `ImageTypeId` and ESRT `FwClass`, set the FMP in-use attribute, and allocated the ESRT structure in `EfiBootServicesData`. The inventory independently reported matching GUIDs, one FMP image, one ESRT resource, table format version 1, and returned to the UEFI shell. FMP write methods remain unsupported. The exact build, launch command and hashes are in [I-0002](../iterations/I-0002.md); the [A-10 serial log](../iterations/logs/A-10.serial.log) contains the observed fields. This is a QEMU fixture result, not capsule-update, recovery or physical-device evidence.

### A-04 status

A-04 remains unrun. The available QEMU EDU device does not expose a PCI revision property, and no alternate controlled device with a revision-only change was built. Do not infer this case from the fixed revision in A-02/A-07.

A linked case with a different varied factor, the fictional SMBIOS type 2 board version, was preregistered and run as A-34 and A-35 (PROCESS I3, [I-0002](../iterations/I-0002.md)). The reader reported the version exactly and nothing else changed. A-04 itself, a PCI revision change, stays unrun.

### A-11: exploratory local Linux disk probe

Searching local disk images found `C:\Temp\Debian.vmdk` (230 GiB virtual size, 4.65 GiB stream-optimized; SHA-256 `203ba5dfa8f22489b1be1a0734a6d264b35b6b34e74df7fa8c9d683c87357884`). This was an exploratory check without a preregistered prediction. QEMU used a temporary qcow2 overlay backed by the VMDK, fresh copied OVMF variables, no network and a virtio disk. The first boot opened the UEFI shell. After adding a Debian GRUB entry to the copied OVMF variables and resetting, OVMF started `EFI\Debian\grubx64.efi`; GRUB then requested a passphrase for the encrypted second partition. The VM was stopped there. No Linux kernel or userspace handoff was observed; the source VMDK hash remained unchanged. The initial shell serial log is retained outside the repository because it contains the disk partition GUID. This image does not satisfy the Linux handoff check. No Windows installation medium or target was found.

### A-12: Debian 13.8 netinst UEFI menu

Prediction: with a fresh OVMF variables copy, read-only ISO, no network and no writable disk, OVMF starts Debian's EFI loader and reaches the installer UI. Result: OVMF loaded `UEFI QEMU DVD-ROM` Boot0001 and displayed the Debian 13.8.0 UEFI boot menu with `Graphical install` selected. The screen capture is [A-12.menu.png](../iterations/logs/A-12.menu.png); the serial log is [A-12.serial.log](../iterations/logs/A-12.serial.log). This established the ISO bootloader entry but did not yet start the installer kernel. Details and image hashes are in [I-0002](../iterations/I-0002.md).

### A-13: Debian installer language screen

Prediction: selecting `Graphical install` from the Debian UEFI menu starts the stock installer kernel/initrd and reaches language selection, still with no network or writable disk. Result: the QEMU monitor sent Enter and the VGA capture reached Debian Installer's `Select a language` screen. The capture is [A-13.installer.png](../iterations/logs/A-13.installer.png); the serial log is [A-13.serial.log](../iterations/logs/A-13.serial.log). This verifies UEFI handoff into the unmodified Debian installer environment. It does not show an installed Linux system's ordinary boot and does not close the Linux normal-boot subcase.

### A-14/A-15: Windows 11 26H2 optical boot

With a read-only verified ISO, copied OVMF variables, no network and no writable guest disk, OVMF's DVD boot entry timed out and fell back to the UEFI shell. The ISO's optical and FAT filesystems were mapped. An exploratory manual start confirmed `EFI\\BOOT\\BOOTX64.EFI` exists, but no serial-visible Setup UI appeared; the VGA state was not captured in that run. Windows handoff remains unverified. See [A-14 and A-15 in I-0002](../iterations/I-0002.md).

### A-16: Debian install and disk reboot

An offline Debian 13.8 installation on a newly created 16 GiB qcow2 disk installed its base system, then stalled at mirror configuration without a network device until QEMU's 30-minute timeout. A follow-up boot of that disk returned to OVMF Shell; its EFI system partition was empty and no login prompt appeared. The original VMDK was not attached. See [A-16 in I-0002](../iterations/I-0002.md) and its serial logs.

### A-17/A-18: Windows EFI manual starts

With a fresh copied OVMF variable store each time, both manual execution of `EFI\\BOOT\\BOOTX64.EFI` from the mapped FAT filesystem (A-17) and `bootmgfw.efi` from its root (A-18) returned to the UEFI Shell. VGA captures [A-17](../iterations/logs/A-17-screen.png) and [A-18](../iterations/logs/A-18-screen.png) show the shell prompt, not Windows Setup. Both used the verified ISO read-only with no network or writable guest disk. Windows handoff remains unverified.

Before A-19, the 0.2 gate remained open: Debian installer handoff had been observed, but ordinary boot of an installed Linux system and Windows handoff had not. Alpha 0.3/Q-0002 had not started.

### A-19: offline Debian netinst retry

The A-19 prediction and full method are in [I-0002](../iterations/I-0002.md). A fresh 16 GiB qcow2 disk, copied OVMF vars and no-network QEMU run used a modified copy of the Debian 13.8 netinst ISO. The ISO copy contains the research-only preseed and a GRUB boot argument for it; the original verified ISO remained read-only. The preseed disabled mirror use but left account setup questions unanswered. A fictional account and test-only password were supplied interactively. The installer partitioned only the new qcow2, completed from local media and rebooted to a `relive-offline-test` tty login prompt. [A-19-login.png](../iterations/logs/A-19-login.png) shows the prompt; [A-19.serial.log](../iterations/logs/A-19.serial.log) contains the OVMF boot entries. This supports one emulated Debian offline login path, not physical hardware compatibility. The working disk remains outside the repository at `$HOME/relive-tools/a19-debian-offline/debian.qcow2` (16 GiB virtual, 1,111,359,488 bytes allocated at run end; SHA-256 `6c7496a21468ed9f02554f06c7534e49942ef55072b0a0a57ebe4d3b6e6412d0`). The custom ISO copy hash is `5ccb16b99b2495c7e731cdc44c7bad93f52f27915531ebb2a5ea68d305ac50c0`; the original ISO was not modified. Account setup was interactive; preseed was not fully unattended.

### A-20/A-21: Windows Secure Boot retries

Both runs used QEMU 8.2.2, OVMF 2024.02, a Microsoft-keyed OVMF template, SMM, local `swtpm` TPM 2.0, no network, the Windows 11 26H2 ISO read-only and no writable guest disk. The 2023 CA subject strings are present in the template bytes, but this string inspection alone does not establish active Secure Boot DB contents. A-20's optical Boot0001 timed out and returned to the firmware boot manager. A-21 repeated with a fresh vars copy; the EFI file browser showed no `EFI/BOOT/BOOTX64.EFI` path in the volume's `EFI` directory. Neither run showed Windows Boot Manager or Setup. The cause remains unknown; see [I-0002](../iterations/I-0002.md) for hashes, screenshots and serial logs.

A-22 checked the separate optical EFI-sector browser path. It also produced no Windows Boot Manager or Setup screen within 180 seconds; its `screendump` was blank and therefore does not demonstrate that the EFI binary ran. See [I-0002](../iterations/I-0002.md) for the recorded limit and raw log.

Current status after A-19 through A-22 (2026-12-06): the Debian offline normal-boot subcase is observed at a tty login prompt. Windows Setup remains unverified after the Secure Boot/SMM/swtpm retries. The 0.2 exit gate therefore remains open; A-04 remains unrun. Alpha 0.3/Q-0002 has not started.

### A-23: optical EFI and active trust inspection

The ISO's El Torito UEFI entry points to a FAT12 image containing `EFI/BOOT/BOOTX64.EFI`; A-21 had browsed a different filesystem. The loader's embedded certificate chain names Microsoft Windows Production PCA 2011. A decoded copy of the active OVMF variable store includes that certificate in `db`, with PK, KEK and dbx also present. Thus the suspected missing certificate was not found. Two fresh, offline QEMU timing probes ended at approximately 37 and 140 seconds, before the preregistered 180-second window. They showed the TianoCore splash and OVMF language menu, not Setup. Because the window was incomplete and repeated keys obscured input state, classify A-23 as inconclusive, not falsification. See the [A-23 record](../iterations/I-0002.md) and [screens](../iterations/logs/A-23b-screen.png). The key timing and loader start status remain unproven. The 0.2 gate stays open, A-04 remains unrun, and 0.3 has not begun.

Repository checks after A-23: `node --test prototype/model.test.js` passed 17/17; `python scripts/check_local_links.py` checked 93 local links in 35 Markdown/HTML files with zero missing targets; `git diff --check` passed. The existing [offline prototype screenshot](../iterations/logs/prototype-offline.png) was manually inspected again; no HTML files changed during A-23. That inspection covers the initial screen, not interactive behavior.

## Later runs (A-24 to A-80)

From A-24 on, the commands, logs, hashes and results are recorded only in [I-0002](../iterations/I-0002.md): the Windows Setup and install runs, the ordinary Debian and Windows boots, the native lab under WHPX ([D-0006](../decisions/D-0006.md)), the two-vCPU reset diagnosis ([D-0007](../decisions/D-0007.md)) and the boots after the inventory (L2, W4). The 0.2 checklist is the C1 section there.

## Alpha 0.3

Not started. The 0.2 gate must close first; no Q-0002 iteration or update fixture is represented as executed.

## Follow-up status (2026-12-06)

Superseded on 2026-12-07 by the C1 checklist in [I-0002](../iterations/I-0002.md) and by the section on later runs below. Status as of 2026-12-06, superseding the earlier dated snapshots below: the workflow prototype models Normal Boot, explicit Maintenance and Recovery. A-07/A-10 and A-08/A-09 cover PCI-linked FMP/ESRT, fresh-boot removal and bounded malformed data in a fictional QEMU fixture. A-04 remains unrun. A-19 observed Debian 13.8 install and reboot to a tty login prompt with no network. A-20 through A-22 used Microsoft-keyed OVMF, SMM and local software TPM 2.0, but did not reach Windows Setup. Thus the 0.2 gate remains open; 0.3/Q-0002 remains unstarted. All guest tests were virtual and offline with no physical firmware writes. Windows host used QEMU/OVMF in WSL Ubuntu 24.04.

## Repository checks after A-19–A-22 (2026-12-06)

`node --test prototype/model.test.js` passed 17/17 tests; an offline local Markdown/HTML link scan checked 88 links across 35 files with zero missing targets; and `git diff --check` passed. The local prototype was opened in headless Edge with background networking disabled and manually inspected from its rendered screenshot [prototype-offline.png](../iterations/logs/prototype-offline.png). This confirms the initial screen layout only, not every interactive browser path. These software and document checks do not close the Windows handoff gate or demonstrate physical compatibility.

The status paragraphs directly below this heading were recorded before A-07, which is documented above. Read them as a dated snapshot rather than the current fixture status.

The workflow prototype now models Normal Boot, explicit Maintenance and Recovery. Its power interruption leads to a separate Recovery action. This updates only the fictional JavaScript model and browser UI. It is not a QEMU run or evidence of reset-persistent update state. The earlier A-01–A-03 serial logs and interpretation remain unchanged.

QEMU, OVMF and EDK II are available in the existing WSL Ubuntu environment. Previously built inventory and standalone read-only FMP protocol images are present, but no PCI-linked FMP provider or ESRT publisher is recorded. No Linux or Windows ISO was found in the checked Downloads/Desktop locations. The machine was not configured with an OS boot target and neither Linux nor Windows handoff was observed. Therefore the 0.2 gate remains open; A-04–A-06 are unrun; 0.3 remains unstarted. There are no new VM commands, serial logs or image hashes to report for this follow-up.


## Current repository checks and plan state (2026-12-06)

The A-23 outcome above remains inconclusive because both timing probes ended before the preregistered 180-second window. No Windows Setup screen or installed Windows boot was observed. Debian 13.8 reached an offline tty login prompt in A-19. These are emulated observations; the 0.2 exit criterion is ordinary offline boot of installed Windows plus the other reviewed platform evidence, so 0.2 remains open and 0.3 has not begun. The active action/decision graph and next prerequisites are maintained in [the research plan](RESEARCH_PLAN.md).

For this integration change, the model suite passed 22/22 tests; the local link scan checked 125 links across 42 files with zero missing targets; and git diff --check passed. A headless Edge screenshot of the local HTML was manually inspected for the initial screen only. The BIOS restart, POST confirmation and independent recovery transitions are covered by model tests; no claim is made that every browser interaction or any real firmware behavior was tested.

## A-24 status update (2026-12-06)

A-24 completed a full 180-second, no-input observation with fresh Microsoft-keyed OVMF vars and swtpm state, Windows ISO read-only, no network and no installation disk. QMP remained running and captured the same optical prompt at all 13 samples. Serial output recorded the Boot0001 optical timeout and OVMF fallback. Setup did not appear; the prediction that no-input boot alone would reach Setup was falsified. The next testable change is one timed keypress after observing the prompt. Full commands, hashes, exact limits and the wrapper deviation are recorded in I-0002. Windows ordinary boot remains the open 0.2 gate; no 0.3 run has started.

Repository verification after this update: `node --test prototype/model.test.js` passed 22/22; the local link checker checked 129 links in 42 files with none missing; `git diff --check` passed; `scripts/qmp_observe.py` passed Python syntax compilation. The QMP screenshot was manually inspected after lossless conversion from the PPM bytes returned by QEMU.
