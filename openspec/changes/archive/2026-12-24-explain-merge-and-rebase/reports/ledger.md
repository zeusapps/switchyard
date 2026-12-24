Ledger format: 1

# Ledger: explain-merge-and-rebase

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
| 2026-12-23 | Asked for pictures with explanations where merge or rebase is offered | Roadmap step 8j |
| 2026-12-23T22:42Z | Approved the plan of the night's work: this step and step 8i are planned, built and reviewed while the user is away; the PM approves both plans. Pictures are always visible in the drop menu and open from a question in the diverged notice; no recommendation; squash in words only; up to 4 browser workers | No push, merge, archive or release of this step before the user has tried it |
| 2026-12-23T22:42Z | Gate A approved by the PM under that permission. Chosen: the branch menu keeps short entries and opens the window (other option: pictures inside that menu too) | To be shown at gate B |
| 2026-12-23T22:42Z | Chosen by the PM: everyday comparisons in the window (wedding, move, family photo; other option: plain sentences only) | To be shown at gate B |
| 2026-12-24T02:05Z | Chosen by the PM: the app speaks of a force push only when the branch's own remote branch has the commits, also in the older question before a rebase, and a rebase that changes nothing asks nothing (other option: the old words, which were untrue in these cases) | To be shown at gate B; the spec of the change says it |
| 2026-12-24T08:32Z | After a first trial: it is not clear in the drop menu that an entry is not available, and the highlight can stand on it | Task 1.6; the requirement "Entries that cannot run here" |
| 2026-12-24T10:43Z | Gate B: accepted the result with the new drop menu. Allowed the two small fixes of the drop menu, and the push of the branch, which also has step 8i, for the macOS checks after them. Finish these steps before step 9a is built | The merge into `main` is asked for again; no release |
| 2026-12-24T15:09Z | Approved the merge into `main` without waiting for the repeated macOS check; macOS is checked the next time | Merged and pushed; no release |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code / role default | none | Tasks 1.1-1.5, 2.1 | the commit "Step 8j: build starts" | 2026-12-23T23:13Z | 2026-12-24T00:57Z | handed off | inline handoff; target `head=08bf104 files=26 diff=038ad7e31502 untracked=9/93e5ff0a1f33` (PM re-ran it, matches) | none |
| Build 2 | Developer | Claude Code / role default | none | Two points of the PM on Build 1, see History | the commit "Merge and rebase are explained with pictures" | 2026-12-24T00:57Z | 2026-12-24T01:10Z | handed off | inline handoff; target `head=310752d files=26 diff=95dc41900d30` (PM re-ran it, matches) | none |
| qa-001 | QA | Claude Code / role default | none | Final review of the whole change, with the full browser suite in Edge | the commit "Step 8j: final reviews start" | 2026-12-24T01:10Z | 2026-12-24T02:05Z | completed: five warnings | `reports/qa-001.md` | QA-001 to QA-030 |
| analysis-001 | Code analyzer | Claude Code / role default | none | Final review of the whole change | the commit "Step 8j: final reviews start" | 2026-12-24T01:10Z | 2026-12-24T02:05Z | completed: two warnings | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-030 |
| Build 3 | Developer | Claude Code / role default | none | Fix round 1: QA-001 to QA-007, ANALYSIS-001 to 003 | the commit "Step 8j: final reviews triaged" | 2026-12-24T02:05Z | 2026-12-24T02:30Z | handed off | inline handoff; target `head=91b7664 files=28 diff=aca2cc30ebc4` | none |
| qa-002 | QA | Claude Code / role default | none | Recheck of QA-001 to QA-007 | the commit "Step 8j: fix round 1" | 2026-12-24T02:30Z | 2026-12-24T04:07Z | completed: two warnings | `reports/qa-002.md` | QA-031 to QA-040 |
| analysis-002 | Code analyzer | Claude Code / role default | none | Recheck of ANALYSIS-001 to 003 and of the new reads | the commit "Step 8j: fix round 1" | 2026-12-24T02:30Z | 2026-12-24T04:07Z | completed: one warning | `reports/analysis-002.md` | ANALYSIS-031 to ANALYSIS-040 |
| Build 4 | Developer | Claude Code / role default | none | Fix round 2: ANALYSIS-031 to 033, QA-007, QA-032 | the commit "Step 8j: fix round 1 rechecked" | 2026-12-24T04:07Z | 2026-12-24T04:51Z | handed off | inline handoff; target `head=af2502a files=31 diff=8273697c2b85` (PM re-ran it, matches) | none |
| qa-003 | QA | Claude Code / role default | none | Recheck of QA-007, QA-031, QA-032 and the full browser suite in Edge | the commit "Step 8j: fix round 2" | 2026-12-24T04:51Z | 2026-12-24T06:48Z | completed: one older warning | `reports/qa-003.md` | QA-041 to QA-050 |
| analysis-003 | Code analyzer | Claude Code / role default | none | Recheck of ANALYSIS-031 to 033 and of the menu rule | the commit "Step 8j: fix round 2" | 2026-12-24T04:51Z | 2026-12-24T06:48Z | completed: no new finding | `reports/analysis-003.md` | ANALYSIS-041 to ANALYSIS-050 |
| Build 5 | Developer | Claude Code / role default | none | Task 1.6 | the commit "Step 8j: entries that cannot run here, planned after the trial" | 2026-12-24T08:32Z | 2026-12-24T09:07Z | handed off | inline handoff; target `head=e20a62a files=31 diff=98b4de358201` (PM re-ran it, matches) | none |
| qa-004 | QA | Claude Code / role default | none | Task 1.6 | the commit "Step 8j: entries that cannot run here" | 2026-12-24T09:07Z | 2026-12-24T10:38Z | completed: one suggestion | `reports/qa-004.md` | QA-051 to QA-060 |
| analysis-004 | Code analyzer | Claude Code / role default | none | Task 1.6 | the commit "Step 8j: entries that cannot run here" | 2026-12-24T09:07Z | 2026-12-24T10:38Z | completed: two suggestions | `reports/analysis-004.md` | ANALYSIS-051 to ANALYSIS-060 |
| Build 6 | Developer | Claude Code / role default | none | QA-041, QA-051, ANALYSIS-051 | the commit "Step 8j: accepted, two small fixes of the drop menu" | 2026-12-24T10:43Z | 2026-12-24T11:02Z | handed off | inline handoff; target `head=bd1e6d7 files=31 diff=6e24eb9eba8d` (PM re-ran it, matches) | none |
| qa-005 | QA | Claude Code / role default | none | Recheck of QA-041 and QA-051 | the commit "Step 8j: the drop menu belongs to its tab" | 2026-12-24T11:02Z | 2026-12-24T12:25Z | completed: no new finding | `reports/qa-005.md` | QA-061 to QA-070 |
| analysis-005 | Code analyzer | Claude Code / role default | none | Recheck of ANALYSIS-051; the cause of a test that fails at times | the commit "Step 8j: the drop menu belongs to its tab" | 2026-12-24T11:02Z | 2026-12-24T12:25Z | completed: one warning and one suggestion, both older than this change | `reports/analysis-005.md` | ANALYSIS-061 to ANALYSIS-070 |
| Build 7 | Developer | Claude Code / role default | none | ANALYSIS-061, ANALYSIS-062, and a browser test of step 8h that failed on Windows in the checks of `main`; on branch `fix/tab-states` | the commit "Merge step 8h: update any branch" | unknown | 2026-12-24T12:37Z | handed off | inline handoff; target `head=76c2eec files=5 diff=a1a9f3c94d9a untracked=1/868dccae35f8` (PM re-ran it, matches) | none |
| qa-006 | QA | Claude Code / role default | none | The merged branch: the fixes of Build 7 with the menus of this change | the commit "Merge the tab state fixes and step 8h as closed" | 2026-12-24T12:37Z | 2026-12-24T13:35Z | completed: one warning and one suggestion, both older than this change | `reports/qa-006.md` | QA-071 to QA-080 |
| analysis-006 | Code analyzer | Claude Code / role default | none | Recheck of ANALYSIS-061 and ANALYSIS-062 | the commit "Merge the tab state fixes and step 8h as closed" | 2026-12-24T12:37Z | 2026-12-24T13:35Z | completed: one suggestion | `reports/analysis-006.md` | ANALYSIS-071 to ANALYSIS-080 |
| Build 8 | Developer | Claude Code / role default | none | Tests read the log file of a running app without locking it out | the commit "Step 8j: macOS passed, one Windows test to correct" | 2026-12-24T14:20Z | 2026-12-24T14:32Z | handed off | inline handoff; target `head=505e9a4 files=41 diff=331d100b535b untracked=1/1af3921c7a57` (PM re-ran it, matches) | none |

