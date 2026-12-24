Ledger format: 1

# Ledger: remove-worktrees-safely

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-24T15:54Z
- Stage: 2. Build, group 1 (server)
- Target: base `7dae974`
- Waiting for the user: nothing
- Next: group 2 (interface), then the reviews, then the trial by the user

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

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code / role default | none | Group 1: tasks 1.1-1.5, and the server part of 3.1 | the commit "Step 9a: build starts" | 2026-12-24T15:54Z |  | running | inline handoff | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

## History

### 2026-12-23T22:46Z · Planned

- The PM probed git and Windows in throwaway repositories; the results are in `design.md`.

### 2026-12-24T15:54Z · Build starts

- `main` with steps 8h, 8i and 8j merged in; the plan stays valid.
- Taken along from step 8j (QA-072): a tab whose worktree was just removed can say that files are left in a folder that is gone. The removal in the app must not end in that message.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

Not complete: in the build.
