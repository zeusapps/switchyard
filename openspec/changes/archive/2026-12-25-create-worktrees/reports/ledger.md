Ledger format: 1

# Ledger: create-worktrees

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-25T18:26Z
- Stage: closed
- Target: the commit "Step 9c: last Discard fixes", the same files as head=4fbfa90 baseline=e52d7ed files=56 diff=05a5b2cbf4f7 untracked=0/e3b0c44298fc
- Waiting for the user: nothing for this change
- Next: nothing for this change; it goes out in version 0.1.3

## Current orchestrator

- Client / version: Claude Code
- Session identity: Claude Code main session of 2026-12-23 (PM)
- Since (UTC): 2026-12-24T21:31Z
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-24T21:31Z | Gate A: approved the plan. A ticket ID or any short name; always fetch first; the new tab opens at once; links of other worktrees on offer, off the first time and remembered; links shown in All files | Scope of this change |
| 2026-12-24T21:31Z | The work on this change is unattended, overnight. Limits: its own branch, only throwaway repositories, and no push, merge or release of this change before the user agrees | The PM decides routine choices and lists them at gate B |
| 2026-12-24T21:31Z | Chosen by the PM: New worktree from here on a branch starts with its name in the field, so Enter opens that branch and typing starts a new one (other option: always ask for a new name) | To be shown at gate B |
| 2026-12-24T21:31Z | Chosen by the PM: a name that exists as a branch opens that branch, and the window says so (other option: refuse it as in the create-branch prompt) | To be shown at gate B |
| 2026-12-24T21:31Z | Chosen by the PM: files behind a link that git does not ignore stay in the list of changes, because staging would take them; the window warns beside such a link (other option: hide them) | To be shown at gate B |
| 2026-12-24T21:31Z | Chosen by the PM: a start from a commit or a local branch does not fetch, because a fetch cannot change it (other option: fetch there too) | To be shown at gate B |
| 2026-12-25T00:20Z | Chosen by the PM, after the build: in All files a folder link does not open its content; its menu opens the target (other option: browse into it) | To be shown at gate B |
| 2026-12-25T00:20Z | Chosen by the PM, after the build: Create stays off after a failed fetch until the user tries again or goes on with the last known state | To be shown at gate B |
| 2026-12-25T09:26Z | From the trial: the files behind a link must be readable in the app. This replaces the choice of the PM that a link does not expand | Tasks 4.1 to 4.4 |
| 2026-12-25T10:41Z | Chosen by the PM: in a worktree without changes the links are shown in All files of the checked-out commit, because there is no row for uncommitted changes (other option: a row that is always there) | To be shown at gate B |
| 2026-12-25T12:32Z | Chosen by the PM: a link with changes in more than ten folders starts closed, because opening them all is slow (other option: always open) | To be shown at gate B |
| 2026-12-25T14:31Z | The second trial passed. The choices made in the place of the user stay | Gate B is open only for the push and the merge |
| 2026-12-25T14:31Z | Step 9e comes next, before the badge for agents. Fewer repeated test runs, and a step for slow tests | Roadmap and profile |
| 2026-12-25T15:24Z | Gate B: approved the push and the merge, and asked to prepare the release | Close of this change; version 0.1.3 |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code / role default | none | Groups 1 and 2: tasks 1.1-2.4, 3.1 | the commit "Step 9c: build starts" | 2026-12-24T22:04Z | 2026-12-25T00:20Z | done; head=2f6df3a baseline=e52d7ed files=40 diff=52c11b6d7bff untracked=15/8b9d52ee7d5c | inline handoff, `screenshots/step9c-*` | none |
| qa-001 | QA | Claude Code / role default | none | The finished change, with the full browser suite once | the commit "Step 9c: worktrees are created" | 2026-12-25T00:20Z | 2026-12-25T01:31Z | done: 0 critical, 2 warnings, 3 suggestions | `reports/qa-001.md` | QA-001 to QA-005 used |
| analysis-001 | Code analyzer | Claude Code / role default | none | The finished change | the commit "Step 9c: worktrees are created" | 2026-12-25T00:20Z | 2026-12-25T01:31Z | done: 0 critical, 4 warnings, 4 suggestions | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-008 used |
| Fix 1 | Developer | Claude Code / role default | none | QA-001 to QA-004, ANALYSIS-002, ANALYSIS-004 to ANALYSIS-006 | the commit "Step 9c: reviews are in" | 2026-12-25T01:31Z | 2026-12-25T02:32Z | done; head=56acc26 baseline=e52d7ed files=42 diff=cdfa3d068fc0 untracked=2/b826d7cc92f3 | inline handoff, six new pictures | none |
| qa-002 | QA | Claude Code / role default | none | Recheck of QA-001 to QA-004 and what the fixes touch | the commit "Step 9c: fixes after the reviews" | 2026-12-25T02:32Z | 2026-12-25T03:17Z | done: accepted, no new finding | `reports/qa-002.md` | none used |
| analysis-002 | Code analyzer | Claude Code / role default | none | Recheck of ANALYSIS-002 and ANALYSIS-004 to ANALYSIS-006 and the fix diff | the commit "Step 9c: fixes after the reviews" | 2026-12-25T02:32Z | 2026-12-25T02:53Z | done: no warning, 2 suggestions | `reports/analysis-002.md` | ANALYSIS-031 and ANALYSIS-032 used |
| Build 2 | Developer | Claude Code / role default | none | Tasks 4.1, 4.2 and 4.5 | the commit "Step 9c: files behind a link can be read, planned" | 2026-12-25T09:26Z | 2026-12-25T10:41Z | done; head=43dc47c baseline=e52d7ed files=55 diff=51121798a4d5 untracked=2/1c938c18e067 | inline handoff, new pictures | none |
| qa-003 | QA | Claude Code / role default | none | Tasks 4.1, 4.2 and 4.5 | the commit "Step 9c: files behind a link can be read" | 2026-12-25T10:41Z | 2026-12-25T11:40Z | done: 0 critical, 2 warnings, 1 suggestion | `reports/qa-003.md` | QA-061 to QA-063 used |
| analysis-003 | Code analyzer | Claude Code / role default | none | Tasks 4.1, 4.2 and 4.5 | the commit "Step 9c: files behind a link can be read" | 2026-12-25T10:41Z | 2026-12-25T11:40Z | done: 1 critical, 1 warning, 2 suggestions | `reports/analysis-003.md` | ANALYSIS-061 to ANALYSIS-064 used |
| Fix 2 | Developer | Claude Code / role default | none | QA-061 to QA-063, ANALYSIS-061 to ANALYSIS-064 | the commit "Step 9c: reviews of the change from the trial" | 2026-12-25T11:40Z | 2026-12-25T12:32Z | done; head=8e99489 baseline=e52d7ed files=55 diff=22f04072b443 untracked=0/e3b0c44298fc | inline handoff | none |
| qa-004 | QA | Claude Code / role default | none | Recheck of QA-061 to QA-063 and ANALYSIS-061 | the commit "Step 9c: Discard refuses behind every link" | 2026-12-25T12:32Z | 2026-12-25T13:15Z | done: 1 critical, 1 warning | `reports/qa-004.md` | QA-081 and QA-082 used |
| analysis-004 | Code analyzer | Claude Code / role default | none | Recheck of ANALYSIS-061 to ANALYSIS-064 | the commit "Step 9c: Discard refuses behind every link" | 2026-12-25T12:32Z | 2026-12-25T13:15Z | done: 1 critical | `reports/analysis-004.md` | ANALYSIS-081 used |
| Fix 3 | Developer | Claude Code / role default | none | QA-081, QA-082 and a browser test that does not wait | the commit "Step 9c: rechecks, Discard clears a taken place" | 2026-12-25T13:15Z | 2026-12-25T13:42Z | done; head=9995099 baseline=e52d7ed files=56 diff=78e180a1deb3 untracked=1/66a407a03a59 | inline handoff | none |
| qa-005 | QA | Claude Code / role default | none | Recheck of QA-081 and QA-082 | the commit "Step 9c: Discard refuses a taken place" | 2026-12-25T13:42Z | 2026-12-25T14:20Z | done: accepted, 1 warning | `reports/qa-005.md` | QA-101 used |
| analysis-005 | Code analyzer | Claude Code / role default | none | Recheck of ANALYSIS-081 and the fix diff | the commit "Step 9c: Discard refuses a taken place" | 2026-12-25T13:42Z | 2026-12-25T14:20Z | done: 1 warning, 1 suggestion | `reports/analysis-005.md` | ANALYSIS-101 and ANALYSIS-102 used |
| Fix 4 | Developer | Claude Code / role default | none | QA-101, ANALYSIS-101, ANALYSIS-102 | the commit "Step 9c: Discard rechecked, second trial" | 2026-12-25T14:20Z | 2026-12-25T14:42Z | done; head=4fbfa90 baseline=e52d7ed files=56 diff=05a5b2cbf4f7 untracked=0/e3b0c44298fc | inline handoff | none |
| qa-006 | QA | Claude Code / role default | none | Recheck of QA-101 and ANALYSIS-101, WebKit once | the commit "Step 9c: last Discard fixes" | 2026-12-25T14:42Z | 2026-12-25T14:57Z | done: accepted, 1 warning | `reports/qa-006.md` | QA-111 used |
| analysis-006 | Code analyzer | Claude Code / role default | none | Recheck of ANALYSIS-101 and ANALYSIS-102 | the commit "Step 9c: last Discard fixes" | 2026-12-25T14:42Z | 2026-12-25T14:57Z | done: 1 warning on the text | `reports/analysis-006.md` | ANALYSIS-111 used |

