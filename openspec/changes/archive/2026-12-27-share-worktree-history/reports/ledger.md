Ledger format: 1

# Ledger: share-worktree-history

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-27 23:05
- Stage: closed. Merged into `main` and archived on 2026-12-27
- Target: head=05ddc06 baseline=97564f6 files=11 diff=e70ed3cd6a85 untracked=0/e3b0c44298fc
- Waiting for the user: what to do about one browser test that failed once on macOS in the run on `main` (see the last History entry)
- Next: the user's answer; the PM recommends a bounded look by QA, not a rerun until green

## Current orchestrator

- Client / version: Claude Code 2.1.358
- Session identity: PM session of the evening of 2026-12-27
- Since (UTC): 2026-12-27 18:10
- Previous owner: Claude Code, PM session of the night of 2026-12-27, which wrote the first plan

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-27 | The app is not slow and used about 220 MB with several repositories open, so the saving alone is not the reason for the step. The user keeps the step as the one source of a repository's history, read once for all its tabs, and as the base for step 9g, which is planned later as a separate feature | The proposal's reason and two parts of the design are revised; the behavior, the spec and the tasks stay |
| 2026-12-27 | The user confirmed the three revisions of the plan and the new wording of design decision 4 | Written on the branch |
| 2026-12-27 19:00 | Start step 9d while the close of step 9f waits for a macOS runner of GitHub | The PM brought the branch onto `main` and wrote the brief |
| 2026-12-27 19:08 | Gate A: the plan is approved, and the build may start | Build 1 starts |
| 2026-12-27 20:50 | QA-002: narrow the spec to what the code does. A worktree detached on a commit that is no tip may read the history for itself | The PM revised the spec and added one line to the design's risks; no code changes |
| 2026-12-27 20:50 | The user tried the trial package and found that the app works much faster, since it does not load the state again | The user's own trial on Windows is done; the approval of the push and the merge is still asked |
| 2026-12-27 21:00 | Gate B: push the branch, and after Validate passes merge it into `main` and push `main` | The PM pushes the branch and waits for Validate |
| 2026-12-27 20:57 | Archive the change after the merge | No further word is needed for the archive once the change is merged into `main` |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.358 / role default | none | Group 1: tasks 1.1, 2.1-2.5 | `97564f6`, identity files=0 | 2026-12-27 19:10 | 2026-12-27 19:31 | handed off | handoff in History | none |
| Build 2 | developer | Claude Code 2.1.358 / role default | none | Group 2: tasks 3.1, 4.1-4.3 | `97564f6`, identity files=9 diff=718e3d7f5825 untracked=3/9625ae07d7ed | 2026-12-27 19:34 | 2026-12-27 19:44 | handed off | handoff in History | none |
| QA 1 | qa | Claude Code 2.1.358 / role default | none | The finished change, final review: all tasks and scenarios; the full .NET suite, the full browser suite in Edge, the changed spec in WebKit | `97564f6`, identity files=11 diff=74dd17cde1f1 untracked=3/3a55d5aaa297 | 2026-12-27 19:46 | 2026-12-27 20:16 | handed off | [qa-001.md](qa-001.md); model claude-sonnet-5-6 | QA-001..QA-020 (used 001-003) |
| Analysis 1 | code-analyzer | Claude Code 2.1.358 / role default | none | The finished change, final review; targeted tests only | `97564f6`, identity files=11 diff=74dd17cde1f1 untracked=3/3a55d5aaa297 | 2026-12-27 19:46 | 2026-12-27 19:54 | handed off | [analysis-001.md](analysis-001.md); model claude-opus-5-6 | ANALYSIS-001..ANALYSIS-020 (used 001-004) |
| Build 3 | developer | Claude Code 2.1.358 / role default | none | Fix round 1: QA-001; the sentence of QA-003 | `97564f6`, identity files=11 diff=74dd17cde1f1 untracked=3/3a55d5aaa297 | 2026-12-27 20:18 | 2026-12-27 20:19 | handed off | handoff in History | none |
| QA 2 | qa | Claude Code 2.1.358 / role default | none | Light recheck of QA-001 and QA-003; the full .NET suite on the last target | `97564f6`, identity files=11 diff=c2a0cb9662da untracked=3/e0b0dfe35417 | 2026-12-27 20:21 | 2026-12-27 20:25 | handed off | [qa-002.md](qa-002.md); model claude-sonnet-5-6 | QA-021..QA-030 (none used) |

## Findings

