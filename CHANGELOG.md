# Changelog

## Unreleased — 0.1.0 draft

- Define offline-first, owner-controlled pre-boot maintenance hypothesis and limitations.
- Add lightweight research records adapted from research-boilerplate.
- Add architecture, threat model, roadmap, optional lifecycle concept and original SVG diagrams.
- Add a browser-only theoretical state machine and model test suite.
- Record partial read-only UEFI enumeration evidence in I-0002; full gate remains open.
- Establish BIOS First as the primary product direction (D-0002); add platform-specific hypothesis, research question, model and documentation. No physical write, benchmark, published release or adoption claim.

- Condense the visual README while preserving all existing figures; add four fictional GPU purchase/lifetime examples for the deferred Life profile. No change to implementation scope or evidence status.

- 2026-12-06: add docs/PROCESS.md (roles, review checklist, depth-4 work graph, progress ledger). Record Windows-installer probes A-25 to A-28 in I-0002 (A-25, A-26, A-28 falsified; A-27 register probe supported: the guest executes in ring 0 while the screen is black; one aborted launch caused by a harness fault, no observation). Add a read-only register probe to the QMP harness. Windows Setup is still not observed, the 0.2 gate remains open, A-04 is unrun and 0.3 is not started. Virtual-machine observations only; no physical firmware was touched.

- 2026-12-06 (later): A-29 and A-30 show the Windows 11 Setup language screen with `-cpu Haswell` in two of two VM runs (TCG); `-cpu max` showed none in A-25 to A-28. Mechanism not established; no installation or installed-Windows boot yet; the 0.2 gate remains open.

- 2026-12-06 (I-0005 T2): the RELIVE OVMF image builds reproducibly (two clean builds, identical hashes). With the twin profile, the RELIVE inventory and Linux both see the PC's four ESRT entries and four read-only FMP instances, exactly as in the profile. Without a profile, or with a malformed one, nothing is installed. All five predictions were supported for the observed fields; the FMP descriptors' lowest and last-attempt fields are not printed by inventory 0.2.0 and remain unobserved. VM observation.

- 2026-12-06 (E3): RELIVE OVMF image. `uefi/ReliveMachineDxe.c` reads the machine profile from QEMU fw_cfg and installs read-only FMP instances and the ESRT. It is fail-closed: without a profile, or with a malformed one, it installs nothing. `scripts/build_relive_ovmf.sh` builds it into stock OvmfPkgX64 at edk2-stable202411, using generation steps the script checks. `rehearse_usb.sh` gains the `relive` firmware variant, the fw_cfg profile and capture of the firmware debug port. I-0005 T2 is preregistered before the first boot of the image.

- 2026-12-06 (I-0005 T1): in a QEMU VM started from the twin profile, Linux reads the PC's BIOS vendor, version and date and its board vendor, name and version exactly as Windows reported them on the PC (H3). Fields outside the profile keep QEMU's values. A control run without a profile is unchanged. All three predictions were supported. VM observation; ESRT and FMP come in T2 (E3).

- 2026-12-06 (E1, E2): machine profile format v1, with a validator and 8 unit tests (`scripts/machine_profile.py`, `scripts/test_machine_profile.py`). Profiles are in `machines/`: the twin of the owner's PC (H3 values only) and a fictional pair that differs only in board version (for I3). `rehearse_usb.sh` accepts a profile and passes its SMBIOS values to QEMU. I-0005 opened, with T1 preregistered before any profile boot.

- 2026-12-06 (E): D-0005 accepted. The owner asked for emulated machines and agreed that model-level hardware facts may be recorded; per-unit identifiers stay excluded. Q-0007 opened (twin fidelity). PROCESS gains track E (E1 to E4), ahead of L and W. I-0004 now has the exact H3 values: Gigabyte Z690 GAMING X DDR4, AMI BIOS F31b of 2025-05-16, and the ESRT GUIDs and versions. No code yet.

- 2026-12-06 (H2): media for the physical read-only session under D-0004. The scripts and boot files are in `scripts/stage_usb.sh`, `scripts/prepare_usb.ps1`, `scripts/make_newc_cpio.py`, `scripts/rehearse_usb.sh` and `uefi/usb/`. The stick boots a UEFI Shell built at edk2-stable202411, which runs the RELIVE inventory (H4). It then starts the verified Debian 13.8 netinst kernel, whose installer early command reads ESRT, DMI class fields and four global variables, writes them only to the tagged USB stick and reboots (H5). Rehearsed in QEMU/OVMF, including a negative test in which the same tagged disk is attached over SATA and nothing is written. H4/H5 predictions P3 to P7 are preregistered in I-0004. Plan rows H2.a and H5.a now use one partition and one boot. Nothing has run on the physical PC yet.

- 2026-12-06: plan for closing 0.2 (PROCESS work graph v2). D-0003 accepted: Windows installed in the existing WSL VM under TCG. D-0004 accepted: physical read-only experiments on the owner's PC with a dedicated USB stick, with no firmware, setting, variable or internal-disk writes. I-0003 stays reserved for 0.3; physical work goes to I-0004.