## Findings

Open 0 · deferred 8 · verified 17 · dismissed 0 · duplicate 3

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | [qa-001](qa-001.md) | 1.3 | warning | yes: commits that git keeps are called replaced, with a false force push | verified | Build 3 | [qa-002](qa-002.md) |
| QA-002 | [qa-001](qa-001.md) | 1.3, 1.4 | warning | yes: a false force push for another remote branch and for a pull | verified | Build 3 | [qa-002](qa-002.md) |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 1.3, 1.4 | warning | yes: the same as QA-002 | duplicate of QA-002 | Build 3 | [analysis-002](analysis-002.md) |
| QA-003 | [qa-001](qa-001.md) | 1.3 | warning | yes: "nothing changes", then a question about rewritten commits | verified | Build 3 | [qa-002](qa-002.md) |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 1.1, 1.3 | warning | yes: the same as QA-003 | duplicate of QA-003 | Build 3 | [analysis-002](analysis-002.md) |
| QA-004 | [qa-001](qa-001.md) | 1.4 | warning | yes: an old notice opens a window that promises what does not happen | verified | Build 3 | [qa-002](qa-002.md) |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 1.4 | suggestion | no, taken in with QA-004: states of the window that cannot occur | verified | Build 3 | [analysis-002](analysis-002.md) |
| QA-005 | [qa-001](qa-001.md) | 1.4 | warning | yes: in a low window the explanation opens at its end | verified | Build 3 | [qa-002](qa-002.md) |
| QA-006 | [qa-001](qa-001.md) | 1.2 | suggestion | no, taken in: a name under the replaced commit | verified | Build 3 | [qa-002](qa-002.md) |
| QA-007 | [qa-001](qa-001.md) | 1.2 | suggestion | no, taken in: cut names look the same | verified | Build 4 | [qa-003](qa-003.md) |
| QA-008 | [qa-001](qa-001.md) | 1.3 | suggestion | no: contrast of a name in a focused entry, 4.33 to 4.42 instead of 4.5 | deferred | unassigned | pending |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 1.1 | suggestion | no: two git reads that the counts replace | deferred | unassigned | pending |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | 1.4 | suggestion | no: a pull button says nothing when the tab changes at once; a second read | deferred | unassigned | pending |
| ANALYSIS-006 | [analysis-001](analysis-001.md) | 1.2 | suggestion | no: small unused parts | deferred | unassigned | pending |
| ANALYSIS-031 | [analysis-002](analysis-002.md) | 1.3, 1.4 | warning | yes: a branch that tracks another name and is pushed under its own name is told that no force push is needed | verified | Build 4 | [analysis-003](analysis-003.md) |
| QA-031 | [qa-002](qa-002.md) | 1.3, 1.4 | warning | yes: the same as ANALYSIS-031 (case A); case B stays, see History | duplicate of ANALYSIS-031 | Build 4 | [qa-003](qa-003.md) |
| ANALYSIS-032 | [analysis-002](analysis-002.md) | 1.1 | suggestion | no, taken in: unused reads before each action | verified | Build 4 | [analysis-003](analysis-003.md) |
| ANALYSIS-033 | [analysis-002](analysis-002.md) | 1.4 | suggestion | no, taken in: Shift+Tab from the title goes past Close | verified | Build 4 | [analysis-003](analysis-003.md) |
| QA-032 | [qa-002](qa-002.md) | step 8i, tab groups | warning | no for this step: the group menu does not open at times in a test; taken in to find the cause | verified | Build 4 | [qa-003](qa-003.md) |
| QA-041 | [qa-003](qa-003.md) | step 10, drag and drop | warning | no: older than this change, needs a late answer of a tab click | verified | Build 6 | [qa-005](qa-005.md) |
| QA-051 | [qa-004](qa-004.md) | 1.6 | suggestion | no: the first focus can stand on a rebase that changes nothing | verified | Build 6 | [qa-005](qa-005.md) |
| ANALYSIS-051 | [analysis-004](analysis-004.md) | 1.6 | suggestion | no: the focus passes over the entry that cannot run before it reaches the right one | verified | Build 6 | [analysis-005](analysis-005.md) |
| ANALYSIS-052 | [analysis-004](analysis-004.md) | 1.6 | suggestion | no: a rule covers states that cannot occur | deferred | unassigned | pending |
| ANALYSIS-061 | [analysis-005](analysis-005.md) | tabs, older | suggestion | no: a worktree removed during a check is shown as a missing folder | verified | Build 7 | [analysis-006](analysis-006.md) |
| ANALYSIS-062 | [analysis-005](analysis-005.md) | tabs, older | warning | no: older than this change; an older tab list can arrive after a newer one and stay | verified | Build 7 | [analysis-006](analysis-006.md) |
| ANALYSIS-071 | [analysis-006](analysis-006.md) | tabs, older | suggestion | no: the new test does not see a list that is built before the lock; the code is right | deferred | unassigned | pending |
| QA-071 | [qa-006](qa-006.md) | tabs, older | warning | no: older than this change; a click back on the shown tab is dropped while another switch waits for its answer, 2 of 60 fast rounds | deferred | unassigned | pending |
| QA-072 | [qa-006](qa-006.md) | tabs, older | suggestion | no: a removed tab can say that files are left in a folder that is gone, until the app comes to the front | deferred | unassigned | pending |

