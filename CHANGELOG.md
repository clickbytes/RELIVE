# Changelog

Newest first. All entries belong to the unreleased 0.1.0 research draft; nothing is tagged. The numbers in brackets are the pull requests that carried each change. Node IDs such as H2 or E3 are explained in [PROCESS](docs/PROCESS.md).

## Unreleased — 0.1.0 draft

### 2026-12-08

- **Prototype: a full BIOS in the window.** The firmware screens were a clicking simulator; now the window is a BIOS. `screen/bios.js`: EZ Mode and Advanced Mode (F7), tabs Main, Tweaker, Advanced, Monitor, Boot, Tool and Exit, sub-pages, edit, confirm and review dialogs, changes that wait for F10 Save & Exit (shown in amber, a restart applies them, leaving asks), load defaults as a recorded CMOS reset, and one view that both renderers draw. `sim/net.js`: the firmware network stack (off by default) and a check that walks link, DHCP, DNS and each enabled mirror in real time, each step able to fail for its own reason. `sim/flash.js`: an update job in time (read or download, verify, write the candidate, switch, restart into the new BIOS, self-test) where the power can fail at any moment: B-04 keeps the old image, B-05 runs independent recovery at the next start or ends in service, B-06 rolls back with a restart, B-07 stops the plan before anything is written. RELIVE Firmware Update (F12) lists every device with its version, RELIVE mark and status, every package with its source and reasons, a plan built with Space and the owner's approval. The owner app loses Identity, Firmware Center and BIOS update; the Simulation tab sets the world instead (network outside, package files, platform facts, a queued OS update, a rehearsed power loss). Scenarios S11 to S21 now run in the window. The window no longer uses `model.js` (the classic page still does). 175 prototype tests; everything stays a model and nothing is flashed.

### 2026-12-06

- **Unified prototype, step 4 of 4: scenarios and write-up.** Scenarios S2 to S11 (a card under 24/7 load, overclocking in Setup, a heat wave, power loss, the seller resets the counters, a fan replacement, a failing sensor, a card moved to a PC without RELIVE, an ordinary home computer, a BIOS update with a power failure), each with a note on what to watch and a test of what it shows (85 prototype tests in all). A powered-off computer still ages on the calendar and scheduled events still fire; when power returns the machine runs POST again. README shows a screenshot of the RELIVE Life report (`assets/prototype-relive-life.png`).

- **Prototype v2, part F: a modern firmware window.** The 640×480 text screen looked like 1990. `screen/modern.js` draws the same machine state like a modern UEFI on a 960×540 canvas: a logo splash with progress and detected hardware, POST failures as clear error screens, a tile boot menu with a countdown bar, a Tweaker list for Setup, a dashboard for RELIVE Life (charts, rings, tables, timeline) and a stepper for Maintenance. Every pill, tile and row is clickable (`keyAt`, `click`), so the mouse works like the keys. The text-mode window stays behind a Retro button. 8 new tests (152 in all).
- **Prototype v2, part E: scenarios, guide, documentation.** Scenarios S12 to S22 (22 in all) for the cases B-02, B-02a, B-03, B-04, B-05, B-06, B-07, an old card without recovery, a plan across devices, a dependency cycle and a sale with a report. A guide card walks through the loaded scenario step by step. Scenario situations (network, trust, revision, profile, pending capsule) are configured by `shelf.configure`. README and prototype README describe the new page; new screenshot `assets/prototype-v2.png`. 12 new tests (144 in all). The prototype stays a model: nothing is flashed and the failure cases are rehearsed, not run.
- **Prototype v2, part D: parts shelf, ordinary twin, machine profiles.** `sim/shelf.js`: every part is a card, and a card that does not fit says what else it would change (never silent); an ordinary twin of any build (the same life on parts without RELIVE) with a comparison table; the two fictional machine profiles of `machines/` (revision A is board version 1.0, revision B is 1.1) selectable in Identity, so a package built for the other revision is refused (B-02). The twin of the owner's PC is deliberately not embedded (real model names). New parts: a larger graphics card, a 4 TB drive, a hard disk. Fix: `aria-pressed` and `aria-selected` were written as empty attributes, so selection was not drawn. 9 new tests (132 in all).
- **Prototype v2, part C: report and market.** `sim/report.js`: load distribution of the card, a typed timeline of the life of the computer, listings with and without a RELIVE report (example prices, invented), a comparison of two computers on the same ten questions ("unknown" is never a zero), and an export that needs the owner's consent, carries no personal fields and is signed with an invented demo key. Verification of a report against the device in front of you: tampered file, different hardware, counters reset after export, snapshot out of date. New tabs Report and Market. 12 new tests (123 in all). A model; the signature proves nothing about a real device.
- **Prototype v2, parts B and B2: identity, packages and Firmware Center.** `sim/firmware.js` models the firmware of four devices (board, drive, graphics, network), a read-only identity (SMBIOS, PCI, FMP, ESRT; unknown fields stay unknown, B-02a), packages from a local file or from vendor, community and legacy mirrors with the owner's trust policy and a network switch, verification that lists every reason (wrong revision B-02, bad signature or hash B-03, revoked key, untrusted publisher, security floor, no recovery path), a plan across devices with ordering and cycle detection, the owner's approval with TPM, Secure Boot and disk-encryption warnings, and rehearsed failures B-04, B-05, B-06 plus the queued OS update B-07 (one writer). New tabs Identity and Firmware Center. 20 new tests (111 in all). A model of the concept: nothing is flashed, and the failure cases are rehearsed, not run as experiments.
- **Prototype v2, part A: foundation and look.** The page has three zones: an SVG board view (parts as cards with RELIVE marks and state colours), the 640×480 firmware window in a monitor frame, and an owner app with cards, rings and sparklines. Design system in `prototype/ui/app.css` (palette of the design guidelines, light and dark, responsive, reduced motion). Time bar with a scrubber: rewind to any recorded moment, go back to now, or continue from the past (a fork). Evidence labels (model/spec/VM) on every card; nothing is physical. `sim/timeline.js`, `sim/evidence.js`, `ui/*`; `ui.js` removed. 6 new tests (91 in all). Everything is a model, not a measurement.
- **Unified prototype, step 3 of 4: the page.** `prototype/index.html` is now one page: a 640×480 text-mode window (simulated POST, boot menu, Setup, RELIVE Life with Live, Probes, RAM, History, Privacy and Verify tabs, and the BIOS update workflow of model.js with its failures) and a panel with a hardware builder, scenarios, real-time simulation controls and the update tab. Builds are shareable as a link. `screen/term.js`, `machine.js`, `screens.js`, `ui.js`; scenario S1 (mixed memory). The separate 640x480 demo is absorbed and removed. 23 new tests (73 in all).

