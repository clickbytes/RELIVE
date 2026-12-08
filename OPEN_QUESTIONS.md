# Open questions

- [Q-0001](questions/Q-0001.md): Which real consumer devices expose usable pre-boot update interfaces?
- [Q-0002](questions/Q-0002.md): Which failure/recovery and trust mechanisms suffice without new hardware?
- [Q-0003](questions/Q-0003.md): Can factory-resident baseline support work across OS families without per-kernel binary drivers?
- [Q-0004](questions/Q-0004.md): Can federated repositories remain safe after vendor exit and key rotation?
- [Q-0005](questions/Q-0005.md): Which local lifecycle counters are useful and privacy-preserving?
- [Q-0006](questions/Q-0006.md): Can a motherboard update its own BIOS/UEFI through a recoverable, owner-controlled pre-boot path?
- [Q-0007](questions/Q-0007.md): How faithfully can an emulated machine reproduce a real PC's pre-boot identity? (D-0005; serves Q-0006 as its disposable platform)

Active iterations (2026-12-07):

- Q-0001: [I-0001](iterations/I-0001.md) (model), [I-0002](iterations/I-0002.md) (VM) and [I-0004](iterations/I-0004.md) (owner's PC, read-only).
- Q-0007: [I-0005](iterations/I-0005.md).
- Q-0002 and Q-0006: I-0003 is reserved for them and opens after the 0.2 gate.
- Q-0003, Q-0004 and Q-0005: no iteration; deferred.

The Q-0001/I-0002 read-only gate is ready for acceptance (C1 checklist in I-0002, 2026-12-07); close it first. Q-0006 is the primary product question and the next platform-specific investigation; do not start a write experiment before the read-only and safety gates are met. Q-0002 informs recovery; peripheral and runtime driver work is deferred.
