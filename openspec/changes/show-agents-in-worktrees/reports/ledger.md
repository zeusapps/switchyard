Ledger format: 1

# Ledger: show-agents-in-worktrees

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-26 18:03
- Stage: 2. Build of groups 1 and 2 (Build 1 running)
- Target: baseline `31e5b52`, identity before the build `files=0 diff=e3b0c44298fc untracked=0`
- Waiting for the user: nothing
- Next: check the handoff of Build 1, then the final review by QA and the code analyzer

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
| 2026-12-26 18:03 | Gate A: plan approved as written, with the one line in the two existing questions. Bell Tower on a Mac is possible at some point and not planned now | Groups 1 and 2 may start |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code / claude-sonnet-5-6 | none | Groups 1 and 2: tasks 1.1-1.5, 2.1-2.4, 3.1 | `31e5b52` | 2026-12-26 18:03 | | running | handoff in History | none |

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

### 2026-12-26 18:03 · Gate A and Build 1 assigned

- The user approved the plan. `openspec validate --strict` passes.
- Build 1: one developer run for groups 1 and 2, one after the other, in the main checkout.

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