- **Unified prototype, step 2 of 4: hardware, engine, probes.** `prototype/sim/hardware.js`: a catalogue of hypothetical parts (3 boards, 3 processors, 4 memory modules, 3 graphics options, drives, power supplies), builder rules (socket, memory type, no RAM = no POST with a beep code, no display, mixed memory at the slowest speed, locked processor, board without RELIVE) and a simulated POST. `engine.js`: a clock with seeded randomness, workload profiles, temperatures, counters, events (settings, power loss, sensor failure, repair, sale, counter reset, a card moved to a computer without RELIVE, memory swap, BIOS update and recovery) and a journal. `probes.js`: probes that read the live state; a part without RELIVE is unknown, never zero; the purpose of a workload is never claimed. 24 tests.

- **Unified prototype, step 1 of 4: foundation** (owner's request, 2026-12-08: one page with a live simulation and a hardware builder). The BIOS update page moves to `prototype/classic/` (its model and 22 tests stay in `prototype/`); `prototype/index.html` becomes a hub; `prototype/sim/vocab.js` holds the shared sources, states, forbidden keys, number format and a seeded random generator (4 tests), and 640x480 uses it. Next: hardware builder and engine, the screen and panel, scenarios.

- **640x480, a RELIVE Life concept demo** (owner's request, 2026-12-08). `prototype/640x480/`: an offline 640×480 text-mode screen that simulates the boot of a hypothetical machine (splash, POST, probes) and shows a lifetime report for a well-kept graphics card, the same model after 24/7 load, and an overclocked processor and memory. Each probe names its source and is OK, worth a look, or unknown; the purpose of a workload such as mining is never claimed, and no location, user or serial is recorded. All names and numbers are hypothetical. 7 model tests. Concept only: the measurability question Q-0005 stays open and deferred.

- **Anonymized and records brought up to date.** The local user name is removed from all tracked files: home paths read `$HOME` and the owner of two build listings reads `user` (no hash in the records covers these log files). README has one navigation line under the status, and Figure 3 shows 0.1 as the current version and 0.2 as ready for acceptance. TODO, OPEN_QUESTIONS, ROADMAP_2027_2031, EMULATED_ALPHA_RUNS and PROCESS no longer call the 0.2 gate open; I-0002, Q-0001 and C-0002 get dated appended entries. Git history still carries the author name; rewriting it is the owner's decision.

- **README: a concept to be revised.** A note at the top says that RELIVE is a proposal to review, challenge and change, not a product; the used-GPU section gains a tongue-in-cheek remark that honest odometers could potentially raise the prices of well-kept graphics cards.

- **0.2 ready for acceptance and further development.** README says so at the top, with what to review (the C1 checklist), what is delivered, the known limits and where to continue; VERSIONS, EMULATED_ALPHA_SCENARIOS and EMULATED_ALPHA_RUNS are brought up to date. Review corrections: C1 rows 1 (inventory builds per run) and 12 (runs without a base disk). Runner fixes: a run passes only if every cold-restart leg's observer ends with 0, and screenshot lines name their leg. Not closed or released: the second review and any tag are the owner's.

- **I4 part 2 and the C1 checklist (0.2 gate).** The review covers the Windows path under WHPX; the checklist finds items 1 to 12 of the VERSIONS 0.2 criterion met on the recorded evidence, and a second reviewer open. No version change and no tag until then.

- **A-80 supported: Windows boots after the RELIVE inventory (W4.0, W4.a done).** A W4 disk (the L2 disk with `uefi/w4/startup.nsh`, built by the new `scripts/make_w4_disk.sh`) runs the read-only inventory from the UEFI Shell, then the Windows Boot Manager; the lock screen appears at 15 s, 2 of 2, base and W4 disk unchanged. `--disk-bootindex` now works with IDE.

- **D-0007 accepted: two-vCPU Windows uses cold restarts; no patched QEMU.** The owner chose the workaround ("zostań przy obejściu, zanotuj wszystko w repo"). The decision records H-R1, the source fix as understood (not built), the minimal reproduction for an upstream report (not filed), and that Debian is not reset under WHPX. S-0018 gets an addendum on the reset path and the related reports.

- **A-78 inconclusive (runner defect, fixed), A-79 supported: Windows restarts itself with two vCPUs.** After sign-in, Win+X, U, R restarted Windows; `--cold-restarts` (now `-action reboot=shutdown,shutdown=pause` with the observer's `--stop-on-shutdown`) started QEMU again and Windows reached the lock screen at 15 s, 2 of 2, with no WHPX fault. New observer option `--key-sequence`.

- **A-77 supported: two-vCPU Windows works with cold restarts.** With `--cold-restarts` (QEMU `-no-reboot` and a new QEMU process after each reset), base v2 with two vCPUs survived a forced reset and reached the lock screen again at 15 s, 2 of 2, with no WHPX fault (a warm reset faulted 4 of 4 in A-67).

- **A-76, H-R1 and A-77 preregistered.** The machine type, HPET, PIT, legacy PIC and CPU model do not change the two-vCPU reset fault (6 of 6 fault, A-76). H-R1 explains it from the QEMU source: after a reset with the in-kernel controller the second vCPU is not parked and runs the firmware with the first. `lab_boot.py --cold-restarts` (new, with `-no-reboot`) replaces a warm reset with a new QEMU process; A-77 tests it on base v2 with two vCPUs.

- **A-75 and the W3 conclusion.** Installed Windows with the userspace controller and two vCPUs stalls at the boot logo, so two vCPUs cannot be combined with a surviving reset. The working route for Windows on this host is one vCPU (W3.a closed). The two-vCPU fault is documented with a Windows-free reproduction (A-74).

- **A-74 supported: Windows-free reproduction; the fault is the Hyper-V interrupt controller with two vCPUs. A-75 preregistered.** Debian, two vCPUs, reset at 3 s: `kernel-irqchip=on` faulted 2 of 2, `kernel-irqchip=off` passed 2 of 2. A-75 tries installed Windows with the userspace controller.

- **A-73: the two-vCPU reset fault needs no guest; A-74 preregistered.** A forced reset at 3 s (firmware phase) with two vCPUs faulted in WHPX (exit code 4), at 10 s too; one vCPU survives the early reset, and a Debian guest aborts QEMU from 25 s. A-74 reproduces the fault with Debian and tests `kernel-irqchip=off`.

- **A-72: inconclusive by design (no guest booted), A-73 preregistered.** Crossing the Debian and Windows vars and disks left every guest in the UEFI Shell, and the reset there survived with one vCPU (4 of 4). A-73 moves the reset earlier in the boot of Windows (two vCPUs) and of Debian.

- **A-71: both predictions falsified; A-72 preregistered.** An idle Debian guest (login prompt) also aborts QEMU at the forced reset, with one and two vCPUs. A-72 crosses the vars file and the disk between the Debian and the Windows base.

- **A-70: P2 falsified; A-71 preregistered.** The Debian reset abort (exit code 3) occurs with virtio and IDE, 2048 and 4096 MiB alike. A-71 resets an idle Debian guest at 90 s with one and two vCPUs.

- **A-69: both predictions falsified, a different failure; A-70 preregistered.** A forced reset on the Debian image ended QEMU with exit code 3 (an `abort()` on Windows) in all three runs, one and two vCPUs, with no WHPX exit-4 message. A-70 separates the disk bus and the memory size.

- **A-68: P1 falsified (all nine runs fault); A-69 preregistered.** CPU model `host`, `x2apic=off` and the topology do not remove the two-vCPU reset fault. The register dump shows both vCPUs in early firmware code (PCI configuration ports) after the reset, not in the reset vector. A-69 repeats the forced reset with the Debian image.

- **A-67 supported: the two-vCPU reset fault reproduces on demand (4 of 4); A-68 preregistered.** A forced reset on base v2 faulted in WHPX (exit code 4) with two vCPUs in 4 of 4 runs and in none of 2 with one vCPU. A-68 tests the CPU model, `x2apic=off` and the topology, with a register dump of the baseline.

- **A-66 supported: six of six ordinary Windows boots on base v2; A-67 preregistered.** One and two vCPUs reached the lock screen in 10 to 15 s, with no reset and no WHPX fault. Because no run reset, the two-vCPU fault stays untested; A-67 forces a reset (`--reset-at`, new in the observer) on v2.

- **A-64 and A-65 supported: the first Windows 11 desktop on the native lab, a clean shutdown and base v2.**
  - **A-64:** with one vCPU the A-58 disk reached the sign-in at 85 s and the desktop at about 180 s, with the password typed through QMP and logged nowhere.
  - **A-65:** the ACPI power button at the desktop shut Windows down in 20 s, and QEMU exited by itself. The overlay was flattened into `images/windows11-whpx-v2.qcow2` (SHA-256 `25d4e8ea…`, identical to the source chain, `qemu-img check` clean).
  - **Observer:** `scripts/qmp_observe.py` and `scripts/lab_boot.py` got `--powerdown-at`, and the observer now ends normally when QEMU exits.
  - **Docs:** `lab/README.md`, README, TODO and PROCESS describe the route and the open fault with two vCPUs. Next: A-66, ordinary boots of v2.

- **A-63 supported, A-64 preregistered.** Four boots of the A-58 base with one vCPU passed the servicing reset without the WHPX fault and reached the lock screen at 85 s. A-64 runs the first sign-in with one vCPU.

- **A-62 inconclusive.** The guest's servicing reset ended in WHPX exit code 4 again, and every QMP `cont` faulted at once. That is 2 of 4 boots of the A-58 base so far.

- **W3.a runs A-59 to A-61 and a review of them** (I-0002):
  - **A-59 is unresolved.** WHPX exit code 4 (unrecoverable exception) in the guest's reset path paused the VM.
  - **A-60:** lock screen at about 35 s, with no pause.
  - **A-61:** the password field appeared, but the key sequence submitted an empty password, so the typed password was never tested.
  - **Every boot of the A-58 base replays the interrupted Windows servicing.** It shows "Updates are underway" and then resets at about 25 s, so the base has to be settled before ordinary boots are measured.
  - **Corrections:**
    - QMP event times in A-59 and A-60 were read times, not emission times;
    - `--resume-on-pause` is not a fix for this fault;
    - A-58's P2 needs a qualifier.

- **W3.0, base disk and overlay runner** (`scripts/lab_boot.py`):
  - the base disk and the vars template get the read-only attribute before a run, and the vars template can be pinned with `--vars-sha256`;
  - each run checks with `qemu-img info` that its overlay names the base disk as backing file, and stops before QEMU starts if not;
  - `--smp N` (QEMU's default of one when absent) and `--accel-opts` for the WHPX route.
  - Checked on the A-58 disk: an overlay over the base was created and read, the base refused writes, and its hash stayed `629ff737…`. 36 unit tests pass.

- **Next ten steps** are in the PROCESS work graph: the base disk and overlay runner (W3.0), two ordinary Windows boots (W3.a, W3.b), the inventory on plain firmware (W4.0), W4.a, the Windows part of I4, and the gate review. The new nodes W3.0, W3.b and W4.0 are in the subtask table.

- **A-58 result: Windows 11 installed under WHPX**:
  - With `-accel whpx,kernel-irqchip=on`, the plain firmware and two vCPUs, the unattended install reached the lock screen in 11 minutes, with its first restart at 7 minutes against 42 under TCG.
  - The guest ignored the ACPI power button, so the run was stopped with QMP `quit`.
  - A-51 (TCG, eight vCPUs) was stopped as no longer needed, after 4 h 30 min in the second phase.
  - `lab/README.md` describes the Windows settings for WHPX on this host.
  - README project state, TODO and the PROCESS ledger are updated. W2 is done, and W3/W4 come next.

- **A-57 result; A-58 preregistered**:
  - With the Hyper-V local APIC (`-accel whpx,kernel-irqchip=on`), Windows Setup shows with two vCPUs under WHPX in 30 s (A-57a). It is the first of eleven two-vCPU runs to do so.
  - Three and four vCPUs with QEMU's APIC stall like two.
  - Register probes of a stalled run show both vCPUs running in the Windows kernel, and neither halted.
  - A-58 installs Windows under WHPX with the Hyper-V APIC and two vCPUs.

- **A-56 result; A-57 preregistered**:
  - Under WHPX, Debian boots to its login prompt with two vCPUs, both with QEMU's APIC and with the Hyper-V APIC. The two-vCPU stall is therefore not independent of the guest.
  - The four Windows runs did not boot the DVD, because the single key missed the prompt, so they are inconclusive.
  - A-57 repeats them with repeated keys (`lab_boot.py --key-times`).

- **WHPX review; A-55 refuted; A-56 preregistered**:
  - QEMU 11.1 treats this Windows 10 host (build 19044) as a legacy WHPX host, which every WHPX run's warning showed. So all two-vCPU Windows runs used QEMU's userspace APIC and no Hyper-V enlightenments.
  - A-45 and A-52d did not apply the factors they named: `kernel-irqchip` is an accelerator property, and `hv-*` flags are KVM-only.
  - Debian was never run with two vCPUs under WHPX.
  - [S-0018](sources/S-0018.md) records the QEMU source and the public reports (QEMU #3178, #1137, VirtualBox #799).
  - A-56 tests the Hyper-V APIC (`-accel whpx,kernel-irqchip=on`), three and four vCPUs, Debian with two vCPUs and register probes, in parallel.
  - `lab_boot.py` gains `--accel-opts` and `--probe-registers-from`, and `lab_install.py` gains `--accel-opts`.

- **A-54 result; A-55 preregistered**: under WHPX, two vCPUs as `cores=2` still stall, but `cores=1,threads=2` passes the boot manager and starts WinPE (a blank `winpeshl.exe` console for 270 s). A-55 gives that topology 900 s to reach Setup.

- **A-53 result; A-54 preregistered**: with one processor under WHPX, Setup refuses ("the processor needs to have two or more cores"). A-54 tests two processors in other topologies (`sockets=1,cores=2` and `cores=1,threads=2`) against the WHPX stall.

- **A-52 result; A-53 preregistered**: under WHPX the Windows stall comes with two virtual processors. With `-smp 1` Windows Setup shows in 30 s (A-52a). HPET off and Hyper-V enlightenments do not remove the stall (A-52c, A-52d); the `pc` machine did not boot the DVD (A-52b, inconclusive). A-53 repeats the unattended install under WHPX with one processor (`lab_install.py --plain-firmware`).

- **A-52 preregistered**: four parallel single-change WHPX variants for the Windows stall (`-smp 1`, machine `pc`, HPET off, Hyper-V enlightenments). It also records a correction: A-43 to A-47 already used the plain non-SMM firmware, so that was not an untried factor.

- **A-49 result; A-50 invalid; A-51 preregistered**:
  - The native TCG install passed Setup's first phase without a product-key or hardware-check page, so the `LabConfig` commands in `RunSynchronous` worked. It reached the first restart at about 42 minutes. The owner stopped it in the second phase to get more cores.
  - A-50 (eight processors) did not boot from the DVD, because the single key missed the prompt. It is invalid.
  - A-51 sends `ret` nine times in the first ten seconds (`--key-times`).

- **A-50 preregistered**: the native Windows install with eight virtual processors (`--smp 8`) and below-normal host priority. A-49, with two, used only 1.5 of the 16 logical processors, and the stick was nearly idle (0.5 MB/s). The speed prediction is that the second phase starts at least 30% sooner than the 42 minutes of A-49.

- **Interface mockups** (design, not evidence): `docs/ui/mockups.html` shows eleven screens of a possible RELIVE maintenance application, from a boot splash to the refusal for an unknown board revision. Fictional board and versions. Each screen says who acts and what is undecided.

- **A-47, A-48; A-49 preregistered**:
  - Under WHPX the Windows screen stays frozen for the whole 30 minutes (A-47), so it is a stall.
  - Under native TCG, with the Secure Boot firmware and no TPM, Windows 11 Setup appears by 75 s (A-48).
  - Windows therefore goes on under native TCG. `scripts/lab_install.py` is the native install runner. A-49, the unattended install, is preregistered with its answer-file deviation (S-0017).

- **Windows priority**: A-47 (the WHPX configuration for 30 minutes) and A-48 (native TCG with the A-29 configuration) are preregistered.

- **A-46 (virtio-vga)**: refuted. The Windows Setup screen under WHPX was not reached in A-43 to A-46: the boot manager starts, and the screen stays frozen. The track is stopped, and the owner decides. Debian under WHPX works (A-39 to A-41).

- **A-45 (`kernel-irqchip=off`)**: refuted; the same frozen frame. A-46 (virtio-vga) is preregistered. If it fails too, the owner is asked.

- **A-44 (`-cpu host`)**: refuted; the same frozen boot-manager frame. A-45 changes only the interrupt controller, and A-46 would try the display device. After those, the owner decides.

- **A-43 (Windows Setup screen, key at 2 s)**: refuted. The key reached the prompt, so the DVD boot started, but the screen then stayed on the boot manager's logo for the whole window, with the guest running. A-44 changes only the CPU model to `host`.

- **N2.b, native baselines (A-39 to A-42)**:
  - Debian boots to its login prompt within 15 s under WHPX, two of two (A-39, A-40), against about 45 s under TCG. It also does so after the RELIVE inventory runs first (A-41). The base disk is unchanged in all three.
  - QEMU 11.1 reports SMBIOS 2.8 in a 2.1 entry point and `pc-q35-11.1`.
  - A-42 (Windows Setup screen) ended in the UEFI shell, because the DVD boot timed out. This fits the named risk that the single `ret` missed the "press any key" prompt, and the run is inconclusive. A-43 changes only the key time (2 s).

- **N2, native answer media; S-0017**:
  - `scripts/iso9660.py` is a standard-library ISO 9660 + Joliet writer and reader. `scripts/make_answer_media.py` replaces `make_answer_media.sh` and `xorriso`, with the same template, password rule and volume label. Windows itself mounted a test image: label `RELIVE_ANSWER`, file system CDFS, content intact.
  - `--skip-hardware-check` adds two `RunSynchronous` commands in `windowsPE` that set `BypassTPMCheck` and `BypassSecureBootCheck`. This is for the native lab, which has no TPM and cannot run the Secure Boot firmware (D-0006 item 6).
  - [S-0017](sources/S-0017.md): no Microsoft page documents these values, and Microsoft's support statement for ineligible hardware. `RunSynchronous` itself is documented, but accepting a `reg add` command line in `Path` is not stated, so the form is untested.

- **N2, the native runner and the baseline preregistration**:
  - `scripts/lab_boot.py` is a cross-platform port of `boot_disk.sh` driven by the lab profile. It refuses to run inside WSL.
  - `qmp_observe.py` gained `--tcp`, a wall-clock field in every record and the QMP `screendump`.
  - **Environment check** (I-0002). The disks and firmware files were copied byte-identical to the lab volume. Under WHPX, Ubuntu OVMF without Secure Boot reaches the UEFI shell in 10 s. The SMM (Secure Boot) build is refused ("System Management Mode not supported by this hypervisor"), and QEMU 11.1 has no TPM device.
  - A-39 to A-42 are preregistered: two Debian boots, Debian after the inventory, and the Windows Setup screen.

- **N1.b**: the `RELIVE-LAB` partition (NTFS, 200 GiB) was created on the lab USB disk after the owner's UAC confirmation. Partitions 1 and 2 are unchanged, and the stick's 10 files are intact before and after, so the I-0004 prediction is supported. The lab volume holds `images`, `runs` and `media`.

- **N1, the lab profile**:
  - `lab/lab.json` (`relive-lab/1`) describes the lab USB disk and, per host, the QEMU binary, accelerators and directories.
  - `scripts/lab.py` validates the profile and checks the host. Its probe found WHPX usable.
  - `scripts/lab_media.ps1` adds the `RELIVE-LAB` partition. It is guarded by the profile, never clears or changes an existing partition, and checks the stick files before and after.
  - The check-only run passed: 10 of 10 stick files are intact.
  - I-0004 H2 amendment 2 records the plan and prediction before the partition is created.

- **W2, A-36 result; D-0006, the native lab**:
  - **A-36.** With `WillShowUI` `Never` and no key, Setup did not show the product-key page. It partitioned the disk, which passed 1 GiB at 328 s, and reached its first reboot at 51 minutes. A36-P1 is supported.
  - **The stop.** The owner stopped the run at 69 minutes, in Setup's second phase, because TCG under WSL is too slow. A36-P2 is inconclusive.
  - **D-0006.** It replaces D-0003 item 1: VMs run under the host's QEMU 11.1 with WHPX, which a probe showed to be usable without elevation, and no longer inside WSL. VM images go on a new `RELIVE-LAB` NTFS partition on the lab USB disk, with the I-0004 stick partition untouched. The lab is configurable through `lab/lab.json`, and builds use the host's own toolchain.
  - New PROCESS track N.

- **W2, A-33 result and A-36 preregistration**: the unattended install reached Windows Setup's product-key page 2 minutes in and waited there. The stall rule applied after 60 minutes; WinPE ignored the ACPI power button, so QMP `quit` was used. Nothing was written to the disk. The answer file was found, since the language page was skipped.
  - Refuted; the cause is the answer file, so it does not count towards the D-0003 reversal.
  - S-0014 second reading: the full Microsoft pages for `ProductKey`, `Key`, `WillShowUI` and `EI.cfg`. The template now asks Setup to keep the product-key page hidden, still with no key.
  - A-36 is preregistered.
  - Measurement note: the observer's monotonic clock in WSL ran about 8% slow against the wall clock over this run.

- **L2, A-37 and A-38** (#44): a separate read-only FAT disk boots first (`bootindex`). Its UEFI Shell runs inventory 0.3.0 to the console and then starts the installed `\EFI\debian\grubx64.efi`. In both runs the full inventory block is in the serial log and the login prompt appears at about 45 s, as without the inventory; the base disk is unchanged. The design follows from EDK II's BDS, which ends `BootOrder` processing in its menu when a `Boot####` returns `EFI_SUCCESS`. VM observation.

- **I3, A-34 and A-35**: two RELIVE OVMF machines differing only in the fictional SMBIOS type 2 board version (1.0 and 1.1). Inventory 0.3.0 and Linux report the version exactly; the other 48 compared lines are identical; SMBIOS types 1 and 3 and the BIOS release pass through QEMU options. All three predictions supported. VM observation.

- **I1 and I2**: source records S-0015 (DMTF DSP0134 SMBIOS 3.10.0, types 0 to 3) and S-0016 (EDK II FMP and SMBIOS headers, standing in for UEFI 2.11 chapter 23, which answered HTTP 403).
  - `ReliveInventory` 0.3.0 reads SMBIOS through the EFI configuration table, bounded, and prints only whitelisted model-level strings of types 0 to 3; serial numbers, UUIDs, asset tags and SKU numbers are never read. FMP lines add the lowest supported version and the last-attempt fields.
  - New `scripts/build_inventory.sh`. Two builds give the same hash (`8b9f8668…`).
  - In I-0005 the remainder of T2-P1 is supported, and the regression against T2 is clean. VM observation.
  - I3 is preregistered as A-34 and A-35 in I-0002.
- **W1 and W2** (#38): source record S-0014 (Microsoft unattend reference); `windows/Autounattend.template.xml`, `scripts/make_answer_media.sh` and `scripts/install_windows.sh`. A-33 is preregistered and was started in a detached runner.

- **L1, A-31 and A-32** (#36, #37): new `scripts/boot_disk.sh` boots an installed VM disk through a fresh overlay and checks the base disk hash before and after. In both preregistered runs the installed Debian guest of A-19 boots offline through its own boot entry and shows the login prompt at about 45 s; the prompt frame is identical to A-19's. Two of two; the base disk is unchanged. VM observation.

- **Documentation pass** (#35):
  - README rewritten for the current state, with a project-state table, an index of records and IDs, a repository map and all test commands.
  - VERSIONS, TODO, OPEN_QUESTIONS, RESEARCH_PLAN, PROCESS, `uefi/README.md` and this changelog brought in line: newest first, with PR numbers. Two entries that were missing were added (H3, G2).
  - The letters of the RESEARCH_PLAN graph are separated from the PROCESS track IDs.
  - No evidence, prediction or record status changed.

- **I-0005 T2** (#34): the RELIVE OVMF image builds reproducibly (two clean builds, identical hashes). With the twin profile, the RELIVE inventory and Linux both see the PC's four ESRT entries and four read-only FMP instances, exactly as in the profile. Without a profile, or with a malformed one, nothing is installed. All five predictions were supported for the observed fields; the FMP descriptors' lowest and last-attempt fields are not printed by inventory 0.2.0 and remain unobserved. VM observation.

- **E3** (#33): RELIVE OVMF image.
  - `uefi/ReliveMachineDxe.c` reads the machine profile from QEMU fw_cfg and installs read-only FMP instances and the ESRT. It is fail-closed: without a profile, or with a malformed one, it installs nothing.
  - `scripts/build_relive_ovmf.sh` builds it into stock OvmfPkgX64 at edk2-stable202411, using generation steps the script checks.
  - `rehearse_usb.sh` gains the `relive` firmware variant, the fw_cfg profile and capture of the firmware debug port.
  - I-0005 T2 is preregistered before the first boot of the image.

- **I-0005 T1** (#32): in a QEMU VM started from the twin profile, Linux reads the PC's BIOS vendor, version and date and its board vendor, name and version exactly as Windows reported them on the PC (H3). Fields outside the profile keep QEMU's values. A control run without a profile is unchanged. All three predictions were supported. VM observation; ESRT and FMP come in T2 (E3).

- **E1, E2** (#31):
  - Machine profile format v1, with a validator and 8 unit tests (`scripts/machine_profile.py`, `scripts/test_machine_profile.py`).
  - Profiles are in `machines/`: the twin of the owner's PC (H3 values only) and a fictional pair that differs only in board version (for I3).
  - `rehearse_usb.sh` accepts a profile and passes its SMBIOS values to QEMU.
  - I-0005 opened, with T1 preregistered before any profile boot.

- **E** (#30): D-0005 accepted.
  - The owner asked for emulated machines and agreed that model-level hardware facts may be recorded; per-unit identifiers stay excluded.
  - Q-0007 opened (twin fidelity).
  - PROCESS gains track E (E1 to E4), ahead of L and W.
  - I-0004 now has the exact H3 values: Gigabyte Z690 GAMING X DDR4, AMI BIOS F31b of 2025-05-16, and the ESRT GUIDs and versions.
  - No code yet.

- **H2, stick written** (#28, #29): `prepare_usb.ps1` now formats the partition before assigning its drive letter. The stick was written on the owner's PC and verified against the staged hashes; an independent check found no mismatch. Nothing has booted from it yet.

- **H2** (#27): media for the physical read-only session under D-0004.
  - The scripts and boot files are in `scripts/stage_usb.sh`, `scripts/prepare_usb.ps1`, `scripts/make_newc_cpio.py`, `scripts/rehearse_usb.sh` and `uefi/usb/`.
  - The stick boots a UEFI Shell built at edk2-stable202411, which runs the RELIVE inventory (H4).
  - It then starts the verified Debian 13.8 netinst kernel. The installer's early command reads the ESRT, DMI class fields and four global variables, writes them only to the tagged USB stick and reboots (H5).
  - Rehearsed in QEMU/OVMF, including a negative test in which the same tagged disk is attached over SATA and nothing is written.
  - H4/H5 predictions P3 to P7 are preregistered in I-0004.
  - Plan rows H2.a and H5.a now use one partition and one boot.
  - Nothing has run on the physical PC yet.

- **H3** (#25, #26): Windows-side read-only snapshot of the owner's PC, preregistered in I-0004 and taken without a reboot. P1 was supported: exactly one of the four ESRT entries is system firmware (type 1), and the other three are device firmware (type 2). The exact values were added later, with the owner's consent (#30).

- **Plan for closing 0.2** (#24): PROCESS work graph v2.
  - D-0003 accepted: Windows installed in the existing WSL VM under TCG.
  - D-0004 accepted: physical read-only experiments on the owner's PC with a dedicated USB stick, with no firmware, setting, variable or internal-disk writes.
  - I-0003 stays reserved for 0.3; physical work goes to I-0004.

- **G2** (#22, #23): I-0002 records that this WSL environment has no hardware acceleration, so the VMs run under TCG, and lists the options for installing Windows. The ledger row G2 was updated to match.

- **A-29, A-30** (#18 to #21): A-29 and A-30 show the Windows 11 Setup language screen with `-cpu Haswell` in two of two VM runs (TCG); `-cpu max` showed none in A-25 to A-28. Mechanism not established; no installation or installed-Windows boot yet; the 0.2 gate remains open.

- **PROCESS, A-25 to A-28** (#7 to #17):
  - Added docs/PROCESS.md (roles, review checklist, depth-4 work graph, progress ledger).
  - Recorded Windows-installer probes A-25 to A-28 in I-0002. A-25, A-26 and A-28 were falsified. A-27, a register probe, was supported: the guest executes in ring 0 while the screen is black. One launch was aborted by a harness fault, with no observation.
  - Added a read-only register probe to the QMP harness.
  - Windows Setup is still not observed, the 0.2 gate remains open, A-04 is unrun and 0.3 is not started. Virtual-machine observations only; no physical firmware was touched.

### Before PR #7: initial draft and BIOS First

- Define offline-first, owner-controlled pre-boot maintenance hypothesis and limitations.
- Add lightweight research records adapted from research-boilerplate.
- Add architecture, threat model, roadmap, optional lifecycle concept and original SVG diagrams.
- Add a browser-only theoretical state machine and model test suite.
- Record partial read-only UEFI enumeration evidence in I-0002; full gate remains open.
- Establish BIOS First as the primary product direction (D-0002); add platform-specific hypothesis, research question, model and documentation. No physical write, benchmark, published release or adoption claim.
- Condense the visual README while preserving all existing figures; add four fictional GPU purchase/lifetime examples for the deferred Life profile. No change to implementation scope or evidence status.
