# Reproducibility

The model is deterministic. Run from repository root: `node --test prototype/model.test.js`. The initial bootstrap evaluated 13 corresponding state-machine assertions in a JavaScript execution environment successfully; the Node test runner and actual browser were not run in that environment. No hardware measurements or benchmarks exist. Next: capture QEMU, OVMF, EDK II and OS versions and exact commands before recording a real test result.

## 2026-12-05 roadmap review checks

- Environment: Windows PowerShell, repository branch `main`, clean before this documentation change, Node v24.19.0; no hardware or firmware access.
- Command: `node --test prototype/model.test.js` from repository root. Actual result: 13 passed, 0 failed. This checks only the fictional JavaScript model.
- Manual offline HTML source inspection: `prototype/index.html` references local `model.js`, has no external assets or network calls, and labels the demo as theoretical. A browser-rendered manual inspection was attempted but no browser surface was available in this environment; visual and interactive behavior remain unverified here.
- Local-link check: Node script walked repository `.md` and `.html` files, resolved relative Markdown link targets and HTML `src`/`href` values against their containing files, and checked existence. Initial result: 29 local targets checked, 0 missing. External URLs and link anchors were not verified.

## 2026-12-05 research-framework audit of the alpha scenarios

- Compared the new scenario document with this repository's `AGENTS.md`, `VERSIONS.md`, Q-0001, C-0001 and the upstream research-boilerplate README. This repository deliberately uses a lightweight record layout; upstream generated checks were not run because their tooling is not installed here.
- Corrected A-04 so the read-only 0.2 stage only reports identity. Package acceptance belongs to 0.3. Added B-02a to make unknown board revision an explicit rejection case.
- Corrected the 0.2 exit gate to require A-03, a deliberately exposed readable resource, before claiming FMP/ESRT enumeration. If that fixture is unavailable, the gate remains open.
- Verification after edits: `node --test prototype/model.test.js` passed 13/13 model tests. A repository-local link check found 35 targets and 0 missing. `git diff --check` reported no whitespace errors. These checks do not execute the proposed QEMU cases.