## Findings

Open 0 · deferred 6 · verified 21 · dismissed 0 · duplicate 3

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | qa-001 | Nothing left after a failure: a folder below a link | warning | yes | verified | developer | qa-002 |
| QA-002 | qa-001 | Nothing left after a failure: a branch of another program | warning | yes | verified | developer | qa-002 |
| QA-003 | qa-001 | Fresh starting point: a remote that never answers | suggestion | no | verified | developer | qa-002 |
| QA-004 | qa-001 | Branch of the new worktree: held by a missing worktree | suggestion | no | verified | developer | qa-002 |
| QA-005 | qa-001 | Tasks 2.1-2.3: unit tests | suggestion | no | deferred | PM |  |
| ANALYSIS-001 | analysis-001 | Nothing left after a failure | warning | yes | duplicate of QA-002 | - |  |
| ANALYSIS-002 | analysis-001 | Fresh starting point: the shown commit | warning | yes | verified | developer | analysis-002 |
| ANALYSIS-003 | analysis-001 | Nothing left after a failure | warning | no | duplicate of QA-001 | - |  |
| ANALYSIS-004 | analysis-001 | Reading the links is slow with many worktrees | warning | no | verified | developer | analysis-002 |
| ANALYSIS-005 | analysis-001 | A message that disappears | suggestion | no | verified | developer | analysis-002 |
| ANALYSIS-006 | analysis-001 | A waiting Enter after the name changed | suggestion | no | verified | developer | analysis-002 |
| ANALYSIS-007 | analysis-001 | Server code copied from the removal | suggestion | no | deferred | PM |  |
| ANALYSIS-008 | analysis-001 | Size of the interface bundle | suggestion | no | deferred | PM |  |
| ANALYSIS-031 | analysis-002 | "Go on" does not cancel a usual Fetch on a silent remote | suggestion | no | deferred | PM |  |
| ANALYSIS-032 | analysis-002 | The open tabs are checked one after the other after a creation | suggestion | no | deferred | PM |  |
| ANALYSIS-061 | analysis-003 | Nothing is changed through a link: a committed file behind a link in a subfolder is overwritten by Discard | critical | yes | verified | developer | analysis-004 |
| ANALYSIS-062 | analysis-003 | Every folder behind a link reads all links again | warning | no | verified | developer | analysis-004 |
| ANALYSIS-063 | analysis-003 | Repeated reads during a refresh | suggestion | no | verified | developer | analysis-004 |
| ANALYSIS-064 | analysis-003 | A summary on the wrong method | suggestion | no | verified | developer | analysis-004 |
| QA-061 | qa-003 | Target is gone: the link vanishes while its folder is open | warning | no | verified | developer | qa-004 |
| QA-062 | qa-003 | An unignored link with 200 changed folders takes 15 to 50 seconds | warning | no | verified | developer | qa-004 |
| QA-063 | qa-003 | Names of file links are cut at 600 px | suggestion | no | verified | developer | qa-004 |
| QA-081 | qa-004 | Discard of a committed file whose place a junction or folder has taken deletes what is there | critical | yes | verified | developer | qa-005 |
| QA-082 | qa-004 | Discard deletes a new file that took the name of a folder | warning | no | verified | developer | qa-005 |
| ANALYSIS-081 | analysis-004 | The same as QA-081 | critical | yes | duplicate of QA-081 | - |  |
| QA-101 | qa-005 | An empty folder left by a discard blocks the restore of the file | warning | no | verified | developer | qa-006 |
| ANALYSIS-101 | analysis-005 | Discard of a submodule row loses edits when `submodule.recurse` is on | warning | no | verified | developer | analysis-006 |
| ANALYSIS-102 | analysis-005 | Two walks over the same folders | suggestion | no | verified | developer | analysis-006 |
| QA-111 | qa-006 | Discard of chosen lines fails over an empty folder; nothing is lost | warning | no | deferred, known limit in the design | PM |  |
| ANALYSIS-111 | analysis-006 | The requirement forbade the replacing of an empty folder | warning | no | verified: the text is corrected, no code | PM | PM |

