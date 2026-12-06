# Roadmap (proposed, not released)

Version numbers are planning labels, not dates or commitments. Research draft 0.1.0 is not a tagged release. [D-0002](decisions/D-0002.md) establishes BIOS First; existing research records remain valid within their original limits.

| Stage | Deliverable | Exit gate |
|---|---|---|
| 0.1 | Theoretical model, including distinct platform update/restart/recovery | Offline boot, mismatch rejection, modeled no-POST and interruption/recovery tests |
| 0.2 | Read-only UEFI app in OVMF/QEMU; prioritize platform firmware identity | Close the ordinary offline boot gate for installed Debian and Windows; review platform identity, FMP/ESRT, supported-update and recovery evidence |
| 0.3 | Local update of one emulated platform BIOS/UEFI | Authenticated local package, target validation, staged update across reset, fault injection and independent recovery, on disposable VM images only |
| 0.4 | Optional online BIOS package discovery | Bounded network operations, offline parity, trusted local import, no normal boot dependency |
| 1.0 | Minimal consumer platform firmware maintenance profile | Two independent supported platform implementations, measured recovery, unchanged Linux/Windows boot, no unsupported raw writes |
| 1.x | Extend to supported NVMe, GPU, NIC and other components; optional identity/diagnostics | Device-specific evidence, version negotiation and legacy interoperability |
| 2.x+ | Factory baseline driver profile; selected class interfaces | Demonstrated cross-OS operation and measured performance |
| Later | Lifecycle and other electronics profiles | Privacy, counter integrity, cost and repair evaluation |

Core, Update, Recovery, Driver, Class, Life and repository software may evolve independently. Every version must preserve normal offline operation. New optional features cannot force a device or host to implement unrelated profiles. Negotiate common supported capabilities and reject unsupported updates, not ordinary operation.

**Status (2026-12-06):** I-0002 records read-only QEMU/OVMF evidence through A-23. Debian offline login and synthetic PCI-linked FMP/ESRT enumeration were observed. Windows ordinary boot remains unverified; 0.2 is open and 0.3 has not begun. No physical BIOS or device write has been validated. Follow [the research plan](docs/RESEARCH_PLAN.md) and [execution record](docs/EMULATED_ALPHA_RUNS.md).