## History

### 2026-12-23T22:41Z · Planned

- Worktree `explain-merge-and-rebase` made from the plan of step 8i. The build starts after step 8i is built and merged in here.

### 2026-12-24T00:57Z · Built, two points before the reviews

- Build 1, on Windows: Release build with 0 warnings; 1072 .NET tests; 975 interface tests; format; seven specs in Edge 104 passed, 2 skipped; in WebKit 103 passed, 2 skipped, and one new test failed, which was corrected and then passed. After a last small change of the picture's labels only the interface tests, the new specs and the format were run again. The PM looked at the pictures.
- The PM sends two points back. A branch that already has the target through a merge commit is told that a rebase changes nothing, while git copies its commits into a straight line; that is common for a branch that takes in the target by merges, and the warning for pushed commits is missing there too. The word "Now" does not stand over its picture.
- For gate B: a rebase and a merge stand side by side with no recommendation; the menu with three entries scrolls in a window of 600 px height; the number of pushed commits is as of the last fetch.

### 2026-12-24T01:10Z · Build 2: a rebase of a branch with merges

- Shown with git 2.51: a branch that has the target and only plain commits is left alone; with a merge commit of its own git copies its other commits into a line and leaves the merge commit out. The read now counts those merge commits, and the picture, the sentence and the warning follow. "Now" stands over its picture.
- On Windows: Release build with 0 warnings; 1075 .NET tests, three of which run the real rebase; 976 interface tests; format; two specs in Edge 24 passed, in WebKit 21 passed.
- Known limits: with git's setting `rebase.rebaseMerges` git keeps the merges and the picture does not know it; commits that git skips because they are already there are counted.

