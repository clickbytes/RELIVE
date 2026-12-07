# Hypothetical paths and emulated alpha scenarios

**Status:** design and predictions, 2026-12-05. No scenario below has been run in QEMU/OVMF. The existing JavaScript model covers only abstract transitions. This document elaborates [Q-0001](../questions/Q-0001.md), [C-0001](../claims/C-0001.md) and the proposed [version stages](../VERSIONS.md). It does not change their evidence status.

## Common system model

The host has conventional UEFI firmware and a normal OS boot entry. A RELIVE maintenance application is an optional UEFI image. It reads device identity and supported update resources, labels unknown capabilities, and returns to the ordinary boot manager. Later versions may use a local service OS for device adapters and package management. A public repository helps discover and distribute packages. A package is eligible only after local compatibility and authorization checks. Existing OS drivers continue operating the device after boot.

In the alpha, a **virtual device** means a fixture controlled by the test environment. Its model and revision are fictional. The fixture may expose no update resource, a readable FMP-like resource, or, in a later experiment, an emulated recoverable update mechanism. A QEMU PCI device appearing in inventory does not imply that OVMF exposes FMP or ESRT for it. The fixture must deliberately provide those capabilities before a test can expect them.

## Possible development paths

| Path | Triggering observation | Engineering path | Limit or reversal condition |
|---|---|---|---|
| **A. UEFI hub first** | Read-only experiments show enough pre-boot resource visibility on selected devices. | Grow the UEFI reader into a small local maintenance coordinator. Use documented device adapters and later optional repository discovery. | If UEFI visibility or supported recovery is insufficient, keep the reader for inventory and move update coordination to a service OS. |
| **B. Service OS first** | A bootable local service environment exposes more of the selected devices' documented update interfaces. | Use one service image from removable media, with a thin UEFI entry point only where helpful. Reuse existing updater mechanisms where possible. | If service boot or driver availability fails on the target host, narrow the supported set or use an available pre-boot interface. |
| **C. Component-led standard** | A component maker supplies an on-device verifier and protected recovery path. | The host selects an authorized image and the component enforces final acceptance and activation. Standardize the shared inventory, update and recovery reports after testing independent implementations. | If protected recovery or authenticated updates cannot be demonstrated, do not claim the component conforms to the Update profile. |

These paths can coexist. A public repository and a motherboard hub do not require a single transport for every device. The longer-term common profile should describe observable capabilities and results while allowing documented class-specific transports.

## Alpha 0.2: read-only QEMU/OVMF inventory

**Single research question:** what device and firmware-resource information can the UEFI reader actually observe in controlled virtual configurations? This is one iteration of Q-0001. Record a prediction and falsifier before running it. Keep a versioned QEMU/OVMF image, command line, fixture definition, serial log and result for each case.

**Minimal build:** a small UEFI application that prints its own version, enumerates PCI identity and available FMP descriptors and ESRT entries, then returns to the normal boot option. It performs no firmware writes or network requests. A serial console makes results reproducible without relying on screenshots.

| ID | Virtual configuration and action | Predicted observable result | Falsifier or interpretation |
|---|---|---|---|
| A-01 | Baseline OVMF machine, network disconnected. Run inventory, then continue boot. | Inventory finishes and normal boot proceeds without a network request. | Boot waits for a remote service or the reader prevents handoff. |
| A-02 | Add a PCI fixture with no firmware-management resource. | PCI identity appears. Update status is **unmanaged** or **unknown**, never **current**. | Reader silently declares the device updated or offers a write. |
| A-03 | Add a separate, deliberately exposed readable FMP/ESRT fixture. | Reader reports the resource identity, version and supported flags; missing fields remain unknown. | Fixture publishes the resource but the reader cannot distinguish it from A-02. Investigate enumeration before claiming support. |
| A-04 | Change only the fictional device revision while retaining its broad class. | Report shows the new revision and records the exact identity available to the reader. | Reader silently substitutes a broad class or vendor/device ID for an unknown board revision. Package matching belongs to alpha 0.3. |
| A-05 | Remove the fixture after an inventory, then rerun from a fresh boot. | The old resource disappears from the current inventory. | Cached state is mistaken for current hardware. |
| A-06 | Reader encounters malformed or oversized descriptor data supplied by a controlled fixture. | It rejects or bounds the record and still permits normal boot. | Crash, unbounded allocation or automatic write. |

