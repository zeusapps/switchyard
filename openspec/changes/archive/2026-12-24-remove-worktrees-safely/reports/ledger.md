Ledger format: 1

# Ledger: remove-worktrees-safely

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-24T21:59Z
- Stage: closed
- Target: base `7dae974`, the commit "Step 9a: staged files of a gone worktree are named"
- Waiting for the user: nothing
- Next: the items on the macOS checklist

## Current orchestrator

- Client / version: Claude Code
- Session identity: Claude Code main session of 2026-12-23 (PM)
- Since (UTC): 2026-12-23T22:46Z
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-23 | Removal comes before creation; links must be safe; a check for files in use that names the program; deleting the branch as a choice; cleanup of finished worktrees | Roadmap step 9a |
| 2026-12-23T22:46Z | For the night's work: only the plan of this step. The user approves it in person | No build before gate A |
| 2026-12-24T15:54Z | Gate A: approved the plan. The build is on its own branch | No merge and no push before the user has tried it |
| 2026-12-24T16:27Z | Chosen by the PM: ignored folders alone, such as build output, are named in the question but do not count as lost work, so the cleanup chooses such worktrees at first (other option: they count, and nearly no worktree is chosen) | To be shown at gate B |
| 2026-12-24T17:38Z | Chosen in the build: the cleanup never deletes branches (other option: one choice for the merged ones); the first focus is on Cancel also when nothing would be lost; marks are words, `merged` and `remote gone` | To be shown at gate B |
| 2026-12-24T21:18Z | Gate B: the user approved after the trial: push of the branch, the merge into `main` and its push when the Windows checks pass, and the clean-up. The two choices above are kept, except that the cleanup got a choice to delete merged branches (off at first), with checkmarks and exclamation marks in the question | No release |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code / role default | none | Group 1: tasks 1.1-1.5, and the server part of 3.1 | the commit "Step 9a: build starts" | 2026-12-24T15:54Z | 2026-12-24T16:27Z | handed off, one question | inline handoff; target `head=67a0019 files=26 diff=33e2bf2ac708 untracked=15/1b0d8405fad9` (PM re-ran it, matches) | none |
| Build 2 | Developer | Claude Code / role default | none | Task 1.6 | the commit "Step 9a: the server part of the removal" | 2026-12-24T16:27Z | 2026-12-24T16:48Z | handed off | inline handoff; target `head=d588079 files=26 diff=af5473c84fab` (PM re-ran it, matches) | none |
| Build 3 | Developer | Claude Code / role default | none | Group 2: tasks 2.1-2.3, and the interface part of 3.1 | the commit "Step 9a: a last look before files are deleted" | 2026-12-24T16:48Z | 2026-12-24T17:38Z | handed off | inline handoff; target `head=7e69aaa files=55 diff=68cfbfa6d215 untracked=17/c5786748821b` (PM re-ran it, matches) | none |
| qa-001 | QA | Claude Code / role default | none | Final review of the whole change, with the full browser suite in Edge | the commit "Step 9a: menus, question, marks and cleanup" | 2026-12-24T17:38Z | 2026-12-24T18:38Z | completed: two warnings, one suggestion | `reports/qa-001.md` | QA-001 to QA-030 |
| analysis-001 | Code analyzer | Claude Code / role default | none | Final review of the whole change | the commit "Step 9a: menus, question, marks and cleanup" | 2026-12-24T17:38Z | 2026-12-24T18:38Z | completed: three warnings, six suggestions | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-030 |
| Build 4 | Developer | Claude Code / role default | none | Fix round 1: ANALYSIS-001 to 003, 005, 007 to 009, QA-001 to 003, and a faster cleanup list | the commit "Step 9a: final reviews triaged" | 2026-12-24T18:38Z | 2026-12-24T19:07Z | handed off | inline handoff; target `head=7bb32a1 files=59 diff=55859fc65cb2` (PM re-ran it, matches) | none |
| qa-002 | QA | Claude Code / role default | none | Recheck of QA-001 to QA-003, and a start in a worktree | the commit "Step 9a: fix round 1" | 2026-12-24T19:07Z | 2026-12-24T19:33Z | completed: one warning | `reports/qa-002.md` | QA-031 to QA-040 |
| analysis-002 | Code analyzer | Claude Code / role default | none | Recheck of ANALYSIS-001 to 003, 005, 007 to 009 | the commit "Step 9a: fix round 1" | 2026-12-24T19:07Z | 2026-12-24T19:33Z | completed: no new finding | `reports/analysis-002.md` | ANALYSIS-031 to ANALYSIS-040 |
| Build 5 | Developer | Claude Code / role default | none | Fix round 2: QA-031, and plain words for a folder that cannot be read | the commit "Step 9a: fix round 1 rechecked" | 2026-12-24T19:33Z | 2026-12-24T19:45Z | handed off | inline handoff; target `head=e250268 files=59 diff=de99e4a18c72` (PM re-ran it, matches) | none |
| qa-003 | QA | Claude Code / role default | none | Recheck of QA-031 | the commit "Step 9a: fix round 2" | 2026-12-24T19:45Z | 2026-12-24T19:55Z | completed: no new finding | `reports/qa-003.md` | QA-041 to QA-050 |
| Build 6 | Developer | Claude Code / role default | none | Tasks 2.4 and 2.5 | the commit "Step 9a: plan the checkmarks of the question" | 2026-12-24T20:10Z | 2026-12-24T20:36Z | handed off | inline handoff; target `head=6f2c65b files=59 diff=6378f8124080` (PM re-ran it, matches) | none |
| qa-004 | QA | Claude Code / role default | none | Tasks 2.4 and 2.5, on the trial package | the commit "Step 9a: checkmarks, and branches in the cleanup" | 2026-12-24T20:36Z | 2026-12-24T20:45Z | completed: one warning | `reports/qa-004.md` | QA-051 to QA-060 |
| Build 7 | Developer | Claude Code / role default | none | QA-051 | the commit "Step 9a: changes from the trial reviewed" | 2026-12-24T20:45Z | 2026-12-24T21:04Z | handed off | inline handoff; target `head=cced9d1 files=59 diff=199d8a786dbf` (PM re-ran it, matches) | none |
| qa-005 | QA | Claude Code / role default | none | Recheck of QA-051 | the commit "Step 9a: staged files of a gone worktree are named" | 2026-12-24T21:04Z | 2026-12-24T21:12Z | completed: no new finding | `reports/qa-005.md` | QA-061 to QA-070 |