### 2026-12-24T02:05Z · Final reviews triaged

- qa-001, on Windows: Release build; 1076 .NET tests; 977 interface tests; format; the full browser suite in Edge 740 passed, 2 skipped; the changed views in WebKit 195 passed, 28 skipped. The two failures seen once in step 8i did not come back. Each action was run in throwaway repositories and compared with its picture. Not tried: macOS, a real screen reader, a real window.
- The false words came from the spec of this change and from the older question, so both are corrected there.

### 2026-12-24T02:30Z · Fix round 1 built

- On Windows: Release build; 1085 .NET tests, among them real rebases with a real push to a test repository; 979 interface tests; format; six specs in Edge and in WebKit, 93 passed and 6 skipped in each. The three new browser tests failed on the old build.
- Git keeps the first own commits that already stand on the target; the read now gives exactly that set.

### 2026-12-24T04:07Z · Fix round 1 rechecked

- On Windows: 1085 .NET tests; 979 interface tests; format; the full browser suite in Edge 742 passed, 1 failed (QA-032), 2 skipped; the changed views in WebKit 155 passed, 16 skipped. The set of commits that git keeps was right in 680 and 160 random histories.
- The rule for a force push now takes the branch of the local name first when the upstream has another name, as the Push question does. Case B of QA-031 stays: when only the tracked branch of another name has the commits, the app speaks of a force push. That is true for an update of that branch, and not for the new branch that the Push question also offers.

