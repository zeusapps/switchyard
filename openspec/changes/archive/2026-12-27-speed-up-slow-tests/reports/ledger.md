Ledger format: 1

# Ledger: speed-up-slow-tests

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-27 19:20
- Stage: 6. Close: done. Merged into `main` as `cfc60b4`; Validate on the merge passed on Windows and had no macOS runner; the change is archived
- Target: the merge commit `cfc60b4` on `main`
- Waiting for the user: nothing
- Next: nothing; the push of `main` with the closing records starts a new Validate run

## Current orchestrator

- Client / version: Claude Code 2.1.358
- Session identity: PM session of the evening of 2026-12-27
- Since (UTC): 2026-12-27 18:10
- Previous owner: Claude Code, PM session of the morning of 2026-12-27, after the computer started again

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-27 | While the user is away for the night: plan and build steps 9f and then 9d up to gate B. The PM approves their plans in the user's place and chooses where two options are reasonable. Their work branches may be pushed so that Validate runs. Every check may run, visible ones too, at full speed with `-Full`. No merge into `main`, no archive and no release of these two | Gate A of this change is passed by the PM; the choices are listed below |
| 2026-12-27 01:18 | PM's choice in the user's place: what counts as not dropping a check. No test deleted, skipped or folded into another; the count does not go down; an assertion changes only when a fixed wait becomes a wait for a state. Other option: allow merging tests that repeat each other. See design decision 2 | The user keeps or changes it at gate B |
| 2026-12-27 01:18 | PM's choice in the user's place: the target is a quarter less time on the clock for each suite, and the developer stops and reports when a suite does not reach it. Other option: no number, go on while anything is left. See design decision 5 | The user keeps or changes it at gate B |
| 2026-12-27 01:18 | PM's choice in the user's place: the change starts from the tip of step 9b's branch, because the merge of 9b into `main` is held. Other option: wait for the merge | The branch contains step 9b; it is merged after 9b |
| 2026-12-27 05:32 | PM's choice in the user's place: the browser suite's result is taken as it is, about 12% less time on the clock where the target was a quarter; the .NET suite reached about 29%. Other option: one more build round that makes each kind of test repository once and copies it; the developer expects that it would not close the gap and that it brings risks (paths of remotes and worktrees to rewrite, git seeing copied files as changed) | The user keeps it or asks for the further round at gate B |
| 2026-12-27 08:20 | The user: night runs also stay quiet. Full speed drew more power than the adapter gives, and the battery ran empty | No run of this change uses `-Full` any more. The measured runs go in quiet mode, old and new test files in turn, so the night's full-speed numbers are not the comparison |
| 2026-12-27 08:24 | The user: finish the steps one by one | Step 9d is not planned until this change is closed |
| 2026-12-27 12:00 | The user approved the push of the branch for Validate, with no change to the PM's four choices of the night | The choices are kept, among them 18% for the browser suite. No merge into `main` yet |
| 2026-12-27 15:43 | The user approved the merge of this change into `main`, the push of `main`, and the archive after its run passes. Step 9b was approved and merged before (`be22ff4`) | The PM merges after the run on `main` with step 9b passes |
| 2026-12-27 19:18 | Close the step now and push `main`, although the merge has no macOS run: macOS is not in priority | The PM closes the step, archives the change and pushes `main` with the closing records of steps 9b and 9f |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code / claude-sonnet-5-6 | none | All tasks but 4.4 | `2c7c280` | 2026-12-27 01:18 | 2026-12-27 05:29 | partial: all tasks done, the browser suite misses the target | handoff in History | none |
| QA 1 | qa | Claude Code / default | none | Whole change, final review | `2c7c280` | 2026-12-27 05:32 | 2026-12-27 06:13 | done: no critical finding; one WebKit failure in a file outside the change | `reports/qa-001.md`, `reports/qa-001-webkit-failure.txt` | QA-001..QA-020 (used 001-003) |
| Analysis 1 | code-analyzer | Claude Code / default | none | Whole change, final review | `2c7c280` | 2026-12-27 05:32 | 2026-12-27 05:40 | done: 2 warnings, 6 suggestions | `reports/analysis-001.md` | ANALYSIS-001..ANALYSIS-020 (used 001-008) |
| Build 2 | developer | Claude Code / claude-sonnet-5-6 | none | ANALYSIS-001, 002, 003, 006 (the test), 008, QA-002, QA-003 | `2c7c280` | 2026-12-27 06:13 | 2026-12-27 06:56 | interrupted: the computer powered off; edits are in the tree, no handoff, nothing verified | none | none |
| Build 3 | developer | Claude Code / default | none | Check and finish the scope of Build 2; no run at full speed | `2c7c280` | 2026-12-27 08:15 | 2026-12-27 08:29 | done: every finding in scope is fixed, related tests pass, no full suite and no timing | handoff in History | none |
| Build 4 | developer | Claude Code / default | none | Tasks 1.3 and 4.1-4.3 again: measured runs in quiet mode, the times in `docs/development.md` | `2c7c280` | 2026-12-27 08:31 | 2026-12-27 11:02 | done: measured in quiet mode; .NET 26% less, browser 18% less (target missed); one failure of a test outside the change | handoff in History | none |
| QA 2 | qa | Claude Code / default | none | Whole change, final review: the parts changed since QA 1, QA-002, QA-003, the full suites | `2c7c280` | 2026-12-27 11:05 | 2026-12-27 11:58 | done: no finding; QA-002 and QA-003 verified; all suites passed once each | `reports/qa-002.md` | QA-021..QA-040 (none used) |
| Analysis 2 | code-analyzer | Claude Code / default | none | Whole change, final review: the parts changed since Analysis 1, ANALYSIS-001, 002, 003, 006 (the test), 008 | `2c7c280` | 2026-12-27 11:05 | 2026-12-27 11:08 | done: five findings verified, one new suggestion | `reports/analysis-002.md` | ANALYSIS-021..ANALYSIS-040 (used 021) |
| Build 5 | developer | Claude Code / default | none | CI-001: find the cause of the failed .NET test of the Validate run; fix only a fault of the test code | `33adbf3` | 2026-12-27 12:42 | 2026-12-27 13:58 | done: the cause is found, a fix in one test file | handoff in History | none |
| QA 3 | qa | Claude Code / default | none | Recheck of CI-001, light, with the full .NET suite | `2c7c280` | 2026-12-27 14:01 | 2026-12-27 14:43 | done: CI-001 verified; one new suggestion against the product | `reports/qa-003.md`, `reports/qa-003-trials.txt` | QA-041..QA-050 (used 041) |