Open 0 · deferred 4 · verified 3 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 2.1; decision 2 | suggestion | no | deferred | PM | none |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 3.1 | suggestion | no | deferred | PM | none |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 2.2, 2.4 | suggestion | no | deferred | PM | none |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 1.1, 4.1 | suggestion | no | deferred | PM | none |
| QA-001 | [QA 1](qa-001.md) | 3.1, 4.3; Windows and macOS | warning | yes: the new test is expected to fail in the macOS job of Validate | verified | Build 3 | [QA 2](qa-002.md), on Windows; the macOS run after the push shows the rest |
| QA-003 | [QA 1](qa-001.md) | 4.2; decision 4 | suggestion | no | verified | Build 3 | [QA 2](qa-002.md) |
| QA-002 | [QA 1](qa-001.md) | 2.2; "One history for the tabs of a repository"; decision 2 | warning | yes, until the spec and the design say the same | verified | PM | the PM: a planning text, revised by the user's decision and validated; the behavior is QA 1's observation |

## History

### 2026-12-27 19:10 · Plan revised, gate A, Build 1 assigned

- The first plan was written in the night of 2026-12-27 and approved then by the PM in the user's place. The user was back before any build, and the reason of the step changed, so the PM asked the user for gate A. The user approved.
- The branch was brought onto `main` at `97564f6`, which holds steps 9b and 9f. The roadmap row keeps `main`'s text with the link to this change. `openspec validate --strict` passes.
- The build runs in the main checkout. The planning worktree in the temporary folder of an earlier session now holds `main`, for the records of step 9f's close.
- No visible check applies: the change touches neither the window host, the startup of the window nor the packaging.
- Two groups that touch the same files, so one developer run after the other. Review settings of the profile: no group reviews; the final review by QA and the code analyzer.

### 2026-12-27 19:34 · Build 1 handed off; Build 2 assigned

- Model of Build 1, by its handoff: claude-sonnet-5-6.
- Target: head=9f3be4c baseline=97564f6 files=9 diff=718e3d7f5825 untracked=3/9625ae07d7ed. The PM ran the identity command and it gives the developer's summary line.
- Built: a shared history (rows, layout, lookup by hash, stashes) for each common git folder and input of the read, with one read at a time for each input and only weak references to finished results (`SharedHistory.cs`, new). A tab's snapshot holds the shared part and its own version, references with HEAD, and whether HEAD is in the history. `RepositoryManager` no longer keeps a closed tab, and so its history, alive. Nine new .NET tests and one browser spec. A script generates the measured repository and measures (`scripts/measure-worktrees.mjs`).
- Numbers before the change, by the developer, Windows, quiet mode, a generated repository of 60,012 commits with three worktrees, medians of three runs: the backend's working set is 68 MB with no tab, 131 MB with one tab, 217 MB with three, and 363 MB after a commit in one worktree; the commit shows in all three tabs after 1.8 s; three `git log` runs for that commit. A start with 15 tabs: 5.1 s until restored, 10.1 s until all marks; 14 worktree list runs for the restore, 30 until the marks; one such run takes 78 ms. No numbers after the change yet.
- The developer's checks on Windows, quiet mode: the build; 257 .NET tests of 22 classes; 148 browser tests in Edge with 2 workers (25 skipped) of eight specs; the format command. No full suite, as assigned. The interface unit tests did not run, because `ui/src/` is unchanged. macOS was not run.
- The developer's own choices, taken by the PM: a HEAD that no tip names enters the input of the read as its hash, and the retry for a HEAD with no commit is gone (the existing tests of a repository with no commits ran and passed: `BrokenReferenceTests`, `commit-graph.spec.ts`). The store keeps one entry for each input and not only the newest; this differs from the letter of design decision 4 and keeps its point, since the entries hold a finished history only weakly. Waiters from other folders read again when the reader's folder is gone, also outside a removal by the app.
- Known limit, taken by the PM as one line in `docs/architecture.md` and no code, by the profile's rule for rare paths: a change of the history that moves no tip and no stash (a deeper fetch of a shallow clone, `git replace`, grafts) is not read again while a tab holds the history of the same input; a tab opened then shows the old history, where today it would read again.
- The developer saw two processes of the installed app, the user's, and left them.
- Build 2: tasks 3.1 and 4.1 to 4.3. By the profile's rule on who runs what, the developer runs the related classes and specs, and QA runs the full .NET suite and the full browser suite in the final review; task 4.3 is met by both together.

### 2026-12-27 19:46 · Build 2 handed off; the final review assigned

