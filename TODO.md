# Outstanding work

The active sequence and decision graph are in [RESEARCH_PLAN](docs/RESEARCH_PLAN.md). Current work is still in stage 0.2; no 0.3 update experiment has started.

- [ ] **B — Build a QMP observation harness** that captures VM state changes, EFI load status, prompt timing and screenshots without repeated blind key input.
- [ ] **C — Preregister A-24** with fresh OVMF vars and swtpm state, Windows ISO read-only, no network or installation disk; then run the full 180-second observation window.
- [ ] Determine whether the Windows EFI loader starts and reach Windows Setup; retain command, hashes, serial output and readable captures. If inconclusive, state one testable cause and preregister a single-factor retry.
- [ ] Repeat and record ordinary offline boot of installed Windows. Setup alone is an intermediate milestone, not the 0.2 exit criterion.
- [ ] Complete A-04 only if a controlled revision-only device fixture becomes available; otherwise keep it explicitly unrun.
- [ ] Review the observed Debian and Windows boot paths and platform FMP/ESRT identity against primary specifications and model-specific OEM documentation.
- [ ] Close 0.2 only after repeatable ordinary offline Debian and Windows boots and reviewed platform identity, FMP/ESRT, supported-update and independent-recovery evidence.
- [ ] After 0.2 closes, open I-0003 for Q-0002 and read the relevant UEFI/PI and recovery specifications before implementation.
- [ ] Preregister the virtual BIOS-first 0.3 target, independent recovery and failure points B-01–B-06/B-02a; then run only against disposable VM images. No real firmware writes.
- [ ] Keep later cost/support, repository trust and offline import, driver, licensing and lifecycle questions deferred until evidence and scope justify them.