## Findings

Open 0 · deferred 6 · verified 8 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CI-001 | Validate 52105326523 | 2.1 | warning | yes | verified | developer | QA 3 |
| ANALYSIS-001 | Analysis 1 | 3.1 | warning | no | verified | developer | Analysis 2 |
| ANALYSIS-002 | Analysis 1 | 3.1 | suggestion | no | verified | developer | Analysis 2 |
| ANALYSIS-003 | Analysis 1 | 3.1 | suggestion | no | verified | developer | Analysis 2 |
| ANALYSIS-004 | Analysis 1 | 1.1 | suggestion | no | deferred | PM | |
| ANALYSIS-005 | Analysis 1 | 4.2 | suggestion | no | deferred | PM | |
| ANALYSIS-006 | Analysis 1 | 3.2 | warning | no | verified (the test); the product fault is F-1 | developer (the test), PM (the follow-up) | Analysis 2 |
| ANALYSIS-007 | Analysis 1 | 2.1 | suggestion | no | deferred | PM | |
| ANALYSIS-008 | Analysis 1 | 2.1 | suggestion | no | verified | developer | Analysis 2 |
| ANALYSIS-021 | Analysis 2 | 3.1 | suggestion | no | deferred | PM | |
| QA-001 | QA 1 | 4.2 | warning | no | deferred | PM | |
| QA-002 | QA 1 | 2.1 | suggestion | no | verified | developer | QA 2 |
| QA-003 | QA 1 | 1.3 | suggestion | no | verified | developer | QA 2 |
| QA-041 | QA 3 | outside the change (product) | suggestion | no | deferred | PM | |

## History

### 2026-12-27 01:18 · Plan written, gate A passed by the PM

- The PM read the times of the CI run 52031519997 (Windows): 667 browser tests, 3,396 s of test time, 29 min on the clock; .NET tests 545 s on Windows and 845 s on macOS. The dearest files and tests are in the design's Context.
- The change has no spec: it changes no behavior of the product (`skip_specs`). `openspec validate --strict` passes.
- No visible check applies by the profile's rule: the change touches neither the window host, the startup nor the packaging. The CI run still executes its smoke tests.
- Build 1 is assigned: one developer run for all tasks, measurement first.

