# Findings: browse-unchanged-files

Orchestrator-owned ledger. Preserve entries and dated history across rechecks, resumption and archive.

## Current orchestrator

- Client / version: Claude Code 2.1.352
- Session identity: 34600cc8-e160-42ff-b16f-c6627b7385c9
- Since (UTC): 2026-12-17 23:00
- Previous owner: none

## Gates

- Gate A: on 2026-12-17 the user asked for steps 5a and 6 to be built overnight and let the PM approve both plans. The PM approved this plan on 2026-12-17 after `openspec validate --strict` passed.
- Gate B, merge into the local `main`: waits for the user, after step 5's own gate B.
- Nothing is pushed. The branch `change/browse-unchanged-files` is built in the worktree `D:/Code/ZeusApps.Git.5a`. It starts at `aaaeca6`, step 5's phase 4 commit, so it can run while step 5's acceptance runs; the PM rebases it onto step 5's phase 5 commit before task 3.2.

## Choices for the user's review

The PM made these choices in place of the user. Each can change after the trial.

1. All files is a third mode beside List and Tree, remembered like them. List and Tree keep showing changes only.
2. Folders with changes start expanded; other folders are read only when opened, and Expand all does not read the whole repository.
3. Versions: a commit shows itself, a stash what it saved, a comparison its second side, the staged group the index, the unstaged group the working folder.
4. In the uncommitted changes, unchanged files appear only in the unstaged group.
5. An unchanged file opens read-only in one column in both layouts, and Markdown follows the remembered Rendered or Source choice.
6. Previous and next file skip unchanged files, so reading a change file by file stays as fast as today.
7. Unchanged files are dimmed and have no badge.
8. A file that is only staged appears dimmed in the unstaged group of All files, because the working folder holds the same content as the index.
9. In All files, changed file names are a little bolder and darker than elsewhere, so unchanged names can stay quiet but readable.
10. The file list's right-click menu offers no mode switch, as before; All files is in the mode buttons and the command panel.

## Assignments and reservations

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code | none: role default | Tasks 1.1–1.3 and 2.1–2.3 | inline handoff, `screenshots/dev-001-*.png` | none | Received |
| QA 1 | QA | Claude Code | none: role default | Milestone: tasks 1.1–2.3 | `qa-001.md`, `screenshots/qa-001-*.png` | QA-001–025 | Received |
| Analysis 1 | Code analyzer | Claude Code | none: role default | Milestone: tasks 1.1–2.3 | `analysis-001.md` | ANALYSIS-001–025 | Received |
| Build 2 | Developer | Claude Code | none: role default | Fixes: ANALYSIS-001–008, QA-001–003 | inline handoff, `screenshots/dev-002-*.png` | none | Received |
| QA 2 | QA | Claude Code | none: role default | Fix recheck: QA-001–003, ANALYSIS-001, 002, 005 and regression | `qa-002.md`, `screenshots/qa-002-*.png` | QA-026–040 | Received |
| Analysis 2 | Code analyzer | Claude Code | none: role default | Fix recheck: ANALYSIS-001–008 | `analysis-002.md` | ANALYSIS-026–040 | Received |
| Build 3 | Developer | Claude Code | none: role default | ANALYSIS-026, QA-026, task 3.2 notes | inline handoff | none | Assigned |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 2.1, All files (conflicted files) | warning | Yes: a conflicted file shows as unchanged with its markers | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 2.1, design decision 6 (refresh) | warning | Yes: a refresh reads closed and failed folders again and can stack | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 1.1, working folder listing | suggestion | No, taken along | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 1.1, 1.2, number of git processes | suggestion | No: `rev-list` and `ls-tree -l` taken along; batching folder requests deferred until a measurement shows a delay | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | 1.2, nested repository | suggestion | No, taken along: it is a bug a user meets | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-006 | [Analysis 1](analysis-001.md) | 2.3, list order written three times | suggestion | No, taken along | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-007 | [Analysis 1](analysis-001.md) | 1.2, test of a link in a parent folder | suggestion | No, taken along | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-008 | [Analysis 1](analysis-001.md) | 1.2, `Preview` and endings rule | suggestion | No, taken along | verified | Build 2 | [Analysis 2](analysis-002.md) |
| QA-001 | [QA 1](qa-001.md) | 1.1, design decision 3 (links) | warning | Yes: the plan says a link is never followed; names outside the repository are listed | verified | Build 2 | [QA 2](qa-002.md) |
| QA-002 | [QA 1](qa-001.md) | 3.1 pictures | suggestion | No, taken along: two pictures are stale | verified | Build 2 | [QA 2](qa-002.md) |
| QA-003 | [QA 1](qa-001.md) | All files: unchanged rows quieter | suggestion | No, taken along: in dark the difference is small (12.5 against 8.3 to 1), which the PM also saw | verified | Build 2 | [QA 2](qa-002.md) |
| ANALYSIS-026 | [Analysis 2](analysis-002.md) | Reading an unchanged file: Symbolic link (Windows junction) | suggestion | No, but taken along in Build 3: the spec scenario expects the link's target | assigned | Build 3 | Pending |
| QA-026 | [QA 2](qa-002.md) | All files with a Windows junction | warning | Yes for the double entry, which this step adds; the part about opening is ANALYSIS-026 | assigned | Build 3 | Pending |