**Exit gate for 0.2:** complete A-01 through A-03 with recorded commands and logs. A-03 needs a fixture that actually exposes a readable update resource. If no such fixture is available, mark FMP/ESRT enumeration unverified and keep the gate open. Later cases test robustness and identity reporting. Record unsupported and unknown distinctly. A passing alpha 0.2 says nothing about write safety on a physical device.

Current execution records are in [I-0002](../iterations/I-0002.md) and [EMULATED_ALPHA_RUNS.md](EMULATED_ALPHA_RUNS.md). A-01 through A-03 logs show PCI enumeration and a separate software FMP protocol fixture. Later runs added the PCI-linked FMP/ESRT fixture (A-10) and the ordinary OS handoff after the inventory for installed Debian (A-37, A-38, A-41) and Windows (A-80). As of 2026-12-07 the 0.2 gate is ready for acceptance; see the C1 checklist in I-0002 and [VERSIONS](../VERSIONS.md).

## Alpha 0.3: one emulated update target

Start only after the read-only inventory is understood. Give the fixture an active image, an inactive candidate slot, protected selection metadata and an emulated recovery rule. Define which transitions survive a virtual reset. Use fictional packages with a real test signature and explicit target identity. Keep the test key isolated from any future production trust policy.

| ID | Stimulus | Predicted observable result | Failure that changes the design |
|---|---|---|---|
| B-01 | Import a matching signed package from local storage with network disconnected and owner approval. | Candidate validates and stages. Active image remains usable until activation. | Network needed, current image overwritten before confirmation, or no verifiable installed version. |
| B-02 | Package targets a different exact revision or component. | No mutation. Target mismatch and the observed identity appear in the log. | Any write begins. |
| B-02a | Exact board revision is unavailable even though PCI vendor and device IDs match. | No mutation. The report states that compatibility is unknown. | A broad PCI match is accepted as exact compatibility. |
| B-03 | Payload or authenticated metadata has an invalid signature or hash. | No mutation and an explicit verification error. | Parser or update path accepts the altered package. |
| B-04 | Simulated power loss during candidate transfer, then reboot. | Prior active image remains selected. Incomplete candidate is discarded or clearly recoverable. | Device cannot return to its prior working image. |
| B-05 | Simulated power loss while changing activation metadata. | Recovery rule selects an authorized complete image after restart. | Ambiguous or corrupt selection state prevents initialization. |
| B-06 | Candidate activates but fails the fixture self-test. | Documented recovery restores the prior authorized image, subject to the security floor. | A previously healthy fixture cannot initialize. |
| B-07 | Valid install while the OS updater has a pending update for the same resource. | One writer proceeds under a defined reconciliation rule; the other plan is invalidated. | Two update paths write based on stale state. |

**Exit gate for 0.3:** repeat B-01 through B-06 with identical fixture images and injected failure points. Report exact commands, recovery state after reset and any unsupported path. B-07 is required before testing coexistence with a real OS updater. No physical firmware write follows automatically from passing these virtual cases.

## Later optional repository and Life scenarios

Repository discovery is a separate capability. Simulate an unavailable server, compromised mirror, expired metadata, rotated publisher key and local package import. In each case ordinary boot completes. The package decision records target, signature and local trust policy rather than trusting a hosting domain. See [Q-0004](../questions/Q-0004.md).

The Life profile is a separate fixture with fictional counters, missing intervals and repair/reset events. Test whether a report exported from the component remains interpretable after moving it to another virtual host. Do not equate time under load with damage. See [Q-0005](../questions/Q-0005.md).

## Recording template for each future execution

Record scenario ID, question ID, prediction and falsifier written before execution, QEMU/OVMF and application versions, fixture image hash, exact launch command, environment, serial output, observed result, deviations, limits and next question. Keep failed cases in the record. Distinguish a software model assertion, a virtual-machine observation and a physical measurement.

## BIOS First follow-up (D-0002)

Existing scenario definitions and I-0002 predictions/results remain historical and must not be retroactively changed. Finish the open 0.2 gate, then create a new Q-0006 iteration with explicit platform identity, reset/activation and independent recovery fixtures before any write. The initial software FMP fixture is read-only and not proof of platform recovery. The proposed 0.3 target is disposable emulated platform firmware, not a peripheral. See [BIOS_UPDATE.md](BIOS_UPDATE.md).
