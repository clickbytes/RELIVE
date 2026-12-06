# Research plan and decision graph

**Status:** active research plan; updated 2026-12-06. BIOS First is the accepted direction in [D-0002](../decisions/D-0002.md). Evidence stays in the iteration and execution records; this graph identifies the next observable decision.

```mermaid
flowchart TD
  S[Safeguard prior work and reconcile with main] --> A[Reconcile I-0002 evidence and correct A-23 interpretation]
  A --> B[Build state-driven QEMU observation harness]
  B --> C[Pre-register A-24: Windows boot prompt and EFI start]
  C --> D{Setup visible within the preregistered window?}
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
```

## Work ledger

| Node | State | Evidence / next action |
|---|---|---|
| S — Reconcile prior work with current `main` | Complete locally | BIOS restart, POST confirmation and independent recovery are represented in the model and UI; historical records and fixture sources are in the worktree. PR review/merge remains. |
| A — Review I-0002 / A-23 | Corrected | A-23 ended at ~37s and ~140s, before 180s. It is inconclusive; earlier records and original captures are retained. |
| B — Observation harness | Pending | No QMP event-driven harness exists yet. The next attempt must capture state changes and input timing within the complete registered window. |
| C — A-24 | Not run | Preregister before execution. Use fresh OVMF vars and swtpm state; original ISO read-only; no network or installation disk. |
| H–L — Windows ordinary boot and 0.2 gate | Open | Per the approved gate criterion, ordinary boot of installed Windows offline is required; Setup is only an intermediate milestone. Repeat Debian and Windows normal boots before closure. Require repeatable Windows and Debian normal boots plus reviewed platform identity/FMP/ESRT evidence. |
| M — Q-0006 primary-source review | Pending 0.2 | Read cited standards and model-specific OEM documentation; record exact versions, sections read and limits before changing claim status. |
| N–U — virtual BIOS-first 0.3 | Conditional | Start only after 0.2 closes and Q-0006 establishes an emulated platform update path with independent recovery. Preregister I-0003; repeat B-01–B-06 and B-02a from identical snapshots. |

## Recording and merge rules

Before each experiment, record one question, prediction, falsifier, success criterion, environment, exact command and hashes. Commit that preregistration before running QEMU. Afterward append outcome, deviations, limits, artifacts and the next question. Label evidence as model output, VM observation, specification reading or physical measurement. Never promote simulated evidence to hardware compatibility.

Keep raw logs and screenshots with the iteration; keep large disk images outside Git and record their hashes and reproduction steps. Each coherent change set goes through tests, a full diff review and a PR. Merge task-related PRs only after current-head review and required checks pass. No physical flash or release is in this plan.
