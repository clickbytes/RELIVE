# Team process and work graph

**Status:** process layer and current work plan. The plan (sections 1, 2, 6 and 7) was updated 2026-12-06 against `main` at `ab21cfd`, after A-29 and A-30. The process rules (sections 3 to 5) are unchanged since PR #7. This file does not replace [RESEARCH_PLAN](RESEARCH_PLAN.md), change [D-0002](../decisions/D-0002.md), or alter any claim, gate or version in [VERSIONS](../VERSIONS.md). Where this file and `RESEARCH_PLAN.md` disagree about research content, `RESEARCH_PLAN.md` wins.

## 1. Work graph (depth at most four)

Goal of this plan: close 0.2 on evidence, then open the virtual BIOS-first 0.3. The 0.2 exit criterion in VERSIONS.md: ordinary offline boot of installed Debian and Windows, plus a review of platform identity, FMP/ESRT, supported-update and recovery evidence.

Levels: root, track, task, subtask. The graph draws tracks and tasks; subtasks are in section 2. `==>` is a hard gate, `-.->` is a soft dependency. Node IDs are used in branch names, commit scopes and PR titles. Experiment run IDs (A-31 onward) are assigned at preregistration, not in advance. Node IDs of the earlier plan (G1 to G6, P1 to P3) survive only in the ledger history.

```mermaid
flowchart TD
  R([Close 0.2 on evidence, then open virtual BIOS-first 0.3])

  R --> D[D Owner decisions]
  R --> L[L Debian path]
  R --> W[W Windows path]
  R --> I[I Platform identity and update evidence]
  R --> C[C Gate review]
  R --> V[V Virtual BIOS-first 0.3]
  R --> H[H Physical read-only, deferred]

  D --> D1[D1 D-0003 item 1: environment]
  D --> D2[D2 D-0003 item 2: Windows media]
  D --> D3[D3 D-0003 item 3: evidence per OS]

  L --> L1[L1 Debian ordinary boot, two repeats]
  L --> L2[L2 Debian boot after RELIVE inventory]

  W --> W1[W1 Answer file and its sources]
  W --> W2[W2 Unattended install run]
  W --> W3[W3 Windows ordinary boot, two repeats]
  W --> W4[W4 Windows boot after RELIVE inventory]

  I --> I1[I1 Read UEFI and SMBIOS specifications]
  I --> I2[I2 Inventory reads SMBIOS, read-only]
  I --> I3[I3 Fictional board-version variation]
  I --> I4[I4 Identity, update and recovery review]

  C --> C1[C1 Checklist against VERSIONS 0.2]
  C --> C2[C2 Close 0.2 or list gaps]

  V --> V1[V1 Read PI, capsule and recovery sections]
  V --> V2[V2 Preregister I-0003]
  V --> V3[V3 Virtual platform update target and faults]

  H --> H1[H1 Owner decision first]

  D1 ==> W1
  D2 ==> W1
  W1 ==> W2
  W2 ==> W3
  W3 ==> W4
  D3 -.-> L2
  D3 -.-> W4
  L1 ==> L2
  I1 ==> I2
  I2 ==> I3
  I1 ==> I4
  I3 -.-> I4
  L2 ==> C1
  W4 ==> C1
  I4 ==> C1
  C1 ==> C2
  C2 ==> V2
  V1 ==> V2
  V2 ==> V3
```

Only D1 and D2 block work. Everything in tracks L and I can start now. Critical path: D1, D2 → W1 → W2 → W3 → W4 → C1 → C2 → V2 → V3. W2 is the longest step in wall-clock time. Track H stays deferred; no physical firmware writes under any track.

### Order of work (single thread)

One step at a time, each with a preregistration PR before any run and a result PR after it.

