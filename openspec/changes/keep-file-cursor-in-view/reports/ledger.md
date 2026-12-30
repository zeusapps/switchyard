Ledger format: 1

# Ledger: keep-file-cursor-in-view

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-30 18:52
- Stage: 3. Review; Analysis 2 and QA 2 recheck fix round 1
- Target: baseline `09e6625`, identity `files=2 diff=e8d8a74e3b4f untracked=1/b713ae19ee49`
- Waiting for the user: nothing
- Next: when both rechecks are in, mark the findings, then accept, build the trial package and stop at gate B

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

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default) | none | Group 1: tasks 1.1-1.3 | `09e6625` | 2026-12-30 17:22 | 2026-12-30 17:38 | done: tasks 1.1 to 1.3; the new spec failed 4 of 4 before the fix and passes after it; its checks passed on Windows in Edge | 1 changed file, 1 new browser spec; handoff in History | none |
| QA 1 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 (role default) | none | Final review of the change; full .NET suite, full browser suite in Edge, the specs of the file list in WebKit for Windows | `09e6625`, `diff=239c3995b2b0`, `untracked=1/d67ff5c40124` | 2026-12-30 17:40 | 2026-12-30 18:36 | done: the change does what its spec says; 1 suggestion; every check passed on Windows, in Edge and in WebKit for Windows; identity unchanged | `reports/qa-001.md`, `screenshots/qa-001-*` | QA-001 to QA-020 |
| Analysis 1 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6 (role default) | none | Final review of the change | `09e6625`, `diff=239c3995b2b0`, `untracked=1/d67ff5c40124` | 2026-12-30 17:40 | 2026-12-30 17:49 | done: sound as it is; 6 suggestions, one of them for a decision; identity unchanged | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-020 |
| Fix 1 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default) | none | Fix round 1, task 1.4: ANALYSIS-001, QA-001, and the small ones ANALYSIS-002 to ANALYSIS-004 | `09e6625`, `diff=239c3995b2b0`, `untracked=1/d67ff5c40124` | 2026-12-30 18:41 | 2026-12-30 18:52 | done: the five findings fixed; the two new tests failed before the fix and all six pass after it; its checks passed on Windows in Edge | 2 files changed again; handoff in History | none |
| Analysis 2 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6 (role default; the report confirms the model) | none | Recheck of ANALYSIS-001 to ANALYSIS-004, and the code of the fix for QA-001 | `09e6625`, `diff=e8d8a74e3b4f`, `untracked=1/b713ae19ee49` | 2026-12-30 18:52 | | running | `reports/analysis-002.md` | ANALYSIS-021 to ANALYSIS-030 |
| QA 2 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 (role default; the report confirms the model) | none | Recheck of QA-001 and the two new scenarios, with regression: full browser suite in Edge, the file list's specs in WebKit for Windows, full .NET suite on the last target | `09e6625`, `diff=e8d8a74e3b4f`, `untracked=1/b713ae19ee49` | 2026-12-30 18:52 | | running | `reports/qa-002.md`, `screenshots/qa-002-*` | QA-021 to QA-030 |

## Findings

Open 5 · deferred 2 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | analysis-001 | 1.2; "The cursor stays in view"; D3 | suggestion | no | awaiting-verification | PM | |
| ANALYSIS-002 | analysis-001 | 1.2 | suggestion | no | awaiting-verification | PM | |
| ANALYSIS-003 | analysis-001 | 1.1 | suggestion | no | awaiting-verification | PM | |
| ANALYSIS-004 | analysis-001 | 1.1 | suggestion | no | awaiting-verification | PM | |
| QA-001 | qa-001 | 1.4; "The cursor stays in view", "An arrow at the last row"; D3 | suggestion | no | awaiting-verification | PM | |
| ANALYSIS-005 | analysis-001 | none; the diff view is a non-goal | suggestion | no | deferred | PM | |
| ANALYSIS-006 | analysis-001 | next to 1.2 | suggestion | no | deferred | PM | |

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

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none yet
- Acceptance: not started
- Findings: none yet
- Gaps not verified: none recorded yet
- Commit: the plan is committed on `change/keep-file-cursor-in-view`; no implementation commit yet, and no CI run
- OpenSpec tasks: none done
