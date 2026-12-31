Ledger format: 1

# Ledger: keep-file-cursor-in-view

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-30 21:07
- Stage: closed; merged, archived, pushed and cleaned up. The hosted check on `main` passed on Windows at its second attempt; the macOS job got no runner twice
- Target: merged into `main` as `cb34c77`; the closing commit is `51f62f1`
- Waiting for the user: nothing
- Next: nothing for this change. The test that failed once is marked in the roadmap for a later review; the macOS check is open

## Current orchestrator

- Client / version: Claude Code 2.1.358
- Session identity: PM session of 2026-12-30, after the close of step 10d
- Since (UTC): 2026-12-30 16:55
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-30 | The user reported from daily use of version 0.1.4 that the keyboard cursor in the unstaged files goes under the bottom edge of the list, and that the scrollbar does not reach its end at the end of the list. The user asked to add the fix to the roadmap | Roadmap step 10e |
| 2026-12-30 | The user asked for the plans of steps 10e and 10f at once, read the draft of both, and asked to start the plan | This plan; it waits for the user at gate A and is not approved yet |
| 2026-12-30 17:20 | Gate A: the user approved the plan as it is written | The build of task group 1 may start in the main checkout |
| 2026-12-30 18:27 | The PM asked about the analyzer's finding ANALYSIS-001 and recommended the narrower behavior. The user chose it: the list comes back to the cursor only when the cursor's row was in view before the height of the list changed, and a list that the user scrolled away from the cursor stays where it is. The same developer round takes three small cleanups of the new code (ANALYSIS-002 to ANALYSIS-004) | One fix round after QA 1 returns. The requirement and design decision D3 get the more precise text, with a scenario for the list that was scrolled away |
| 2026-12-30 18:41 | The PM showed the plan's new text and the user confirmed both additions: the list keeps its place when the user scrolled away from the cursor, and a key at the end of the list that cannot move the cursor still brings its row into view (QA-001) | The spec delta, design decision D3, the proposal and task 1.4 hold the new text; Fix 1 may start |
| 2026-12-30 19:59 | Gate B: the PM asked for the approval of the push of the branch, the merge into `main` after the hosted check passes, and the archive, with the known limitations as listed, and gave the trial package with its steps. The user answered that it looks good. The PM reads this as the approval of all three and as the agreement that ANALYSIS-021 stays a known limitation, and told the user so. The user asked for no roadmap step for the follow-ups. A release was not asked and is not approved | Stage 6. ANALYSIS-021 is deferred |
| 2026-12-30 20:04 | While the hosted check ran on the pushed branch, the user said that this change has nothing that needs it and that the close does not wait for it, about 40 minutes | The PM merges into `main` now. The hosted check on `main` runs after the push; a red run there is still a finding to triage |
| 2026-12-30 20:37 | After the PM reported the red hosted run on `main` and its one failed test of the diff view, the user asked to mark that test for a later review | The roadmap has a note of its own for the test, with what is known and what to check. No developer is assigned now and the test is not changed: the PM reads the request as a record, and told the user so |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default) | none | Group 1: tasks 1.1-1.3 | `09e6625` | 2026-12-30 17:22 | 2026-12-30 17:38 | done: tasks 1.1 to 1.3; the new spec failed 4 of 4 before the fix and passes after it; its checks passed on Windows in Edge | 1 changed file, 1 new browser spec; handoff in History | none |
| QA 1 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 (role default) | none | Final review of the change; full .NET suite, full browser suite in Edge, the specs of the file list in WebKit for Windows | `09e6625`, `diff=239c3995b2b0`, `untracked=1/d67ff5c40124` | 2026-12-30 17:40 | 2026-12-30 18:36 | done: the change does what its spec says; 1 suggestion; every check passed on Windows, in Edge and in WebKit for Windows; identity unchanged | `reports/qa-001.md`, `screenshots/qa-001-*` | QA-001 to QA-020 |
| Analysis 1 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6 (role default) | none | Final review of the change | `09e6625`, `diff=239c3995b2b0`, `untracked=1/d67ff5c40124` | 2026-12-30 17:40 | 2026-12-30 17:49 | done: sound as it is; 6 suggestions, one of them for a decision; identity unchanged | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-020 |
| Fix 1 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default) | none | Fix round 1, task 1.4: ANALYSIS-001, QA-001, and the small ones ANALYSIS-002 to ANALYSIS-004 | `09e6625`, `diff=239c3995b2b0`, `untracked=1/d67ff5c40124` | 2026-12-30 18:41 | 2026-12-30 18:52 | done: the five findings fixed; the two new tests failed before the fix and all six pass after it; its checks passed on Windows in Edge | 2 files changed again; handoff in History | none |
| Analysis 2 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6 (role default) | none | Recheck of ANALYSIS-001 to ANALYSIS-004, and the code of the fix for QA-001 | `09e6625`, `diff=e8d8a74e3b4f`, `untracked=1/b713ae19ee49` | 2026-12-30 18:52 | 2026-12-30 18:57 | done: ANALYSIS-001 to ANALYSIS-004 fixed, the code for QA-001 right; 2 new suggestions from reading; identity unchanged | `reports/analysis-002.md` | ANALYSIS-021 to ANALYSIS-030 |
| QA 2 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 (role default) | none | Recheck of QA-001 and the two new scenarios, with regression: full browser suite in Edge, the file list's specs in WebKit for Windows, full .NET suite on the last target | `09e6625`, `diff=e8d8a74e3b4f`, `untracked=1/b713ae19ee49` | 2026-12-30 18:52 | 2026-12-30 19:45 | done: QA-001 fixed, the two new scenarios hold; no new finding; every check passed on Windows, in Edge and in WebKit for Windows; identity unchanged | `reports/qa-002.md`, `screenshots/qa-002-*` | QA-021 to QA-030 |