1. **L1**: Debian ordinary boot, two repeats. Needs no decision.
2. **I1**: specification reading and source records.
3. **I2, I3**: SMBIOS reading in the inventory app, then the board-version variation run.
4. **L2**: Debian boot after RELIVE inventory. It runs whatever D3 says; D3 only decides whether it is required for closing the gate.
5. **W1**: answer file and its sources. Starts once D1 and D2 are answered.
6. **W2**: the long unattended install run, in a detached runner. Write I4 while it runs.
7. **W3, W4**: Windows boots.
8. **C1, C2**: gate review, then close 0.2 or list the remaining gaps.
9. **V1 to V3**: virtual BIOS-first 0.3.

## 2. Subtasks (level 4)

Size is a planning estimate, not a measurement: **S** fits in part of a session, **M** takes about one session, **L** is a long unattended run.

| ID | Subtask | Role | Size | Done when |
|---|---|---|---|---|
| D1.a | Choose the environment for the Windows install (D-0003 item 1; recommendation: TCG in the existing WSL environment) | Owner | – | D-0003 item 1 answered |
| D2.a | Choose the Windows media (D-0003 item 2; recommendation: the current ISO as a disposable, unactivated test VM) | Owner | – | D-0003 item 2 answered |
| D3.a | Confirm the evidence per OS (D-0003 item 3: two ordinary boots plus one boot after RELIVE inventory) | Owner | – | D-0003 item 3 answered |
| L1.a | Check that the A-19 disk still has its recorded SHA-256 `6c7496a2…12d0`. Never boot the original; boot a fresh qcow2 overlay over it each time | Developer | S | Hash recorded, overlay created |
| L1.b | Preregister and run two ordinary offline boots, with the A-19 command, fresh overlays and fresh firmware variables | Researcher | S | Two login prompts captured, or the failure recorded |
| L2.a | Put `ReliveInventory.efi` on a separate FAT disk with boot order inventory, then the installed OS. Preregister, then run | Developer (UEFI), Researcher | S | Inventory output and the Debian login prompt in one serial and screen record |
| W1.a | Read Microsoft's unattended Windows Setup reference for local offline accounts, edition and disk selection, and the locations where Setup searches for an answer file. Write a source record with the reading level | Researcher | M | Source record in `sources/` |
| W1.b | Draft the answer file. The account is fictional and its password is generated at run time and kept outside Git; the repo gets a template with a placeholder. Only the new VM disk is targeted; no network | Developer, Reviewer | S | Template merged after review |
| W2.a | Preregister the install run: the A-29 configuration plus a new 64 GiB qcow2 and the answer-file media; a detached runner (tmux or a systemd user unit) so the run does not depend on the agent session; a screenshot every 60 s; an upper bound of 12 h | Researcher | S | Preregistration merged before the run |
| W2.b | Run it. Record the duration, the outcome and the hashes of the disk and the variables; keep the disk image outside Git | Researcher | L | Result recorded either way |
| W3.a | Two ordinary offline boots of the installed guest, from fresh overlays | Researcher | S | Two desktop or login screens captured, or the failure recorded |
| W4.a | Boot after RELIVE inventory, as in L2 | Developer (UEFI), Researcher | S | Inventory output and the Windows login in one record |
| I1.a | UEFI specification: FMP, ESRT and capsule update. Source records with version, sections and reading level | Researcher | M | Records in `sources/` |
| I1.b | SMBIOS reference specification: the platform-identity fields of Types 0, 1 and 2 | Researcher | S | Record in `sources/` |
| I2.a | Extend `ReliveInventory` to print the SMBIOS Type 0, 1 and 2 strings, read-only and with bounded string handling. Record the build hash | Developer (UEFI), Reviewer | M | Builds; the reviewer confirms there are no writes |
| I3.a | Preregister a new case linked to A-04: two boots that differ only in a fictional QEMU SMBIOS Type 2 version string. A-04 as written stays unrun | Researcher | S | Preregistration merged |
| I3.b | Run it and record the result | Researcher | S | Result recorded either way |
| I4.a | Write a review in I-0002 of what the OVMF/QEMU platform exposes for identity (SMBIOS, ESRT, FMP), for supported platform update and for recovery, with links to the evidence and the unknowns stated | Researcher, Reviewer | M | Review merged |
| C1.a | Reviewer checklist against the VERSIONS 0.2 exit criterion, item by item, with links | Reviewer | S | Checklist in the gate PR |
| C2.a | If the criterion is met: update VERSIONS, README, TODO and CHANGELOG; tag only if the owner asks. If not: list the gaps and stop | Researcher | S | Records agree |
| V1.a | Read the PI and the capsule and recovery sections; write source records | Researcher | M | Records in `sources/` |
| V2.a | Preregister I-0003 for Q-0002 and Q-0006 | Researcher | S | Merged before any 0.3 run |
| V3.a | Virtual platform update target; B-01 to B-06, B-02a and no-POST, repeated from identical snapshots; disposable VM images only | Developer (UEFI), Researcher | L | Each case recorded |
| H1.a | No work until the owner decides | Owner | – | Decision file |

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