- Model of Build 2, by its handoff: claude-sonnet-5-6.
- Target: head=b52938b baseline=97564f6 files=11 diff=74dd17cde1f1 untracked=3/3a55d5aaa297. The PM ran the identity command and it gives the developer's summary line.
- Task 3.1: at a restore, the linked tabs of one repository use one reading of the worktree list; a failed reading is not kept. A new test counts the runs: four tabs, one run; with the change switched off it failed with three.
- A file outside the permitted folders, named by the developer: `src/ZeusApps.Git.Server/LocalServer.cs` gets an internal option that gives the server's git client another process runner, so that the test can count the runs of a restore. With no value the ordinary runner is used. The code analyzer judges this seam.
- Numbers after the change, by the developer, the same script and conditions as before: the backend's working set with three tabs is 135 MB (before 217 MB; one tab is 131 MB in both), and 178 MB after a commit (before 363 MB); one `git log` run for the commit (before three); the commit shows in all three tabs after 1.6 s (before 1.8 s, a difference inside the spread). A start with 15 tabs: 3.7 s until restored (before 5.1 s), 8.8 s until all marks (before 10.1 s); one worktree list run for the restore (before 14), 17 until the marks (before 30). Both targets of design decision 7 are met. One of the three start runs had 23 worktree list runs until the marks; the developer did not look into it.
- `docs/architecture.md` describes the shared history with the known limit, and the developer corrected sentences there that the change made wrong.
- The developer's checks on Windows, quiet mode: the build; 315 .NET tests of 25 classes; 140 browser tests in Edge with 2 workers (25 skipped) of seven specs; the format check. No full suite. macOS was not run.
- The developer's own choice: a tab of the main worktree does not fill the cache of the start, so the first linked tab of each repository still reads git's list.
- QA 1 and Analysis 1 are assigned on this target. QA alone runs the full suites; the analyzer runs targeted tests only. No visible check applies, and no screenshots, because no view changed.

### 2026-12-27 19:55 · Analysis 1 triage

- The report has every part of its analysis marked, labels the performance numbers as the developer's, and gives the same identity before and after: head=1fc0d7c baseline=97564f6 files=11 diff=74dd17cde1f1 untracked=3/3a55d5aaa297. It ran 53 tests of four classes on Windows and no suite.
- No critical finding and no warning. By reading the code and by the tests, not by a stress run: no race, deadlock, lost wake-up or kept failure in the shared store; the store cannot keep an unused history alive or grow without limit; no path gives a tab another worktree's HEAD. One entry for each input is judged better than only the newest. The removed retry, the change in `RepositoryManager`, the text of the known limit and the place of the script are judged sound.
- ANALYSIS-001 to ANALYSIS-004: deferred by the severity gate; all four only remove or simplify code or complete the record. 001: the history and the search build the input of the log by two rules; one rule would remove about 10 lines. 002: the option `GitRunner` in `LocalServer.cs` is harmless and not needed, because the tests can count git runs through the trace file as another test class does. 003: three small parts of the shared store can be simpler. 004: the record does not say how to measure the build from before the change, and two options of the script have no use.
- QA 1 still runs on the same target, so nothing changes in the tree and the PM commits no record until it returns.

### 2026-12-27 20:18 · QA 1 triage; Build 3 assigned

- The report has every check marked, labels tests, trials and inspections apart, and gives the same identity before and after: head=1fc0d7c baseline=97564f6 files=11 diff=74dd17cde1f1 untracked=3/3a55d5aaa297. The PM ran the identity command after the report and it is the same.
- On Windows, quiet mode: the build, 1,251 of 1,251 .NET tests, 1,039 interface unit tests, the full browser suite in Edge with 2 workers (668 passed, 124 skipped), the changed spec in WebKit (19 passed), the format check and the hygiene check passed. Every scenario of both requirements has a test or a trial. In about 20 steps of a trial with three worktrees, one detached, no tab showed another worktree's HEAD. A repository with no commits, broken references and a shallow clone read as before. QA's single measurement run: one `git log` run for the commit, 138 MB with three tabs against 131 MB with one. Not performed: macOS, the real window.
- QA-001, warning, fix: the new test of the restore compares a path that git gives with links resolved to one that is not resolved. QA made it fail on Windows with a temporary folder behind a junction; on macOS the temporary folder is always behind a link, so the macOS job is expected to fail. A fault of the test, not of the product. Build 3 corrects it; QA rechecks.
- QA-003, suggestion, corrected in the same round, because it is a sentence of the PM's accepted limit that is not true: the old history can also show in a tab opened after all tabs of the repository were closed, until the memory is freed (3 of 3 tries with a shallow clone deepened in between). Only the sentence changes, no code.
- QA-002, warning, the user's decision: a worktree detached on a commit that a branch reaches but that is no tip reads and keeps a history of its own (one more read at the open, two for each later commit). The tabs show the right content. Design decision 2 chose this on purpose; the spec's requirement says "read once for all tabs" with no such exception. So the spec and the design disagree, and one of them must change. The PM recommends to narrow the spec, by the profile's rule for rare paths, and asks the user, because it changes required behavior.

