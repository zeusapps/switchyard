Ledger format: 1

# Ledger: rename-tabs

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-23T23:26Z
- Stage: 3. Final reviews
- Target: base `79093f6`
- Waiting for the user: nothing
- Next: final reviews

## Current orchestrator

- Client / version: Claude Code
- Session identity: Claude Code main session of 2026-12-23 (PM)
- Since (UTC): 2026-12-23T22:41Z
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-23 | Asked for a rename of tabs, as a small addition where it fits | Roadmap step 8i |
| 2026-12-23T22:41Z | Approved the plan of the night's work: this step and step 8j are planned, built and reviewed while the user is away; the PM approves both plans; project names of groups can be renamed too; up to 4 browser workers | No push, merge, archive or release of this step before the user has tried it |
| 2026-12-23T22:41Z | Gate A approved by the PM under that permission. Chosen: a single tab carries the project's name (other option: a name for the tab alone, lost when a group forms) | To be shown at gate B |
| 2026-12-23T22:41Z | Chosen by the PM: a click outside the field saves the name (other option: it cancels) | To be shown at gate B |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code / role default | none | Tasks 1.1-2.2, 3.1 | the commit "Plan step 8i: rename tabs" | 2026-12-23T22:41Z | 2026-12-23T23:12Z | handed off | inline handoff; target `head=eaaf9b6 files=31 diff=038b529f849a untracked=2/f809097aea28` (PM re-ran it, matches) | none |
| Fix 1 | Developer | Claude Code / role default | none | An older fault: a wrong count of conflicted files; branch `fix/stale-conflict-count` | `79093f6` | 2026-12-23T22:50Z | 2026-12-23T23:26Z | handed off | inline handoff; target `head=79093f6 files=3 diff=ce99d3391e37` | none |
| qa-001 | QA | Claude Code / role default | none | Final review of the whole change and of Fix 1, with the full browser suite in Edge | the commit "Step 8i: final reviews start" | 2026-12-23T23:26Z |  | running | `reports/qa-001.md` | QA-001 to QA-030 |
| analysis-001 | Code analyzer | Claude Code / role default | none | Final review of the whole change and of Fix 1 | the commit "Step 8i: final reviews start" | 2026-12-23T23:26Z |  | running | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-030 |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

## History

### 2026-12-23T22:41Z · Planned

- Worktree `rename-tabs` made from the end of step 8h's branch, because both change the command panel and the menus.

### 2026-12-23T23:12Z · Built

- Build 1, on Windows: Release build with 0 warnings; 1071 .NET tests; 968 interface tests; format; two specs in Edge and in WebKit, 56 passed and 14 picture tests skipped in each. The PM looked at the pictures. Not tried: a window that loses the focus while a name is typed, a real input method.
- For gate B: a dialog that takes the focus while a name is typed saves the text; the field is wider than a short tab, so the other tabs move while typing.

### 2026-12-23T23:26Z · Fault of step 10 fixed here

- Validate 51450845748 on `main` failed on Windows in one browser test of the operation bar; macOS passed. The same code had passed before. The diagnosis reproduced it: a check that overlaps the start of a rebase mixes an old status with the new state, and the page then keeps a wrong count.
- Fix 1, on Windows: the new test fails without the fix; 1067 .NET tests; format; `merge-progress` in Edge 14 passed; the failed test 60 times without a failure (before: 1 of 60 failed). It was made on its own branch and merged in here, so that the reviews cover it.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

Not complete: building.
