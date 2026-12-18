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
| Build 3 | Developer | Claude Code | none: role default | ANALYSIS-026, QA-026, task 3.2 notes | inline handoff | none | Received |
| QA 3 | QA | Claude Code | none: role default | Completion: task 3.1, rechecks of ANALYSIS-026 and QA-026, notes of 3.2 | `qa-003.md`, `screenshots/qa-003-*.png` | QA-041–060 | Received |
| Analysis 3 | Code analyzer | Claude Code | none: role default | Completion: whole change `e58ecef..b0e390a`, rechecks, notes of 3.2 | `analysis-003.md` | ANALYSIS-041–060 | Received |
| Build 4 | Developer | Claude Code | none: role default | ANALYSIS-042, 043, 044 | inline handoff | none | Received |
| Analysis 4 | Code analyzer | Claude Code | none: role default | Fix recheck: ANALYSIS-042, 043, 044 | `analysis-004.md` | ANALYSIS-061–070 | Received |
| Build 5 | Developer | Claude Code | none: role default | ANALYSIS-043, one sentence | inline handoff | none | Received |
| Analysis 5 | Code analyzer | Claude Code | none: role default | Docs recheck: ANALYSIS-043 | `analysis-005.md` | ANALYSIS-071–075 | Received |
| Build 6 | Developer | Claude Code | none: role default | TRIAL-001 | inline handoff | none | Received |
| QA 4 | QA | Claude Code | none: role default | Recheck of TRIAL-001 | `qa-004.md` | QA-061–070 | Received |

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
| ANALYSIS-026 | [Analysis 2](analysis-002.md) | Reading an unchanged file: Symbolic link (Windows junction) | suggestion | No, but taken along in Build 3: the spec scenario expects the link's target | verified | Build 3 | [Analysis 3](analysis-003.md) |
| QA-026 | [QA 2](qa-002.md) | All files with a Windows junction | warning | Yes for the double entry, which this step adds; the part about opening is ANALYSIS-026 | verified | Build 3 | [Analysis 3](analysis-003.md) |
| ANALYSIS-041 | [Analysis 3](analysis-003.md) | 1.2, junction lookup | suggestion | No | dismissed | PM | Kept: the branch is right for a junction that holds only nested repositories and for git versions that list a junction itself; 4 lines |
| ANALYSIS-042 | [Analysis 3](analysis-003.md) | 1.2, `IsLinkToFolder` copies `ContainsLink` | suggestion | No, taken along with ANALYSIS-043 | verified | Build 4 | [Analysis 4](analysis-004.md) |
| ANALYSIS-043 | [Analysis 3](analysis-003.md) | 3.2, two sentences in the notes | suggestion | Yes: task 3.2 asks for notes that match the code | verified | Build 5 | [Analysis 5](analysis-005.md) |
| ANALYSIS-044 | [Analysis 3](analysis-003.md) | 2.1, 2.3, two leftovers in the interface | suggestion | No, taken along with ANALYSIS-043 | verified | Build 4 | [Analysis 4](analysis-004.md) |
| QA-041 | [QA 3](qa-003.md) | 3.2, wording of the conflict folder | suggestion | No | duplicate | ANALYSIS-043 | Same sentence as the first part of ANALYSIS-043 |
| QA-042 | [QA 3](qa-003.md) | WebKit test of the widest CJK line (`code-diff-view.spec.ts:617`) | suggestion | No: it fails as often on `e58ecef` (5 of 8) as on this change; the file is not touched here | deferred | Step 13 or the next macOS check | Recorded by the PM from QA 3's observation, which QA did not number |
| TRIAL-001 | User trial, 2026-12-18 | Step 5's close question: a horizontal scrollbar appears in the question while the raccoon moves into it, and disappears after | warning | Yes: the user asked to get rid of it before the merge | verified | Build 6 | [QA 4](qa-004.md) |

## User trial, 2026-12-18

The user tried the build of `a612556` on Windows with [trial-script.md](trial-script.md). Item 1.5: when the tab is closed while the raccoon is still moving, the question shows a horizontal scrollbar for a moment (TRIAL-001). The user keeps all ten choices made in their place. The user also asked for file icons like VS Code's in the file lists; that is a new wish, recorded in the roadmap, not part of this step. The user passed the rest of the script (sections 2 to 5), which approves the merge into the local `main` once TRIAL-001 is verified.

### Build 6

The question is a native dialog, which scrolls by default; the steam around the arriving and leaving raccoon reaches about 22 px past its right edge, so a scrollbar shows until the steam fades. Build 6 lets the question's dialog overflow (`overflow: visible`), so the steam drifts over its edge as elsewhere; the command panel is unchanged. Eight browser tests sample the dialog on every frame (light and dark, 800 by 500 and 1920 by 1080, normal and calm). Developer checks on Windows: Release build with 0 warnings, format, interface 628, full Edge suite 286 passed, 56 skipped, 1 failed (`overlays.spec.ts:78`, unrelated, passed when its file was rerun; step 6's QA saw the same flake), WebKit for Windows on `overlays` and `mascot` 47 passed, 2 skipped. Handed off at `head=690050c baseline=690050c files=3 diff=bdc59d1ea67b untracked=0/e3b0c44298fc`, which includes the PM's roadmap edit; confirmed by the PM.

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

