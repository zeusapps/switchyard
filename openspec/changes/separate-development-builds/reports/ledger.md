Ledger format: 1

# Ledger: separate-development-builds

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-22 18:46
- Stage: Gate B
- Target: `head=086317c baseline=9dd711b files=30 diff=30cbe1352fca untracked=3/e6f3ea60f1a4` (now with `README.md` and `docs/releases.md`)
- Waiting for the user: the trial, and approval to push and merge
- Next: push the branch, wait for Validate, merge, archive

## Current orchestrator

- Client / version: Claude Code 2.1.355
- Session identity: d3681981-b223-4f84-92e1-8f1f3b9b4cb1
- Since (UTC): 2026-12-22 18:07
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-22 | Development builds are marked by the raccoon icon with a colored badge | Design decision 4 |
| 2026-12-22 | There is no standing macOS tester; correct the notes | Commit `df8a9bd`; no exception for the Mac app in this change |
| 2026-12-22 | Create the branch, commit the notes and write the plan | Planning only; the build waits for gate A |
| 2026-12-22 18:08 | Gate A: the plan is approved, and the build may start | Tasks 1.1 to 2.2; push and merge wait for gate B |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| developer-1 | developer | Claude Code 2.1.355 / claude-sonnet-5-6 | none | 1.1-1.7 | `9dd711b` | 2026-12-22 18:08 | 2026-12-22 18:21 | handed off | handoff in History | none |
| qa-1 | qa | Claude Code 2.1.355 / claude-sonnet-5-6 | none | final target, tasks 1.1-1.7 and all scenarios | `head=086317c baseline=9dd711b files=28 diff=e3689a89740c untracked=3/e6f3ea60f1a4` | 2026-12-22 18:21 | 2026-12-22 18:44 | handed off | `reports/qa-001.md`, `screenshots/qa-001-*` | QA-001 to QA-020 |
| analysis-1 | code-analyzer | Claude Code 2.1.355 / claude-opus-5-6 | none | final target | `head=086317c baseline=9dd711b files=28 diff=e3689a89740c untracked=3/e6f3ea60f1a4` | 2026-12-22 18:21 | 2026-12-22 18:26 | handed off | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-020 |
| developer-2 | developer | Claude Code 2.1.355 / claude-sonnet-5-6 | none | ANALYSIS-001, ANALYSIS-002, QA-001 | `head=086317c baseline=9dd711b files=28 diff=e3689a89740c untracked=3/e6f3ea60f1a4` | 2026-12-22 18:44 | 2026-12-22 18:45 | handed off | handoff in History | none |
| qa-2 | qa | Claude Code 2.1.355 / claude-sonnet-5-6 | none | recheck QA-001; hygiene of the new text | `head=086317c baseline=9dd711b files=30 diff=30cbe1352fca untracked=3/e6f3ea60f1a4` | 2026-12-22 18:45 | 2026-12-22 18:46 | handed off | `reports/qa-002.md` | QA-021 to QA-025 |
| analysis-2 | code-analyzer | Claude Code 2.1.355 / claude-opus-5-6 | none | recheck ANALYSIS-001, ANALYSIS-002 | `head=086317c baseline=9dd711b files=30 diff=30cbe1352fca untracked=3/e6f3ea60f1a4` | 2026-12-22 18:45 | 2026-12-22 18:46 | handed off | `reports/analysis-002.md` | ANALYSIS-021 to ANALYSIS-025 |

## Findings

Open 0 · deferred 2 · verified 4 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 1.6, 1.7 | warning | yes: the release checklist fails as written | verified | developer-2 | [analysis-002](analysis-002.md) |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 1.7 | warning | yes: task 1.7 asks that no document names the shared folder | verified | developer-2 | [analysis-002](analysis-002.md) |
| QA-001 | [qa-001](qa-001.md) | 1.7 | warning | yes: task 1.7 asks that no document names the shared folder | verified | developer-2 | [qa-002](qa-002.md) |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | profile, Safety | suggestion | no | verified | PM | [analysis-002](analysis-002.md) |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 1.3, 1.5 | suggestion | no | deferred | none | none |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | 1.3 | suggestion | no | deferred | none | none |

## History

### 2026-12-22 18:07 · Plan written

- The plan passes `openspec validate --strict` and waits for gate A.

### 2026-12-22 18:09 · Worktree

- The build moved to the worktree `D:\Code\ZeusApps.Git-separate-development-builds`, because the user's running development build locks the main checkout's build output. The main checkout is back on `main`.

### 2026-12-22 18:21 · Developer handoff

- developer-1 finished 1.1 to 1.7 and reported on Windows: 1001 .NET tests, 924 interface tests and 11 browser tests passed, with 2 screenshot tests skipped; the format check, the smoke test and the package smoke test passed. Nothing ran on macOS, and no release package was started in a window.
- The PM reproduced the target identity and looked at the icon preview: the badge is clear at 16 pixels.

### 2026-12-22 18:26 · Triage of analysis-001

- ANALYSIS-001 and ANALYSIS-002 get a fix. The fix run waits for qa-1, so that the target does not change under it, and may edit `docs/releases.md` in addition to the brief's paths.
- ANALYSIS-004 is in the profile, which the PM owns. The PM fixes it, because it guards the user's data.
- ANALYSIS-003 and ANALYSIS-005 are deferred by the severity gate.

### 2026-12-22 18:44 · Triage of qa-001, and test load

- QA-001 is the same kind of fault as ANALYSIS-002, in another file. All three document findings go to developer-2, which may edit `README.md` and `docs/releases.md` in addition to the brief's paths.
- The user asked for tests that leave the PC usable. Later runs use a below-normal priority, one heavy command at a time and at most 2 browser workers.

### 2026-12-22 18:45 · Fix round 1

- developer-2 corrected the three documents and, at the PM's request, the README status of step 8e. No code changed since qa-1 and analysis-1, so their code and test evidence carries over to the new target.

### 2026-12-22 18:46 · Rechecks passed

- qa-2 verified QA-001. analysis-2 verified ANALYSIS-001, ANALYSIS-002 and ANALYSIS-004. No new findings.
- The PM read the core code and the document changes, and looked at the icon preview and QA's window screenshots.
- Task 2.1 stays open until someone compares the two taskbar buttons; the user's trial covers it.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| ANALYSIS-003 | Five comments and the update panel's text still follow the old rule; the panel does not mark a trial-feed package | Completion note of step 8e in `docs/roadmaps/v1.md` |
| ANALYSIS-005 | A folder parameter of the shortcut method that only tests use | Completion note of step 8e in `docs/roadmaps/v1.md` |

## Completion

- Current reports: [qa-001](qa-001.md) and [analysis-001](analysis-001.md) for the code; [qa-002](qa-002.md) and [analysis-002](analysis-002.md) for the documents changed since
- Acceptance: every scenario has evidence on Windows, except the taskbar buttons side by side
- Findings: 4 verified, 2 deferred, none open
- Gaps not verified: macOS (Validate after a push; no real Mac); the taskbar buttons; a trial-feed update in a real window; a package from a committed clean tree (Validate); a real start on the default folders
- Commit: on `change/separate-development-builds`, not pushed; CI not run
- OpenSpec tasks: 1.1 to 1.7, 2.2 and 2.3 done; 2.1 waits for the taskbar comparison
