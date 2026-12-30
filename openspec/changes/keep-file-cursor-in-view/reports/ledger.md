Ledger format: 1

# Ledger: keep-file-cursor-in-view

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-30 16:55
- Stage: Gate A; the plan is written and waits for the user's approval
- Target: none yet; the base commit is `4ead4b3` (`main`)
- Waiting for the user: the approval of the plan
- Next: after the approval, one developer run for task group 1 in the main checkout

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

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

No run has started.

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