## Findings

Open 0 · deferred 4 · verified 5 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-021 | analysis-002 | 1.4; "The list follows a change of its size"; D3 | suggestion | no | deferred | PM | |
| ANALYSIS-001 | analysis-001 | 1.2, 1.4; "The list follows a change of its size"; D3 | suggestion | no | verified | PM | analysis-002, qa-002 |
| ANALYSIS-002 | analysis-001 | 1.2 | suggestion | no | verified | PM | analysis-002 |
| ANALYSIS-003 | analysis-001 | 1.1 | suggestion | no | verified | PM | analysis-002 |
| ANALYSIS-004 | analysis-001 | 1.1 | suggestion | no | verified | PM | analysis-002 |
| QA-001 | qa-001 | 1.4; "The cursor stays in view", "An arrow at the last row"; D3 | suggestion | no | verified | PM | qa-002 |
| ANALYSIS-005 | analysis-001 | none; the diff view is a non-goal | suggestion | no | deferred | PM | |
| ANALYSIS-006 | analysis-001 | next to 1.2 | suggestion | no | deferred | PM | |
| ANALYSIS-022 | analysis-002 | 1.4; D3 | suggestion | no | deferred | PM | |

## History

### 2026-12-30 16:55 · Plan written

- The PM explored the report with the user and read the code of the file list. The likely cause is recorded in `design.md`. It is not reproduced: design decision D1 makes the developer prove it with a failing test first.
- The plan was written with the OpenSpec propose skill on the branch `change/keep-file-cursor-in-view`, in the main checkout. `crew migrate` found no older ledger.
- Step 10f (`browse-openspec-changes`) is planned in the same session in its own worktree. It is built after this change.

### 2026-12-30 17:22 · Gate A and Build 1

- Gate A: the user approved the plans of steps 10e and 10f together.
- Build 1: the developer gets task group 1 (tasks 1.1 to 1.3) in the main checkout, with the paths `ui/src/app/layout/file-list/` and `ui/e2e/`. The test of task 1.1 must fail on the unchanged code first; if it passes, the developer stops and reports.
- The review identity command for this target: `review-identity.ps1 -Baseline 09e6625 -Paths ui/src/app/layout/file-list ui/e2e`.

### 2026-12-30 17:40 · Build 1 handed off; the final review starts