## Findings

Open 0 · deferred 2 · verified 12 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 1.3, 1.4 | warning | yes: a file in use in git's own folder leaves a broken worktree, and the app says that nothing was removed | verified | Build 4 | [analysis-002](analysis-002.md) |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 1.3 | warning | yes: Switchyard, started in the worktree, blocks the removal and does not name itself | verified | Build 4 | [analysis-002](analysis-002.md) |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 1.2 | warning | yes: on macOS a link to a read-only file makes the file behind it writable | verified | Build 4 | [analysis-002](analysis-002.md) |
| QA-001 | [qa-001](qa-001.md) | 1.1 | warning | yes: a link that leads nowhere refuses the removal with a raw line of git | verified | Build 4 | [qa-002](qa-002.md) |
| QA-002 | [qa-001](qa-001.md) | 1.1 | warning | yes: files in the folder of a submodule that was never initialized are deleted without a word | verified | Build 4 | [qa-002](qa-002.md) |
| QA-003 | [qa-001](qa-001.md) | 2.2 | suggestion | no, taken in: Try again fails after a cleanup from the repository's only tab | verified | Build 4 | [qa-002](qa-002.md) |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | 1.5 | suggestion | no, taken in: two git processes at each read of the sidebar that are not needed | verified | Build 4 | [analysis-002](analysis-002.md) |
| ANALYSIS-007 | [analysis-001](analysis-001.md) | 1.1, 1.4 | suggestion | no, taken in: unused parts | verified | Build 4 | [analysis-002](analysis-002.md) |
| ANALYSIS-008 | [analysis-001](analysis-001.md) | 1.5 | suggestion | no, taken in: a worktree finished more than 90 days ago gets no mark | verified | Build 4 | [analysis-002](analysis-002.md) |
| ANALYSIS-009 | [analysis-001](analysis-001.md) | 3.1 | suggestion | no, taken in as a known limit: on macOS a program that stands in the folder does not stop the removal | verified | Build 4 | [analysis-002](analysis-002.md) |
| QA-031 | [qa-002](qa-002.md) | 1.5, "New branch" | warning | yes: where git keeps no reflog, a new branch is marked as merged and chosen at first in the cleanup | verified | Build 5 | [qa-003](qa-003.md) |
| QA-051 | [qa-004](qa-004.md) | 2.4, "Say what will be lost" | warning | yes: staged files of a worktree whose folder is gone are dropped without a word, beside a checkmark in the cleanup | verified | Build 7 | [qa-005](qa-005.md) |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 1.5 | suggestion | no: other tabs are checked one after the other after each removal | deferred | unassigned | pending |
| ANALYSIS-006 | [analysis-001](analysis-001.md) | 1.4 | suggestion | no: one walk of the folder too many | deferred | unassigned | pending |

