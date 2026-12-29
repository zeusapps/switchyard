Ledger format: 1

# Ledger: collapse-side-panels

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-29 09:33
- Stage: 1. Plan, at gate A
- Target: none yet
- Waiting for the user: the approval of the plan, with design decisions 1 (gone with a thin edge, or a rail), 3 (the default keys), 4 (one state for all tabs, or one for each tab) and 6 (where the raccoon is while the sidebar is collapsed)
- Next: after the approval, assign the build; the branch stands on `main` at `47f322d`

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of 2026-12-29, after the release of 0.1.4
- Since (UTC): 2026-12-29 09:33
- Previous owner: Claude Code, PM session of 2026-12-26, continued in the night of 2026-12-27

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-26 | The user asked for a way to collapse or minimize the panels on the left and on the right, to make room for the content under review | Roadmap step 10b |
| 2026-12-27 | While the user is away for the night: explore steps 10a, 10b and 10c and write their plans; no build | This plan; it waits for the user at gate A and is not approved by the PM |
| 2026-12-29 | The user asked to remove the leftover planning worktree first and then to revise the plans of steps 10b and 10c | The branch moved onto `main` with step 10a; the plan revised; gate A still open |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

## History

### 2026-12-27 01:22 · Plan written

- The PM read the workspace's grid, the saved widths, the global key handling and the main specs `app-shell` and `mascot`. The requirement "Mascot home" says that the mascot is at home whenever a repository is open; the plan limits it to an open sidebar by a new requirement.
- The plan adds five requirements to `app-shell` and one to `mascot`. `openspec validate --strict` passes.
- A visible check does not apply by the profile's rule, as long as the window host is not touched.
- Four choices are the user's: gone with a thin edge or a rail of icons; the shortcuts; one state for all tabs or one for each; where the raccoon is while the sidebar is collapsed.

### 2026-12-29 09:33 · Plan revised after step 10a

- The PM took the change over from the planning session of 2026-12-27, whose temporary worktree was clean and is removed. The branch was moved onto `main` at `47f322d` (version 0.1.4); the one conflict was the roadmap's table, where `main` had the finished row of step 10a.
- Step 10a changed what the plan stood on: every key is an entry of one key map and runs a command, one handler reads the keys, buttons show key hints, the user's key file changes keys, and the panels have keys of their own. The plan named the old key handling in the tab bar.
- Revised: the three collapse actions are commands with default keys in the key map (decision 3, still the user's choice); the buttons show their keys; the panel keys of a collapsed panel open it, the next and previous panel keys skip it, and a focus that the app itself would put into a collapsed panel goes to the main view (decision 8); the impact paths; a task for the README's key list; the brief's base commit. `app-shell` gets three scenarios more: the user's own key, the key of a collapsed panel, and the next panel.
- `openspec validate --strict` passes. The four choices for the user are unchanged.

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
