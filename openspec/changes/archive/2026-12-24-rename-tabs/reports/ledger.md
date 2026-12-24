Ledger format: 1

# Ledger: rename-tabs

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-24T15:09Z
- Stage: 6. Closed: archived and merged into `main`
- Waiting for the user: nothing
- Next: the macOS checks run with the next work; the release is asked for separately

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
| 2026-12-24T09:07Z | Tried the package and accepted the rename, with the choices above kept | Ready for push, macOS checks and merge when approved |
| 2026-12-24T15:09Z | Approved the merge into `main` without waiting for the repeated macOS check; macOS is checked the next time | Merged and pushed; no release |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code / role default | none | Tasks 1.1-2.2, 3.1 | the commit "Plan step 8i: rename tabs" | 2026-12-23T22:41Z | 2026-12-23T23:12Z | handed off | inline handoff; target `head=eaaf9b6 files=31 diff=038b529f849a untracked=2/f809097aea28` (PM re-ran it, matches) | none |
| Fix 1 | Developer | Claude Code / role default | none | An older fault: a wrong count of conflicted files; branch `fix/stale-conflict-count` | `79093f6` | 2026-12-23T22:50Z | 2026-12-23T23:26Z | handed off | inline handoff; target `head=79093f6 files=3 diff=ce99d3391e37` | none |
| qa-001 | QA | Claude Code / role default | none | Final review of the whole change and of Fix 1, with the full browser suite in Edge | the commit "Step 8i: final reviews start" | 2026-12-23T23:26Z | 2026-12-24T00:07Z | completed: pass | `reports/qa-001.md` | QA-001 to QA-030 |
| analysis-001 | Code analyzer | Claude Code / role default | none | Final review of the whole change and of Fix 1 | the commit "Step 8i: final reviews start" | 2026-12-23T23:26Z | 2026-12-24T00:07Z | completed | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-030 |
| Build 2 | Developer | Claude Code / role default | none | Fix round 1: ANALYSIS-001, 006, 007, QA-002 | the commit "Step 8i: final reviews triaged" | 2026-12-24T00:07Z | 2026-12-24T00:40Z | handed off | inline handoff; target `head=b6ba738 files=33 diff=d0098e151237` | none |
| analysis-002 | Code analyzer | Claude Code / role default | none | Recheck of ANALYSIS-001, 006, 007 | the commit "Step 8i: fix round 1" | 2026-12-24T00:40Z | 2026-12-24T01:01Z | completed: pass | `reports/analysis-002.md` | ANALYSIS-031 to ANALYSIS-040 |
| qa-002 | QA | Claude Code / role default | none | Recheck of QA-002; the click after typing in both engines | the commit "Step 8i: fix round 1" | 2026-12-24T00:40Z | 2026-12-24T01:01Z | completed: pass | `reports/qa-002.md` | QA-031 to QA-040 |

## Findings

Open 0 · deferred 5 · verified 4 · dismissed 1 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 2.1 | warning | yes: a click that ends the typing is lost, and a right click can open the menu of another tab | verified | Build 2 | analysis-002 |
| ANALYSIS-006 | [analysis-001](analysis-001.md) | Fix 1 | suggestion | no, taken in: the test does not assert the overlap (one line) | verified | Build 2 | analysis-002 |
| ANALYSIS-007 | [analysis-001](analysis-001.md) | 3.1 | suggestion | no, taken in: a missing word in the architecture document | verified | Build 2 | analysis-002 |
| QA-002 | [qa-001](qa-001.md) | 2.1 | suggestion | no, taken in: a pasted tab character loses the typed name | verified | Build 2 | qa-002 |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 1.1, 1.2 | suggestion | no: equal converters and updates for colors and names | deferred | unassigned | pending |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 2.1 | suggestion | no: the rule for the parent folder is in two places | deferred | unassigned | pending |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 2.1 | suggestion | no: the field has its own list of shortcuts | deferred | unassigned | pending |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | 2.1 | suggestion | no: a handover that is not needed | deferred | unassigned | pending |
| QA-001 | [qa-001](qa-001.md) | 2.1 | suggestion | no: a name typed for Main shows only in a group, also when the group shrinks while it is typed; rare | deferred | unassigned | pending |
| ANALYSIS-031 | [analysis-002](analysis-002.md) | 2.1 | suggestion | no: lines of the field that serve only touch and pen; kept, since a tap would lose its click without them | rejected | unassigned | none |