- Build 1 returned `done` for tasks 1.1 to 1.3. Changed: `ui/src/app/layout/file-list/file-list.ts` (the list's resize observer measures the viewport again and, while the keyboard is on the list, brings the cursor's row back). New: `ui/e2e/file-cursor-in-view.spec.ts`, four tests, one for each scenario.
- The developer's evidence for design decision D1: on the unchanged code all four tests failed. The box grew: the row of the 7th file ended 11 px below the edge. The message cleared: an empty band of 650 px. Shorter under the cursor: the row ended 245 px below the edge. The files of a commit: the row of the 14th file ended 3 px below the edge. The likely cause of the plan is confirmed by this run. It is the developer's claim: no reviewer can repeat it without the old code, so QA judges from the tests whether each would fail without the fix.
- The developer's checks, on Windows in Edge, through the quiet script: the build, the new spec (4 passed, no retry), the format check, the interface unit tests (1327 passed), and the eight named browser specs together (133 passed, 2 skipped: the review-picture tests of `commit-message-drafts`).
- The developer's choices in the spec that the reviewers judge: the test of "The list gets taller again" makes the list anew while the message is long (it selects a commit and comes back), because the old code showed no band otherwise; the test of "The list gets shorter under the cursor" sets the message by a scripted input event, in place of a draft that arrives; the test of "The files of a commit" walks down after an expand only, not after a collapse.
- The PM read the diff and the spec: the fix is 7 lines in the permitted path, with no change outside it. The identity at hand-off matches the developer's line.
- Final review: QA 1 and Analysis 1 run at the same time on this target, with the reserved outputs and IDs of their rows. QA runs the full suites; the analyzer runs no suite.

### 2026-12-30 18:38 · Final review, round 1: reports accepted and triaged

- QA 1 (`qa-001.md`): the four scenarios have automated evidence and QA's own trial evidence, on Windows in Edge and in WebKit for Windows. Build, the .NET suite (1260), the interface unit tests (1327), the full browser suite in Edge (734 passed, 129 skipped, none failed), the four file list specs in WebKit (60), the format check and the hygiene check passed. Not performed: macOS, a real window, a draft from a client, the old code. Analysis 1 (`analysis-001.md`): no loop in the new measure, the start of the list is unchanged; statements on cost are hypotheses.
- Both reports record the same identity before and after as the assignment gave. Every check is marked, and tests, trials and inspection are labeled apart. The PM looked at QA's two pictures: the cursor's row is whole at the bottom edge after the box grew, and rows fill the list after the message was cleared.
- The developer's claim of the failing tests stays a claim: QA judged by reading that each of the four tests fails without the fix. The collapse of a commit's details has evidence from QA's trial only; the new spec tests the expand. No finding, by the profile's rule on coverage.
- During QA 1 the PM added two trials: moves by keys after a switch from List to Tree or All files, which adds a line above the list and makes it shorter with no window resize. They pass in both engines. This is a likely way in which the user met the fault with an empty message.
- ANALYSIS-001: the PM asked the user, who chose the narrower behavior (see User decisions). QA's trial E3 reproduced the jump in both engines. ANALYSIS-002 to ANALYSIS-004 go into the same developer run, by the user's decision; the review setting alone would defer them.
- QA-001: with the cursor on the last row and that row out of view, the down arrow does not bring the row back. Design decision D3 says that the next move by keys brings the row into view in any case, so the approved plan promises more than the code does. The PM wants it in the same fix run, with a sentence and a scenario in the requirement, and asks the user with the plan's new text.
- ANALYSIS-005, deferred: the diff view uses the same remembered height and never measures again; the cause is read from the source, the fault is not reproduced. The diff view is a non-goal of this change. It goes to the completion note of step 10e as a follow-up.
- ANALYSIS-006, deferred: after a mouse click on Tree the cursor's row can end below the edge until the next key. QA measured 32 px in WebKit for Windows in 12 of 12 tries, and 0 px in Edge. The requirement speaks of moves by keys, so it is not broken. The PM tells the user at gate B; it goes to the completion note of step 10e.
- One trial of QA logged a 404 for a diff request as the test ended, once, and not again. Not a finding; the cause is not proven.
- Before Fix 1 the PM saved a copy of the two uncommitted implementation files in a temporary folder outside the repository.

