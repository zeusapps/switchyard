Ledger format: 1

# Ledger: separate-development-builds

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-22 19:56
- Stage: closed
- Target: `head=08d8663 baseline=9dd711b files=30 diff=711ffe3a3e32 untracked=0/e3b0c44298fc`
- Waiting for the user: nothing
- Next: none; Validate on `main` reports on macOS when GitHub has a free Mac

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
| 2026-12-22 18:53 | Trial at gate B: the builds run side by side, but the taskbar icon has no badge. No approval to push or merge | The change goes back to stage 2 |
| 2026-12-22 19:12 | Gate B: the second trial passed (the badge shows beside the installed 0.1.2). Push the branch, merge it into `main` once Validate passes, archive, and push `main` | Stage 6; no release |
| 2026-12-22 19:56 | Skip macOS for now: merge without the macOS result of Validate | The Windows job is enough for this merge; macOS stays unverified |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| developer-1 | developer | Claude Code 2.1.355 / claude-sonnet-5-6 | none | 1.1-1.7 | `9dd711b` | 2026-12-22 18:08 | 2026-12-22 18:21 | handed off | handoff in History | none |
| qa-1 | qa | Claude Code 2.1.355 / claude-sonnet-5-6 | none | final target, tasks 1.1-1.7 and all scenarios | `head=086317c baseline=9dd711b files=28 diff=e3689a89740c untracked=3/e6f3ea60f1a4` | 2026-12-22 18:21 | 2026-12-22 18:44 | handed off | `reports/qa-001.md`, `screenshots/qa-001-*` | QA-001 to QA-020 |
| analysis-1 | code-analyzer | Claude Code 2.1.355 / claude-opus-5-6 | none | final target | `head=086317c baseline=9dd711b files=28 diff=e3689a89740c untracked=3/e6f3ea60f1a4` | 2026-12-22 18:21 | 2026-12-22 18:26 | handed off | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-020 |
| developer-2 | developer | Claude Code 2.1.355 / claude-sonnet-5-6 | none | ANALYSIS-001, ANALYSIS-002, QA-001 | `head=086317c baseline=9dd711b files=28 diff=e3689a89740c untracked=3/e6f3ea60f1a4` | 2026-12-22 18:44 | 2026-12-22 18:45 | handed off | handoff in History | none |
| qa-2 | qa | Claude Code 2.1.355 / claude-sonnet-5-6 | none | recheck QA-001; hygiene of the new text | `head=086317c baseline=9dd711b files=30 diff=30cbe1352fca untracked=3/e6f3ea60f1a4` | 2026-12-22 18:45 | 2026-12-22 18:46 | handed off | `reports/qa-002.md` | QA-021 to QA-025 |
| analysis-2 | code-analyzer | Claude Code 2.1.355 / claude-opus-5-6 | none | recheck ANALYSIS-001, ANALYSIS-002 | `head=086317c baseline=9dd711b files=30 diff=30cbe1352fca untracked=3/e6f3ea60f1a4` | 2026-12-22 18:45 | 2026-12-22 18:46 | handed off | `reports/analysis-002.md` | ANALYSIS-021 to ANALYSIS-025 |
| developer-3 | developer | Claude Code 2.1.355 / claude-sonnet-5-6 | none | USER-001 | `08d8663` | 2026-12-22 18:53 | 2026-12-22 18:56 | handed off | handoff in History | none |
| qa-3 | qa | Claude Code 2.1.355 / claude-sonnet-5-6 | none | recheck USER-001 with the real taskbar and Start menu; regression | `head=08d8663 baseline=9dd711b files=30 diff=711ffe3a3e32 untracked=0/e3b0c44298fc` | 2026-12-22 18:56 | 2026-12-22 19:04 | handed off | `reports/qa-003.md`, `screenshots/qa-003-*` | QA-026 to QA-030 |
| analysis-3 | code-analyzer | Claude Code 2.1.355 / claude-opus-5-6 | none | the fix of USER-001 only | `head=08d8663 baseline=9dd711b files=30 diff=711ffe3a3e32 untracked=0/e3b0c44298fc` | 2026-12-22 18:56 | 2026-12-22 19:04 | handed off | `reports/analysis-003.md` | ANALYSIS-026 to ANALYSIS-030 |

## Findings

