# Team process and work graph

**Status:** process layer and current work plan. The plan (sections 1, 2, 6 and 7) was updated 2026-12-06 against `main` at `ab21cfd`, after A-29 and A-30; track E (emulated machines, D-0005) was added 2026-12-06 against `main` at `f51ae27`. The ledger (section 6) is current as of `main` after PR #85 (2026-12-07). The process rules (sections 3 to 5) are unchanged since PR #7. This file does not replace [RESEARCH_PLAN](RESEARCH_PLAN.md), change [D-0002](../decisions/D-0002.md), or alter any claim, gate or version in [VERSIONS](../VERSIONS.md). Where this file and `RESEARCH_PLAN.md` disagree about research content, `RESEARCH_PLAN.md` wins.

## 1. Work graph (depth at most four)

Goal of this plan: close 0.2 on evidence, then open the virtual BIOS-first 0.3. The 0.2 exit criterion in VERSIONS.md: ordinary offline boot of installed Debian and Windows, plus a review of platform identity, FMP/ESRT, supported-update and recovery evidence.

Levels: root, track, task, subtask. The graph draws tracks and tasks; subtasks are in section 2. `==>` is a hard gate, `-.->` is a soft dependency. Node IDs are used in branch names, commit scopes and PR titles. Experiment run IDs (A-31 onward) are assigned at preregistration, not in advance. Node IDs of the earlier plan (G1 to G6, P1 to P3) survive only in the ledger history. Done nodes are shaded. Plan node IDs have no dash, and record IDs (C-, Q-, D-, I-) have four digits: I1 is a task of this graph, I-0001 is an iteration record.

```mermaid
flowchart TD
  R([Close 0.2 on evidence, then open virtual BIOS-first 0.3])

  R --> D[D Owner decisions]
  R --> L[L Debian path]
  R --> W[W Windows path]
  R --> I[I Platform identity and update evidence]
  R --> C[C Gate review]
  R --> V[V Virtual BIOS-first 0.3]
  R --> H[H Physical read-only on the owner's PC]
  R --> E[E Emulated machines, D-0005]
  R --> N[N Native lab, D-0006]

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

  H --> H1[H1 D-0004 physical read-only scope]
  H --> H2[H2 Prepare the USB stick]
  H --> H3[H3 Windows-side read-only snapshot]
  H --> H4[H4 USB shell, RELIVE inventory, then Windows]
  H --> H5[H5 Debian netinst shell collection]
  H --> H6[H6 Compare the views in I-0004]

  E --> E1[E1 Machine profile format, twin and fictional profiles]
  E --> E2[E2 Launcher: QEMU SMBIOS from a profile]
  E --> E3[E3 OVMF build with RELIVE machine driver: ESRT and FMP]
  E --> E4[E4 Twin fidelity against the physical views, I-0005]

  N --> N1[N1 Lab profile and RELIVE-LAB partition]
  N --> N2[N2 Host-native QEMU runner and new baselines]
  N --> N3[N3 Host-native EDK II build]

  D1 ==> W1
  D2 ==> W1
  W1 ==> W2
  N1 ==> N2
  N2 ==> W2
  N3 -.-> V3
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
  H1 ==> H2
  H2 ==> H4
  H2 ==> H5
  H3 -.-> H6
  H4 ==> H6
  H5 ==> H6
  H6 -.-> I4
  H3 -.-> E1
  E1 ==> E2
  E2 ==> E3
  E3 ==> E4
  H6 -.-> E4
  E3 -.-> I3
  E3 ==> V3

  classDef done fill:#d9ead3,stroke:#6a9955,color:#1b1b1b
  class D1,D2,D3,H1,H2,H3,E1,E2,E3 done
```