### 2026-12-30 18:41 · The plan's new text; Fix 1 starts

- The update skill asks for the user's confirmation before a planning file is written. The PM showed the two additions and the user confirmed them (see User decisions).
- Written: the spec delta, design decision D3, the proposal, task 1.4 and the brief. The one requirement became two, "The cursor stays in view" and "The list follows a change of its size", because the strict validation limits the length of a requirement's text. The rules are the ones that the user confirmed; the earlier reports name all four first scenarios under the first requirement. Two scenarios are new: "The user scrolled away from the cursor" and "An arrow at the last row". `openspec validate --strict` passes.
- Fix 1, developer, task 1.4: ANALYSIS-001 and QA-001, each with a test of its new scenario that fails on the code of before the fix, and the three small findings ANALYSIS-002 to ANALYSIS-004, which the developer may hand back as wrong or not small. ANALYSIS-005 and ANALYSIS-006 stay out.
- The review identity command is unchanged: baseline `09e6625`, paths `ui/src/app/layout/file-list` and `ui/e2e`.

### 2026-12-30 18:52 · Fix 1 handed off; the rechecks start

- Fix 1 returned `done`. On the code of before the fix the two new tests failed: the list that was scrolled away went from a scroll position of 400 px to 26 px, and the down arrow at the last row left the row 254 px below the edge; the four older tests passed there. After the fix all six pass in Edge with no retry.
- ANALYSIS-001: the resize observer keeps the height of before the change itself and brings the cursor's row back only when that row was whole in view, below the pinned header, with 1 px of tolerance for a scaled screen. The developer did not take the library's remembered height, as the report proposed, because the library may have measured a window resize already. QA-001: `move` shows the current row when no row lies further that way. ANALYSIS-002: the wrapper is gone. ANALYSIS-003: the spec uses the shared helper. ANALYSIS-004: the fourth test waits for the working tree row.
- The developer's checks, on Windows in Edge, through the quiet script: the build, the new spec (6 passed), the interface unit tests (1327 passed), the seven named specs of the file list (129 passed, 12 skipped), the format check.
- The PM read the diff: three places in `file-list.ts` and the spec, all in the permitted paths. A question for the analyzer: what the new call in `move` does when the list has no cursor row.
- Rechecks on this target, at the same time: Analysis 2 for its four findings and the code of the fix for QA-001; QA 2 for QA-001 and the two new scenarios. The fix changed how every arrow key of the list ends, so QA runs the full browser suite in Edge again, the file list's four specs in WebKit, and the full .NET suite, as the profile asks for the last target before the trial package. The analyzer runs no suite.

### 2026-12-30 19:45 · Fix round 1 rechecked; accepted by the PM