### 2026-12-27 05:29 · Build 1 handed back

- Target: head=33adbf3 baseline=2c7c280 files=17 diff=5ca98cfe57ac untracked=0/e3b0c44298fc
- Times on the clock, Windows, full speed, old and new test files run in turn on the same night: .NET before 222, 212, 209 s, after 151, 151, 157 s (about 29% less); browser (Edge) before 818, 823 s, after 714, 722 s (about 12% less). The computer became slower during the night, so single runs from different hours are not compared.
- Counts as before: 1,241 .NET tests; 667 browser tests run, 124 skipped. Three runs in a row of each suite, a quiet run of each, and the WebKit run (667) passed. The interface unit tests and the format check passed. macOS was not run.
- Changes: git maintenance is off in every test's git configuration; helpers read a new commit's hash from the repository files; new .NET test repositories are copies of one made once per run; the classes with the most cases start first; three long classes are split with tests moved unchanged; the browser trace records no page film; the record is in `docs/development.md`. Nothing changed in `src/`, `scripts/` or the CI workflow.
- Two tests changed beyond a move: the no-final-newline property test of `StagingEdgeCaseTests` (one repository per file and action, run side by side) and `sync-mascot.spec.ts` "swings only the lantern for a slow fetch" (its `git config` now runs before the repository is opened; it had failed once in the first run before any change).
- Observations for the user, not fixed here: in that failed run the app showed that the history could not be refreshed because `.git/config` was not readable for a moment while git replaced it; `integrate.spec.ts` also writes git configuration with the app open; a virus-scanner exclusion for the test folders would likely help most and is a setting of the computer; `%TEMP%` holds about 1,100 older `switchyard-e2e*` folders.
- The developer stopped two hung runs of its own and left no process.

### 2026-12-27 06:13 · Triage of QA 1 and Analysis 1

- Both reports cover the target of Build 1. No finding is critical and none breaks acceptance. QA found no dropped test and no weakened assertion; the moved tests are identical. On Windows: build, 1,241 .NET tests, the interface unit tests, Edge (667 run, 124 skipped) and the format check passed. The full WebKit run had one failure. QA's single runs were slower than the record (205 s .NET, 793 s Edge) on a loaded computer, so the gains are the developer's measurement, not confirmed by QA.
- PM's decision: one small build round, because the browser suite missed its target and three findings name cheap savings there: ANALYSIS-001 (git started through a wrapper), 002 (copy an empty repository, as the .NET tests do), 003 (one push for all branches). The same round takes the test of ANALYSIS-006 (`integrate.spec.ts` writes git configuration with the app open), ANALYSIS-008, QA-002 and QA-003. This uses no fix round of the severity gate; it is new work toward the target.
- Deferred: ANALYSIS-004 (the one-time lists stay in `docs/development.md`, as task 1.1 says), 005, 007; QA-001 (one timeout in `mascot-merge.spec.ts` in WebKit, a file outside the change, 70 of 70 repeats passed: recorded as intermittent).
- The product fault behind ANALYSIS-006 goes to the follow-ups.

### 2026-12-27 08:15 · Build 2 was interrupted by a power-off; Build 3 assigned

- The system log shows a critical battery level at 06:55 UTC and a power-off by Windows at 06:56 UTC. No agent asked for it. The computer started again at 07:59 UTC.
- Build 2 left edits and no handoff. The last write to an implementation file was at 06:15 UTC. The tree now: head=f485569 baseline=2c7c280 files=16 diff=772284d0c8a3 untracked=4/a2b65b81ac35. It differs from the target of QA 1 and Analysis 1, so their reports are historical for the changed parts.
- No process of the run is left, and no other session is active. The PM session of the morning takes over.
- The user is back at the computer, and it runs on battery (69%). So the permission for full speed has ended: Build 3 runs everything through `scripts/quiet.ps1` without `-Full`, with at most 2 browser workers, runs only the tests related to the edits, and measures no time. The measured runs of both suites wait for mains power and the user's word.
- Step 9d was not started. Its unattended permission was for the night; the PM asks the user before planning it.

### 2026-12-27 08:29 · Build 3 handed back; Build 4 assigned