### 2026-12-27 20:21 · Build 3 handed off; QA 2 assigned

- Target: head=5fd4f2b baseline=97564f6 files=11 diff=c2a0cb9662da untracked=3/e0b0dfe35417. The PM ran the identity command and it gives the developer's summary line. Two files changed: `tests/ZeusApps.Git.Tests/SharedHistoryTests.cs` and `docs/architecture.md`. No product code.
- QA-001: the restore test compares with the resolved path of the test repository. The developer found no other such comparison in the class. The class passed 10 of 10 with the ordinary temporary folder and 10 of 10 with the temporary folder behind a junction, on Windows.
- QA-003: the sentence now says that the old history is used while it is in memory: while a tab holds it, and also after all tabs of the repository are closed, until the memory is freed.
- QA 2 rechecks both, light, and runs the full .NET suite once more, as the profile asks for the last target before the trial package. No browser suite: nothing under `ui/` changed since QA 1.

### 2026-12-27 20:27 · QA 2: QA-001 and QA-003 verified

- The report gives the same identity before and after: head=9642bb1 baseline=97564f6 files=11 diff=c2a0cb9662da untracked=3/e0b0dfe35417; the PM ran the command after the report and it is the same.
- QA-001: verified on Windows. The class passed 10 of 10 with the ordinary temporary folder and 10 of 10 behind a junction; the assertion is not weaker. QA-003: verified; the sentence agrees with the code and with what QA 1 saw.
- Regression on Windows, quiet mode: the build, 1,251 of 1,251 .NET tests, the format check and the hygiene check passed. No browser suite and no interface unit tests, because nothing under `ui/` changed since QA 1. macOS was not run.
- QA's limit: for the test file it showed that only the fix changed since QA 1; for `docs/architecture.md` it could not, because the text of QA 1's time is not in Git. The developer's handoff names one sentence.
- No new finding. One finding stays open: QA-002, the user's decision.

### 2026-12-27 20:56 · QA-002 decided; the trial package; acceptance by the PM

- QA-002: the user chose to narrow the spec. The requirement "One history for the tabs of a repository" now promises one read for the tabs whose worktree has a branch checked out or stands on the tip of a branch or a tag. A new requirement, "A worktree detached on another commit", says that such a tab may read for itself and still shows what the others show; its scenario is what QA 1 observed in its trial (the right content, one more read). The design's risks name the cost. `openspec validate --strict` passes. No code changed, so the review target is the same.
- The trial package: built by the PM in quiet mode from the target of QA 2, with `-AllowDirty`, into the session's temporary folder; the identity command gives the same line after it. The user ran it and reported that the app works much faster.
- Acceptance. Both roles of the final review have a current report: QA 1 with its recheck QA 2 on the last target, and Analysis 1. The analyzer's coverage is carried forward: since its target only one comparison in a test and one sentence of a document changed, both rechecked by QA 2. Every scenario of the three requirements has a test or a trial of QA on Windows. Tasks 1.1 to 4.3 are ticked; task 4.3 is met by the developer's related runs together with QA's full .NET suite (twice, the second on the last target), the full browser suite in Edge and the changed spec in WebKit. Task 4.4 is done at the close.
- The PM's look at the result: the user's own trial of the package and QA 1's live trials against a backend with no window; no view changed, so there are no screenshots.
- Hygiene: QA 1 and QA 2 passed the check over the change's files and the reports. The PM read the text written after them (this ledger's later entries, the revised spec and design) for quotes of the user and private details: none.
- Not verified: macOS (the Validate run after the push is its evidence, and it also shows whether the fix of QA-001 holds there), a trial on a real Mac, a stress run of the shared store's concurrency (judged by reading and by tests), and one start run in three that had more worktree list runs until the marks than the others.

### 2026-12-27 20:58 · The change is committed; `main` is taken in

