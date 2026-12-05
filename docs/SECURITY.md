# Safety and threat model

This is a design document, not a security certification.

| Threat / failure | Required design response |
|---|---|
| Internet / DNS / repository unavailable | No network on ordinary boot; local maintenance remains available |
| Incorrect board revision or missing identity | Reject write; report unknown |
| Compromised mirror | Authenticated manifests, signed payloads, local trust policy |
| Stale or revoked update key | Block unsafe new installs; do not make healthy installed hardware dependent on remote authorization |
| Power loss while writing | Verified recoverable update mechanism; A/B where appropriate; protected recovery metadata |
| New firmware fails self-test | Restore known-good slot or documented recovery path, subject to security floor |
| Coordinator corrupted | Platform-supported protected recovery; initial post-POST application cannot fix all no-POST failures |
| NIC / GPU / USB bootstrap cycle | Local baseline functionality and alternative maintenance/recovery routes |
| Malicious PCI device | IOMMU/appropriate pre-boot DMA protections, bounded parsing; no automatic execution of arbitrary device code |
| OS and pre-boot update conflict | Reconcile pending capsules and device state; one writer; prevent stale plans |
| Dependency cycle or partial multi-device update | Detect cycles, preflight dependencies, explicit intermediate safe states; no claim of global atomicity |
| Lifecycle privacy | Local aggregates, no application logs or owner identity, opt-in export; no resale restrictions |
| Physical counter tampering | Report confidence and gaps; cryptography is not proof of truthful sensors |

Owner-controlled does not mean unsigned updates are installed by default. Key rotation, local trust enrollment, offline recovery, secure downgrade policy, and long-term archival rights require separate threat analysis. The initial prototype models only selected update transitions and does not implement these security mechanisms.

Never test on production firmware or an irreplaceable device. Use QEMU/OVMF and simulated hardware first; real flashing requires an explicit separate decision, exact device documentation and verified recovery.
