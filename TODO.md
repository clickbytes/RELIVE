# Outstanding work

The active sequence and decision graph are in [RESEARCH_PLAN](docs/RESEARCH_PLAN.md). Current work is still in stage 0.2; no 0.3 update experiment has started.

- [x] **B — QMP observation harness** records VM status/events and screenshots on schedule without repeated blind key input.
- [x] **C — A-24** used fresh OVMF vars and swtpm state, Windows ISO read-only, no network or installation disk, with 180 seconds of QMP/screenshots and no key input. See [I-0002](iterations/I-0002.md).
- [x] **A-25 — Run the preregistered one-key test** (done: falsified, no Setup in 180 s; boot advanced to a spinner, then black; see [I-0002](iterations/I-0002.md)). Original item: after the visible Windows optical prompt. Change no other boot condition; success is a readable Setup screen. If it fails, document the remaining EFI start blocker and keep 0.2 open.
- [x] **A-26 — same as A-25 but 900 s observation window**: run and falsified (56 identical black frames from 75 s to 900 s; see [I-0002](iterations/I-0002.md)). Next: preregister exactly one different factor (CPU model, SMM, display device or acceleration); no run before its prediction and falsifier are committed.
- [x] **A-27 — read-only register probe** (A-26 conditions plus `info registers -a` from 90 s): prediction supported. The guest executes in ring 0 at high-half addresses while the screen stays black. Display output, not a halted guest, is now the leading question; see [I-0002](iterations/I-0002.md). Next: preregister one display-device change before running.
- [x] **A-28 — virtio-vga instead of the default display** (everything else as A-27, 480 s): falsified; 29 identical black frames, guest still executing. Next: one different single factor (CPU model, SMM or acceleration), preregistered first; see [I-0002](iterations/I-0002.md).
- [x] **A-29 — `-cpu Haswell` instead of `-cpu max`** (300 s): prediction supported; the Windows 11 Setup language screen is readable from about 105 s. One run only; see [I-0002](iterations/I-0002.md). Next: repeat to test repeatability, then preregister installation to a new VM disk and ordinary offline boot of the installed guest.
- [x] **A-30 — repeat of A-29** (150 s): prediction supported; Setup screen again at 105 s, identical frame hash. Two of two with `-cpu Haswell`. Next: preregister Windows installation to a new VM disk, then ordinary offline boot of the installed guest; see [I-0002](iterations/I-0002.md).
- [x] **Decide how to obtain an installed Windows guest:** decided in [D-0003](decisions/D-0003.md) (accepted 2026-12-06): TCG in the existing WSL environment, the current ISO as a disposable unactivated test VM, two ordinary boots plus one boot after RELIVE inventory per OS. Work order in [PROCESS](docs/PROCESS.md).
- [ ] **Physical read-only on the owner's PC** under [D-0004](decisions/D-0004.md): prepare the USB stick, take the Windows-side snapshot, run the UEFI-shell inventory with handoff to Windows and the Debian netinst collection; record in I-0004. No firmware writes, setting or variable changes, or internal-disk writes.
- [ ] Repeat and record ordinary offline boot of installed Windows. Setup alone is an intermediate milestone, not the 0.2 exit criterion.
- [ ] Complete A-04 only if a controlled revision-only device fixture becomes available; otherwise keep it explicitly unrun.
- [ ] Review the observed Debian and Windows boot paths and platform FMP/ESRT identity against primary specifications and model-specific OEM documentation.
- [ ] Close 0.2 only after repeatable ordinary offline Debian and Windows boots and reviewed platform identity, FMP/ESRT, supported-update and independent-recovery evidence.
- [ ] After 0.2 closes, open I-0003 for Q-0002 and read the relevant UEFI/PI and recovery specifications before implementation.
- [ ] Preregister the virtual BIOS-first 0.3 target, independent recovery and failure points B-01–B-06/B-02a; then run only against disposable VM images. No real firmware writes.
- [ ] Keep later cost/support, repository trust and offline import, driver, licensing and lifecycle questions deferred until evidence and scope justify them.