### 2026-12-24T04:51Z · Fix round 2 built

- On Windows: Release build; 1087 .NET tests; 979 interface tests; format; six specs in Edge 126 passed, 14 skipped; in WebKit 125 passed, 14 skipped, and one new test failed, which was corrected and then passed in both. The test of QA-032 passed 30 of 30 in each engine. The system stopped the first check run for low memory; the rest ran one at a time.
- QA-032 was a fault of the app: a click on a tab makes it active only when the server has answered, and that answer closed a tab or group menu opened in between. Such a menu now stays.
- Seen once in a probe and not again in 60 repeats: the same test read "missing" where it expects "removed". The cause is not known. The WebKit failure in `overlays.spec.ts` seen once in step 8i has another cause, also not known.

### 2026-12-24T06:48Z · Reviews passed

- On Windows: Release build; 1087 .NET tests; 979 interface tests; format; the full browser suite in Edge 745 passed, 2 skipped; four specs in WebKit 87 passed, 18 skipped. Not tried: macOS, a real screen reader, the real window.
- QA-041: a drop menu stays open when another tab becomes active, and its action then runs in that worktree. It was forced in a trial and exists since the drop menu does. The user is told at gate B.

### 2026-12-24T09:07Z · Build 5: entries that cannot run here

- On Windows: Release build; 1087 .NET tests; 979 interface tests; format; six specs in Edge and in WebKit, 146 passed and 18 skipped in each. The PM looked at the pictures of both drop directions and of a small window.

### 2026-12-24T10:38Z · Task 1.6 reviewed

- On Windows: Release build; 1087 .NET tests; interface tests; format; the full browser suite in Edge 747 passed, 2 skipped, and 2 stopped at a time limit in views that this step does not touch; both passed 5 of 5 when run again. Four specs in WebKit 65 passed, 6 skipped. The system ended a first run of the suite for low memory. Not tried: macOS, a screen reader.

### 2026-12-24T11:02Z · Build 6: the drop menu belongs to its tab

- On Windows: 979 interface tests; format; five specs in Edge 111 passed, 14 skipped; in WebKit 110 passed, 14 skipped, 1 failed: the test of closing several tabs waits for a tab to be marked as removed and read another state, before any menu opened. It then passed 12 of 12. The .NET code did not change.

### 2026-12-24T12:25Z · Small fixes verified

- qa-005, on Windows: Release build; 979 interface tests; format; the full browser suite in Edge 750 passed, 2 skipped, 1 failed: a picture spec lost a sidebar row while it scrolled, and then passed 10 of 10; the cause was not traced. Four specs in WebKit 67 passed, 6 skipped. The .NET tests were not run again, as that code did not change. Not tried: macOS, a screen reader, the real window.
- The end times of qa-005 and analysis-005 are the time of this entry.
- Known, older than this change: the question about pushed commits stays open when another tab comes into view, and Confirm rebases where the branch was dropped, not in the tab on screen. The question names no repository. A drag held across a tab change acts on the tab on screen.
- ANALYSIS-061 and ANALYSIS-062 explain a test that fails at times. They are corrected on a branch of their own, which this branch takes in before the push.

