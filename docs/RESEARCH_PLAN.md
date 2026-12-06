# Research plan and decision graph

**Status:** active research plan; updated 2026-12-06. BIOS First is the accepted direction in [D-0002](../decisions/D-0002.md). Evidence stays in the iteration and execution records; this graph identifies the next observable decision.

**Current position:** past D. The Windows Setup screen was reached (A-29, A-30), so the next node on this graph is H, installing Windows to a new VM disk. Done nodes are shaded, including the retry loop E to G that A-25 to A-28 went through.

The letters in this graph and its ledger belong to this file only. The work graph in [PROCESS](PROCESS.md) uses its own track IDs: D, L, W, I, C, V, H and E. Rows below that refer to it say "PROCESS", for example "PROCESS E". Where the two files disagree about research content, this file wins.

```mermaid
flowchart TD
  S[Safeguard prior work and reconcile with main] --> A[Reconcile I-0002 evidence and correct A-23 interpretation]
  A --> B[Build QMP observation harness]
  B --> C[Pre-register A-25: one timed Return at DVD prompt]
  C --> D{Setup visible in 180 seconds?}
  D -- no --> E[Record inconclusive/failure and limits]
  E --> F{One testable cause remains?}
  F -- yes --> G[Pre-register one-factor retry] --> C
  F -- no --> X[Keep 0.2 open and document blocker]
  D -- yes --> H[Install Windows to new VM disk]
  H --> I[Repeat ordinary offline Windows boot]
  I --> J[Compare Debian, platform identity, PCI/FMP/ESRT]
  J --> K{All 0.2 criteria met?}
  K -- no --> X
  K -- yes --> L[Close 0.2 with evidence and review]
  L --> M[Q-0002: read primary standards and compare recovery paths]
  M --> N{Supported BIOS update and independent recovery fixture?}
  N -- no --> X
  N -- yes --> O[Pre-register I-0003 before implementation]
  O --> P[Implement virtual platform update target]
  P --> Q[Repeat B-01–B-06, B-02a, no-POST and recovery]
  Q --> R{All results repeat from same baseline?}
  R -- no --> T[Record failure and next hypothesis] --> O
  R -- yes --> U[Close virtual 0.3 with review]
  classDef done fill:#d9ead3,stroke:#6a9955,color:#1b1b1b
  class S,A,B,C,D,E,F,G done
```

## Work ledger

| Node | State | Evidence / next action |
|---|---|---|
| S — Reconcile prior work with current `main` | Complete | PR #5 was reviewed and merged as `35eeff3`; BIOS restart, POST confirmation and independent recovery are represented in the model and UI, with historical records retained. |
| A — Review I-0002 / A-23 | Corrected | A-23 ended at ~37s and ~140s, before 180s. It is inconclusive; earlier records and original captures are retained. |
| B — Observation harness | Complete locally | `scripts/qmp_observe.py` records QMP events/status and a screenshot every 15 seconds; it sends no input by default and can record one explicit timed key event. |
| A-24 — no-input Windows probe | Falsified | The 180-second run showed the optical prompt and OVMF's Boot0001 timeout, not Setup. Repeated-key interference is not a sufficient explanation. |
| C — A-25 | Falsified | One `ret` at 5 s moved boot past the prompt to a spinner, then black from 75 s; no Setup in 180 s. Slow TCG is untested. See I-0002. |
| C2 — A-26 | Falsified | Same as A-25 with a 900 s window: black from 75 s to 900 s, no Setup. Slow TCG alone is not sufficient. Next: one different single factor, preregistered first. |
| C3 — A-27 | Prediction supported | Read-only register probe: guest executes at ring-0 high-half addresses (vCPU 0 changing RIP, HLT=0) while the screen is black. Display path is the leading open question; next one-factor retry must be preregistered first. |
| C4 — A-28 | Falsified | `virtio-vga` instead of the default display, 480 s: still black from 60 s; guest keeps executing in ring 0. Display device is not sufficient. Next one-factor retry (CPU model, SMM or acceleration) must be preregistered first. |
| C5 — A-29 | Prediction supported | `-cpu Haswell` instead of `-cpu max`: readable Windows 11 Setup screen from about 105 s (first ever). Single run; repeat before relying on it. Then H: install to a new VM disk. |
| C6 — A-30 | Prediction supported | Repeat of A-29: Setup again at 105 s, identical frame hash; two of two with `-cpu Haswell`. Next: H (install to a new VM disk) and ordinary offline boot. |
| H–L — Windows ordinary boot and 0.2 gate | Open; next is H | Route to an installed Windows guest is accepted in [D-0003](../decisions/D-0003.md) (2026-12-06); the work order is in [PROCESS](PROCESS.md). Physical read-only work is separate evidence under [D-0004](../decisions/D-0004.md). Per the approved gate criterion, ordinary boot of installed Windows offline is required; Setup is only an intermediate milestone. Repeat Debian and Windows normal boots before closure. Require repeatable Windows and Debian normal boots plus reviewed platform identity/FMP/ESRT evidence. |
| PROCESS H — Physical read-only on the owner's PC | H1 to H3 done; H4 and H5 wait for the owner's reboot | Under [D-0004](../decisions/D-0004.md), recorded in [I-0004](../iterations/I-0004.md). The Windows-side snapshot is recorded (H3), and the boot stick is written and verified (H2). This is separate evidence for Q-0001 and Q-0006 and does not count towards the 0.2 gate. |
| PROCESS E — Emulated machines | E1 to E3 done; E4 waits for H4 and H5 | Owner's direction, recorded in [D-0005](../decisions/D-0005.md): QEMU/OVMF machine profiles, including a twin of the owner's PC built from recorded observations. The twin's fidelity is question [Q-0007](../questions/Q-0007.md), studied in [I-0005](../iterations/I-0005.md). T1 (SMBIOS) and T2 (ESRT and FMP) were supported, and the RELIVE OVMF image builds reproducibly. It becomes the disposable platform for N–U. VM observations only. |
| M — Q-0002 primary-source review | Pending 0.2 | After 0.2 closes, read the relevant UEFI/PI and recovery specifications; record exact versions, sections read and limits before changing claim status or coding. |
| N–U — virtual BIOS-first 0.3 | Conditional | After 0.2 closes, preregister I-0003 for Q-0002; build only a virtual platform update target with independent recovery and repeat B-01–B-06 and B-02a from identical snapshots. |

## Recording and merge rules

Before each experiment, record one question, prediction, falsifier, success criterion, environment, exact command and hashes. Commit that preregistration before running QEMU. Afterward append outcome, deviations, limits, artifacts and the next question. Label evidence as model output, VM observation, specification reading or physical measurement. Never promote simulated evidence to hardware compatibility.

Keep raw logs and screenshots with the iteration; keep large disk images outside Git and record their hashes and reproduction steps. Each coherent change set goes through tests, a full diff review and a PR. Merge task-related PRs only after current-head review and required checks pass. No physical flash or release is in this plan.