## History

### 2026-12-24T21:31Z · Planned

- The PM probed git's creation of worktrees in throwaway repositories; the results are in `design.md`.
- The branch starts from the finished step 9a, whose hosted checks are still running.

### 2026-12-24T22:04Z · Build starts

- Step 9a is on `main` after its Windows checks passed; `main` is merged into this branch.

### 2026-12-25T00:20Z · Build 1 is back

- Tasks 1.1 to 2.4 and 3.1 are built. The developer reports 1175 .NET tests, 1001 interface unit tests and 12 browser specs in Edge and WebKit as passed. Ten WebKit tests failed while the computer was out of memory and passed when run again.
- The PM confirmed the target identity, read the server code and looked at the pictures.
- Not checked yet: the full browser suite, the real window, a real file manager, macOS, and a branch held by a worktree whose folder is missing.
- The interface bundle is 46 kB over its 1 MB warning; it was 15.5 kB over before this change.

### 2026-12-25T01:31Z · Triage 1

- Every scenario of both specs has evidence. The full browser suite passed 644 tests; 8 failed under load and passed when run again with one worker.
- The three blocking findings are fixed. The PM adds ANALYSIS-004, because the window is slow with many worktrees, and the small suggestions QA-003, QA-004, ANALYSIS-005 and ANALYSIS-006 in the same files.
- QA-005 is deferred: browser tests cover the window, and test coverage alone is no reason for a fix. ANALYSIS-007 waits for the next change of that code. ANALYSIS-008 has little effect, because the app loads from the same computer.

