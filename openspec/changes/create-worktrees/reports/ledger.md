Ledger format: 1

# Ledger: create-worktrees

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-24T22:04Z
- Stage: 2. Build
- Target: none yet
- Waiting for the user: nothing until gate B
- Next: the build of groups 1 and 2

## Current orchestrator

- Client / version: Claude Code
- Session identity: Claude Code main session of 2026-12-23 (PM)
- Since (UTC): 2026-12-24T21:31Z
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-24T21:31Z | Gate A: approved the plan. A ticket ID or any short name; always fetch first; the new tab opens at once; links of other worktrees on offer, off the first time and remembered; links shown in All files | Scope of this change |
| 2026-12-24T21:31Z | The work on this change is unattended, overnight. Limits: its own branch, only throwaway repositories, and no push, merge or release of this change before the user agrees | The PM decides routine choices and lists them at gate B |
| 2026-12-24T21:31Z | Chosen by the PM: New worktree from here on a branch starts with its name in the field, so Enter opens that branch and typing starts a new one (other option: always ask for a new name) | To be shown at gate B |
| 2026-12-24T21:31Z | Chosen by the PM: a name that exists as a branch opens that branch, and the window says so (other option: refuse it as in the create-branch prompt) | To be shown at gate B |
| 2026-12-24T21:31Z | Chosen by the PM: files behind a link that git does not ignore stay in the list of changes, because staging would take them; the window warns beside such a link (other option: hide them) | To be shown at gate B |
| 2026-12-24T21:31Z | Chosen by the PM: a start from a commit or a local branch does not fetch, because a fetch cannot change it (other option: fetch there too) | To be shown at gate B |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code / role default | none | Groups 1 and 2: tasks 1.1-2.4, 3.1 | the commit "Step 9c: build starts" | 2026-12-24T22:04Z |  | running | inline handoff | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

## History

### 2026-12-24T21:31Z · Planned

- The PM probed git's creation of worktrees in throwaway repositories; the results are in `design.md`.
- The branch starts from the finished step 9a, whose hosted checks are still running.

### 2026-12-24T22:04Z · Build starts

- Step 9a is on `main` after its Windows checks passed; `main` is merged into this branch.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

Not complete: planned.