- Analysis 2 (`analysis-002.md`), by inspection: ANALYSIS-001 to ANALYSIS-004 are fixed, and the code of the fix for QA-001 is right. The developer's own variable for the height of before is the right choice: the library can have measured a window resize before the observer runs. A list with no row for the cursor scrolls nowhere. The two new tests cannot pass before the app has reacted.
- QA 2 (`qa-002.md`): QA-001 is fixed by QA's own steps and at the first row, in Edge and in WebKit for Windows. The scenarios "An arrow at the last row" and "The user scrolled away from the cursor" have a test each and QA's own trials. What held before still holds: a row in view stays in view at every step of a shrinking list, also on screens scaled to 1.25, 1.5 and 1.75; the keyboard in the message box moves no list; the arrow keys after a switch to Tree and to All files; the page keys; the files of a commit after an expand and a collapse.
- Checks on this target, Windows, by QA: build, the full .NET suite 1260 passed, the interface unit tests 1327 passed, the full browser suite in Edge 736 passed and 129 skipped, the four specs of the file list in WebKit 62 passed, the format check, the hygiene check. Both reports record the same identity before and after as the assignment gave.
- ANALYSIS-021, a suggestion, measured by QA at the PM's request: with a long text already in the message box and the keyboard on the list, a new text can leave the cursor's row out of view until the next key. In Edge only when the list fits whole while the box is small (the list goes to its top; the row ends 143 or 347 px below the edge). In WebKit also with 60 files. The cause is in the commit message box, which measures its text by letting go of its height for a moment; that file is outside this change, and the same measuring moves such a list while the user types, which is older than this change. In these cases the scenario "The list gets shorter under the cursor" is not met, so the PM does not defer it alone: the PM recommends a known limitation by the profile's rule for a rare path, with a follow-up in the commit message box, and asks the user at gate B.
- ANALYSIS-022, deferred: only in Tree with the details panel at 260 px or less, a list that got too low for one row leaves the row 22 px under the group header when it gets taller. No sentence of the requirement is broken. A known limitation.
- ANALYSIS-006, deferred as before: QA measured it again, 32 px in WebKit after a mouse click on Tree, 0 px in Edge.
- QA noted, with no finding: on an untouched list the up arrow at the first file opens no diff; WebKit logged load errors around page reloads and test ends, and Edge logged one 404 for a diff request at the end of a trial, as in QA 1. No cause was proven.
- Acceptance by the PM: every task has evidence, and every scenario has an automated test and QA's own trial; the collapse of a commit's details has QA's trial only. The PM looked at QA's three pictures: the cursor's row is whole at the bottom edge after the box grew and after the down arrow at the last row, and rows fill the list after the message was cleared. Tasks 1.1 to 1.4 are checked. Task 2.1 is done: the roadmap's row links the change, and the completion note names the known limitations and the follow-up; the row gets its final words at the close.
- Not verified: macOS and a real Mac, the real window, a draft that arrives from a client, the old code in a run by a reviewer.
- The PM read the four reports and its own new text for private details: no hit.

### 2026-12-30 19:47 · The change commit and the trial package

- The change is committed on its branch as `bc6d911`: the two implementation files, the reports and pictures of the rechecks, the tasks, the roadmap's row with the completion note, and the ledger. The PM's hygiene search over all of it found nothing.
- The trial package is built from `bc6d911` with the package script, as a development build, into a temporary folder outside the repository. The PM started the packaged app once with no window and a data folder made for that check: it gave its connect address and ended when its input closed. The check's data folder is removed.
- Beside the package the PM made a trial repository: 60 changed files in four nested folders and one commit with a description of 40 lines. Its git identity is set inside that repository only.
- Gate B: the PM reports to the user with the trial steps, names the known limitations, asks for the user's word on ANALYSIS-021, and asks for the approval of push and merge.

### 2026-12-30 19:59 · Gate B passed; the branch is pushed

- The user's answer at gate B is in User decisions. ANALYSIS-021 is deferred as a known limitation, with the three other deferred findings in the completion note of step 10e.
- Before the push the PM compared each new commit of the branch with what it was meant to hold.

### 2026-12-30 20:04 · The user decided not to wait for the hosted check

- The branch was pushed at 20:00 UTC as `e578f8b`, and Validate run 52828930558 started on it. The workflow's default is a merge after that run passes. The user decided that this change does not wait for it (see User decisions).
- The local evidence for the merged content: the full .NET suite, the interface unit tests, the full browser suite in Edge and the file list's specs in WebKit for Windows passed on the last target (QA 2). No macOS run exists at the merge.
- The PM merges now and reports the result of the hosted runs when they end.

### 2026-12-30 20:05 · Merged and archived

- Merged into `main` as `cb34c77`, in the main checkout.
- Archived as `2026-12-30-keep-file-cursor-in-view`. The two requirements of the change, with their six scenarios, are added to the main spec `changed-files`; all 36 main specs pass validation.
- The roadmap has the final row and the completion note of step 10e, with the known limitations and the follow-up. The Mac checklist has the step's items.
- Not asked and not made: a release.

### 2026-12-30 20:07 · Pushed and cleaned up

- `main` is pushed with the closing commit `51f62f1`. Validate run 52829975908 started on it and is not finished; its result is added here when it ends.
- The run on the branch, 52828930558, was cancelled by the PM after the merge: the run on `main` checks the same content, and the branch is gone.
- Removed: the change's branch, local and remote; the trial folder with the package, the trial repository and its data folder, after a check that no program ran from it; the kept copy of the files of before fix round 1; the specialists' temporary files. The change had no worktree of its own.
- No release was asked for or made.

