Ledger format: 1

# Ledger: keep-file-cursor-in-view

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-30 17:40
- Stage: 3. Review; QA 1 and Analysis 1 review the finished change
- Target: baseline `09e6625`, identity `files=2 diff=239c3995b2b0 untracked=1/d67ff5c40124`
- Waiting for the user: nothing
- Next: when both reports are in, check their identities, triage every finding, then accept or assign a fix round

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

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default) | none | Group 1: tasks 1.1-1.3 | `09e6625` | 2026-12-30 17:22 | 2026-12-30 17:38 | done: tasks 1.1 to 1.3; the new spec failed 4 of 4 before the fix and passes after it; its checks passed on Windows in Edge | 1 changed file, 1 new browser spec; handoff in History | none |
| QA 1 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 (role default; the report confirms the model) | none | Final review of the change; full .NET suite, full browser suite in Edge, the specs of the file list in WebKit for Windows | `09e6625`, `diff=239c3995b2b0`, `untracked=1/d67ff5c40124` | 2026-12-30 17:40 | | running | `reports/qa-001.md`, `screenshots/qa-001-*` | QA-001 to QA-020 |
| Analysis 1 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6 (role default; the report confirms the model) | none | Final review of the change | `09e6625`, `diff=239c3995b2b0`, `untracked=1/d67ff5c40124` | 2026-12-30 17:40 | | running | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-020 |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

No review has run, so there are no findings yet.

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
