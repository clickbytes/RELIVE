# Prior-art reading queue

These are primary-source entry points for follow-up research. Reading level for this bootstrap: **not read in this iteration**; earlier discussion identified these as candidates. Verify current versions, exact sections and applicability before upgrading claim status.

## Reading notes for the 2026-12-05 roadmap review

These are source-specific desk-review notes, not device tests. Entries absent from this table retain the reading level above.

| ID | Version / URL | Reading level and relevant content | Limit |
|---|---|---|---|
| S-0001 | [UEFI 2.11, chapter 23](https://uefi.org/specs/UEFI/2.11/23_Firmware_Update_and_Reporting.html) | Read relevant FMP `GetImageInfo`, `CheckImage`, `SetImage` and ESRT descriptions. | Defines interfaces; does not show implementation or recovery coverage on a particular GPU or board. |
| S-0003 | [Linux kernel driver interface](https://docs.kernel.org/process/stable-api-nonsense.html), online documentation checked 2026-12-05 | Read explanation of unstable in-kernel driver interfaces. | Does not evaluate any RELIVE driver profile. |
| S-0005 | [Windows UEFI firmware update platform](https://learn.microsoft.com/en-us/windows-hardware/drivers/bringup/windows-uefi-firmware-update-platform), online documentation checked 2026-12-05 | Read overview and system requirements for capsule/ESRT delivery. | Platform guidance, not evidence that a specific device offers a safe pre-boot write path. |
| S-0007 | [NVM Express Base 2.3](https://nvmexpress.org/wp-content/uploads/NVM-Express-Base-Specification-Revision-2.3-2025.08.01-Ratified.pdf), SMART/Health and firmware slot information excerpts | Read relevant specification excerpts for power cycles, power-on hours and firmware slot information. | NVMe counters cannot be generalized to GPUs; not a measurement of counter accuracy on a device. |
| S-0008 | [LVFS introduction](https://lvfs.readthedocs.io/en/latest/intro.html), [offline firmware](https://lvfs.readthedocs.io/en/latest/offline.html), [security](https://lvfs.readthedocs.io/en/latest/security.html), online documentation checked 2026-12-05 | Read relevant sections on metadata, offline packages and device matching. | Existing implementation documentation; does not prove RELIVE adds value over fwupd. |
| S-0009 | [NIST SP 800-193 final](https://csrc.nist.gov/pubs/sp/800/193/final), 2018 abstract | Read abstract on protection, detection and recovery. | Abstract-level reading only; normative design review remains outstanding. |

| ID | Source | Relevant question |
|---|---|---|
| S-0001 | [UEFI 2.11 specification](https://uefi.org/specs/UEFI/2.11/) — FMP, capsules, boot services, network | Q-0001 |
| S-0002 | [UEFI specifications / PI](https://uefi.org/specifications) | Q-0001 |
| S-0003 | [Linux internal driver API stability](https://docs.kernel.org/process/stable-api-nonsense.html) | Q-0003 |
| S-0004 | [Linux firmware API](https://docs.kernel.org/driver-api/firmware/index.html) | Q-0003 |
| S-0005 | [Windows UEFI firmware update platform](https://learn.microsoft.com/en-us/windows-hardware/drivers/bringup/windows-uefi-firmware-update-platform) | Q-0001 |
| S-0006 | [DMTF PMCI](https://www.dmtf.org/standards/pmci) — MCTP, PLDM, SPDM | Q-0002 |
| S-0007 | [NVM Express specifications](https://nvmexpress.org/specifications/) | Q-0001, Q-0005 |
| S-0008 | [LVFS documentation](https://lvfs.readthedocs.io/en/latest/) | Q-0004 |
| S-0009 | [NIST SP 800-193](https://csrc.nist.gov/pubs/sp/800/193/final) | Q-0002 |
| S-0010 | [OASIS VirtIO](https://www.oasis-open.org/tc-virtio/) | Q-0003 |
| S-0011 | [The Update Framework](https://theupdateframework.io/) | Q-0004 |
| S-0012 | [EDK II](https://github.com/tianocore/edk2) / [QEMU](https://gitlab.com/qemu-project/qemu) | Q-0001 |
| S-0013 | [FreeBSD Architecture Handbook](https://docs.freebsd.org/en/books/arch-handbook/) | Q-0003 |

## Windows unattended Setup (PROCESS W1.a, 2026-12-06)

| ID | Version / URL | Reading level and relevant content | Limit |
|---|---|---|---|
| [S-0014](S-0014.md) | Microsoft Learn: [Windows Setup Automation Overview](https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/windows-setup-automation-overview) and selected [Unattended Windows Setup Reference](https://learn.microsoft.com/en-us/windows-hardware/customize/desktop/unattend/) pages, online, checked 2026-12-06 | Read the listed pages through verbatim extracts: answer-file search order, GPT partitioning, edition by image index, licence, language, OOBE and local-account settings | Generic pages last updated 2019–2023; nothing specific to Windows 11 build 26300 or offline OOBE. Product-key behaviour without a key is not stated. Details in the record |

## Platform identity for the inventory (PROCESS I1.b, 2026-12-06)

| ID | Version / URL | Reading level and relevant content | Limit |
|---|---|---|---|
| [S-0015](S-0015.md) | DMTF DSP0134 SMBIOS Specification 3.10.0 (2026-07-30), [PDF](https://www.dmtf.org/sites/default/files/standards/documents/DSP0134_3.10.0.pdf), sha256 `5da593bc…` | Read: the 2.1 and 3.0 entry points, structure and string rules, and the fields of types 0, 1, 2 and 3 | Only these sections; no chassis-type enumeration; a specification, not a board measurement. Details in the record |
| [S-0016](S-0016.md) | EDK II MdePkg headers at edk2-stable202411 (`0f3867fa`): `FirmwareManagement.h`, `SmBios.h`, `MdePkg.dec` | Read: FMP descriptor fields by descriptor version (lowest supported, last attempt, hardware instance); SMBIOS entry points and GUIDs | An implementation standing in for UEFI 2.11 chapter 23, which answered HTTP 403 behind a Cloudflare challenge on 2026-12-06 (not bypassed) |

## Native lab and Windows Setup checks (PROCESS N2, 2026-12-06)

| ID | Version / URL | Reading level and relevant content | Limit |
|---|---|---|---|
| [S-0017](S-0017.md) | Microsoft Support, [Windows 11 on devices that don't meet minimum system requirements](https://support.microsoft.com/en-us/windows/installing-windows-11-on-devices-that-don-t-meet-minimum-system-requirements-0b2dc4a2-5933-4ad4-9c09-ef0a331518f1) (updated 2024-12-12); Microsoft Q&A question 2121461; Microsoft Learn `Microsoft-Windows-Setup` `RunSynchronous` | Read: no Microsoft page documents `LabConfig`; the support statement for ineligible hardware; `RunSynchronous` is a documented `windowsPE` setting | The `LabConfig` values come from community sources only. Whether a `reg add` command line is accepted in `Path` is not stated |
| [S-0018](S-0018.md) | QEMU 11.1.0 WHPX source (`target/i386/whpx/whpx-all.c`, `accel/whpx/whpx-common.c`, tag `v11.1.0`), commit `df32e5c5`, QEMU issues #3178 and #1137, VirtualBox issue #799, Digital Foundations (2020-12-01), oofhours post 3770 | Read 2026-12-07 (oofhours: search summary only). Legacy-host WHPX path on Windows below build 20348 (userspace APIC with PIC on, no enlightenments); `kernel-irqchip` and `hyperv` are accelerator properties; reports of two-vCPU hangs on WHP. | User reports; WHP is closed; the binary's build commit is not in the mirror. |

## BIOS First follow-up reading queue (2026-12-06)

The following vendor documentation entry points are **not read or verified in this iteration**. Confirm model-specific supported update and recovery behavior; do not infer generic compatibility. Compare with S-0001, S-0005, S-0008 and S-0009 for Q-0006.

| Candidate | Entry point |
|---|---|
| ASUS EZ Flash / USB BIOS FlashBack | [ASUS Support](https://www.asus.com/support/) |
| Gigabyte Q-Flash / Q-Flash Plus | [Gigabyte Support](https://www.gigabyte.com/Support) |
| ASRock Instant Flash / Internet Flash | [ASRock Support](https://www.asrock.com/support/) |
| MSI M-Flash / Flash BIOS Button | [MSI Support](https://www.msi.com/support) |
| Dell BIOS update / recovery | [Dell Support](https://www.dell.com/support/home/) |
