Ledger format: 1

# Ledger: separate-development-builds

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-22 18:08
- Stage: 2 Build; developer run 1
- Target: baseline `9dd711b`; nothing built yet
- Waiting for the user: nothing
- Next: check the developer's handoff, then the final reviews

## Current orchestrator

- Client / version: Claude Code 2.1.355
- Session identity: d3681981-b223-4f84-92e1-8f1f3b9b4cb1
- Since (UTC): 2026-12-22 18:07
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-22 | Development builds are marked by the raccoon icon with a colored badge | Design decision 4 |
| 2026-12-22 | There is no standing macOS tester; correct the notes | Commit `df8a9bd`; no exception for the Mac app in this change |
| 2026-12-22 | Create the branch, commit the notes and write the plan | Planning only; the build waits for gate A |
| 2026-12-22 18:08 | Gate A: the plan is approved, and the build may start | Tasks 1.1 to 2.2; push and merge wait for gate B |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| developer-1 | developer | Claude Code 2.1.355 / role default | none | 1.1-1.7 | `9dd711b` | 2026-12-22 18:08 |  | running | handoff | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

No review has run yet.

## History

### 2026-12-22 18:07 · Plan written

- The plan passes `openspec validate --strict` and waits for gate A.

### 2026-12-22 18:09 · Worktree

- The build moved to the worktree `D:\Code\ZeusApps.Git-separate-development-builds`, because the user's running development build locks the main checkout's build output. The main checkout is back on `main`.

## Follow-ups

None yet.

## Completion

Not started.
