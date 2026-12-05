# Roadmap (proposed, not released)

Version numbers here are planning labels, not dates or commitments. Research draft 0.1.0 is not a tagged release.

| Stage | Deliverable | Exit gate |
|---|---|---|
| 0.1 | Theoretical model, diagrams, reproducible simulation | Offline boot, mismatch rejection, interruption/rollback model tests |
| 0.2 | Read-only UEFI app in OVMF/QEMU | Enumerate devices and expose supported firmware resource info |
| 0.3 | Local update of one emulated device | Real verification, safe staged update and fault injection |
| 0.4 | Optional repository discovery | Bounded network operations, offline parity, trusted package import |
| 1.0 | Minimal consumer pre-boot update profile | Two independent supported device implementations, measured recovery, unchanged Linux/Windows boot |
| 1.x | Optional identity/recovery/diagnostic profiles | Version and capability negotiation, legacy interoperability |
| 2.x+ | Factory baseline driver profile; selected class interfaces | Demonstrated cross-OS operation and measured performance |
| Later | Lifecycle and other electronics profiles | Privacy, counter integrity, cost and repair evaluation |

Core, Update, Recovery, Driver, Class, Life and repository software may evolve independently. Every version must preserve normal offline operation. New optional features cannot force a device or host to implement unrelated profiles. Negotiate common supported capabilities and reject unsupported updates, not ordinary operation.