- `16d5c07` holds the eleven implementation files and the change's records; the PM compared its file list with the target. `05ddc06` takes in `main` with the closing records of steps 9b and 9f; it changes no file under `src`, `tests`, `ui` or `scripts`, and the roadmap rows merged with no conflict.
- The identity command now gives head=05ddc06 baseline=97564f6 files=11 diff=e70ed3cd6a85 untracked=0/e3b0c44298fc. The diff hash differs from the reviewed one only because the three new files are tracked now and so count in the tracked diff.

### 2026-12-27 21:21 · Validate on the branch: Windows passed, macOS got no runner

- Run 52170100350 on `25c8412`: the Windows job passed, the hosted browser suite included. The macOS job was cancelled by GitHub after 15 minutes in the queue, with the message that no hosted runner took it; no step ran.
- The PM started that job again once. For this change the macOS run matters more than for a records commit: it is the only evidence that the fix of QA-001 holds on macOS. When it gets no runner again, the PM asks the user and does not merge on its own.

### 2026-12-27 22:02 · Validate passed on Windows and macOS

- The second attempt of the macOS job of run 52170100350 got a runner and passed at 21:59, the .NET tests with the corrected test of QA-001 included. The Windows job had passed at 21:19. So the fix of QA-001 holds on macOS, by the hosted run; a real Mac stays untried.
- The run is on `25c8412`. The two commits after it on the branch hold only this ledger.

### 2026-12-27 22:08 · Merged, closed and archived

- `1003138` on `main` is the merge, pushed with the user's approval of gate B. Validate run 52178032662 started on it.
- Task 4.4: the roadmap row says done and links the archive; the completion note holds the numbers, the two known limits, what is not verified and what is left for later.
- The archive, which the user approved before the merge, moves the change to `openspec/changes/archive/2026-12-27-share-worktree-history` and adds its three requirements to the main spec `worktree-tabs`.
- The closing records are one local commit on `main`; it goes out with the next push that the user approves.

### 2026-12-27 23:05 · The run on `main`: Windows passed, one browser test failed on macOS

- Validate run 52178032662 on the merge `1003138`: the Windows job passed. The macOS job got no runner in its first attempt. In the second it ran, and one of 792 browser tests failed: `worktree-creation.spec.ts:298`, "without changes, All files of the checked-out commit shows the ignored link and opens the files behind it". The row of the folder `docs` did not appear in the file list within 15 s. 662 passed, 129 skipped.
- The same test with the same code passed on macOS in run 52170100350 on the change's branch, in 10.3 s. Before this change it passed there in 6.4 s (run 52158063200). So the failure comes and goes. Whether this change makes it more likely is not known: one slower pass and one failure are too few to say.
- The PM did not start the job a third time: a rerun until green would hide it. The change stays merged and archived, as the user approved after the green run on the branch. The question for the user is in the Now block and in the roadmap's note.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| ANALYSIS-001 | One rule for the input of the log in the history and in the search | The roadmap's completion note of step 9d, left for later |
| ANALYSIS-002 | Count git runs in the restore test through the trace file and remove the runner option of `LocalServer.cs` | The roadmap's completion note of step 9d, left for later |
| ANALYSIS-003 | Three small simplifications of the shared store | The roadmap's completion note of step 9d, left for later |
| ANALYSIS-004 | Say how to measure the build from before the change; remove two unused options of the script | The roadmap's completion note of step 9d, left for later |
| none | `worktree-creation.spec.ts:298` failed once on macOS in the run on `main` after the merge, and passed there on the branch | The roadmap's completion note of step 9d; waits for the user |

## Completion

- Current reports: [qa-001.md](qa-001.md) with the recheck [qa-002.md](qa-002.md) on the last target, [analysis-001.md](analysis-001.md) (coverage carried forward, see History)
- Acceptance: every scenario has a test or a trial on Windows; both targets of design decision 7 are met by the developer's numbers and by QA's single run; the user tried the package
- Findings: 3 verified (QA-001, QA-002, QA-003), 4 deferred (ANALYSIS-001 to ANALYSIS-004), none open
- Gaps not verified: a real Mac; a stress run of the shared store
- Commit: `16d5c07` (the change) and `05ddc06` (`main` taken in) on `change/share-worktree-history`; merged into `main` as `1003138` and pushed. CI: Validate run 52170100350 on the branch passed on Windows and macOS (the macOS job in its second attempt, after no runner took the first)
- OpenSpec tasks: 11 of 11 done
