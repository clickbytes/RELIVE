# BIOS First — platform firmware maintenance

Status: proposed design under [D-0002](../decisions/D-0002.md), not a validated flash mechanism. The first target is the motherboard's own BIOS/UEFI. Peripheral updates follow after platform validation.

## Owner experience

Enter UEFI maintenance, see exact board identity and installed firmware version, check an optional repository or import a local package, review compatibility and recovery, approve the update, restart and see the confirmed result. Normal boot needs no network and can bypass maintenance. Unknown or unsupported targets are read-only.

## Responsibility boundaries

| Layer | Responsibility |
|---|---|
| RELIVE coordinator | Inventory, discovery, authenticated package and policy checks, consent, status |
| Authorized platform update engine | Enforce image authorization and compatibility; stage and activate through supported OEM or UEFI mechanism |
| Persistent state | Record pending, activated, confirmed or failed status across resets; prevent conflicting writers |
| Independent recovery | Recover an authorized working image if activation fails or the new firmware cannot reach POST |
| OS | Existing drivers, runtime ownership and boot; no kernel changes required by the initial hypothesis |

Use FMP/capsules where exposed and documented vendor mechanisms where appropriate. Do not equate ESRT presence with a safe write path; do not bypass platform protections or implement generic SPI writes. A/B is a candidate only if the selector, startup path and recovery remain usable after interruption; an equivalent documented mechanism is acceptable.

## Logical workflow

1. Read platform identifiers, BIOS version, exact model/revision or documented compatibility identity, and supported recovery capability. Report unknown fields rather than guessing.
2. Select an authorized package from local storage or optional repository. Authenticate metadata, payload and publisher authorization; match platform identity, dependencies, minimum security version and downgrade policy.
3. Reconcile pending OS capsules, check power/maintenance constraints and recovery availability. Show settings or encryption recovery implications. Require explicit owner approval.
4. Delegate to the platform engine and persist status before activation. Reset as required; never assume a firmware write can be undone by changing an in-memory variable.
5. Verify the running firmware version and platform health after reset; confirm success only when evidence exists. If activation or POST fails, use the independent supported recovery path. If recovery is unavailable, report service required; do not claim normal boot.
6. Handoff through the normal boot manager. Preserve offline operation and existing OS interfaces.

## Failure boundaries

Incorrect revision, invalid or revoked authorization, missing bridge update, unavailable recovery, or pending incompatible operation must reject writes. Account for flash interruption, selector/metadata corruption, failed POST, failed self-test, settings/NVRAM migration, TPM/Secure Boot keys and possible disk encryption recovery. Preserve keys where supported; never silently clear them. If CPU/memory initialization cannot start, the optional UEFI application cannot fix it; only a separate supported recovery mechanism may help. Existing devices without that capability remain unmanaged/read-only.

## Experiment order

Finish [I-0002](../iterations/I-0002.md) with its original gate and evidence intact. [Q-0006](../questions/Q-0006.md) then investigates platform identity and mechanisms. Pre-register prediction/falsifier and use disposable VM firmware images, not physical hardware. Test exact identity, trusted local import, interrupted writes/activation metadata, reset, no-POST recovery and offline OS handoff. Compare OEM tools and fwupd before adding mechanisms. No physical writes without a separate explicit decision.

## Voluntary adoption

A manufacturer could sell a conventional motherboard and a RELIVE-enabled variant. A possible price premium pays for engineering, validation, recovery hardware/firmware and long-term maintenance, not permission to use the device. Actual costs and demand are unmeasured; support and recovery benefits must be demonstrated. No subscriptions, online activation, resale restriction or mandatory telemetry. Keep specifications and reference code open, preserve existing hardware operation, and expand independently versioned profiles only when justified.
