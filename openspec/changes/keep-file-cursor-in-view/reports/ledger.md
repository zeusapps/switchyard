Ledger format: 1

# Ledger: keep-file-cursor-in-view

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-30 17:22
- Stage: 2. Build; Build 1 (developer) runs task group 1
- Target: baseline `09e6625`, identity before the build `files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc`
- Waiting for the user: nothing
- Next: when Build 1 hands off, the final review by QA and the code analyzer on its target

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
| Build 1 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (the role default; the handoff confirms the model) | none | Group 1: tasks 1.1-1.3 | `09e6625` | 2026-12-30 17:22 | | running | handoff in History | none |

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
