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

**Status (2026-12-07):** 0.2 is ready for acceptance: items 1 to 12 of its exit criterion are met on recorded evidence, and the second review (C1 item 13) and any tag are the owner's. It is not closed or released. 0.3 has not begun.

- **VM observations** ([I-0002](iterations/I-0002.md), checklist in its C1 section):
  - synthetic PCI-linked FMP/ESRT enumeration (A-10);
  - installed Debian 13.8 boots offline, two of two, and after the RELIVE inventory in the same boot (A-31, A-32, A-37, A-38, A-41);
  - installed Windows 11 boots offline, six of six (A-66), and after the RELIVE inventory, two of two (A-80);
  - the identity, update and recovery review (I4 parts 1 and 2).
- **Known limits:** two vCPUs under WHPX need cold restarts ([D-0007](decisions/D-0007.md)); A-04 is unrun.
- **Owner's PC** ([I-0004](iterations/I-0004.md)): a Windows-side read-only snapshot was recorded. The UEFI-shell and Linux views are prepared but not yet run.
- **Emulated twin of that PC** ([I-0005](iterations/I-0005.md)): its SMBIOS, ESRT and FMP match the recorded Windows view in the VM. This is a VM observation, not hardware evidence.

No physical BIOS or device write has been validated. Follow [the research plan](docs/RESEARCH_PLAN.md), [the work graph](docs/PROCESS.md) and [the execution record](docs/EMULATED_ALPHA_RUNS.md).
