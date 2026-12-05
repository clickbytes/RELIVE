# RELIVE: research hypothesis

**Version:** 0.1.0 draft. Not a confirmed implementation.

## Statement

For a subset of consumer PC components exposing supported pre-boot update mechanisms, a motherboard-resident UEFI maintenance coordinator can discover compatible firmware, verify and stage owner-approved updates, and preserve normal offline boot without modifying the operating-system kernel or introducing a new bus. A wider, optional hardware independence standard may evolve from that subset.

## Non-negotiable design requirements

Offline-first; locally available factory baseline support on new conforming hardware; no activation, account, subscription, mandatory telemetry or vendor availability requirement for normal use; owner-controlled updates; open specification, reference code and repository software; local package import; no forced migration; repair and resale freedom. A factory baseline is not a promise of full accelerated functionality on every OS.

## Assumptions and falsifiers

See [C-0001](claims/C-0001.md), [C-0002](claims/C-0002.md), [C-0003](claims/C-0003.md). The minimal hypothesis fails for a tested class if a safe supported pre-boot path cannot be provided without kernel changes or unsupported vendor-specific host code. The offline guarantee fails if a healthy supported configuration cannot complete its ordinary boot because a remote service is absent. A simulated result does not establish physical firmware safety.

## Scope

PCs first. Other electronics are long-term optional profiles, not an MVP requirement. Standardize management before operational drivers; prefer existing standards to new protocols.
