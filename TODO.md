# Outstanding work

Updated 2026-12-07. Stage 0.2 (read-only) is ready for acceptance: the C1 checklist in [I-0002](iterations/I-0002.md) meets items 1 to 12 and waits for the owner's review. It is not closed, and no 0.3 update experiment has started. The order of work and the work graph are in [PROCESS](docs/PROCESS.md); research decisions are in [RESEARCH_PLAN](docs/RESEARCH_PLAN.md). Bold IDs are PROCESS nodes, unless marked as RESEARCH_PLAN nodes.

## Next, in order

- [x] **W3, W4** — done 2026-12-07. W3.a: base v2 boots six of six times; routes one vCPU, or two with `--cold-restarts` ([D-0007](decisions/D-0007.md), A-66 to A-79). W4: Windows boots after the RELIVE inventory, 2 of 2 (A-80). Next for 0.2: the I4 review part 2 and the C1 checklist.
- [ ] **N3** — the host-native EDK II build (D-0006). Visual Studio, NASM and LLVM are installed; `iasl` is missing.
- [ ] **H4, H5** — physical read-only run on the owner's PC under [D-0004](decisions/D-0004.md): one reboot through the one-time boot menu. The stick is written and verified, and P3 to P7 are preregistered in [I-0004](iterations/I-0004.md). No firmware writes, no setting or variable changes, no internal-disk writes. Then **H6**: compare the three views in I-0004.
- [ ] **E4** — compare the twin with the physical views field by field ([I-0005](iterations/I-0005.md), [Q-0007](questions/Q-0007.md)). Extend the twin profile only from recorded observations, for example SMBIOS types 1 and 3.
- [x] **I4** — done 2026-12-07 (I-0002, parts 1 and 2). Review the observed Debian and Windows boot paths and the platform FMP/ESRT identity against primary specifications and model-specific OEM documentation.
- [ ] **C1, C2** — C1 checklist written 2026-12-07, items 1 to 12 met; item 13, the second review, is the owner's. Then C2. Close 0.2 only after repeatable ordinary offline Debian and Windows boots and reviewed platform identity, FMP/ESRT, supported-update and independent-recovery evidence. Otherwise list the gaps.
- [ ] **V1 to V3** — after 0.2 closes:
  1. Open I-0003 for Q-0002 and Q-0006.
  2. Read the relevant UEFI/PI and recovery specifications before any implementation.
  3. Preregister the virtual BIOS-first 0.3 target, its independent recovery and the failure points B-01 to B-06 and B-02a.
  4. Run only against disposable VM images (E3 machines). No real firmware writes.

## Standing

- [ ] Complete A-04 only if a controlled revision-only device fixture becomes available; otherwise keep it explicitly unrun.
- [ ] Keep later cost/support, repository trust and offline import, driver, licensing and lifecycle questions deferred until evidence and scope justify them.

## Done

Details and limits are in the linked records.

- [x] **N1, N2** — the native lab (D-0006): `lab/lab.json`, the `RELIVE-LAB` partition, the host-native runner (`lab_boot.py`, `lab_install.py`, QMP over TCP) and new baselines under WHPX (A-39 to A-41).
- [x] **W3 preparation, W3.b** — one vCPU reaches the desktop (A-64), and an ACPI power button at the desktop shuts Windows down cleanly. The settled disk is base v2 (A-65, SHA-256 `25d4e8ea7fed…`).
- [x] **W2** — the unattended Windows 11 install: under WHPX with the Hyper-V APIC and two vCPUs, the lock screen in 11 minutes (A-58). The WHPX two-vCPU stall was traced to QEMU's userspace APIC on this legacy host (A-43 to A-57, review in I-0002, S-0018).
- [x] **RESEARCH_PLAN B — QMP observation harness**: records VM status, events and screenshots on a schedule, without repeated blind key input.
- [x] **RESEARCH_PLAN C — A-24**: fresh OVMF variables and swtpm state, Windows ISO read-only, no network or installation disk, 180 s of QMP observation and screenshots, no key input. Optical prompt only, no Setup. [I-0002](iterations/I-0002.md)
- [x] **A-25**: one key at the optical prompt. Falsified: a spinner, then black, and no Setup in 180 s.
- [x] **A-26**: A-25 with a 900 s window. Falsified: black from 75 s to 900 s.
- [x] **A-27**: read-only register probe. Supported: the guest executes in ring 0 while the screen is black.
- [x] **A-28**: `virtio-vga` instead of the default display. Falsified: still black, and the guest keeps executing.
- [x] **A-29**: `-cpu Haswell` instead of `-cpu max`. Supported: the Windows 11 Setup screen is readable from about 105 s.
- [x] **A-30**: repeat of A-29. Supported: the same screen at 105 s, with an identical frame hash.
- [x] **D1 to D3**: the route to an installed Windows guest was decided in [D-0003](decisions/D-0003.md). It uses TCG in the existing WSL environment and the current ISO as a disposable, unactivated test VM. The evidence per OS is two ordinary boots plus one boot after the RELIVE inventory.
- [x] **H1**: physical read-only scope decided in [D-0004](decisions/D-0004.md).
- [x] **H3**: Windows-side read-only snapshot of the owner's PC; P1 supported ([I-0004](iterations/I-0004.md)).
- [x] **H2**: boot stick with the UEFI Shell, the RELIVE inventory and the Debian netinst collection. It was rehearsed in QEMU (over USB, with Secure Boot-capable firmware, and as a SATA negative test), then written and verified on 2026-12-06.
- [x] **E1, E2**: machine profile format v1 with a validator and tests; twin and fictional profiles; QEMU SMBIOS from a profile. I-0005 T1 supported.
- [x] **W1**: Microsoft's unattend reference read ([S-0014](sources/S-0014.md)); answer-file template and answer-media script (#38).
- [x] **I1**: SMBIOS DSP0134 3.10.0 read for types 0 to 3 ([S-0015](sources/S-0015.md)); EDK II headers for FMP ([S-0016](sources/S-0016.md)). UEFI 2.11 chapter 23 could not be re-read on 2026-12-06 (HTTP 403).
- [x] **I2**: inventory 0.3.0 prints SMBIOS types 0 to 3 from a whitelist and the FMP lowest and last-attempt fields. Reproducible build; the remainder of I-0005 T2-P1 is supported.
- [x] **L2**: Debian boot after the RELIVE inventory (A-37, A-38). The shell runs the inventory, then starts the installed loader; the login prompt appears at about 45 s, two of two.
- [x] **I3**: fictional board-version pair (A-34, A-35). The board version is reported exactly, and nothing else changed.
- [x] **L1**: two ordinary offline Debian boots from fresh overlays over the A-19 disk (A-31, A-32). Both reached the login prompt at about 45 s, and the base disk was unchanged.
- [x] **E3**: RELIVE OVMF image with a read-only machine driver. It gives the ESRT and FMP from the profile and is fail-closed; the build is reproducible. I-0005 T2 supported for the observed fields.
