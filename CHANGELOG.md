# Changelog

## Unreleased — 0.1.0 draft

- Define offline-first, owner-controlled pre-boot maintenance hypothesis and limitations.
- Add lightweight research records adapted from research-boilerplate.
- Add architecture, threat model, roadmap, optional lifecycle concept and original SVG diagrams.
- Add a browser-only theoretical state machine and model test suite.
- Record partial read-only UEFI enumeration evidence in I-0002; full gate remains open.
- Establish BIOS First as the primary product direction (D-0002); add platform-specific hypothesis, research question, model and documentation. No physical write, benchmark, published release or adoption claim.

- Condense the visual README while preserving all existing figures; add four fictional GPU purchase/lifetime examples for the deferred Life profile. No change to implementation scope or evidence status.

- 2026-12-06: add docs/PROCESS.md (roles, review checklist, depth-4 work graph, progress ledger). Record Windows-installer probes A-25 to A-28 in I-0002 (A-25, A-26, A-28 falsified; A-27 register probe supported: the guest executes in ring 0 while the screen is black; one aborted launch caused by a harness fault, no observation). Add a read-only register probe to the QMP harness. Windows Setup is still not observed, the 0.2 gate remains open, A-04 is unrun and 0.3 is not started. Virtual-machine observations only; no physical firmware was touched.

- 2026-12-06 (later): A-29 and A-30 show the Windows 11 Setup language screen with `-cpu Haswell` in two of two VM runs (TCG); `-cpu max` showed none in A-25 to A-28. Mechanism not established; no installation or installed-Windows boot yet; the 0.2 gate remains open.

- 2026-12-06: plan for closing 0.2 (PROCESS work graph v2). D-0003 accepted: Windows installed in the existing WSL VM under TCG. D-0004 accepted: physical read-only experiments on the owner's PC with a dedicated USB stick, with no firmware, setting, variable or internal-disk writes. I-0003 stays reserved for 0.3; physical work goes to I-0004.