## History

### 2026-12-23T22:46Z · Planned

- The PM probed git and Windows in throwaway repositories; the results are in `design.md`.

### 2026-12-24T15:54Z · Build starts

- `main` with steps 8h, 8i and 8j merged in; the plan stays valid.
- Taken along from step 8j (QA-072): a tab whose worktree was just removed can say that files are left in a folder that is gone. The removal in the app must not end in that message.

### 2026-12-24T16:27Z · Group 1 built

- On Windows: Release build with 0 warnings; 1125 .NET tests, before two small corrections; after them the build, the format and the new test classes 5 times, 33 of 33. Not run: macOS.
- The developer found that `git branch -d` refuses a merged branch when the local `main` is behind. The design now checks the merge itself. The PM adds three points to task 1.6 that keep the rule that nothing is lost without a word.
- Known limits: for a path of 260 characters or more the Restart Manager is not asked, so a program that runs from there ends as files that are left, with Try again.

### 2026-12-24T16:48Z · Task 1.6 built

- On Windows: Release build with 0 warnings; 1130 .NET tests; the new test classes 5 times, 38 of 38; format. Not run: macOS. The PM read the change.
- Known limits: the last look compares names, not contents; a program that writes into the renamed folder after it can lose that file.

### 2026-12-24T17:38Z · Group 2 built

- On Windows: Release build with 0 warnings; 987 interface tests; format; six specs in Edge and in WebKit, 140 passed and 22 skipped in each; the new spec 5 times in each engine, 35 of 35. The .NET code did not change. Not run: macOS, the full browser suite. The PM looked at the pictures.
- Known limit: the menu does not know about a lock or a submodule. The window opens, says why the worktree cannot be removed, and has no button for it.

### 2026-12-24T18:38Z · Final reviews triaged

- qa-001, on Windows: Release build; 1130 .NET tests; 987 interface tests; format; the full browser suite in Edge 644 passed, 118 skipped; the changed specs in WebKit 140 passed, 22 skipped. In the running app, on throwaway repositories, no trial changed anything behind a link, left a half removal, or harmed another worktree, branch or program. Not tried: macOS, the real window.
- analysis-001: no path behind a link on Windows, no deadlock, no step that leaves the folder renamed without a word.
- The cleanup list read one worktree after the other, about 0.5 s each. The PM takes a faster read into the round.
- Known limit, kept: when the app is killed during a removal, git lists the worktree as missing while its files are in the folder with `.removing-` in its name.

### 2026-12-24T19:07Z · Fix round 1 built

