Ledger format: 1

# Ledger: operate-by-keyboard

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-27 01:25
- Stage: 1. Plan, at gate A
- Target: none yet
- Waiting for the user: the approval of the plan, with design decisions 2 (shortcuts not editable in this step), 3 (the default keys), 5 (the keys that move between the panels) and 6 (arrows show the file, with no switch)
- Next: after the approval, move the branch onto the current `main` and assign the build

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of 2026-12-26, continued in the night of 2026-12-27
- Since (UTC): 2026-12-27 01:25
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-19 | The user asked to operate the whole app by keyboard: a key map, shortcuts shown in menus and the command panel, and moving between the panels by keys | Roadmap step 10a |
| 2026-12-26 | In the changed files list, Up and Down show the file at once | Part of step 10a |
| 2026-12-27 | While the user is away for the night: explore steps 10a, 10b and 10c and write their plans; no build | This plan; it waits for the user at gate A and is not approved by the PM |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

## History

### 2026-12-27 01:25 · Plan written

- The PM had the interface's key handling surveyed, read-only: eight global shortcuts in four places, no table of keys, five commands with a shortcut text, menus and button hints without one, two rules for the modifier, no key that moves to a panel, a diff that cannot always take the focus. The findings are in the design's Context.
- The plan adds the capability `keyboard-operation` with nine requirements and changes "Choosing a file" of `changed-files`. `openspec validate --strict` passes.
- The plan has three build groups, each reviewed before the next. That differs from the profile's setting of no groups and is the PM's proposal for this change only; the user approves it with the plan.
- A visible check applies only if task D.1 changes the window host.
- Four choices are the user's: shortcuts not editable in this step; the default keys; the keys that move between the panels; arrows that show the file, with no switch.
- Step 10b adds three shortcuts of its own. Whichever of the two steps is built second puts them into the key map.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none
- Acceptance: not started
- Findings: none
- Gaps not verified: everything
- Commit: plan only, not pushed, and its CI run: not run
- OpenSpec tasks: none done
