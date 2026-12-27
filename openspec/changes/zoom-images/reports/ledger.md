Ledger format: 1

# Ledger: zoom-images

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-27 01:20
- Stage: 1. Plan, at gate A
- Target: none yet
- Waiting for the user: the approval of the plan, with design decisions 1 (in place or an overlay), 2 (how the zoom is operated) and 5 (whether the zoom is remembered)
- Next: after the approval, move the branch onto the current `main` and assign the build

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of 2026-12-26, continued in the night of 2026-12-27
- Since (UTC): 2026-12-27 01:20
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-26 | The user asked for a zoom into images, because screenshots from agents are hard to read in the preview | Roadmap step 10c |
| 2026-12-27 | While the user is away for the night: explore steps 10a, 10b and 10c and write their plans; no build | This plan; it waits for the user at gate A and is not approved by the PM |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

## History

### 2026-12-27 01:20 · Plan written

- The PM read the preview's template and the main spec `code-diff-view`: the picture's data is in the page in full, so the zoom needs no backend work; the existing requirement keeps the fit as the start.
- The plan adds five requirements to `code-diff-view`. `openspec validate --strict` passes.
- A visible check does not apply by the profile's rule: the change touches neither the window host, the startup nor the packaging. Ctrl with the wheel is the one place where the two window hosts may differ; the design names it as a risk.
- Three choices are the user's: zoom in place or in an overlay; how it is operated; whether the zoom is remembered.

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
