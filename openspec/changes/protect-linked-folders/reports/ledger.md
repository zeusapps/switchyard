Ledger format: 1

# Ledger: protect-linked-folders

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-26
- Stage: Gate A. The plan is written and passes strict validation; nothing is running.
- Target: base `9272daf`; no implementation yet
- Waiting for the user: approval of the plan, and the choice between the plain rule and the narrower rule (design decision 1)
- Next: after approval, one developer run for groups 1 and 2

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of 2026-12-26
- Since (UTC): 2026-12-26
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-25 | Step 9e comes after 9c and before 9b, because it is about losing files (roadmap) | This change is planned next |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

No review has run yet.

## History

### 2026-12-26 · Plan written

- The PM wrote the proposal, the spec of `linked-folder-protection`, the design, the tasks and the brief on `change/protect-linked-folders`, from `9272daf`. `openspec validate --strict` passes.
- No visible check applies: the change touches neither the window host, the startup nor the packaging.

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