### 2026-12-25T02:32Z · Fix round 1 is back

- The developer reports 1177 .NET tests, 1004 interface unit tests and six browser specs in Edge and WebKit as passed. Two WebKit tests passed only when run again with one worker.
- With ten worktrees the name can be typed after about 1 to 2 seconds, before 3.5 to 5.6. From the first Enter to the new tab takes about 7 to 9 seconds, before 11 to 16. One run took 33 seconds with no known cause; QA looks at it.
- The PM read the diff, looked at the new pictures and brought `design.md` up to date with the fixes.
- Chosen by the PM: "Go on with the last known state" also cancels a running fetch, and the user then presses Create again. To be shown at gate B.
- Known limit: after a failed creation, an empty folder that another program made in the same moment can be removed. It holds nothing.

### 2026-12-25T03:17Z · Accepted, waits for the trial

- QA verified QA-001 to QA-004, and the analyzer verified its findings. No blocking finding is left after one fix round.
- On Windows: 1177 .NET tests, 1004 interface unit tests, format, and six browser specs in Edge and WebKit passed on the target. The full browser suite ran before the fixes, not after them; the hosted checks run it again after a push.
- The creation of 33 seconds did not come back in 24 tries: 6 to 9 seconds when the computer was idle, 8 to 13 seconds under load, with ten worktrees and several tabs. The cause is not known.
- Known limit: a Fetch from the toolbar that hangs on a silent remote holds a creation until git ends it.
- Not verified: macOS, a real network remote, the real file manager.

### 2026-12-25T09:26Z · The trial asks for a change

- The user found that the files behind a link cannot be read in All files. Tasks 4.1 to 4.4 add it.
- The PM checked what other actions do with files behind a link that git does not ignore, in throwaway repositories. `git clean` deletes them, but the app's Discard refuses before it deletes anything; only its message is unclear. A stash with new files keeps the target, but its link comes back as a plain folder.

### 2026-12-25T10:41Z · Build 2 is back

- The developer reports 1183 .NET tests, 1013 interface unit tests, format, and the affected browser specs in Edge and WebKit as passed.
- The first version left the links of a worktree without changes out of reach. The PM added task 4.5, and it is built.
- Known limit: when a folder behind a link that git does not ignore links back to its own parent, `git status` does not end. It is git's own behaviour.
- The roadmap has the notes on agents for step 9b, as the user asked.