## Finding details and history

### Build 1

Build 1 delivered tasks 1.1 to 2.3 in the worktree, handed off at `head=aaaeca6 baseline=aaaeca6 files=36 diff=91706aa2d0f4 untracked=6/f8eaef6d77f1`, confirmed by the PM. Developer checks: Release build with 0 warnings, format, .NET 357, interface 617, Edge 270 passed and 55 skipped, `all-files.spec.ts` 23 passed in WebKit for Windows. Choices beyond the plan are in the developer's handoff; those the user would notice: unchanged files show "Unchanged" and the version ("In commit …", "In the index", "In the working folder"); an unchanged file that gets changes says "This file has changes now." with Close; the file list's context menu has no mode entries today, so All files was not added there, and "Open changes" reads "Open file" for an unchanged row. The PM looked at two pictures and asks the reviewers to check that unchanged rows look quieter than changed ones, and the empty band under the header of an unchanged file.


### Analysis 1

[Analysis 1](analysis-001.md) matched the target before and after. Two warnings: a conflicted file also appears as unchanged in the unstaged group (ANALYSIS-001), and a refresh reads every folder ever read, not only the open ones, in batches that are not aborted (ANALYSIS-002). Six suggestions are taken along; batching the folder requests waits for a measurement on a large repository. No problem with the version mapping, the reuse of the diff reader's helpers, the store's feature count or the cost while All files is off (20,000 entries: 8 ms per list build). The analyzer's question: should a file that is only staged appear dimmed in the unstaged group? The PM decided yes: that group shows the working folder against the index, where the file is unchanged, just as a partly staged file appears in both groups. Recorded for the user's review. The fixes wait for QA 1, so one build takes both.

### QA 1

[QA 1](qa-001.md) matched the target before and after. Release build with 0 warnings, format, .NET 357, interface 617, Edge 270 passed and 55 skipped, and six touched spec files in WebKit for Windows (118 passed, 8 skipped). Reading the working folder wrote nothing: the index, `git status` and `git ls-files -s` were identical after 34 calls, and every refused path was refused. 20,000 files showed in 484 ms and scrolled smoothly. QA-001 blocks: an untracked junction to a folder outside the repository is listed with the names of its files, against design decision 3 (contents were not readable). The band the PM saw is only in stale pictures (QA-002). Unchanged rows differ only by text color; QA-003 makes the difference clearer.

### Build 2

Build 2 fixed the three blocking findings and the eight taken along, handed off at `head=aaaeca6 baseline=aaaeca6 files=37 diff=76e2dad15151 untracked=6/ea2e369a8043`, confirmed by the PM. A link or junction in the working folder is now one entry that does not expand; a conflicted file appears once; a refresh reads only the open folders, with an abort and a ticket per batch. Previous and next now come from the list itself. For QA-003, changed names in All files use the strong text color at weight 500 while unchanged names keep the muted color, and a browser test checks both against a contrast floor in light and dark; the PM looked at `dev-002-all-files-dark.png`. Developer checks: Release build with 0 warnings, format, .NET 360, interface 619, Edge 272 passed and 55 skipped, three spec files in WebKit for Windows 63 passed and 1 skipped, and three mutation proofs for the link checks. Known small edge: a joined folder line can show only its first part after a refresh until it is opened again.

### Analysis 2

[Analysis 2](analysis-002.md) matched the target before and after and verified ANALYSIS-001 to 008. New ANALYSIS-026: git for Windows walks into a junction and never lists the junction itself, so the entry that Build 2 shows as a link cannot be opened ("The file is not in this version"). Nothing outside the repository is read. Taken along in Build 3, because the spec's Symbolic link scenario expects the target. For task 3.2 the notes record two known limitations: the joined folder line that loses its second part after a refresh, and the short time between git's listing and the read of a working folder file.

### QA 2

[QA 2](qa-002.md) matched the target before and after and verified QA-001 (for the listing), QA-002, QA-003 (changed names 14.6 and 15.4 to 1, unchanged 5.2 and 8.3 to 1, and the test fails on two mutations), ANALYSIS-001 with a real conflict, ANALYSIS-002 and ANALYSIS-005. The no-write proof passed again. Release build, format, .NET 360, interface 619, Edge 272 passed and 55 skipped, and WebKit for Windows 63 passed and 7 skipped passed. New QA-026: git for Windows reports the files inside an untracked junction as untracked changes, so All files shows the junction twice, as a folder of changes and as a link, and the link entry cannot be opened (the same fact as ANALYSIS-026). Git's own report predates this step and a terminal shows the same, so the PM records it as a known limitation instead of working around git. Build 3 shows the junction once, opens it as a link with its target, and writes the notes of task 3.2. QA also saw that, during a conflict, a folder whose only file is conflicted shows in the unstaged group and opens empty; Build 3 takes it along if it is simple.

## Completion assessment

Not started.