Rows marked "earlier plan" use the node IDs of the plan merged in PR #7.

| Node | State | Evidence |
|---|---|---|
| P1.a (earlier plan) | Done | Backup branch `backup/local-uncommitted-2026-12-06` at `81e73d8`; `main` fast-forwarded to `24638d7`. Checks on `main`: 22/22 model tests; 129 local links, 0 missing |
| P1.b (earlier plan) | Done | Backup `backup/local-uncommitted-2026-12-06` compared with `main` by file list (2026-12-06). Only in backup: older `docs/PLAN.md` (superseded by this file), nine root `*.pem` copies of public OVMF Secure Boot certificates (not needed; they stay only in the backup branch) and `iterations/logs/A-19-preseed.cfg` (not ported: it contains a root password hash and `main` does not reference it). Nothing was ported. |
| G1 (earlier plan) | Done: Setup screen reached | A-25 (one key), A-26 (900 s) and A-28 (virtio-vga) falsified. A-27, a register probe, was supported: the guest executes in ring 0 while the screen is black. The first A-27 launch was aborted by a harness fault, with no observation. A-29 (`-cpu Haswell`) and A-30 (its repeat) were supported: the Windows 11 Setup screen is readable in two of two runs. Details and limits in I-0002. |
| G2 (earlier plan) | Became tracks D and W of this plan | A TCG install is possible in principle but its duration is unmeasured, and this WSL has no hardware acceleration (I-0002 environment note). The route is proposed in [D-0003](../decisions/D-0003.md). |
| P2, P3 (earlier plan) | Done / maintained | PR #7 introduced this file; ledger updated with each result PR. |
| D1 to D3 | Waiting for the owner | D-0003 proposed |
| L, I | Ready to start | No decision needed |
| W | Blocked by D1 and D2 | |
| C, V | Not started | |
| H | Deferred | Owner decision required |

## 7. Decisions needed from the owner

1. **D-0003 item 1, environment for the Windows install.** Recommendation: TCG in the existing WSL environment. It is comparable with A-20 to A-30 and meets the TPM and Secure Boot requirements without bypasses. The fallback is host QEMU with WHPX, which has no TPM device in this build. Hyper-V Generation 2 would mean leaving OVMF/QEMU.
2. **D-0003 item 2, Windows media.** Recommendation: the current ISO, as a disposable, unactivated test VM. The owner judges the licensing; the agent does not.
3. **D-0003 item 3, evidence per OS.** Recommendation: two ordinary boots plus one boot after RELIVE inventory, for both Debian and Windows.
4. **Track H, physical read-only runs.** Deferred until the owner decides otherwise.
5. **Existing worktrees** `RELIVE-work` and `RELIVE-replay` from earlier sessions: still untouched. Both of their branches are merged into `main`. `RELIVE-work` holds one untracked file that is not in `main`, `iterations/logs/A-25-preview.png`, which would have to be kept or reviewed before any removal. Nothing is removed without the owner's word.
