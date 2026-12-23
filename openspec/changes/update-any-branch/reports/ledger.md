Ledger format: 1

# Ledger: update-any-branch

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-23T20:10Z
- Stage: 2. Build: group 1, server
- Target: base `bd593f1`
- Waiting for the user: nothing
- Next: build group 2, interface

## Current orchestrator

- Client / version: Claude Code
- Session identity: Claude Code main session of 2026-12-23 (PM)
- Since (UTC): 2026-12-23T20:10Z
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-23 | Asked for pull of any branch from its menu without a checkout, and for other ways to make it easier | Roadmap step 8h |
| 2026-12-23 | No hurry; this step and the worktree tabs go out in one release | Release after this step |
| 2026-12-23 | Did not want to wait for the checks of step 9 before going on | This plan was written while they ran |
| 2026-12-23T20:18Z | Gate A: approved the plan with its four choices. Allowed a new branch with step 9 merged in, without waiting for step 9 on `main` | Build may start; push and merge wait for gate B |
| 2026-12-23T20:18Z | Wants pictures and explanations where merge or rebase is offered | Roadmap step 8j; not part of this change |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code / role default | none | Tasks 1.1-1.4 and the server part of 3.1 | the commit "Step 8h: gate A approved" | 2026-12-23T20:18Z |  | running |  | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

## History

### 2026-12-23T20:10Z · Planned

- Worktree: `D:\Code\ZeusApps.Git-worktrees\update-any-branch`, from local `main` at `b2e1d1d`, which does not hold step 9 yet.
- The behavior of git's local fetch was probed in throwaway repositories; the results are in the design.
- Choices for the user at gate A: Update all branches leaves out a branch that is checked out in another worktree; Pull of such a branch changes that worktree's files; a click on the behind count pulls at once; fast-forward by drag no longer checks out; Fetch does not move branches by itself.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

Not complete: planning.