D1 to D3 were answered on 2026-12-06 (D-0003 accepted) and H1 is decided (D-0004), so nothing is blocked on a decision now. Critical path for the gate: W1 → W2 → W3 → W4 → C1 → C2 → V2 → V3. W2 is the longest step in wall-clock time. Track H is separate evidence for Q-0001 and Q-0006 and does not count towards the 0.2 gate. It stays read-only under D-0004: no firmware writes, no firmware-setting or variable changes, no writes to internal disks. Track E (D-0005, owner's direction of 2026-12-06) builds emulated machines: QEMU/OVMF started from small machine profiles, including a twin of the owner's PC built only from recorded observations. E3 becomes the platform for V3, and I3 can use its profiles. Everything observed on an emulated machine is a VM observation, never physical evidence.

### Order of work (single thread)

One step at a time, each with a preregistration PR before any run and a result PR after it.

1. **H3**: Windows-side read-only snapshot. Needs no reboot.
2. **H2**: prepare the USB stick (backup, erase, partition, UEFI Shell build, collection script). Erasing needs one administrator confirmation from the owner.
3. **E1, E2** (added 2026-12-06 at the owner's request; moved ahead of L and W): profile format, twin and fictional profiles, QEMU SMBIOS from a profile, and the first I-0005 check.
4. **E3**: OVMF build with the RELIVE machine driver, giving the twin's ESRT and FMP.
5. **L1**: Debian ordinary boot in the VM, two repeats.
6. **W1**: answer file and its sources.
7. **W2**: the long unattended install run, in a detached runner. Do I1, I2, I3 and L2 while it runs.
7a. **N1 to N3** (owner decision 2026-12-06, [D-0006](../decisions/D-0006.md); A-36 stopped):
   - the lab profile and the `RELIVE-LAB` partition on the lab USB disk;
   - a host-native runner under WHPX, with new baselines for the Debian boot, the Setup screen and the inventory;
   - host-native builds.

   W2 then continues on the new platform.
8. **H4, H5**: physical runs, whenever the owner can reboot; the stick is ready. They are independent of the VM work. **E4** follows H6.
9. **W3, W4**: Windows boots.
10. **I4, H6**: identity, update and recovery review, now with the physical view.
11. **C1, C2**: gate review, then close 0.2 or list the remaining gaps.
12. **V1 to V3**: virtual BIOS-first 0.3, on E3 machines.

### Next ten steps (2026-12-07)

Status at the end of 2026-12-07: steps 1 to 8 are done (A-66 to A-80, I4 parts 1 and 2), and step 9 has its C1 checklist, waiting for the owner's review. Step 10 waits for the owner's reboot.

After W2 (A-58). Windows stays Windows 11 as installed: a changed edition or a community-stripped build in the middle of the series would break the comparison, and stripped builds often remove the update path under study. Windows 10/11 IoT Enterprise LTSC is a possible separate question later, not part of these ten.

```mermaid
flowchart LR
  S1[1 W3.0 base disk and overlay runner] ==> S2[2 W3.a preregistration]
  S2 ==> S3[3 W3.a run: login screen, then desktop]
  S3 ==> S4[4 W3.b shutdown, one factor per run]
  S4 ==> S5[5 W3.a repeat from a fresh overlay]
  S5 ==> S6[6 W4.0 inventory on plain firmware under WHPX]
  S6 ==> S7[7 W4.a boot after the inventory, two repeats]
  S7 ==> S8[8 I4.b Windows part of the review]
  S8 ==> S9[9 C1 checklist, C2 close 0.2 or list gaps]
  S10[10 H4, H5, H6, E4: owner's reboot] -.-> S9
```

| Step | Node | What and how it ends |
|---|---|---|
| 1 | W3.0 | Base disk fixed, overlay support and tests merged |
| 2 | W3.a | Preregistration PR: prediction, login screen within 5 minutes from an overlay; falsifier, a BSOD, a restart loop or a stall of 15 minutes |
| 3 | W3.a | Run and result PR. Password typed through QMP, desktop captured or the failure recorded |
| 4 | W3.b | Shutdown tried once per run. Without a clean shutdown the limit is stated |
| 5 | W3.a | Second boot from a fresh overlay: two of two, as A-31 and A-32 for Debian |
| 6 | W4.0 | One run on the plain firmware, since WHPX refuses the SMM build |
| 7 | W4.a | Inventory, then the Windows loader, two repeats |
| 8 | I4.b | The Windows boot path and platform identity against primary specifications |
| 9 | C1, C2 | Checklist against VERSIONS 0.2. The physical gaps (H4 to H6, E4) are listed if they are still open |
| 10 | H4 to H6, E4 | Needs one reboot by the owner. It runs whenever the owner is ready and is a soft dependency of step 9. N3 (host-native EDK II build) also runs outside the chain |

## 2. Subtasks (level 4)

Size is a planning estimate, not a measurement: **S** fits in part of a session, **M** takes about one session, **L** is a long unattended run.

| ID | Subtask | Role | Size | Done when |
|---|---|---|---|---|
| D1.a | Choose the environment for the Windows install (D-0003 item 1; recommendation: TCG in the existing WSL environment) | Owner | – | D-0003 item 1 answered |
| D2.a | Choose the Windows media (D-0003 item 2; recommendation: the current ISO as a disposable, unactivated test VM) | Owner | – | D-0003 item 2 answered |
| D3.a | Confirm the evidence per OS (D-0003 item 3: two ordinary boots plus one boot after RELIVE inventory) | Owner | – | D-0003 item 3 answered |
| L1.a | Check that the A-19 disk still has its recorded SHA-256 `6c7496a2…12d0`. Never boot the original; boot a fresh qcow2 overlay over it each time | Developer | S | Hash recorded, overlay created |
| L1.b | Preregister and run two ordinary offline boots, with the A-19 command, fresh overlays and a fresh copy of the A-19 post-install firmware variables for each boot (changed in the A-31 preregistration: those variables hold the installer's boot entry) | Researcher | S | Two login prompts captured, or the failure recorded |
| L2.a | Put `ReliveInventory.efi` on a separate FAT disk with boot order inventory, then the installed OS. Preregister, then run | Developer (UEFI), Researcher | S | Inventory output and the Debian login prompt in one serial and screen record |
| W1.a | Read Microsoft's unattended Windows Setup reference for local offline accounts, edition and disk selection, and the locations where Setup searches for an answer file. Write a source record with the reading level | Researcher | M | Source record in `sources/` |
| W1.b | Draft the answer file. The account is fictional and its password is generated at run time and kept outside Git; the repo gets a template with a placeholder. Only the new VM disk is targeted; no network | Developer, Reviewer | S | Template merged after review |
| W2.a | Preregister the install run: the A-29 configuration plus a new 64 GiB qcow2 and the answer-file media; a detached runner (tmux or a systemd user unit) so the run does not depend on the agent session; a screenshot every 60 s; an upper bound of 12 h | Researcher | S | Preregistration merged before the run |
| W2.b | Run it. Record the duration, the outcome and the hashes of the disk and the variables; keep the disk image outside Git | Researcher | L | Result recorded either way |
| W2.c | Re-run the unattended install on the D-0006 platform, with a new run ID and preregistration, after N2.b. A-49 (TCG): P1 supported, first restart at 42 minutes, stopped by the owner. A-50 invalid (DVD prompt missed). A-51 (TCG, 8 vCPUs): first restart at 80 minutes, stopped as no longer needed. A-53 (WHPX, 1 vCPU): refused by Setup's core check. **A-58 (WHPX, Hyper-V APIC, 2 vCPUs): supported, lock screen at 11 minutes** | Researcher | M | Done 2026-12-07 |
| N1.a | Lab profile `lab/lab.json` (`relive-lab/1`) with a validator and tests. Scripts find the lab partition by volume label | Developer | S | Profile, validator and tests merged |
| N1.b | Add the `RELIVE-LAB` NTFS partition to the lab disk, with guards read from the profile. Verify the I-0004 stick files again afterwards | Developer; owner (UAC) | S | Partition present, stick `SHA256SUMS` all OK, recorded in I-0004 |
| N2.a | Host-native runner in Python for Windows and Linux: the QEMU command from the profile, WHPX/KVM/TCG detection, QMP over TCP on Windows, the same observer | Developer | M | Runner and tests merged |
| N2.b | Preregister and run new baselines on the D-0006 platform: Debian ordinary boot, Windows Setup screen, one inventory run | Researcher | M | Results recorded |
| N3.a | Host-native EDK II build: detect the host; on Windows a Visual Studio toolchain at the pinned revision; two clean builds compared | Developer | M | Reproducibility recorded per toolchain |
| W3.0 | Base disk of A-58 on the lab volume: SHA-256 `629ff737…` recorded, read-only attribute set, never written. Runner support for a qcow2 overlay over a backing file and for `--accel-opts`, with tests | Developer | S | Tests merged; base hash unchanged after the next run; done 2026-12-07 (PR #74); settled base v2 `25d4e8ea…` made from A-65 |
| W3.a | Two ordinary offline boots of the installed guest, from fresh overlays | Researcher | S | Two desktop or login screens captured, or the failure recorded; done 2026-12-07 (A-66: six of six to the lock screen) |
| W3.b | Guest shutdown: one factor per run (the ACPI button on the desktop; `shutdown /s` from an answer-file command; keys through QMP). The answer file has no AutoLogon, so the password is typed through QMP and stays outside Git | Researcher | S | A clean shutdown, or the hard stop recorded as a limit; done 2026-12-07: the ACPI button shuts Windows down at the desktop, not at the lock screen (A-58, A-65) |
| W4.0 | The inventory on the plain firmware under WHPX: does `ReliveInventory` run there, and does the shell then start the Windows loader | Developer, Researcher | S | One run recorded; done 2026-12-07 (A-80) |
| W4.a | Boot after RELIVE inventory, as in L2 | Developer (UEFI), Researcher | S | Inventory output and the Windows login in one record; done 2026-12-07 (A-80, lock screen) |
| I1.a | UEFI specification: FMP, ESRT and capsule update. Source records with version, sections and reading level | Researcher | M | Records in `sources/` |
| I1.b | SMBIOS reference specification: the platform-identity fields of Types 0, 1 and 2 | Researcher | S | Record in `sources/` |
| I2.a | Extend `ReliveInventory` to print the SMBIOS Type 0, 1, 2 (and 3) strings, read-only and with bounded string handling. Record the build hash | Developer (UEFI), Reviewer | M | Builds; the reviewer confirms there are no writes |
| I3.a | Preregister a new case linked to A-04: two boots that differ only in a fictional QEMU SMBIOS Type 2 version string. A-04 as written stays unrun | Researcher | S | Preregistration merged |
| I3.b | Run it and record the result | Researcher | S | Result recorded either way |
| I4.a | Write a review in I-0002 of what the OVMF/QEMU platform exposes for identity (SMBIOS, ESRT, FMP), for supported platform update and for recovery, with links to the evidence and the unknowns stated | Researcher, Reviewer | M | Review merged; done 2026-12-07 (I-0002, parts 1 and 2) |
| C1.a | Reviewer checklist against the VERSIONS 0.2 exit criterion, item by item, with links | Reviewer | S | Checklist in the gate PR; written 2026-12-07 (I-0002), items 1 to 12 met, item 13 the owner's |
| C2.a | If the criterion is met: update VERSIONS, README, TODO and CHANGELOG; tag only if the owner asks. If not: list the gaps and stop | Researcher | S | Records agree |
| V1.a | Read the PI and the capsule and recovery sections; write source records | Researcher | M | Records in `sources/` |
| V2.a | Preregister I-0003 for Q-0002 and Q-0006 | Researcher | S | Merged before any 0.3 run |
| V3.a | Virtual platform update target; B-01 to B-06, B-02a and no-POST, repeated from identical snapshots; disposable VM images only | Developer (UEFI), Researcher | L | Each case recorded |
| H1.a | Scope of physical read-only work recorded | Owner | – | Done: D-0004 accepted 2026-12-06 |
| H2.a | Copy the small non-image files from the stick to a local backup folder. Erase and repartition only the disk that matches the stick's model, bus and size and is neither the boot nor the system disk; the script aborts otherwise. Layout: FAT32 "RELIVE" with the UEFI Shell as the removable-media boot file, `ReliveInventory.efi`, `startup.nsh` and a log folder; FAT32 "DEBIAN" with the files of the verified 13.8 netinst image. **Changed in H2 (2026-12-06):** one 4 GiB FAT32 "RELIVE" partition. It also holds the netinst kernel and initrd extracted from the verified ISO, plus a small initrd with the collection script; the rest of the stick stays unallocated | Developer (UEFI), Reviewer | M | Partitions verified from Windows; file hashes recorded |
| H2.b | Build the UEFI Shell from the same EDK II revision as the RELIVE images; write `startup.nsh` (find the stick's file system, run the inventory with ASCII output to the log folder, then `exit` back to the firmware) and a whitelist-only Linux collection script (ESRT entries, SMBIOS class fields, no serials or UUIDs) | Developer (UEFI), Reviewer | M | Reviewed; the shell part tried in QEMU first |
| H3.a | Preregister in I-0004 and record the Windows view without rebooting: ESRT entries from the registry and SMBIOS class fields; also record the exploratory facts seen during the environment check | Researcher | S | Recorded at class level |
| H4.a | Preregister; the owner boots the stick once from the one-time boot menu; the shell runs the inventory, exits, and the firmware continues to Windows. After login, read the log from the stick and Windows' last boot time | Owner, Researcher | S | Log and boot time recorded, or the failure recorded |
| H5.a | Preregister; the owner boots the "DEBIAN" partition, opens the installer shell and runs the collection script, which writes to the stick; then reboots into Windows. **Changed in H2 (2026-12-06):** H5 runs in the same boot as H4, with no typing. After the inventory the shell starts the netinst kernel; the installer's early command runs the collection script, writes to the stick and reboots into Windows. The installer itself is never used | Owner, Researcher | S | Output recorded, or the failure recorded |
| H6.a | Compare the UEFI, Linux and Windows views of ESRT, FMP and platform identity in I-0004 | Researcher, Reviewer | S | Comparison merged |
| E1.a | Machine profile format v1 (`relive-machine-profile=1`, `key=value`): SMBIOS types 0 to 3 without serials or UUIDs, ESRT/FMP entries. A validator with tests, and the format documented | Developer, Reviewer | S | Validator and tests merged |
| E1.b | Twin profile of the owner's PC from H3 only; fictional profiles for I3 and the 0.3 target | Researcher | S | Profiles merged, each value traced to a record |
| E2.a | Launcher: profile to QEMU `-smbios` arguments, disposable overlays and variables. Preregister the first I-0005 check (SMBIOS fields of the twin, read by Linux and by the inventory), then run it | Developer, Researcher | S | Result recorded either way |
| E3.a | `ReliveMachineDxe`: read `opt/org.relive/machine` through fw_cfg; install one read-only FMP instance per entry and the ESRT; refuse every write. OVMF build at edk2-stable202411 with the driver; record the build hash | Developer (UEFI), Reviewer | M | Builds reproducibly; the reviewer confirms that no write path exists |
| E3.b | Preregister and run the twin ESRT/FMP check (inventory, Linux; Windows after W) | Researcher | S | Result recorded either way |
| E4.a | Compare the twin with the physical views field by field (H3 to H6); answer Q-0007 for identity | Researcher, Reviewer | S | Comparison merged |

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
  6. `node --test prototype/model.test.js`, `python -m unittest discover -s scripts -p "test_*.py"`, `python scripts/check_local_links.py` and `git diff --check` run, results quoted as actually observed.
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
| D1 to D3 | Done | D-0003 accepted 2026-12-06 (items 1 to 3 as proposed) |
| H1 | Done | D-0004 accepted 2026-12-06 |
| H2 | Done | Stick written and verified 2026-12-06 (PR #27 to #29); I-0004 |
| H3 | Done | P1 supported (PR #26) |
| H4, H5 | Waiting for the owner's reboot | Stick ready; P3 to P7 preregistered |
| E | Started 2026-12-06 | D-0005, Q-0007 |
| E1 | Done | Profile format v1, validator and tests, twin and fictional profiles (PR #31) |
| E2 | Done (SMBIOS through `rehearse_usb.sh`) | I-0005 T1: all three predictions supported. The general launcher moves to E3 |
| E3 | Done | RELIVE OVMF image; two clean builds with identical hashes (`OVMF_CODE.fd` `8372f53d…`). I-0005 T2: twin ESRT and FMP visible to the inventory and to Linux; fail-closed controls supported. The FMP descriptors' lowest and last-attempt fields are not yet observed, because the inventory does not print them (#33, #34) |
| E4 | Preregistered (I-0005 T3); waiting for H4 and H5 | Field-by-field comparison with the physical views. The stick carries inventory 0.3.0 (I-0004 H2 amendment, #41 and #42), so the twin side is I2-twin |
| L1 | Done | A-31 and A-32: two of two ordinary offline Debian boots reached the login prompt at about 45 s; base disk unchanged (I-0002) |
| W1 | Done | W1.a: source record [S-0014](../sources/S-0014.md). W1.b: answer-file template and media script in `windows/` and `scripts/` (#38) |
| W2 | Done 2026-12-07 | A-33 refuted (product-key page). A-36 (TCG under WSL) passed it and was stopped at 69 minutes. On the native lab, A-58 under WHPX with `kernel-irqchip=on` and two vCPUs reached the Windows 11 lock screen in 11 minutes (I-0002). The disk had an unclean power-off: the guest ignored the ACPI power button |
| N | Decided 2026-12-06 ([D-0006](../decisions/D-0006.md)) | Host-native QEMU with WHPX, VM images on `RELIVE-LAB`, host-native builds, configurable through `lab/lab.json` |
| N1 | Done | N1.b: `RELIVE-LAB` (NTFS, 200 GiB) created as partition 3. Partitions 1 and 2 unchanged; stick files 10/10 before and after (I-0004 H2 amendment 2). N1.a: `lab/lab.json` with `scripts/lab.py` (validator, host check, accelerator probe: WHPX usable) and `scripts/lab_media.ps1` (guarded partitioning, check-only run passed) |
| N2 | Done 2026-12-07 | N2.a: `lab_boot.py`, `lab_install.py`, QMP over TCP. N2.b: Debian under WHPX in about 15 s (A-39 to A-41), and with two vCPUs (A-56). Windows under WHPX stalled with two or more vCPUs (A-43 to A-57) until the review found the cause: QEMU 11.1 runs this Windows 10 host on its legacy WHPX path, with QEMU's userspace APIC. With `-accel whpx,kernel-irqchip=on`, Setup appears in 30 s (A-57a). A-45 and A-52d did not apply their factors (review in I-0002; S-0018). Native TCG works too (A-48) | Environment check in I-0002: WHPX refuses the SMM (Secure Boot) firmware, `hyperv=on` is refused on this host, and this QEMU has no TPM device |
| N2.c | Answer-media builder done | `make_answer_media.py` with `iso9660.py`, 32 unit tests, and a Windows mount check; `--skip-hardware-check` per [S-0017](../sources/S-0017.md) |
| N3 | Not started | A Visual Studio 2026 and 2022, NASM 2.16.01 and LLVM 22.1.8 are installed. `iasl` is missing |
| W3 | W3.a done 2026-12-07 | A-59 to A-75 (I-0002): base v2 boots six of six times (A-66, 10 to 15 s to the lock screen). With two vCPUs and the Hyper-V controller a forced reset faults in WHPX (exit code 4) at any phase (A-67, A-73), reproduced without Windows (A-74); with the userspace controller Windows stalls at the boot logo (A-75). Routes: one vCPU, or two vCPUs with cold restarts (A-77 forced, A-79 guest-requested; H-R1: the second vCPU is not parked at a warm reset). A-64: sign-in; A-65: shutdown. Next: W4.0 |
| W4 | Done 2026-12-07 | A-80 (I-0002): the UEFI Shell on the W4 disk runs the inventory (`FMP count=0`, `ESRT absent`) and then the Windows Boot Manager; lock screen at 15 s, 2 of 2. Next: I4 part 2, C1 |
| I1 | Done, with a limit | I1.b: [S-0015](../sources/S-0015.md), DSP0134 3.10.0, types 0 to 3. I1.a: S-0001, read 2026-12-05, plus [S-0016](../sources/S-0016.md), the EDK II headers. UEFI 2.11 chapter 23 could not be re-read (HTTP 403, Cloudflare challenge, not bypassed). Capsule update was not re-read |
| I2 | Done | Inventory 0.3.0: SMBIOS types 0 to 3 from a whitelist, plus the FMP lowest and last-attempt fields. Two identical builds (`8b9f8668…`). I-0005: the remainder of T2-P1 is supported; regression clean |
| I3 | Done | A-34 and A-35 (I-0002): two machines differing only in the fictional type 2 board version. The inventory and Linux report 1.0 and 1.1 exactly, and nothing else changed. All three predictions supported |
| L2 | Done | A-37 and A-38 (I-0002): the inventory runs from a separate FAT disk through the UEFI Shell, and the shell then starts the installed Debian loader. The login prompt appears at about 45 s, two of two; base disk unchanged |
| I4 | Parts 1 and 2 written (I-0002) | The OVMF/QEMU platform's identity, update and recovery exposure, and the Windows path under WHPX (A-58 to A-80), with evidence links and unknowns. The physical comparison (H6, E4) follows |
| H6 | Waiting for H4 and H5 | |
| C, V | Not started | |

## 7. Open points for the owner

1. D-0003 (Windows route) and D-0004 (physical read-only scope) are decided. Their limits stay in force until a new decision.
2. **Exact hardware identity in records.** Answered 2026-12-06: the owner agreed. Model-level and firmware-level values may be recorded; per-unit identifiers stay excluded (D-0004 owner answer, D-0005 item 1).
3. **Existing worktrees** `RELIVE-work` and `RELIVE-replay` from earlier sessions: still untouched. Both of their branches are merged into `main`. `RELIVE-work` holds one untracked file that is not in `main`, `iterations/logs/A-25-preview.png`, which would have to be kept or reviewed before any removal. Nothing is removed without the owner's word.
