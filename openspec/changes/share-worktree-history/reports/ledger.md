Ledger format: 1

# Ledger: share-worktree-history

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-27 19:46
- Stage: 3. Review (QA 1 and Analysis 1 run on the finished change)
- Target: baseline=97564f6 files=11 diff=74dd17cde1f1 untracked=3/3a55d5aaa297
- Waiting for the user: nothing
- Next: triage of both reports; then acceptance, the change commit and gate B with a trial package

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

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.358 / role default | none | Group 1: tasks 1.1, 2.1-2.5 | `97564f6`, identity files=0 | 2026-12-27 19:10 | 2026-12-27 19:31 | handed off | handoff in History | none |
| Build 2 | developer | Claude Code 2.1.358 / role default | none | Group 2: tasks 3.1, 4.1-4.3 | `97564f6`, identity files=9 diff=718e3d7f5825 untracked=3/9625ae07d7ed | 2026-12-27 19:34 | 2026-12-27 19:44 | handed off | handoff in History | none |
| QA 1 | qa | Claude Code 2.1.358 / role default | none | The finished change, final review: all tasks and scenarios; the full .NET suite, the full browser suite in Edge, the changed spec in WebKit | `97564f6`, identity files=11 diff=74dd17cde1f1 untracked=3/3a55d5aaa297 | 2026-12-27 19:46 | | running | `reports/qa-001.md` | QA-001..QA-020 |
| Analysis 1 | code-analyzer | Claude Code 2.1.358 / role default | none | The finished change, final review; targeted tests only | `97564f6`, identity files=11 diff=74dd17cde1f1 untracked=3/3a55d5aaa297 | 2026-12-27 19:46 | | running | `reports/analysis-001.md` | ANALYSIS-001..ANALYSIS-020 |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

No review has run yet.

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

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none yet
- Acceptance: not yet judged
- Findings: none yet
- Gaps not verified: everything; the build has just started
- Commit: not yet committed. CI: not run
- OpenSpec tasks: 0 of 11 done