- Target: head=33adbf3 baseline=2c7c280 files=17 diff=5ca98cfe57ac untracked=0/e3b0c44298fc
- Build 2 had finished the code of ANALYSIS-001, 002, 003, 006 (the test), 008 and QA-002 before the power-off. Build 3 checked each, finished QA-003 and brought `docs/development.md` up to date. All seven await a check by the role that reported them.
- Checks on Windows, in quiet mode: build, format check, 347 of 347 related .NET tests, 254 related browser tests in Edge (16 skipped), 10 of 10 repeats of the changed `integrate.spec.ts` test. The lists still count 1,241 .NET tests and 791 browser tests. No full suite ran and no time was measured. macOS was not run.
- PM's decision on the developer's question: the copied `.git` folder of a browser test repository stays not hidden. No product code reads the attribute, and setting it would cost one more process for each repository.
- Six `switchyard-e2e-template-*` folders that Build 2 left in the temporary folder go in Build 4.
- An earlier version of this ledger gave times some minutes ahead of the clock for the entries of this morning; they are corrected.
- Build 4: the measured runs, in quiet mode with no `-Full`, old and new test files in turn; then the times in `docs/development.md`.

### 2026-12-27 11:02 · Build 4 handed back: the measured runs

- Target: head=33adbf3 baseline=2c7c280 files=17 diff=5ca98cfe57ac untracked=0/e3b0c44298fc
- Times on the clock, Windows, quiet mode, old and new test files in turn. .NET: before 292.5 and 273.9 s, after 229.9, 208.9 and 200.9 s; medians 283.2 and 208.9 s, 26% less. Browser (Edge): before 1,312.3 and 1,352.8 s, after 1,055.5, 1,119.1 and 1,095.6 s; medians 1,332.6 and 1,095.6 s, 18% less. The target of a quarter is reached for .NET and missed for the browser suite.
- The battery fell from 64% to 52% on mains during the .NET runs and charged from the first browser run on, so the power conditions of the .NET runs may differ from the later ones.
- Counts: 1,241 .NET tests in each run; 667 browser tests run and 124 skipped. The third "after" run in Edge had one failure: `all-files.spec.ts` "works from the keyboard". The change does not edit that file. Run alone 60 times it failed 5 times with the old test files and 2 times with the new ones, so it is intermittent and older than this change: follow-up F-3. The full WebKit run on the tree passed (667), the interface unit tests (1,039) and the format check passed. macOS was not run.
- The six leftover template folders of Build 2 are deleted. The developer's notes and logs are in the session's temporary folder and are not kept.
- The missed target of the browser suite is the user's decision at gate B. The earlier choice of the PM in the user's place (take 12% as it is) was made on the full-speed numbers.
- No trial package: the change does not touch the product, so there is nothing to try in the app.
- QA 2 and Analysis 2 are assigned on this target. QA runs the full suites; the analyzer runs targeted tests only.

### 2026-12-27 11:08 · Analysis 2 is back

- The report covers the target of Build 4; its identities before and after match. ANALYSIS-001, 002, 003, 008 and the test of 006 are verified by the analyzer's evidence (006 by reading only). It sees no risk in the `.git` folder that is not hidden. It ran no suite.
- ANALYSIS-021, new, a suggestion: the copy of the empty repository in `ui/e2e/repository.ts` goes to a wrong folder with no error when the repository name or the temporary path has a letter outside ASCII (Windows, Node 24). No test uses such a name and the paths of this computer and of CI have none. Deferred by the severity gate, and because a fix now would change the target under QA 2: follow-up F-4.

### 2026-12-27 12:02 · QA 2 is back; acceptance by the PM

- QA 2 covers the target head=f485569 baseline=2c7c280 files=16 diff=a8fcfadb2a94 untracked=4/a2b65b81ac35, with matching identities before and after; the PM ran the identity command again after the report and it is the same. Analysis 2 covers the same target. Both roles of the final review have a current report.
- QA 2, Windows, quiet mode: build, 1,241 of 1,241 .NET tests, the interface unit tests, the format check, the full browser suite in Edge (667 passed, 124 skipped) and in WebKit (the same counts) passed, once each. No test dropped, skipped or weakened; nothing changed in `src/`, `scripts/` or `.github/`. The numbers in `docs/development.md` match the developer's runs. The hygiene check over the files of the commit passed. QA-002 and QA-003 are verified.
- QA's remark, no finding: one sentence of the document says that every new test repository is a copy; a few single tests still run `git init` themselves. Left as it is.
- Tasks 1.1 to 4.3 are checked. Two differ from their text by decisions that this ledger records: 4.2 ran in quiet mode and not at full speed in its final form, and one of the three browser runs after the change had the failure of F-3. Task 3.1 is done by its own check (the suite passes with the same count); the time target of design decision 5 is missed for the browser suite and waits for the user.
- Task 4.4 (the roadmap status) stays open until the close.
- The PM read the ledger, the brief and the tasks for private context before the commit: none found.

