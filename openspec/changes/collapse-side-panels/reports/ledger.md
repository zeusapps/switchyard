Ledger format: 1

# Ledger: collapse-side-panels

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-27 01:22
- Stage: 1. Plan, at gate A
- Target: none yet
- Waiting for the user: the approval of the plan, with design decisions 1 (gone with a thin edge, or a rail), 3 (the shortcuts), 4 (one state for all tabs, or one for each tab) and 6 (where the raccoon is while the sidebar is collapsed)
- Next: after the approval, move the branch onto the current `main` and assign the build

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of 2026-12-26, continued in the night of 2026-12-27
- Since (UTC): 2026-12-27 01:22
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-26 | The user asked for a way to collapse or minimize the panels on the left and on the right, to make room for the content under review | Roadmap step 10b |
| 2026-12-27 | While the user is away for the night: explore steps 10a, 10b and 10c and write their plans; no build | This plan; it waits for the user at gate A and is not approved by the PM |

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
