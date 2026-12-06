# Team process and work graph

**Status:** proposed process layer, written 2026-12-06 against `main` at `24638d7`. It adds roles, branching, review and progress rules around the existing research sequence. It does not replace [RESEARCH_PLAN](RESEARCH_PLAN.md), change [D-0002](../decisions/D-0002.md), or alter any claim, gate or version in [VERSIONS](../VERSIONS.md). Where this file and `RESEARCH_PLAN.md` disagree about research content, `RESEARCH_PLAN.md` wins.

## 1. Work graph (depth at most four)

Levels: root, track, task, subtask. The graph draws tracks and tasks; subtasks are in section 2. `==>` is a hard gate, `-.->` is a soft dependency. IDs are used in branch names, commit scopes and PR titles.

```mermaid
flowchart TD
  R([RELIVE: close 0.2, then virtual BIOS-first 0.3])

  R --> G[G Gate 0.2]
  R --> P[P Process and records]
  R --> S[S Source reading]
  R --> V[V Virtual BIOS-first 0.3]
  R --> H[H Physical read-only, owner decision]

  G --> G1[G1 A-25 one timed keypress]
  G --> G2[G2 Windows install and ordinary boot]
  G --> G3[G3 Debian and Windows repeat boots]
  G --> G4[G4 Platform identity review]
  G --> G5[G5 A-04 only if fixture exists]
  G --> G6[G6 Gate review and close]

  P --> P1[P1 Sync and safeguard]
  P --> P2[P2 Review and merge routine]
  P --> P3[P3 Progress ledger]

  S --> S1[S1 UEFI FMP, ESRT, capsules]
  S --> S2[S2 PI and recovery specs]
  S --> S3[S3 OEM update and recovery docs]

  V --> V1[V1 Preregister I-0003]
  V --> V2[V2 Virtual platform update target]
  V --> V3[V3 B-01 to B-06, B-02a, no-POST]
  V --> V4[V4 Repeat from identical snapshots]

  H --> H1[H1 Read-only protocol]
  H --> H2[H2 Owner approval]

  P1 ==> P2
  P2 ==> G1
  G1 ==> G2
  G2 ==> G3
  G3 ==> G6
  G4 ==> G6
  G5 -.-> G6
  S1 -.-> G4
  S3 -.-> G4
  G6 ==> V1
  S2 ==> V1
  V1 ==> V2
  V2 ==> V3
  V3 ==> V4
  S1 ==> H1
  H1 ==> H2
```

Critical path: P1 → P2 → G1 → G2 → G3 → G6 → V1 → V2 → V3 → V4. If G1 is falsified, the existing graph's decision node applies: one testable cause remains (new preregistration) or none remains (record the blocker, keep 0.2 open). G5 is optional by the existing plan and stays explicitly unrun unless a revision-only device fixture is found. Track H is deferred and runs only after an explicit owner decision; no physical firmware writes under any track.

## 2. Subtasks (level 4)

| ID | Subtask | Done when |
|---|---|---|
| P1.a | Preserve unmerged local work on `backup/local-uncommitted-2026-12-06`; fast-forward local `main` to `origin/main` | Done 2026-12-06: backup commit `81e73d8`, `main` at `24638d7` |
| P1.b | Compare backup against `main`; port only what `main` lacks | Written list of ported and dropped items |
| P2.a | Adopt the review checklist in section 4 as the PR template | Template merged |
| P3.a | Keep the ledger in section 6 current after each merged PR | Ledger matches `git log` |
| G1.a | Run A-25 exactly as preregistered on `research/a25-windows-prompt`; no condition changes | Raw QMP, serial and screenshots, hashes, outcome recorded either way |
| G1.b | If falsified, apply the decision node: one new one-factor preregistration, or record the blocker | New preregistration or blocker note |
| G2.a | If Setup is reached, install Windows to a new VM disk (images outside Git, hashes recorded) | Installed guest exists |
| G2.b | Ordinary offline boot of the installed guest | Observed, logged |
| G3.a | Repeat Debian and Windows normal boots | At least two matching runs each |
| G4.a | Review platform identity, FMP/ESRT and recovery evidence against primary sources | Reviewed note with source records |
| G5.a | Revision-only fixture search | Fixture found, or A-04 stays recorded as unrun |
| G6.a | Compare the evidence with the 0.2 exit criteria in VERSIONS.md | Reviewer checklist |
| G6.b | Close 0.2 only on evidence; merge; tag only if the owner asks | Record updated |
| S1.a | Read UEFI sections on FMP, ESRT and capsule update; write source records (URL, version, sections, reading level, limits) | Records in `sources/` |
| S2.a | Read PI and recovery-related specifications the same way | Records in `sources/` |
| S3.a | Read documented OEM update and recovery paths | Records in `sources/` |
| V1.a | Preregister I-0003 for Q-0002 and Q-0006: prediction, falsifier, success criterion, commands, hashes | Committed before any run |
| V2.a | Build a virtual platform update target with independent recovery | Builds, hashes recorded |
| V3.a | One failure point per run (B-01 to B-06, B-02a, no-POST) | One log per case |
| V4.a | Repeat all cases from the same snapshot | Results repeat or failures recorded |
| H1.a | Write a read-only protocol with identifier redaction | Reviewed |
| H2.a | Owner decision recorded | Decision file |