### 2026-12-30 20:35 · The hosted check on `main` failed in one browser test; a second attempt runs

- Validate run 52829975908 on `51f62f1`, first attempt. The Windows job: the build, the .NET tests and the interface unit tests passed; the browser tests ended with 735 passed, 129 skipped and 1 failed. The later steps of the job did not run.
- The failed test is in `code-diff-view.spec.ts`: "after Show all in a later run the focus goes to the next control and Tab continues from there". The test sets the scroll of the diff view to 1200 and waits for that value; it stayed 0 for 15 seconds. The run's picture shows the diff drawn at its top in the unified layout, which is the first pass of the test's loop.
- What the PM compared. This change touched the file list and its own spec, not the diff view or this test. The whole browser suite passed twice on Windows with this change in the final review. The previous hosted run on `main` passed. The same test has two earlier records of rare failures of other kinds, in step 6. The cause of this failure is not established: the saved trace does not show what moved the scroll back.
- The macOS job was cancelled after 15 minutes with no step run: no runner took it. By the user's standing rule that does not hold the close.
- Triage: an observation, not a finding of this change, until the second attempt says otherwise. The PM started one second attempt of both jobs.

### 2026-12-30 20:37 · The failed test is marked for a later review

- The user asked to mark the failed test of the diff view for a later review. The roadmap has the note "A browser test to review later", after the completion note of step 10e: what failed, what is known, what is not, and what to check first.
- This replaces the PM's earlier plan to give a second failure to a developer at once. The second attempt of the hosted run still ends on its own, and its result is recorded here.
- The test is not skipped and not changed. A hosted run can fail on it again until the review.

### 2026-12-30 21:07 · The second attempt of the hosted check: Windows passed, macOS got no runner again

- Validate run 52829975908 on `51f62f1`, second attempt. The Windows job passed in full: the build, the .NET tests, the interface unit tests, the browser tests, and the steps after them. The test that failed at the first attempt passed, so its failure is a rare one, as the earlier records of this test say. It stays marked in the roadmap for a later review.
- The macOS job was cancelled again after 15 minutes with no step run: no runner took it. GitHub shows the run as failed for that reason alone. By the user's standing rule a Mac job that got no runner does not hold a close, and it is run again once at most; that one time is used. The macOS check of this step is open, with its items in the Mac checklist.
- The close of this change is complete.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| ANALYSIS-005 | The diff view remembers its height and never measures again | The completion note of step 10e in the roadmap |
| ANALYSIS-006 | In WebKit a mouse click on Tree can leave the chosen row below the edge | The completion note of step 10e, as a known limitation |
| ANALYSIS-021 | A new text in a filled commit message box can leave the cursor's row out of view | The completion note of step 10e, as a known limitation |
| ANALYSIS-022 | A list too low for one row, in Tree with a narrow details panel | The completion note of step 10e, as a known limitation |
| none (hosted run) | A browser test of the diff view failed once on the hosted Windows machine: the scroll that the test set stayed 0. Outside this change; the cause is not established | The roadmap note "A browser test to review later" |

## Completion

- Current reports: `qa-002.md` and `analysis-002.md` on the last target; `qa-001.md` and `analysis-001.md` on the target of before fix round 1
- Acceptance: accepted by the PM on 2026-12-30; gate B passed on 2026-12-30
- Findings: 5 verified, 4 deferred, none blocking
- Gaps not verified: macOS and a real Mac; the real window; a draft that arrives from a client
- Commit: `bc6d911`, the change with its artifacts; merged into `main` as `cb34c77`; closing commit `51f62f1`. The merge did not wait for the hosted check, by the user's decision. Validate run 52829975908 on `main`: the first attempt failed in one browser test of the diff view, outside this change; the second attempt passed on Windows in full. The macOS job got no runner at both attempts, so nothing ran on macOS
- Trial package: built from `bc6d911` as a development build into a temporary folder; removed at the close
- OpenSpec tasks: 5 of 5 done
