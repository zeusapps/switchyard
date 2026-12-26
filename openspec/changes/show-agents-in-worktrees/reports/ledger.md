Ledger format: 1

# Ledger: show-agents-in-worktrees

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-26 18:00
- Stage: Gate A. The plan is written and passes strict validation; nothing is running.
- Target: base `31e5b52`; no implementation yet
- Waiting for the user: approval of the plan
- Next: after approval, one developer run for groups 1 and 2

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of 2026-12-26
- Since (UTC): 2026-12-26 17:56
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-26 | The user asked to start step 9b after the explore of Bell Tower's list | This change is planned |
| 2026-12-26 17:56 | Nothing that interrupts the user: no sound, no notification. Only a visual mark of an agent that works | The plan has no question before any action; the badge and one line in two existing questions remain |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

No review has run yet.

## History

### 2026-12-26 17:56 · Plan written

- The PM read Bell Tower's repository, read-only: `bell-tower list` gives the live sessions as JSON, so no change in Bell Tower comes first. The roadmap note is corrected.
- The PM wrote the proposal, the spec of `agent-sessions`, the design, the tasks and the brief on `change/show-agents-in-worktrees`, from `31e5b52`.
- No visible check applies: the change touches neither the window host, the startup nor the packaging.

### 2026-12-26 18:00 · The search for Bell Tower's program

- The user said that `bell-tower` is not on `PATH`. The PM saw, read-only, that its launcher stands in the usual program folder under the local application data and that its tray runs. Design decision 2 now names three places for the search, and task 1.3 tests them.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none
- Acceptance: not started
- Findings: none
- Gaps not verified: everything
- Commit: not yet committed and its CI run: not run
- OpenSpec tasks: none done