### 2026-12-24T12:37Z · Build 7: order of tab lists, and a removed worktree

- On Windows, on its own branch: Release build with 0 warnings; 1067 .NET tests; format; two specs in Edge and in WebKit, 46 passed and 10 skipped in each; the two tests that failed at times passed 20 of 20 in each engine. The new test for the order of the lists failed without the fix. The fix of ANALYSIS-061 has no test of its own.
- The test of step 8h opened a branch menu before the clicked tab was active, and the app rightly closed it. Only the test was corrected.
- Merged here without a conflict, together with the last commits of `main`.

### 2026-12-24T13:35Z · The merged branch is reviewed

- qa-006, on Windows: Release build; 1088 .NET tests; 979 interface tests; format; six specs in Edge and in WebKit, 123 passed and 20 skipped in each; the two tests that failed at times passed 10 of 10 in each. In the running app 36 removed worktrees read "removed" and a deleted main folder read "missing". The full browser suite was not run on the merged branch; the hosted checks run it. Not tried: macOS, a screen reader.
- analysis-006: no deadlock. When one connected window stops reading, another window can wait about 8 seconds for its tab list. Accepted by the PM, as the app opens one window.
- The end times of both runs are the time of this entry.

### 2026-12-24T14:20Z · First run of the checks on both systems

- Validate 51596026213 on the commit "Step 8j: the merged branch is reviewed". macOS passed: 1088 .NET tests, 979 interface tests, 637 browser tests passed and 116 skipped.
- Windows: 1087 .NET tests passed and 1 failed, so the browser tests did not run. The test that stops the app during a fetch opened the log file while the app still wrote to it, and Windows refused. The test is wrong, not the app; it is older than this change. The Windows job was started again to get the browser result.

### 2026-12-24T14:32Z · Build 8: tests read the log of a running app

- Only tests changed. On Windows: Release build; the four changed test classes 61 of 61; the test that failed 10 of 10; format. A new test shows that the old way of reading is refused while the app writes, and the new way is not. No separate review: the PM read the change, and the full checks run on both systems after the push.
- The push ends the repeated Windows job before its browser result; its .NET tests had finished. The new run gives the result for the final version.

### 2026-12-24T15:09Z · Closed

- Validate 51605445231 on `288d012`: Windows passed 1089 .NET tests, 979 interface tests and 637 browser tests, 116 skipped. The macOS job got no machine from the host and was started again; the user did not wait for it.
- macOS passed the version before, `e9cf803` (run 51596026213): 1088 .NET, 979 interface and 637 browser tests. Only tests and records changed since then.
- Specs synced into the main specs, change archived.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| QA-041 | Close the drop menu when another tab becomes active | fixed in this change, Build 6 |
| QA-051, ANALYSIS-051 | The first focus of the drop menu: choose it once, and not an entry that changes nothing | fixed in this change, Build 6 |
| ANALYSIS-061, ANALYSIS-062 | The order of tab lists, and a worktree that is removed during a check | fixed on `fix/tab-states`, Build 7, merged in here |
| qa-005, note | Name the repository in the question about pushed commits, or close it with its tab | not planned |
| QA-071 | Compare a tab click with the last request that is still open, not only with the active tab | not planned |
| QA-072 | Look at the folder again a short time after a tab turns removed | to be considered with step 9a, removing worktrees |
| ANALYSIS-071 | One more activation in the test of the list order | not planned |

## Completion

- Acceptance: every scenario has evidence on Windows; the user tried the package and accepted the step
- Findings: 17 verified, 8 deferred, 3 duplicates, none open; the roadmap names the known limits
- Gaps not verified: a real Mac, a screen reader; the hosted macOS check of the last commit
- Commit: `288d012` on `change/explain-merge-and-rebase`
- OpenSpec tasks: all done
