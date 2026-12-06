# RELIVE

![RELIVE — Making hardware yours again](assets/relive-banner.svg)

**Resilient Electronics Lifecycle, Initialization & Versioning Ecosystem**

An open, offline-first research project for hardware maintenance, firmware management and long-term device independence.

> What if a self-built computer could maintain supported components through a single interface — before any operating system starts?

**Status: v0.1.0 research draft / theoretical prototype.** No physical firmware has been flashed, hardware compatibility certified or manufacturer adoption demonstrated.

[Try the prototype](#try-the-theoretical-prototype) · [Architecture](docs/ARCHITECTURE.md) · [Roadmap](VERSIONS.md) · [Contribute](#contribute)

## The problem

Updating a PC assembled from different manufacturers often means identifying exact hardware revisions, locating separate utilities and handling incompatible update or recovery procedures. RELIVE explores a common owner-facing maintenance path that uses existing device mechanisms wherever possible.

![Figure 4 — Typical fragmented maintenance compared with the proposed single RELIVE maintenance path](assets/04-relive-before-after.svg)

The first practical goal is deliberately narrow: one recoverable, owner-approved pre-boot firmware update path for a **supported subset** of PC components. The long-term goal is hardware that remains useful independently of vendor servers, accounts and the availability of the internet.

## Where RELIVE lives

![Figure 1 — Proposed motherboard UEFI placement and normal offline boot bypass](assets/01-relive-placement.svg)

RELIVE is proposed as an optional maintenance application late in UEFI DXE/BDS, after essential platform initialization and before OS handoff. It is not a new operating system, a kernel driver or a mandatory extra processor. Ordinary boot bypasses maintenance and does not query the network; existing operational buses and OS drivers remain unchanged.

This is the initial placement candidate, not an installed motherboard feature. A post-POST application cannot repair every no-POST failure. See the [architecture and alternatives](docs/ARCHITECTURE.md) and [conditional research plan](docs/ROADMAP_2027_2031.md).

## How it works

![Figure 2 — Proposed repository, local import, verification, approval, activation and recovery flow](assets/02-relive-update-flow.svg)

RELIVE would discover devices locally, match exact hardware and firmware identities, verify authenticated metadata and publisher authorization, and obtain owner approval before any supported write. Updates may be imported from a local package or discovered through optional federated repositories. Unsupported devices remain unmanaged, not falsely reported as current.

Repositories distribute packages; they do not control the machine. Unknown compatibility, insufficient recovery support or an untrusted package must prevent a write, not ordinary offline use. Actual recovery depends on the device and platform. See the [security and failure model](docs/SECURITY.md).

## Design principles

| Principle | Requirement |
| --- | --- |
| Offline first | No network, account, activation, subscription or vendor availability required for ordinary operation. Local package import remains possible. |
| Open standard | Public specification, open reference implementations and repository software; third-party firmware may remain proprietary. |
| Owner controlled | No forced updates, remote lock or resale restriction. Local trust policy and explicit maintenance approval. |
| Safe by design | Exact target matching, authenticated packages and supported recovery; reject unsafe writes. |
| Factory ready | New conforming hardware should provide locally available baseline operational support, through firmware and a documented class interface or an appropriate embedded default driver. A compatible host implementation is still needed. |
| Evolutionary | Reuse existing standards, preserve legacy operation and independently version optional capabilities. |
| Repair and privacy | Local, optional condition reporting with no application logs or owner tracking; protect repair and resale freedom. |

## Try the theoretical prototype

Clone the repository and open [prototype/index.html](prototype/index.html) in a browser. No installation, backend, internet or hardware access is required.

```sh
git clone https://github.com/clickbytes/RELIVE.git
cd RELIVE
node --test prototype/model.test.js
```

Open `prototype/index.html` to simulate POST, local discovery, optional online/local package selection, exact revision checks, modeled trust checks, owner approval, staging, interrupted writes, rollback and OS handoff.

All devices and packages in the demo are fictional. Signature verification and power failure are abstract model inputs, not cryptographic or electrical implementations. See [prototype notes](prototype/README.md) and [optional demo publication](docs/DEMO_PUBLICATION.md).

## Current evidence

| Capability | State |
| --- | --- |
| Research documentation and HTML / JavaScript state machine | Present |
| Offline boot, rejection and rollback | Modeled; not hardware evidence |
| Read-only UEFI enumeration | Next experiment; not yet demonstrated here |
| Authenticated package verification and safe firmware writes | Proposed, not implemented in the theoretical model |
| Factory baseline drivers, class interfaces and lifetime counters | Future research |
| Physical compatibility, recovery measurements and manufacturer adoption | Unverified |

## Roadmap

![Figure 3 — Conditional version roadmap from 0.1 research draft through future optional profiles](assets/03-relive-roadmap.svg)

Version labels are planning stages, not released versions or calendar promises. Each stage must justify the next with reproducible evidence. Core, Update, Recovery, Driver, Class, Life and repository software may evolve independently. Every stage must preserve ordinary offline operation.

Read [version gates](VERSIONS.md) and the [conditional 2027–2031 roadmap](docs/ROADMAP_2027_2031.md).

## Building on existing standards

RELIVE is not intended to replace technologies that already solve parts of the problem.

| Existing technology | Candidate role |
| --- | --- |
| UEFI / FMP / ESRT | Pre-boot environment and firmware resource management where exposed |
| fwupd / LVFS | Existing firmware distribution and OS-based maintenance ecosystem; compare or integrate rather than duplicate |
| NVMe | Documented firmware and health interfaces for a candidate device class |
| MCTP / PLDM / SPDM | Later candidates for sideband management and attestation |
| USB HID / VirtIO | Precedents for class-based interfaces, not universal driver replacements |

See [prior art and reading queue](sources/README.md). Actual support, safe update paths and incremental value over existing tools must be measured.

## Documentation and research

| Topic | Document |
| --- | --- |
| Vision and falsifiable hypothesis | [HYPOTHESIS.md](HYPOTHESIS.md) |
| Architecture and minimal protocol | [ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| Security and failure model | [SECURITY.md](docs/SECURITY.md) |
| Roadmap and compatibility | [VERSIONS.md](VERSIONS.md) · [2027–2031](docs/ROADMAP_2027_2031.md) |
| Hypothetical and emulated scenarios | [EMULATED_ALPHA_SCENARIOS.md](docs/EMULATED_ALPHA_SCENARIOS.md) |
| Open research questions | [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) |
| Prior art | [sources/README.md](sources/README.md) |
| First recorded experiment | [I-0001](iterations/I-0001.md) |
| Research workflow | [AGENTS.md](AGENTS.md) |
| Visual conventions | [DESIGN_GUIDELINES.md](docs/DESIGN_GUIDELINES.md) |

## Contribute

Firmware developers, hardware engineers, kernel developers, repair specialists and researchers are welcome to challenge assumptions and investigate supported interfaces. Start with [open questions](OPEN_QUESTIONS.md) and [research instructions](AGENTS.md). Record reproducible commands, evidence, failures and limitations; do not treat simulations as hardware validation.

The immediate priority is read-only UEFI enumeration in QEMU/OVMF, not flashing a real device. The record layout is adapted from [clickbytes/research-boilerplate](https://github.com/clickbytes/research-boilerplate); this is a lightweight draft, not a full installation of its tooling.

## Licensing

Code and original graphics: MIT. Research documentation: CC BY 4.0. Third-party firmware is not included or relicensed. See [LICENSES](LICENSES/).