### 2026-12-25T11:40Z · Triage 2

- ANALYSIS-061 is a loss of uncommitted text in a shared file. The app had no check for committed files behind a link before this change, so the released version has the same gap. The user was told.
- All seven findings are fixed in one round, because they touch the same files. The unrelated .NET test that was cancelled on an unreachable remote passed when run again.

### 2026-12-25T12:32Z · Fix 2 is back

- Discard was the only caller that could pass a git path with `/` to the check for links; the worktree removal of step 9a was not affected. The helper now takes such a path everywhere.
- With 200 changed folders behind a link that git does not ignore, All files opens in 0.5 s (before 15 to 50 s) and a refresh takes about 5 to 6 s (before 28 to 58 s).
- One .NET test and one Edge test failed under load and passed when run again. QA looks at the Edge one.

### 2026-12-25T13:15Z · Triage 3

- The seven findings of the round before are verified. The rechecks found one more critical case, older than this change: `git restore` clears a folder that stands where a committed file was, through a junction too. It is fixed here, because the requirement on Discard covers it. The user was told and warned.
- Stash, check-out and the abort of a rebase have related cases, caused by git. They get their own step 9e, because they need a check in front of many actions. The app does not make such links itself.
- Three .NET tests timed out under load and passed when run again. The Edge test that failed once does not wait for a read; the test is corrected.

### 2026-12-25T14:20Z · Discard fix verified

- QA tried 36 layouts and 126 requests: all refused, no file changed. The analyzer verified the same fix.
- The trial copy is made from the accepted target. QA-101 and the two findings of the analyzer are small and follow beside the trial.

### 2026-12-25T14:42Z · Fix 4 is back

- All 1201 .NET tests passed on this target in one run, so the last full run is done. The WebKit run belongs to the recheck.

### 2026-12-25T14:57Z · Finished, waits for the push

- QA and the analyzer accepted the last target. WebKit ran once on it: 136 passed, 14 picture tests skipped. All 1201 .NET tests passed on it.
- Not checked: macOS, a real network remote, the real file manager, and the full browser suite on this target. The hosted checks run that suite after the push.
- The work pauses here at the wish of the user.

### 2026-12-25T15:55Z · First hosted run: tests that took Windows for granted

- Validate on `e1ffe8d`: 6 of 1201 .NET tests failed on macOS. Five took the helper's link for a junction; outside Windows it is a symbolic link, which git replaces itself. The sixth, older, checked a moment too early that a read had ended. Only tests changed; the product is the same. One browser test had the same assumption.
- The developer ran the branch for symbolic links on Windows: passed. The hosted Mac confirms it with the next run.
- An update rehearsal from the released 0.1.2 to 0.1.3 passed on Windows without a visible window: data, update and fall back. An updated installation keeps the old launcher, which holds its start folder; the release notes say so.

### 2026-12-25T16:52Z · Second hosted run: Windows passed, one browser test left on macOS

- Validate on `2290fe4`: Windows passed in full (1201 .NET tests, 654 browser tests, the package). macOS passed all 1201 .NET tests and 651 browser tests; one failed.
- The failing step expected a staged file once in All files. It stands in both groups there, as the existing specs assert, and the test had caught a passing state. The test now waits for the settled state. Its path for symbolic links passed five times in a row in Edge and in WebKit on Windows.

### 2026-12-25T18:26Z · Merged

- Validate passed on `4e7b784` on Windows and macOS: 1201 .NET tests on each, 654 browser tests on Windows and 652 on macOS, and the package on Windows. The macOS job ran in a second attempt, because the first found no free machine.
- Merged into `main`. The worktree, the branch and the trial folders go with the close.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| QA-005 | Unit tests for the window and the link menu, with the next change of them | roadmap note of 9c, at the close |
| ANALYSIS-007 | One shared piece for the queue and tab locks of removal and creation | roadmap note of 9c, at the close |
| ANALYSIS-008 | Load the three worktree windows on demand | roadmap note of 9c, at the close |
| ANALYSIS-031 | "Go on" cancels any running fetch, also one from the toolbar | roadmap note of 9c, at the close |
| ANALYSIS-032 | Check three or four open tabs at a time, with ANALYSIS-007 | roadmap note of 9c, at the close |
| QA-111 | Discard of chosen lines over an empty folder | known limit in `design.md` |

## Completion

Complete: built, reviewed, tried by the user and archived. The hosted checks run on the pushed branch before the merge. The macOS check on a real Mac is open.