- On Windows: Release build with 0 warnings; 1135 .NET tests; the removal and launcher classes 5 times, 63 of 63; interface tests; format; three specs in Edge and in WebKit, 67 passed and 18 skipped in each. Not run: macOS, the smoke test.
- One part of ANALYSIS-007 stays: two small git helpers are not merged, because the shared ones do not name git's folder.
- The app and the launcher leave the folder in which they were started; that reaches the startup code, so QA looks at it too.
- The commit "Step 9a: final reviews triaged" has only the reports and the brief; the triage in this file came with the next commit.

### 2026-12-24T19:33Z · Fix round 1 rechecked

- qa-002, on Windows: Release build; 1135 .NET tests; 988 interface tests; format; four specs in Edge and in WebKit, 85 passed and 20 skipped in each. The packaged app, started with `.` in a worktree and with no window, lets that worktree be removed. The cleanup list of 60 worktrees takes 8.6 s, before 28.7 s; their removal takes 72 s. Not tried: macOS, the real window, the full browser suite on this version.
- analysis-002, by reading: all points verified.
- QA-031 comes from ANALYSIS-008: no reflog can also mean that git keeps none.

### 2026-12-24T19:45Z · Fix round 2 built

- On Windows: Release build with 0 warnings; 1137 .NET tests; the removal classes 3 times, 44 of 44; format. The interface did not change.

### 2026-12-24T19:55Z · Reviews passed

- qa-003, on Windows: Release build; the removal classes 43 of 43; four specs in Edge 85 passed, 20 skipped; the trial package with no window, on repositories of QA. Not run on the last version: the full browser suite, macOS, the smoke test; the hosted checks run them after the push.
- The trial package and seven example worktrees are ready for the user.

### 2026-12-24T20:10Z · Change from the trial

- The user asked during the trial for green checkmarks beside what the question has verified, and for an exclamation mark beside each check that fails: task 2.4. The user also decided that the cleanup gets a choice to delete merged branches: task 2.5. The trial goes on.
- The PM's choices: a checkmark only for a line that is checked and safe; the cleanup window has one such line for each worktree with nothing to lose, because a list of many would be hard to read.

### 2026-12-24T20:36Z · Changes from the trial built

- On Windows: Release build with 0 warnings; 997 interface tests; the removal specs in Edge and in WebKit; sidebar and repository-tabs in Edge; format. No server change. The PM read the change and looked at the pictures.

### 2026-12-24T20:45Z · Changes from the trial reviewed

- qa-004, on Windows: 997 interface tests; format; the removal, overlay and theme specs, 45 passed and 16 skipped in Edge and in WebKit; with real git the choice deleted only the branches that the window named, and no branch on a remote changed. Not run: the full browser suite, macOS, the real window.
- QA-051: the PM chose to read the staged files and name them, not only to drop the checkmark, because the question must name all that is lost.

### 2026-12-24T21:04Z · QA-051 built

- On Windows: Release build with 0 warnings; 1144 .NET tests; the removal classes 3 times, 51 of 51; 998 interface tests; the removal spec in Edge and in WebKit; format.

### 2026-12-24T21:12Z · QA-051 verified

- qa-005, on Windows: Release build; the removal classes 50 of 50; 998 interface tests; format; the removal spec in Edge; trials with real git. Not run on the last version: the full browser suite, macOS, the real window; the hosted checks run the suites after the push.
- The trial packages hold the version before this fix, which changes only the case of staged files in a folder that is gone.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| ANALYSIS-004 | Check the other tabs at the same time after a removal | roadmap, notes of step 9a |
| ANALYSIS-006 | One walk of the folder too many | roadmap, notes of step 9a |

## Completion

- Acceptance: every scenario has evidence on Windows; the user tried the package twice and accepted the step
- Checks: Validate 51668762650 on `52bc2c2`, Windows passed: 1144 .NET tests, the full browser suite 647 passed and 118 skipped
- Findings: 12 verified, 2 deferred, none open
- Gaps not verified: macOS (the hosted job got no machine), a real Mac, a screen reader
- Commit: `52bc2c2` on `change/remove-worktrees-safely`
- OpenSpec tasks: all done