Open 0 · deferred 2 · verified 5 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 1.6, 1.7 | warning | yes: the release checklist fails as written | verified | developer-2 | [analysis-002](analysis-002.md) |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 1.7 | warning | yes: task 1.7 asks that no document names the shared folder | verified | developer-2 | [analysis-002](analysis-002.md) |
| USER-001 | the user's trial, see History | "Development marker"; "Development builds do not update" (Start menu) | critical | yes: the taskbar shows the icon without the badge, and the window library writes to the real Start menu | verified | developer-3 | [qa-003](qa-003.md) |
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

### 2026-12-22 18:53 · The user's trial

- USER-001: both taskbar buttons show the icon without the badge. The PM read the running trial copy: the program files and the window icons (`WM_GETICON`) have the badge. The window library (Photino.Native 4.0.22) contains toast notification code that sets the process's taskbar identity and handles a shortcut in the Start menu. The user's own shortcut "Switchyard (development build)", which points at an older build, now carries the identity "Switchyard (development build)", the new window title, and was written during this change's work. Windows then takes the button's icon from that shortcut.
- So the window trials of this change altered that shortcut's identity property in the user's real Start menu. Its target did not change.
- The trial ran on the default development folder, which was created empty and used, and beside an older development build rather than the installed release.

### 2026-12-22 18:56 · Fix of USER-001 handed off

- developer-3 confirmed the cause in the library's source: with notifications on, the title becomes the application user model ID, and the library creates or changes a Start menu shortcut of that name. A development build now turns them off. In one real start the shortcuts did not change and the button's ID was the program's path. The button's picture was not seen.
- The write to the user's shortcut came from developer-1's smoke test (write time and log line match).
- Older than this change: a release makes the library create or change `Switchyard.lnk` as well, also with `--start-menu`, and creates it again after the user deletes it, against `docs/installation.md`. A follow-up candidate for the user to decide.

### 2026-12-22 18:58 · The installed copy is on 0.1.2

- The user updated the installed Switchyard. The PM confirmed that 0.1.2 is selected, has its start marker and runs, with 0.1.1 kept as the previous version. The next trial can compare the new package with the installed release itself.

### 2026-12-22 19:04 · USER-001 verified

- qa-3 saw the badge in the picture of the real taskbar button while the older shortcut exists, and both Start menu shortcuts stayed identical. analysis-3 found nothing. The PM looked at the picture.
- Tasks 1.8, 2.1 and 2.2 are done: the button without the badge for a release is in the picture that the user sent from the first trial, where the older build has the release's icon.

### 2026-12-22 19:43 · Validate, first attempt

- Validate 51145734128 on `9ce5013`: the Windows job passed (1003 .NET tests, 924 interface tests, 579 browser tests, and the package smoke test, in which the package from the committed clean tree ran as a release). The macOS job never started: GitHub reported "The job was not acquired by Runner of type hosted even after multiple attempts". No check failed, so only the macOS job was started again.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| ANALYSIS-003 | Five comments and the update panel's text still follow the old rule; the panel does not mark a trial-feed package | Completion note of step 8e in `docs/roadmaps/v1.md` |
| ANALYSIS-005 | A folder parameter of the shortcut method that only tests use | Completion note of step 8e in `docs/roadmaps/v1.md` |
| none | A release lets the window library create or change `Switchyard.lnk` in the Start menu, also after the user deleted it, against `docs/installation.md`; older than this change | Completion note of step 8e in `docs/roadmaps/v1.md`; the user decides |
| none | A start through the older shortcut "Switchyard (development build)", which keeps the identity written by a test run, is not tested | The PM checks it after the merge, once the main checkout is rebuilt |

## Completion

- Current reports: [qa-001](qa-001.md) and [analysis-001](analysis-001.md) for the code; [qa-002](qa-002.md) and [analysis-002](analysis-002.md) for the documents; [qa-003](qa-003.md) and [analysis-003](analysis-003.md) for the fix of USER-001
- Acceptance: every scenario has evidence on Windows
- Findings: 5 verified, 2 deferred, none open
- Gaps not verified: macOS (no check of this change ran there; merged without it by the user's decision); a trial-feed update in a real window
- Commit: `9ce5013` on `change/separate-development-builds`; Validate 51145734128: Windows passed, macOS never started (no hosted Mac was free) and its second attempt was cancelled
- OpenSpec tasks: all done