### 2026-12-27 12:42 · Validate is red on Windows

- Run 52105326523 on `0ea017f`: the macOS job passed, the first hosted run of this change on macOS. The Windows job failed in the .NET tests: 1,240 of 1,241 passed. The later steps of the Windows job, the browser suite among them, did not run.
- The failed test is `BrokenReferenceEndpointTests.Repair_points_the_ref_at_main_and_changes_nothing_else` in the case of a missing object in a packed reference. The repair answered with success and git showed the repaired reference, but the list of broken references that the app gave right after still held `refs/remotes/origin/HEAD`.
- The change does not edit this test. It did change the helpers that the test uses, and it makes the tests faster. The five earlier red runs that the PM read do not show this test. So the PM treats it as a finding of this change until the cause is known: CI-001, blocking.
- No run again to get a green result. Build 5 is a bounded investigation: the cause, and a fix only when the fault is in the test code.

### 2026-12-27 13:58 · Build 5 handed back: the cause of CI-001

- Target: head=33adbf3 baseline=2c7c280 files=17 diff=5ca98cfe57ac untracked=0/e3b0c44298fc. The PM ran the identity command and it matches. The one changed file is `tests/ZeusApps.Git.Tests/BrokenReferenceEndpointTests.cs`, 14 added lines; `src/` is unchanged.
- The developer could not make the test fail in plain repeats: 0 failures in 60 runs of the class on the working tree and in 30 runs of the five cases with the test files of `2c7c280`. With a delay of 5 s put for the trial before the first history read publishes, in a temporary worktree of `2c7c280`, the old test failed 7 times of 20 with the message of the CI run; the fixed test passed 20 of 20 with the same delay.
- Cause, by the developer: opening a repository starts a first history read in the background. A repair that runs beside it can be followed by that read's older list, until the tab's next check replaces the list and sends a change notice. The test asked for the list right after the repair. The page offers Repair only after it showed the first list, so the developer judges this as a fault of the older test and not of the product. That the faster start of the tests exposed it is the developer's inference.
- Fix: the four tests that repair and then judge the list read the list once before the repair. No assertion changed.
- The PM asks QA to judge the claim "not a fault of the product" independently and to recheck the fix.

### 2026-12-27 14:45 · QA 3 is back: CI-001 verified

- QA 3 covers the target head=33adbf3 baseline=2c7c280 files=17 diff=5ca98cfe57ac untracked=0/e3b0c44298fc, with matching identities before and after; the PM ran the command again and it is the same.
- QA confirms the developer's cause with its own trial in a copy of the sources: with the first read delayed by 5 s the old test file failed all 21 repair cases, and the fixed file passed. For the reported case the app corrects the list by itself, about 1 s after the repair in QA's probe, with a change notice. The fix keeps the tests' strength: with the refresh after a repair switched off for the trial, the old and the fixed file fail the same 7 cases. QA found no other test with the pattern by a text search.
- Checks on Windows, quiet mode: build, format check, the class 20 times, the full .NET suite 1,241 of 1,241, hygiene of the test file and the report. No browser suite, because no file under `ui/` changed since QA 2. macOS not run.
- QA-041, new, a suggestion against the product and outside this change: a second check that ends just as the first read ends can leave the list of references old until the next change of a reference. QA forced it with added delays only. Deferred: follow-up F-5.
- The user's approval of the push was for this branch and its Validate run, so the PM commits the fix and pushes it for the second run. No merge.

### 2026-12-27 15:24 · The second Validate run passed

- Run 52124701254 on `3edc921`: both jobs passed, the hosted browser suite on Windows and macOS among them. This is the first hosted pass of the change.
- Time of the jobs on the clock, against run 52031519997 of step 9b's branch: Windows about 23 min against about 42 min, macOS about 36 min against about 47 min. These are single hosted runs on machines that differ from run to run, so they are an observation and not a measurement.
- The records commits after `3edc921` stay local until the next push.

