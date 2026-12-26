Ledger format: 1

# Ledger: protect-linked-folders

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-26 14:40
- Stage: 2. Build of groups 1 and 2 (Build 1 running)
- Target: baseline `9272daf`, identity before the build `files=0 diff=e3b0c44298fc untracked=0`
- Waiting for the user: nothing
- Next: check the handoff of Build 1, then the final review by QA and the code analyzer

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of 2026-12-26
- Since (UTC): 2026-12-26
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-25 | Step 9e comes after 9c and before 9b, because it is about losing files (roadmap) | This change is planned next |
| 2026-12-26 14:35 | Gate A: plan approved, with the plain rule of design decision 1 | Groups 1 and 2 may start |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code / claude-sonnet-5-6 | none | Groups 1 and 2: tasks 1.1-1.7, 2.1-2.2, 3.1 | `9272daf` | 2026-12-26 14:40 | | running | handoff in History | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

No review has run yet.

## History

### 2026-12-26 · Plan written

- The PM wrote the proposal, the spec of `linked-folder-protection`, the design, the tasks and the brief on `change/protect-linked-folders`, from `9272daf`. `openspec validate --strict` passes.
- No visible check applies: the change touches neither the window host, the startup nor the packaging.

### 2026-12-26 14:40 · Gate A and Build 1 assigned

- The user approved the plan and chose the plain rule. `openspec validate --strict` passes.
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
