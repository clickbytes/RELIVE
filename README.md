# RELIVE

![RELIVE — Making hardware yours again](assets/relive-banner.svg)

**Resilient Electronics Lifecycle, Initialization & Versioning Ecosystem**

An open, offline-first research project for simpler BIOS/UEFI updates, hardware maintenance and long-term device independence.

> Your hardware. One maintenance path. A history you can read.

**Status (2026-12-06):** v0.1.0 research draft; stage 0.2 is open. The evidence so far:

- a browser model;
- read-only experiments in QEMU/OVMF, including an emulated twin of a real PC;
- one read-only snapshot of that PC, taken from Windows.

No firmware has been written, and no physical update, recovery or manufacturer adoption has been validated. [Project state](#project-state)

[Prototype](#try-it) · [Project state](#project-state) · [BIOS first](#bios-first) · [Architecture](#where-relive-lives) · [Second-hand hardware](#hardware-should-have-a-mileage-too) · [Roadmap](#roadmap) · [Records](#records-and-ids)

## BIOS first

Updating a motherboard should be as simple as opening its setup screen, finding the right BIOS and approving the update. RELIVE starts here, then expands to supported SSDs, GPUs and other components.

![Figure 4 — Conventional maintenance and the proposed RELIVE experience](assets/04-relive-before-after.svg)

![Figure 6 — Platform firmware first, independent recovery, then component expansion](assets/06-relive-bios-first.svg)

The first goal is safe, recoverable BIOS/UEFI maintenance for supported motherboards, not a universal updater. [BIOS update design](docs/BIOS_UPDATE.md) · [Interface mockups](docs/ui/README.md) (a design sketch, not evidence)

## Where RELIVE lives

![Figure 1 — Proposed UEFI placement and normal offline boot path](assets/01-relive-placement.svg)

An optional maintenance layer after essential platform initialization and before OS handoff. No new operating system, kernel driver or mandatory extra processor. Ordinary boot bypasses maintenance and never needs the internet.

![Figure 2 — Online and local package discovery, verification, approval and recovery](assets/02-relive-update-flow.svg)

Repositories supply packages, not control. RELIVE verifies exact hardware compatibility and authorized firmware, asks the owner, and delegates to a supported update engine. Unknown compatibility or recovery means no write.

[Architecture](docs/ARCHITECTURE.md) · [Security](docs/SECURITY.md)

## Better hardware. Your choice.

![Figure 5 — Conventional and optional RELIVE-enabled motherboards](assets/05-relive-optional-hardware.svg)

Manufacturers could sell conventional and RELIVE-enabled hardware side by side. A possible small premium pays for additional engineering, recovery and support — never for permission to use the device. Actual costs and demand are unknown.

## Hardware should have a mileage, too.

When buying a used car, you can check its mileage. When buying a used GPU, its operating history is often unknown.

![Figure 7 — Four illustrative new and used GPU listings with and without RELIVE](assets/07-relive-market-comparison.svg)

An optional RELIVE Life profile could provide local operating hours, workload and temperature exposure, and maintenance history. The data stays with the device, not a cloud account or previous owner.

![Figure 9 — Two equally priced used GPUs with different illustrative operating histories](assets/09-relive-used-gpu-comparison.svg)

<details>
<summary>Explore the proposed lifetime report and device lifecycle</summary>

![Figure 8 — Example device lifetime report with odometer and exposure distributions](assets/08-relive-hardware-odometer.svg)

![Figure 10 — Device history through production, ownership, maintenance and resale](assets/10-relive-device-lifecycle.svg)

</details>

All prices, devices and counters above are fictional. Exposure is not proof of damage, mining or remaining lifespan. Reports need defined measurement coverage, provenance and integrity checks. No resale restrictions. [Lifecycle design](docs/LIFECYCLE.md)

## Principles

**Offline first · Open source · Owner controlled · Safe updates · Right to repair · Voluntary adoption**

No mandatory account, activation, subscription, telemetry or vendor availability. New conforming hardware should eventually provide locally available baseline operational support, through firmware, documented class interfaces or appropriate factory-resident drivers. Compatible host support is still required. Existing devices retain their normal operation.

## Roadmap

![Figure 3 — BIOS-first evidence-gated roadmap and later optional profiles](assets/03-relive-roadmap.svg)

Build on UEFI/FMP/ESRT and compare with fwupd/LVFS; reuse standards before inventing new protocols. Expand only after reproducible evidence. Version labels are planning stages, not released versions or dates.

[Version gates](VERSIONS.md) · [2027–2031 research plan](docs/ROADMAP_2027_2031.md) · [Prior art](sources/README.md)

## Try it

Clone the repository, open [prototype/index.html](prototype/index.html) locally and simulate BIOS discovery, approval, restart and independent recovery — including failure. No hardware, firmware, network or cryptography is accessed.

```sh
git clone https://github.com/clickbytes/RELIVE.git
cd RELIVE
node --test prototype/model.test.js                      # model tests
python -m unittest discover -s scripts -p "test_*.py"    # machine profile validator tests
python scripts/check_local_links.py                      # local links in Markdown and HTML
```

The QEMU/OVMF experiments A-01 to A-38 ran in WSL with QEMU, OVMF and EDK II. From [D-0006](decisions/D-0006.md) on, VMs run under the host's own QEMU with hardware acceleration (WHPX on Windows, KVM on Linux), described by the [lab profile](lab/README.md). Their exact commands and hashes are in the iteration records. [Machine profiles](machines/README.md) explains how to start an emulated machine.

[Prototype notes](prototype/README.md) · [Demo publication](docs/DEMO_PUBLICATION.md)

## Project state

Updated 2026-12-07 (`main` after PR #85). Each piece of evidence is labelled as one of:

- **model**: the JavaScript simulation;
- **VM**: an observation in QEMU/OVMF;
- **spec**: a reading of a specification;
- **physical**: something read on the owner's PC.

A VM observation is never treated as hardware evidence.

| Area | Works | Open |
|---|---|---|
| Model ([I-0001](iterations/I-0001.md)) | Browser prototype of BIOS discovery, approval, restart, POST confirmation and independent recovery, including failures; 22/22 model tests | Abstract only: no real flash, trust, power loss or hardware I/O |
| Read-only UEFI inventory ([I-0002](iterations/I-0002.md)), VM | `ReliveInventory` 0.3.0 lists PCI identity, whitelisted SMBIOS types 0 to 3, FMP (with lowest and last-attempt fields) and ESRT, and its builds are reproducible. Fictional PCI-linked FMP/ESRT fixtures work, malformed data stays bounded, and a fresh boot shows nothing left behind (A-01 to A-10). Two machines differing only in the fictional board version are told apart exactly, with nothing else changed (A-34, A-35) | A-04 itself, a PCI revision change, is unrun. No malformed-SMBIOS fixture |
| Ordinary offline boot (the 0.2 gate), VM | Debian 13.8 installed (A-19). It boots offline to the login prompt two of two times (A-31, A-32), and two of two times after the RELIVE inventory in the same boot (A-37, A-38). On the native lab under WHPX it boots in about 15 s (A-39 to A-41), also with two vCPUs (A-56). Windows 11 installs unattended under WHPX with the Hyper-V APIC and two vCPUs, from the DVD to the lock screen in 11 minutes, without a key or a product-key page (A-58). With one vCPU the installed disk signs in and reaches the desktop at about 180 s, and shuts down cleanly on the ACPI power button (A-64, A-65) | Ordinary Windows boots of the settled base v2 (W3) and a boot after the RELIVE inventory (W4). With two vCPUs the guest's servicing reset faulted in WHPX (exit code 4) in two of four boots of the A-58 base (A-59, A-62), and with one vCPU in none of seven (A-63 to A-65). The cause is not found |
| Physical read-only ([I-0004](iterations/I-0004.md), [D-0004](decisions/D-0004.md)), physical | Windows-side snapshot of the owner's PC: Gigabyte Z690 GAMING X DDR4, AMI BIOS F31b, four ESRT entries (H3). Boot stick built, rehearsed in QEMU, written, and amended to inventory 0.3.0 before the session (H2) | UEFI-shell and Linux views (H4, H5) wait for one reboot by the owner. A source reading found a risk to P7: a menu may appear after the shell returns |
| Emulated machines ([I-0005](iterations/I-0005.md), [D-0005](decisions/D-0005.md)), VM | Machine profile format v1 with a validator. A twin of the owner's PC whose SMBIOS (T1), ESRT and FMP, including the lowest and last-attempt fields (T2), match the recorded Windows view. The RELIVE OVMF image builds reproducibly and installs nothing without a valid profile | Comparison with the physical H4/H5 views, preregistered (E4, T3). SMBIOS version 3.0 against 3.6 on the PC; types 1 and 3. Windows' view of the twin |
| BIOS update, stage 0.3 | – | Not started. No write experiment, even virtual, before 0.2 closes |

Next steps, in order:

1. The 0.2 gate review: I4 part 2 (the Windows path) and the C1 checklist. W4 is done: Windows boots after the RELIVE inventory (A-80). W3 is done: six of six ordinary boots of base v2 (A-66), one vCPU works, and two vCPUs work with cold restarts (A-67 to A-77).
2. The physical H4/H5 run when the owner reboots, then the twin comparison (E4).
3. The identity, update and recovery review (I4) and the 0.2 gate (C1, C2). The host-native EDK II build (N3) is still open.

The full work graph is in [PROCESS](docs/PROCESS.md), and research decisions are in [RESEARCH_PLAN](docs/RESEARCH_PLAN.md). GPU lifetime counters and factory drivers are future work.

## Research & contribute

| Area | Read more |
| --- | --- |
| Hypothesis and BIOS-first decision | [HYPOTHESIS](HYPOTHESIS.md) · [D-0002](decisions/D-0002.md) |
| Research questions and work | [OPEN_QUESTIONS](OPEN_QUESTIONS.md) · [TODO](TODO.md) · [Changelog](CHANGELOG.md) |
| Plan, roles and review | [PROCESS](docs/PROCESS.md) (work graph, git flow, progress ledger) · [RESEARCH_PLAN](docs/RESEARCH_PLAN.md) · [Version gates](VERSIONS.md) |
| Experiment design and results | [Scenarios](docs/EMULATED_ALPHA_SCENARIOS.md) · [Execution record](docs/EMULATED_ALPHA_RUNS.md) · [I-0002](iterations/I-0002.md) · [I-0004](iterations/I-0004.md) · [I-0005](iterations/I-0005.md) |
| Emulated machines | [Machine profiles](machines/README.md) · [UEFI code](uefi/README.md) |
| Contribution and visual guidelines | [AGENTS](AGENTS.md) · [Design guidelines](docs/DESIGN_GUIDELINES.md) |

Firmware developers, hardware engineers, repair specialists and researchers are welcome. Finish the open read-only gate and investigate [Q-0006](questions/Q-0006.md) before any write experiment. Record evidence, failures and limitations.

## Records and IDs

Every claim, question, decision and iteration has a stable ID and is never deleted. A refuted or superseded record stays, with its evidence appended. [IDS.txt](IDS.txt) lists the IDs in the order they were allocated, and [templates/](templates/) holds the record formats.

| ID | Title | Status |
| --- | --- | --- |
| [C-0001](claims/C-0001.md) | Pre-boot coordination may update a supported subset without kernel changes | open |
| [C-0002](claims/C-0002.md) | Normal boot must be independent of external services | assumed |
| [C-0003](claims/C-0003.md) | Common device interfaces may reduce per-vendor OS drivers | open |
| [C-0004](claims/C-0004.md) | A recoverable pre-boot motherboard BIOS update path is feasible | open |
| [Q-0001](questions/Q-0001.md) | Which consumer components expose pre-boot updates? | open |
| [Q-0002](questions/Q-0002.md) | What recovery and trust profile is sufficient? | open |
| [Q-0003](questions/Q-0003.md) | Can factory baseline support be OS-independent? | open, deferred |
| [Q-0004](questions/Q-0004.md) | Can repository trust survive vendor exit? | open, deferred |
| [Q-0005](questions/Q-0005.md) | Which lifecycle counters are reliable and private? | open, deferred |
| [Q-0006](questions/Q-0006.md) | Can a motherboard safely update its own BIOS/UEFI before OS boot? | open; primary product question |
| [Q-0007](questions/Q-0007.md) | How faithfully can an emulated machine reproduce a real PC's pre-boot identity? | open |
| [D-0001](decisions/D-0001.md) | Start with optional offline-first UEFI maintenance | accepted |
| [D-0002](decisions/D-0002.md) | BIOS First: platform firmware before peripheral expansion | accepted |
| [D-0003](decisions/D-0003.md) | Route to installed-Windows evidence for the 0.2 gate | accepted |
| [D-0004](decisions/D-0004.md) | Physical read-only experiments on the owner's PC with a dedicated USB stick | accepted |
| [D-0005](decisions/D-0005.md) | Emulated machines: QEMU/OVMF machine profiles, including a twin of the owner's PC | accepted |
| [D-0006](decisions/D-0006.md) | Lab environment: host-native QEMU with hardware acceleration, VM images on the lab USB disk, host-native builds | accepted |
| [D-0007](decisions/D-0007.md) | Two-vCPU Windows under WHPX: cold restarts instead of warm resets; no patched QEMU | accepted |
| [I-0001](iterations/I-0001.md) | Model the minimal maintenance state machine (Q-0001) | open |
| [I-0002](iterations/I-0002.md) | Read-only UEFI inventory in controlled OVMF configurations (Q-0001) | in progress |
| I-0003 | Reserved for the virtual BIOS-first 0.3 iteration (Q-0002, Q-0006) | not opened |
| [I-0004](iterations/I-0004.md) | Physical read-only views of the owner's PC: Windows, UEFI shell and Debian (Q-0001) | in progress |
| [I-0005](iterations/I-0005.md) | Twin fidelity: the emulated twin of the owner's PC against the physical views (Q-0007) | in progress |

Other numbering schemes:

- `S-0001`…: sources, in [sources/README.md](sources/README.md).
- `A-01`… and `B-01`…: alpha experiment cases, in [EMULATED_ALPHA_SCENARIOS](docs/EMULATED_ALPHA_SCENARIOS.md). The A cases are the read-only 0.2 runs recorded in I-0002, and the B cases are the planned 0.3 update and failure cases.
- Plan nodes such as `H2`, `E3` and `W1`: tracks and tasks of the work graph in [PROCESS](docs/PROCESS.md). They also name branches, commit scopes and PR titles.
- Predictions are numbered inside their iteration, for example `P3` in I-0004 or `T2-P1` in I-0005.

## Repository map

| Path | Contents |
| --- | --- |
| [`claims/`](claims/), [`questions/`](questions/), [`decisions/`](decisions/), [`iterations/`](iterations/) | Research records; raw logs for the iterations are in `iterations/logs/` |
| [`docs/`](docs/) | Design, process, plan, scenarios and execution record |
| [`prototype/`](prototype/) | Browser model and its tests (offline) |
| [`uefi/`](uefi/) | EDK II code: the read-only inventory, FMP/ESRT fixtures, the RELIVE machine driver and the files for the boot stick |
| [`machines/`](machines/) | Machine profiles for emulated machines, with their format |
| [`scripts/`](scripts/) | Profile validator, OVMF build, stick staging and rehearsal, QMP observer, link checker |
| [`sources/`](sources/) | Prior-art and specification reading queue |
| [`assets/`](assets/) | Original SVG figures |

Research workflow adapted from [clickbytes/research-boilerplate](https://github.com/clickbytes/research-boilerplate). Code and original graphics: MIT; research documentation: CC BY 4.0. Third-party firmware is not included or relicensed. [Licenses](LICENSES/).