A link without a recorded reading level does not count as read.

## 3. Roles

One agent plays all roles in sequence; there are no parallel agents or parallel branches of work. Procedural separation: the role that writes a change never reviews it in the same pass. Existing git worktrees (`RELIVE-work`, `RELIVE-replay`) belong to earlier sessions and are not touched without a stated reason.

| Role | Responsibility |
|---|---|
| Researcher | Questions, predictions and falsifiers before runs; source records; correct evidence labels (model, VM observation, specification reading, physical measurement) |
| Developer (UEFI) | EDK II code and fixtures; build commands and hashes |
| Developer (prototype and QA) | Model, UI, tests, link checks, offline browser inspection |
| Reviewer | Reads the full diff against the checklist; may block |
| Owner | Decides scope, physical-hardware questions, gate criteria; holds the final say |

## 4. Git flow and review

The repository already works as topic branch → pull request → merge into `main`. This process keeps that model and does not add a `develop` branch.

- Branch names: `research/<slug>` for records and experiments, `feature/<ID>-<slug>` for code, `docs/<slug>` for documentation. One topic per branch, one coherent change set per PR.
- Commits: `<type>(<ID>): <summary>`; types `feat`, `fix`, `docs`, `research`, `test`, `chore`. A preregistration is committed before the run it covers.
- Merge: [AGENTS.md](../AGENTS.md) authorizes the agent to merge its own task-related PRs into `main` after diff review, applicable checks and a mergeability check, respecting branch protection and never bypassing failures or merging unrelated PRs. No force-push to `main`. No physical flashing, releases or scope expansion without a recorded decision.
- Review checklist for each PR:
  1. Maps to a node ID and a record (claim, question, iteration or decision)?
  2. Experiment: prediction and falsifier committed before the run?
  3. Commands, versions, environment and hashes recorded; raw logs kept?
  4. Evidence labelled correctly; refuted and unresolved results retained?
  5. Normal offline boot unaffected; nothing written to real firmware?
  6. `node --test prototype/model.test.js`, `python scripts/check_local_links.py` and `git diff --check` run, results quoted as actually observed.
  7. README, VERSIONS, TODO, RESEARCH_PLAN and the ledger still agree?
  8. No real device identifiers, personal telemetry or secrets?

## 5. Documentation of progress

- Iteration records follow the existing sections: question, prediction, method, result, decision, what it opens.
- Each PR description states what works, what does not and what is missing, with the node ID.
- `CHANGELOG.md` gets a dated entry per merged PR.
- Completed nodes are marked in the ledger, not deleted. Plan changes are edited in place with the reason in the PR.

## 6. Progress ledger

| Node | State | Evidence |
|---|---|---|
| P1.a | Done | Backup branch `backup/local-uncommitted-2026-12-06` at `81e73d8`; `main` fast-forwarded to `24638d7`. Checks on `main`: 22/22 model tests; 129 local links, 0 missing |
| P1.b | Done | Backup `backup/local-uncommitted-2026-12-06` compared with `main` by file list (2026-12-06). Only in backup: older `docs/PLAN.md` (superseded by this file), nine root `*.pem` copies of public OVMF Secure Boot certificates (not needed; they stay only in the backup branch) and `iterations/logs/A-19-preseed.cfg` (not ported: it contains a root password hash and `main` does not reference it). Nothing was ported. |
| G1 | Setup screen reached (2 of 2 with `-cpu Haswell`) | A-25 (one key), A-26 (900 s), A-28 (virtio-vga) falsified; A-27 register probe supported (guest executes in ring 0 while the screen is black); A-27 first launch aborted by a harness fault, no observation. Details and limits in I-0002. A-29 (`-cpu Haswell`) supported: Windows 11 Setup screen readable (one run). Repeated in A-30. Next: G2, see below. |
| G2 | Blocked by environment, owner decision needed | Setup screen reached (A-29, A-30); installing and booting Windows needs acceleration this WSL lacks (no vmx/svm, no kvm modules). Options in I-0002; see TODO. |
| G3 to G6, V, H | Not started | |
| P2, P3 | Done / maintained | PR #7 introduced this file; ledger updated with each result PR. |

## 7. Open points for the owner

1. The earlier proposal to split the 0.2 gate and defer Windows is withdrawn here: `main` already fixes the criterion as ordinary offline boot of installed Windows, and changing it needs an explicit decision. It is stated only as an option if G1 is falsified again.
2. Confirm that the existing worktrees and the unmerged `research/a25-windows-prompt` branch are meant to be continued in this session.
3. Physical read-only runs (track H) stay deferred until you decide otherwise.
