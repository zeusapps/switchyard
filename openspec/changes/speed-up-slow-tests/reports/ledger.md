Ledger format: 1

# Ledger: speed-up-slow-tests

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-27 01:18
- Stage: 2. Build (Build 1 running)
- Target: baseline `2c7c280`
- Waiting for the user: nothing
- Next: check the handoff of Build 1; QA and the code analyzer review; push the branch for Validate; gate B

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of 2026-12-26, continued in the night of 2026-12-27
- Since (UTC): 2026-12-27 01:18
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-27 | While the user is away for the night: plan and build steps 9f and then 9d up to gate B. The PM approves their plans in the user's place and chooses where two options are reasonable. Their work branches may be pushed so that Validate runs. Every check may run, visible ones too, at full speed with `-Full`. No merge into `main`, no archive and no release of these two | Gate A of this change is passed by the PM; the choices are listed below |
| 2026-12-27 01:18 | PM's choice in the user's place: what counts as not dropping a check. No test deleted, skipped or folded into another; the count does not go down; an assertion changes only when a fixed wait becomes a wait for a state. Other option: allow merging tests that repeat each other. See design decision 2 | The user keeps or changes it at gate B |
| 2026-12-27 01:18 | PM's choice in the user's place: the target is a quarter less time on the clock for each suite, and the developer stops and reports when a suite does not reach it. Other option: no number, go on while anything is left. See design decision 5 | The user keeps or changes it at gate B |
| 2026-12-27 01:18 | PM's choice in the user's place: the change starts from the tip of step 9b's branch, because the merge of 9b into `main` is held. Other option: wait for the merge | The branch contains step 9b; it is merged after 9b |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code / claude-sonnet-5-6 | none | All tasks but 4.4 | `2c7c280` | 2026-12-27 01:18 | | running | handoff in History | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

## History

### 2026-12-27 01:18 · Plan written, gate A passed by the PM

- The PM read the times of the CI run 52031519997 (Windows): 667 browser tests, 3,396 s of test time, 29 min on the clock; .NET tests 545 s on Windows and 845 s on macOS. The dearest files and tests are in the design's Context.
- The change has no spec: it changes no behavior of the product (`skip_specs`). `openspec validate --strict` passes.
- No visible check applies by the profile's rule: the change touches neither the window host, the startup nor the packaging. The CI run still executes its smoke tests.
- Build 1 is assigned: one developer run for all tasks, measurement first.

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