### 2026-12-27 18:22 · Merged into `main` and pushed

- Validate run 52131960052 on `main` with step 9b passed, so the condition of the user's approval of 15:43 held.
- The PM merged `change/speed-up-slow-tests` into `main` with no conflict, as `cfc60b4`, and pushed `main`. Validate run 52151595822 started on it.
- The client's automatic check blocked the commit and the push at first; the user allowed that command, and it ran unchanged.

### 2026-12-27 18:55 · The macOS job of the run on `main` got no runner

- Run 52151595822, first attempt: the Windows job passed. The macOS job was cancelled by GitHub after 15 minutes in the queue, with the message that no hosted runner took it, and a notice of scarce macOS runners. None of its steps ran, so it is no result about the change.
- PM's decision: start that job again once. This is not a repeat of a failed check, because no check ran. When it gets no runner again, the PM asks the user.

### 2026-12-27 19:15 · The macOS job got no runner a second time

- The second attempt of the macOS job of run 52151595822 ended as the first: cancelled by GitHub after 15 minutes in the queue, no step ran. The PM does not start it a third time.
- What is known about macOS for this content: Validate 52124701254 passed on macOS on `3edc921`, the tip of the change's branch, and Validate 52131960052 passed on macOS on `main` with step 9b. The merge `cfc60b4` joins these two with no conflict. The merge itself has no macOS run.
- The user's approval of the archive was for the time after the run on `main` passes. It did not pass, so the PM asks the user before the close.
- Meanwhile step 9b is archived on `main` (`97564f6`, local), and step 9d started from that commit with the user's approval.

### 2026-12-27 19:20 · The step is closed

- The user decided to close the step without a macOS run on the merge. The PM ticked task 4.4, set the roadmap row to done, wrote the completion note under "Step 9: completion" with F-1 to F-5, gave the three deferred suggestions that had no row a row in Follow-ups, and archived the change. The change has no spec, so no main spec changes.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| F-1 | The app says that the history could not be refreshed when it reads `.git/config` at the moment git replaces that file (Windows). Another program that writes git configuration in the same repository can cause it. Seen once in a test run | roadmap note at the close of this step |
| F-2 | `mascot-merge.spec.ts` "shows no lever in calm mode" timed out once on a menu click in WebKit (QA-001) | roadmap note at the close of this step |
| F-3 | `all-files.spec.ts` "works from the keyboard" fails now and then in Edge: a folder stays open after two presses of the left arrow. Also with the test files from before this change | roadmap note at the close of this step |
| F-4 | The browser tests' copy of an empty repository fails without an error when a path has a letter outside ASCII (ANALYSIS-021). A filter that skips the sample hooks is the proposed fix | roadmap note at the close of this step |
| F-5 | The list of references can stay old after a repair or another write when a second check ends at the moment the first history read ends (QA-041). Forced with added delays only | roadmap note at the close of this step |
| ANALYSIS-004 | The one-time lists of the measurement stand in the development guide | Roadmap, "Step 9: completion", the note of step 9f, which links this ledger |
| ANALYSIS-005 | The record does not explain the time on the clock outside the tests | Roadmap, the same note |
| ANALYSIS-007 | The order of the .NET classes follows the number of cases, a weak sign of their time | Roadmap, the same note |

## Completion

- Current reports: `reports/qa-002.md` with the recheck `reports/qa-003.md`, `reports/analysis-002.md` (the analyzer's coverage is carried forward: the later fix is 14 lines in one test file, rechecked by QA)
- Acceptance: tasks 1.1 to 4.3 met on Windows, by QA 2's task table. The browser suite is 18% faster against a target of a quarter
- Findings: 8 verified, 6 deferred (ANALYSIS-004, 005, 007, 021, QA-001 and QA-041), none open
- Gaps not verified: a trial on a real Mac; the gain in percent is the developer's measurement alone
- Commit: `b66b63d` (the change) and `3edc921` (the fix of CI-001) on `change/speed-up-slow-tests`, pushed. CI: Validate 52105326523 failed on Windows (CI-001); Validate 52124701254 on `3edc921` passed on Windows and macOS. Merged into `main` as `cfc60b4`; Validate 52151595822 on `main` passed on Windows, and its macOS job got no runner in two attempts
- OpenSpec tasks: all done