### Build 3 and the move onto step 5

Build 3 opens an untracked junction as a link with its target, shows a junction with changes below it once (the folder of changes stays, as git reports it; the PM accepts this rule), hides a folder in All files once it is read and holds nothing to show, and wrote the notes of task 3.2 in their own section with the known limitations. Developer checks: Release build with 0 warnings, format, .NET 360, interface 622, Edge 273 passed and 55 skipped, WebKit for Windows 64 passed and 7 skipped. Handed off at `head=aaaeca6 baseline=aaaeca6 files=38 diff=6555132929ba untracked=6/6e12ffadaa73`, confirmed by the PM.

To review the step on its final base, the PM committed the work after a hygiene search as `cdb1b3c`, a working commit that is not the completion commit, and rebased it onto step 5's last commit `e58ecef` without conflicts: the branch head is now `b0e390a`. The completion review runs on that commit.

### Analysis 3

[Analysis 3](analysis-003.md), the code completion review, matched `b0e390a` before and after and verified ANALYSIS-026 and QA-026. The design and spec deltas match the final code; the rebase kept the same patch ID, so nothing was dropped or duplicated; All files costs nothing while it is off, and the tree list is 9 ms slower at 20,000 changed files. ANALYSIS-043 (two sentences in the notes) must be fixed; 042 and 044 are taken along in the same small round; 041 is dismissed. The analyzer's remark about uncommitted `details-panel` edits in the main checkout refers to files whose content equals the commit (stale file times), checked by the PM on 2026-12-17; they are not edits.

### QA 3

[QA 3](qa-003.md), the completion run of task 3.1, matched `b0e390a` before and after. Release build with 0 warnings, format, .NET 360, interface 622 and the full Edge suite (273 passed, 55 skipped) passed. WebKit for Windows on six spec files: 89 passed, 8 skipped, 1 failed; the failure is the CJK line test of step 3, intermittent and as frequent on `e58ecef`, recorded as QA-042 and deferred. ANALYSIS-026, QA-026 and the conflict folder were verified with real junctions and a real merge; request validation and the no-write proof passed; the rebase kept both changes' notes. The PM looked at `qa-003-all-files-light.png`. QA-041 duplicates part of ANALYSIS-043.

### Build 4

Build 4 corrected the two sentences of ANALYSIS-043 (which covers QA-041), replaced `IsLinkToFolder` with `FileDiffReader.ContainsLink` (stricter: it also checks the folders above), removed `Node.count` and moved the plain list in `previousAndNext` after the unchanged branch. Developer checks: Release build with 0 warnings, format, .NET 360, interface 622, and three spec files in Edge (64 passed, 7 skipped). Handed off at `head=b0e390a baseline=e58ecef files=38 diff=a31db56671a2 untracked=0/e3b0c44298fc`.

### Analysis 4

[Analysis 4](analysis-004.md) matched the target before and after, ran the .NET (360) and interface (622) tests in a copy, and verified ANALYSIS-042 (the stricter link check changes nothing a user sees; a hand-made request for a path below a link still ends in the same 404) and ANALYSIS-044. ANALYSIS-043 is half fixed: "It comes back only after Collapse all and a refresh" is wrong, because a new change list makes the store read every folder with a change again; a probe on the whole store showed the folder never returns. The wrong wording came from Analysis 3's proposal. Build 5 deletes the sentence.

### Build 5 and Analysis 5

Build 5 deleted the wrong sentence. [Analysis 5](analysis-005.md) matched the target before and after, verified ANALYSIS-043 from the text, and ran the hygiene search over the 19 text files and the pictures to commit: no personal value; the `D:/Code` paths in this ledger and the handoff hold no account name. The `qa-003-*` pictures are byte-identical to `dev-002-*`, because both came from the same screenshot spec; both stay as the evidence of their rounds.

## Completion assessment

Tasks 1.1 to 3.2 are complete on 2026-12-18 at `head=b0e390a baseline=e58ecef files=38 diff=e648364c90fa untracked=0/e3b0c44298fc`, committed on top of `b0e390a`. No finding is open except QA-042, deferred and older than this step. Task 3.3, the merge into the local `main` and the roadmap result, waits for the user's trial and approval, after step 5's. Not verified: macOS (WebKit for Windows is not a Mac check) and the native window.

### Closure, 2026-12-18

[QA 4](qa-004.md) sampled every frame of 40 closing flows in Edge (both themes, 800 by 500, 1920 by 1080, 125 % zoom, calm mode): no scrollbar in the question, the page or the body; a long repository name wraps inside the box; the command panel is unchanged. Four of the eight new tests fail with the old style; the four calm ones cannot, because calm mode has no steam. `mascot` and `overlays` three times in Edge: 141 passed, 6 skipped; once in WebKit for Windows: 47 passed, 2 skipped. The user passed the trial and approved the merge. Task 3.3 is complete; merged into the local `main` as a fast-forward, with no push. Not verified: macOS and the native window for the scrollbar fix.