## History

### 2026-12-23T22:41Z · Planned

- Worktree `rename-tabs` made from the end of step 8h's branch, because both change the command panel and the menus.

### 2026-12-23T23:12Z · Built

- Build 1, on Windows: Release build with 0 warnings; 1071 .NET tests; 968 interface tests; format; two specs in Edge and in WebKit, 56 passed and 14 picture tests skipped in each. The PM looked at the pictures. Not tried: a window that loses the focus while a name is typed, a real input method.
- For gate B: a dialog that takes the focus while a name is typed saves the text; the field is wider than a short tab, so the other tabs move while typing.

### 2026-12-23T23:26Z · Fault of step 10 fixed here

- Validate 51450845748 on `main` failed on Windows in one browser test of the operation bar; macOS passed. The same code had passed before. The diagnosis reproduced it: a check that overlaps the start of a rebase mixes an old status with the new state, and the page then keeps a wrong count.
- Fix 1, on Windows: the new test fails without the fix; 1067 .NET tests; format; `merge-progress` in Edge 14 passed; the failed test 60 times without a failure (before: 1 of 60 failed). It was made on its own branch and merged in here, so that the reviews cover it.

### 2026-12-24T00:07Z · Final reviews triaged

- qa-001, on Windows: Release build; 1071 of 1072 .NET tests, the other one failed in its clean-up (a file in use, a test of the launcher, outside this change) and passed with its class when run again; 968 interface tests; format; the full browser suite in Edge 613 passed, 114 skipped; three specs in WebKit 70 passed, 14 skipped. Not tried: macOS, a real window, a real input method.
- analysis-001: one warning, six suggestions. No fault in Fix 1; one rare missed case is described in the report.

### 2026-12-24T00:40Z · Fix round 1 built

- On Windows: Release build; 1072 .NET tests; 969 interface tests; format; two specs in Edge and in WebKit, 61 passed and 14 skipped in each. Four new browser tests failed before the fix. Not tried: the middle button, real touch, a press that is never released.
- Known limits: after a cancelled close of the own tab while typing, no element has the focus; a touch drag of another tab may leave the field open until the next press.

### 2026-12-24T01:01Z · Fix round 1 verified

- qa-002, on Windows: Release build; the four tests of the first-read class; 969 interface tests; format; three specs in Edge 75 passed, 14 skipped; in WebKit 74 passed and one failed (`overlays.spec.ts:385`, the menu key on the graph), which then passed 10 of 10 times. Its cause is not known; the change does not touch that view.
- analysis-002: the three findings verified. One run of a single .NET test ended because the test host crashed, with no trace in the event log; the next run passed. The cause is not known. Both are watched in the runs of step 8j.
- Not tried: macOS, a real window, a real touch screen or middle button.

### 2026-12-24T15:09Z · Closed

- Validate 51605445231 on `288d012`: Windows passed 1089 .NET tests, 979 interface tests and 637 browser tests, 116 skipped. The macOS job got no machine from the host and was started again; the user did not wait for it.
- macOS passed the version before, `e9cf803` (run 51596026213): 1088 .NET, 979 interface and 637 browser tests. Only tests and records changed since then.
- Specs synced into the main specs, change archived.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Acceptance: every scenario has evidence on Windows; the user tried the package and accepted the step
- Findings: 4 verified, 5 deferred, 1 dismissed, none open
- Gaps not verified: a real Mac, a screen reader, an input method, a touch screen
- Commit: `288d012` on `change/explain-merge-and-rebase`, together with step 8j
- OpenSpec tasks: all done
