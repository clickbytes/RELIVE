# RELIVE

![RELIVE — Making hardware yours again](assets/relive-banner.svg)

**Resilient Electronics Lifecycle, Initialization & Versioning Ecosystem**

An open, offline-first research project for simpler BIOS/UEFI updates, hardware maintenance and long-term device independence.

> Your hardware. One maintenance path. A history you can read.

**Status:** v0.1.0 research draft. Browser simulation and read-only QEMU/OVMF experiments include Debian offline login and synthetic FMP/ESRT fixtures; Windows ordinary boot and the 0.2 gate remain open. No physical firmware update, recovery or manufacturer adoption is validated.

[Prototype](#try-it) · [BIOS first](#bios-first) · [Architecture](#where-relive-lives) · [Second-hand hardware](#hardware-should-have-a-mileage-too) · [Roadmap](#roadmap)

## BIOS first

Updating a motherboard should be as simple as opening its setup screen, finding the right BIOS and approving the update. RELIVE starts here, then expands to supported SSDs, GPUs and other components.

![Figure 4 — Conventional maintenance and the proposed RELIVE experience](assets/04-relive-before-after.svg)

![Figure 6 — Platform firmware first, independent recovery, then component expansion](assets/06-relive-bios-first.svg)

The first goal is safe, recoverable BIOS/UEFI maintenance for supported motherboards, not a universal updater. [BIOS update design](docs/BIOS_UPDATE.md)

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
node --test prototype/model.test.js
```

**Research evidence:** read-only QEMU/OVMF evidence through A-24 is recorded in [I-0002](iterations/I-0002.md) and [the execution record](docs/EMULATED_ALPHA_RUNS.md). Debian offline login was observed; Windows ordinary boot remains unverified, so stage 0.2 is open. See the [active research plan](docs/RESEARCH_PLAN.md). No physical BIOS writes or hardware recovery are validated. GPU lifetime counters and factory drivers are future work.

[Prototype notes](prototype/README.md) · [Demo publication](docs/DEMO_PUBLICATION.md)

## Research & contribute

| Area | Read more |
| --- | --- |
| Hypothesis and BIOS-first decision | [HYPOTHESIS](HYPOTHESIS.md) · [D-0002](decisions/D-0002.md) |
| Research questions and work | [OPEN_QUESTIONS](OPEN_QUESTIONS.md) · [TODO](TODO.md) |
| Experiment design and results | [Scenarios](docs/EMULATED_ALPHA_SCENARIOS.md) · [Execution record](docs/EMULATED_ALPHA_RUNS.md) · [I-0001](iterations/I-0001.md) |
| Contribution and visual guidelines | [AGENTS](AGENTS.md) · [Design guidelines](docs/DESIGN_GUIDELINES.md) |

Firmware developers, hardware engineers, repair specialists and researchers are welcome. Finish the open read-only gate and investigate [Q-0006](questions/Q-0006.md) before any write experiment. Record evidence, failures and limitations.

Research workflow adapted from [clickbytes/research-boilerplate](https://github.com/clickbytes/research-boilerplate). Code and original graphics: MIT; research documentation: CC BY 4.0. Third-party firmware is not included or relicensed. [Licenses](LICENSES/).
