Ledger format: 1

# Ledger: show-agents-in-worktrees

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-27 19:05
- Stage: 6. Close: done. Merged into `main` as `be22ff4`, Validate passed on `main`, the change is archived
- Target: the merge commit `be22ff4` on `main`
- Waiting for the user: nothing
- Next: nothing; the push of the closing records goes with the next push of `main`

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of the evening of 2026-12-27
- Since (UTC): 2026-12-27 18:10
- Previous owner: Claude Code, PM session of 2026-12-26

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-26 | The user asked to start step 9b after the explore of Bell Tower's list | This change is planned |
| 2026-12-26 17:56 | Nothing that interrupts the user: no sound, no notification. Only a visual mark of an agent that works | The plan has no question before any action; the badge and one line in two existing questions remain |
| 2026-12-26 18:03 | Gate A: plan approved as written, with the one line in the two existing questions. Bell Tower on a Mac is possible at some point and not planned now | Groups 1 and 2 may start |
| 2026-12-26 18:28 | The badge is a small picture of Claude or of Codex | New requirement and task 2.5; built in the fix round |
| 2026-12-26 18:32 | Rerun once the failed macOS job of Validate run 51983550059 on `main` | The PM reran it; a second failure of the same kind is left to wait for capacity |
| 2026-12-26 20:30 | After a trial of the package in this repository: three looks for the badge. Working gets the moving border of the commit box's draft in place of the green dot; an agent that waits for the user (question, permission, error) gets a static amber corner mark; open stays the plain subdued picture | New requirements, design decision 7 revised, task 2.7; push and merge are not approved yet |
| 2026-12-26 | Gate B: push the branch and merge into `main` after Validate passes on Windows and macOS | The PM pushed `604f9e1` |
| 2026-12-27 | Archive of this change after the merge: approved. For the night the user is away: every check may run, visible ones too, at full speed with `-Full` | The PM keeps to one heavy run at a time |
| 2026-12-27 15:42 | The user tried the result, found it fine and approved the merge into `main` | Merged as `be22ff4` and pushed. The archive waits for its own word |
| 2026-12-27 19:03 | The user approved the archive of this change, asked once more because two earlier notes disagreed | The PM archives it and closes the step |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code / claude-sonnet-5-6 | none | Groups 1 and 2: tasks 1.1-1.5, 2.1-2.4, 3.1 | `31e5b52` | 2026-12-26 18:03 | 2026-12-26 18:25 | handed off | handoff in History | none |
| QA 1 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 | none | The finished change: all tasks and scenarios; the full .NET suite, the full browser suite, WebKit | `31e5b52` + identity | 2026-12-26 18:25 | 2026-12-26 19:03 | handed off | [qa-001.md](qa-001.md) | QA-001-020; used 001-003 |
| Build 2 | developer | Claude Code / claude-sonnet-5-6 | none | Fix round 1: ANALYSIS-001, QA-001 (with ANALYSIS-002), QA-002, tasks 2.5 and 2.6 | `31e5b52` + identity `files=42 diff=e3c7a76abea3 untracked=17/4b87480bd506` | 2026-12-26 19:03 | 2026-12-26 19:19 | handed off | handoff in History | none |
| QA 2 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 | none | Recheck of QA-001, QA-002, tasks 2.5 and 2.6; the full .NET suite, the full browser suite and WebKit on the last target | `31e5b52` + identity | 2026-12-26 19:19 | 2026-12-26 20:22 | handed off | [qa-002.md](qa-002.md) | QA-021-030; none used |
| Analysis 2 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6, effort high | none | Recheck of ANALYSIS-001 | `31e5b52` + identity | 2026-12-26 19:19 | 2026-12-26 19:21 | handed off | [analysis-002.md](analysis-002.md) | ANALYSIS-021-025; none used |
| Build 3 | developer | Claude Code / claude-sonnet-5-6 | none | Task 2.7 (three looks) and the Escape clause of QA-001 | `7745aa0` | 2026-12-26 20:30 | 2026-12-26 20:42 | handed off | handoff in History | none |
| QA 3 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 | none | Task 2.7, the Escape clause of QA-001, the commit box's border; the full .NET suite, the full browser suite and WebKit on the last target | `31e5b52` + identity | 2026-12-26 20:42 | 2026-12-26 21:27 | handed off | [qa-003.md](qa-003.md) | QA-031-040; none used |
| Build 4 | developer | Claude Code / claude-sonnet-5-6 | none | Task 2.8: the reason decides the waiting look | `95d0c29` | 2026-12-26 21:45 | 2026-12-26 21:49 | handed off | handoff in History | none |
| QA 4 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 | none | Task 2.8; the full .NET suite, the full browser suite and WebKit on the last target | `31e5b52` + identity | 2026-12-26 21:49 | 2026-12-26 22:23 | handed off | [qa-004.md](qa-004.md) | QA-041-050; used 041 |
| Build 5 | developer | Claude Code / claude-sonnet-5-6 | none | The two failures of Validate run 52018865148 | `604f9e1` | 2026-12-26 23:09 | 2026-12-26 23:20 | handed off | handoff in History | none |
| QA 5 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 | none | The two fixes of Build 5; the full .NET suite, the full browser suite | `31e5b52` + identity | 2026-12-26 23:20 | 2026-12-26 23:37 | handed off | [qa-005.md](qa-005.md) | QA-051-060; none used |
| Build 6 | developer | Claude Code / claude-sonnet-5-6 | none | The failure of Validate run 52025966609 | `393cf8b` | 2026-12-27 00:21 | 2026-12-27 00:28 | handed off | handoff in History | none |
| Analysis 1 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6, effort high | none | The finished change | `31e5b52` + identity | 2026-12-26 18:25 | 2026-12-26 18:34 | handed off | [analysis-001.md](analysis-001.md) | ANALYSIS-001-020; used 001-007 |

## Findings

Open 0 · deferred 7 · verified 3 · dismissed 0 · duplicate 1

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | [QA 1](qa-001.md) | 2.1 | suggestion (was warning) | No: Ctrl+F is fixed and verified by [QA 2](qa-002.md); with keyboard focus and on the row badge Escape closes only the text, verified by [QA 3](qa-003.md); when the text was opened by the pointer alone, as after a click on a tab badge, Escape closes the open diff and the text stays | deferred | PM | [QA 3](qa-003.md), in part |
| QA-002 | [QA 1](qa-001.md) | 1.1, 1.3; decision 3 | suggestion | No | verified | Build 2 | [QA 2](qa-002.md) |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 1.3, 2.1 | suggestion | No | deferred | PM | none |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 1.3, 2.1 | suggestion | No | deferred | PM | none |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | 1.3, 2.1 | suggestion | No | deferred | PM | none |
| ANALYSIS-006 | [Analysis 1](analysis-001.md) | 1.3, 2.1 | suggestion | No | deferred | PM | none |
| QA-003 | [QA 1](qa-001.md) | 2.1 | suggestion | No | deferred | PM | none |
| ANALYSIS-007 | [Analysis 1](analysis-001.md) | 1.3, 2.1 | suggestion | No | deferred | PM | none |
| QA-041 | [QA 4](qa-004.md) | decision 3 | suggestion | No | verified | PM | the PM: a planning text, corrected and validated |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 1.5; decisions 5, 6 | warning | Yes: with several sessions the limit can end every read, and no badge shows | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 2.1 | warning | Yes, through QA-001 | duplicate | QA-001 | by the recheck of QA-001 |

## History

### 2026-12-26 17:56 · Plan written

- The PM read Bell Tower's repository, read-only: `bell-tower list` gives the live sessions as JSON, so no change in Bell Tower comes first. The roadmap note is corrected.
- The PM wrote the proposal, the spec of `agent-sessions`, the design, the tasks and the brief on `change/show-agents-in-worktrees`, from `31e5b52`.
- No visible check applies: the change touches neither the window host, the startup nor the packaging.

### 2026-12-26 18:00 · The search for Bell Tower's program

- The user said that `bell-tower` is not on `PATH`. The PM saw, read-only, that its launcher stands in the usual program folder under the local application data and that its tray runs. Design decision 2 now names three places for the search, and task 1.3 tests them.

### 2026-12-26 18:03 · Gate A and Build 1 assigned

- The user approved the plan. `openspec validate --strict` passes.
- Build 1: one developer run for groups 1 and 2, one after the other, in the main checkout.

### 2026-12-26 18:25 · Build 1 handed off, reviews assigned

- Tasks 1.1-1.5, 2.1-2.4 and 3.1 are implemented: a reader in `src/ZeusApps.Git.Core/Agents`, an endpoint, the badge on the worktree row and the tab, the line in two questions. 42 changed files and 17 new ones. Eight screenshots.
- From Bell Tower's source: the launcher stands at the top of `Programs\ZeusApps.BellTower` under the local application data; the fields are `key`, `checkout`, `activity`, `reason` and three names in `identity`, in camel case; `reason` is `Done`, `Question`, `Permission` or `Error`.
- One read with the stand-in takes about 100 ms; the pace is 30 s. The real Bell Tower was not run, so its time is not measured.
- The two looks: a filled disc with a bolt for an agent that works, an outlined square with a terminal prompt for an open session.
- Added beyond the design: the variable `SWITCHYARD_BELL_TOWER` names the program and replaces the search. Every backend of the browser tests sets it. The code analyzer judges it.
- The smoke test does not set that variable, so a run of it with the real window could run the user's `bell-tower list`. The script is outside the developer's paths. The PM adds it to the fix round. No visible check runs for this change before that.
- A tab grows by the badge's width when the badge appears. A session without a name shows as "Session". The cleanup window has no agent line, as the spec names only two questions.
- The developer's checks on Windows: 57 .NET tests of five classes, 1025 interface unit tests, 134 browser tests in Edge (24 picture tests skipped) and 2 picture tests, the format check. All passed.
- The PM ran the identity command: it gives the developer's summary line.
- A separate matter of step 9e: Validate run 51983550059 on `main` (commit `1f50479`, records only on top of the merge) failed, because no hosted runner took its macOS job; the Windows job passed. The user is asked whether to rerun it once.

### 2026-12-26 18:28 · The badge becomes the client's picture

- The user asked for a small picture of the client on the badge. The app already has built-in pictures of Claude and Codex for the history (step 8g). The PM added a requirement to the spec, revised design decision 7 and added task 2.5. `openspec validate --strict` passes.
- QA 1 and Analysis 1 are told that the icon of the badge changes after their review and gets no finding.

### 2026-12-26 18:34 · Analysis 1 triage

- The report has every check marked, labels its measurements and hypotheses, and gives the same identity before and after. Nothing in the change interrupts the user.
- ANALYSIS-001: fix. The pace becomes 60 seconds and the limit 10 seconds; the PM revised design decisions 5 and 6. The analyzer measured the git reads that Bell Tower's list makes for each folder: 161 ms for 1 folder, 435 ms for 3, 1,320 ms for 7, while QA ran. The real command was not run.
- ANALYSIS-002: fix. A focused badge must not take Ctrl+F from the history search.
- ANALYSIS-003 to ANALYSIS-007: deferred. Five suggestions that only remove code: two switches for one platform rule, a second check of the session's folder, a copied rule for the window in use, a third copy of the helper-copy code, and a browser test that repeats a unit test.
- `SWITCHYARD_BELL_TOWER`: a sound seam, and it stays. Design decision 9 now names it.
- The report has a note on how task 2.5 reuses the client pictures; the developer reads it.

### 2026-12-26 18:47 · The rerun of Validate on main

- The second attempt of the macOS job of run 51983550059 ended as the first: no hosted runner took it, and no step ran. The Windows job passed. As agreed with the user, the PM does not rerun it again. `main` at `1f50479` has no macOS run; the same sources passed both jobs on `4633bf7`. The next push to `main` starts a new run.

### 2026-12-26 19:03 · QA 1 triage and Build 2 assigned

- The report has every check marked and the same identity before and after. On Windows: the build, 1241 .NET tests, 1025 interface unit tests, the full browser suite in Edge (663 passed, 124 skipped), the WebKit specs (109 passed, 26 skipped) and the format check passed. Every scenario has a test or a trial. No new question or stop in any action. Not verified: macOS, the real window, the real Bell Tower; a single discard and the absence of a sound by reading only.
- QA-001: fix. A badge that has the focus takes Ctrl+F, and by reading also Escape, from the app. ANALYSIS-002 is the same fault and is its duplicate; QA rechecks.
- QA-002: fix, although a suggestion, because it corrects an error of the PM's design: decision 3 left out `identity.name`, so the app could name a session otherwise than Bell Tower does, and the requirement is that the user knows the session by its name. One field in the reader.
- QA-003: deferred. Tabs to the right move by 12 to 28 px when a badge appears or goes. For the user's own look at the trial.
- The smoke test is the only path that can reach the real Bell Tower; task 2.6 closes it.
- Build 2: ANALYSIS-001 (60 s and 10 s), QA-001, QA-002, task 2.5 (the client's picture) and task 2.6.

### 2026-12-26 19:19 · Build 2 handed off, rechecks assigned

- ANALYSIS-001: the pace is 60 seconds and the limit 10 seconds; the text on the cost is corrected.
- QA-001: the badge stops no key; Escape only closes its hover text. The sidebar now ignores keys that do not target its tree, so that Enter and the arrows on a badge do not act on the tree. This touches a shared view.
- QA-002: the reader takes `identity.name` first.
- Task 2.5: the badge is the client's picture. Working adds a static dot at the lower right corner; open is the picture alone at 75% opacity; an unknown client gets a plain mark. The developer says that Claude's picture is faint at the tab's size in the light theme, mostly in the open look. Ten screenshots.
- Task 2.6: `scripts/smoke-test.ps1` sets the variable to a missing path; `docs/development.md` says so. The smoke test was not run.
- The developer's checks on Windows: the build, 12 tests of the agent session classes, 1029 interface unit tests, the browser specs of the touched views in Edge (one new test failed first and was fixed; the agent-sessions specs passed on the final code), the format check.
- The PM ran the identity command: it gives the developer's summary line.
- QA 2 runs the full browser suite again, because the fix touches the sidebar's keys and the picture component of the history. Analysis 2 rechecks ANALYSIS-001 by reading.

### 2026-12-26 19:21 · Analysis 2 triage

- ANALYSIS-001: verified by Analysis 2. The pace of 60 seconds and the limit of 10 seconds each stand in one place, the tests do not wait in real time, and the text on the cost is right. A hung command costs the user nothing; that the launcher's child process is ended too is confirmed by source only.
- The badge reuses the picture component of the history, as the note of Analysis 1 proposed.
- The PM corrected a roadmap note that still said 30 seconds, and noted the lighter list in Bell Tower there.

### 2026-12-26 20:22 · QA 2 triage and acceptance

- The report has every check marked and the same identity before and after. On Windows: the build, 1241 .NET tests, 1029 interface unit tests, the full browser suite in Edge (665 passed, 124 skipped), the WebKit specs of the touched views (89 passed, 20 skipped) and the format check passed. Not verified: macOS, the real window, the real Bell Tower, forced colors. The smoke test was not run.
- QA-002, task 2.5 and task 2.6: verified. The sidebar's own keys show no regression.
- QA-001: the blocking part is verified: Ctrl+F opens the history search from a focused badge. One clause of the PM's acceptance still fails: one Escape on a badge whose text is open closes the text and also the open diff. QA proposes the severity suggestion for it. The PM agrees and defers it: the clause came from the PM's assignment and not from the spec, nothing is lost but the open diff, and a second round with a full recheck costs more than it gives. The user hears of it at gate B.
- Seen by QA and not raised: a click on the badge of another tab does not switch to that tab; after a click on a sidebar badge the arrows do not move the tree until the user goes back to it. For the user's look at the trial.
- Contrast, measured by QA: Claude's picture in the light theme is 2.0:1 in the open look and 2.5:1 in the working look, below the usual 3:1 for a graphic; Codex is 9.8:1 and 19:1. The user judges it at the trial.
- QA's suites made their temporary folders in the system's temporary folder, as the tests do by default; none is left.
- The PM looked at the screenshots of both clients in light and dark, ran the hygiene search over the change (no hit but the pattern list in a report), and ticked every task but 3.2.

### 2026-12-26 20:30 · The user's trial: three looks

- The user ran the trial package in this repository and saw the working dot on a real session of Bell Tower's list. So the real read works on the user's machine; its time is still not measured.
- The user asked for the app's moving border around the picture of a working agent, and then for a look of its own for an agent that waits. The PM proposed three looks, with an error counted as waiting and waiting above working; the user approved.
- The PM revised the proposal, the spec (the requirement of two looks is replaced by "Three looks" and "The looks are quiet"), design decision 7 and the brief, and added task 2.7. openspec validate --strict passes. The earlier rule that nothing on the badge moves gives way to the user's decision: the border moves slowly, does not blink, and stands still with reduced motion.
- The Escape clause of QA-001 goes into the same round, since the developer works in that file.
- Build 3 is assigned. The roadmap row goes back to building.

### 2026-12-26 20:42 · Build 3 handed off, QA 3 assigned

- Task 2.7: the three looks. The border of the commit box's draft moved to `ui/src/styles/_ai-border.scss` and both use it; with reduced motion it stands still. A working badge is 4 px wider.
- The Escape clause of QA-001: one Escape on a badge with open text closes the text only.
- The PM looked at the first pictures and sent the developer back for two corrections in the same run: the waiting mark read as black in the light theme, because the app's warning color is a dark olive-brown there, and the hover text of a working session with a question as its reason said that it waits. Now a new token `--attention` (light `#bf7600`, dark `#f0ad2e`) colors the mark, and a working session's text says that it works. The developer's contrast figures for the mark: 3.0 to 3.6 in light, 6.6 to 9.1 in dark, default themes only.
- The developer's checks on Windows: the build, 1034 interface unit tests, the agent-sessions specs in Edge on the final code (11 passed), the format check; before the corrections also the specs of the sidebar, the tabs, the author pictures and the commit message drafts (105 passed, 26 skipped).
- The PM ran the identity command: it gives the developer's summary line. Twelve screenshots.
- No analysis run for this round: it changes looks and styles, moves one mixin, and adds no structure. QA covers it.

### 2026-12-26 21:27 · QA 3 triage and acceptance

- The report gives the same identity before and after. On Windows: the build, 1241 .NET tests, 1034 interface unit tests, the full browser suite in Edge (666 passed, 124 skipped), the WebKit specs (121 passed, 26 skipped) and the format check passed. Not verified: macOS, the real window. No visible check ran.
- Task 2.7: met. The commit box's compiled rules are unchanged.
- QA-001: still open in one case after its two fix rounds, as a suggestion. A click on a tab badge does not give it the focus; then, and whenever the text was opened by the pointer alone, one Escape closes the open diff and the text stays. With keyboard focus and on a clicked row badge it is right. The PM defers it and tells the user at gate B: nothing is lost but the open diff, and the limit of fix rounds is reached.
- The amber mark is visible in the themes that QA viewed; its lowest contrast is 2.23:1, on hover in Solarized Light. No finding.
- QA on the pictures: working is clear; waiting is recognizable but subtle in light; open is only weakly subdued in dark; no picture shows Claude working. For the user's look at the trial.
- The PM looked at the three-looks pictures, ran the hygiene search (no hit) and ticked task 2.7.

### 2026-12-26 21:45 · The user's second trial: a question in the middle of work

- The user ran the second package. The ring showed while this session worked. When this session asked a question, the badge still showed the ring and the text "works".
- The PM read Bell Tower's source, read-only: the activity stays `working` until the foreground turn stops, so an agent that asks in the middle of its turn has the activity `working` and the reason `Question`; Bell Tower's own window puts a session that waits under "Needs you" before it looks at the activity. The PM's rule that a working session is never waiting was wrong, and so was the PM's correction of the hover text in Build 3. Whether the user's picture was also only up to a minute old is not known.
- The PM revised the spec and design decision 7 and added task 2.8: the reason decides. This corrects the PM's error inside what the user approved, so no new approval of the plan is asked. openspec validate --strict passes.

### 2026-12-26 21:49 · Build 4 handed off, QA 4 assigned

- Task 2.8: a session with a question, a permission or an error has the waiting look and that text, whatever its activity is. The lines in the two questions still follow the activity. No picture changed.
- The developer's own choices: the badge's opening for a screen reader says that an agent works only when a session works and does not wait; an unreachable session with such a reason gives the reason's text.
- The developer's checks on Windows: 1039 interface unit tests, the build, the agent-sessions and worktree-removal specs in Edge (20 passed, 2 picture tests skipped), the format check.
- The PM ran the identity command: it gives the developer's summary line.

### 2026-12-26 22:23 · QA 4 triage and acceptance

- The report gives the same identity before and after. On Windows: the build, 1241 .NET tests, 1039 interface unit tests, the full browser suite in Edge (667 passed, 124 skipped), the WebKit specs of the agent sessions and the worktree removal (20 passed, 2 skipped) and the format check passed. Not verified: macOS. No visible check ran.
- Task 2.8: met. A trial with the stand-in, activity `working` and reason `Question`, showed the amber mark and no ring on the row and the tab; two pictures of it are in `screenshots/`. The developer's two choices are judged sensible.
- QA-041: design decision 3 still said that the activity alone gives the look. It is the PM's planning text; the PM corrected it, and `openspec validate --strict` passes.
- The PM ticked task 2.8.

### 2026-12-26 22:32 · The user's third trial

- The user ran the third package in this repository. While this session worked and then asked a question, the user saw the amber mark on the badge. So the waiting look works with the real Bell Tower on Windows.

### 2026-12-26 23:09 · Validate run 52018865148 failed in both jobs

- macOS, .NET tests: `AgentSessionReaderTests.A_command_that_hangs_is_ended_at_the_limit` failed in 222 ms. The read ended empty at the limit, as it must, but the stand-in's process could still be found by its id. Either the reader does not wait for the ended process on a Unix system, or the process is not ended there. 1215 other tests passed.
- Windows, browser tests: `all-files.spec.ts`, the test of a folder that cannot be read, found two notes, under `src` and under `vendor`, where it expects one. It passed in QA 4 on the same sources and in the run on `4633bf7`. The change does not touch that view; the cause is not known yet.
- Build 5 is assigned for both. Nothing is merged.

### 2026-12-26 23:20 · Build 5 handed off, QA 5 assigned

- macOS failure, cause found by reading: after a cancel `ProcessRunner` ended the process and did not wait for its end; on a Unix system the pipes close before the process is reaped, so its id stayed taken. Now the runner also awaits the exit, inside the bound that it already had after a kill. The test is unchanged. Only the next CI run can prove it on macOS.
- Windows failure: an older race in the test of All files, not from this change. The folder `src` was still being read, so its note stood beside the note of `vendor`. The developer reproduced it with a slow read and once in 100 runs with 10 workers; the test now waits for a file of `src` first, and 100 repeats pass.
- The developer's checks on Windows, with `-Full`: the build, 19 tests of three classes, `all-files.spec.ts` in Edge (27 passed), the format check. Two of the runs overlapped.
- The PM read both diffs and ran the identity command: it gives the developer's summary line. `ProcessRunner` serves every git command, so QA runs the full suites.

### 2026-12-26 23:37 · QA 5 triage, second push

- No findings. On Windows, at full speed: the build, 1241 .NET tests, the full browser suite in Edge (667 passed, 124 skipped), the repaired test 30 times with 8 workers, the format check. A cancel can now take at most 2 s longer, and only when the pipes close before the exit is seen. macOS is not verified; the CI run shows it.
- The PM committed the two fixes and pushed the branch.

### 2026-12-27 00:21 · Validate run 52025966609: macOS passed, Windows failed in one browser test

- macOS passed all its steps, so the wait for a cancelled program is proven there.
- Windows: `agent-sessions.spec.ts:148`, the test of the keys on a focused badge. After Ctrl+F from a focused badge the search field was there but did not have the focus within 15 s. The test passed in every local run. This is the behavior of QA-001, so it may be a fault of the product and not only of the test. Build 6 is assigned. Nothing is merged.

### 2026-12-27 00:28 · Build 6 handed off, third push

- The cause is a race in the test, shown by the trace of the CI run and reproduced by holding the backend's answer: the click on a row badge also switches to that worktree's tab when the backend answers; in CI the test pressed Ctrl+F before the switch, the search opened on the first tab, and the switch removed it. No fault of the product. The test now waits for the switched tab and its history, and checks Ctrl+F from the row badge and, newly, from the tab badge.
- Only `ui/e2e/agent-sessions.spec.ts` changed, 16 lines. The developer's checks on Windows: the repaired test 50 times, the specs of the agent sessions, the search and the sidebar in Edge (32 passed, 6 skipped), the format check.
- The PM read the diff and ran the identity command. No review run is assigned for a wait in one test: it loosens nothing and adds a check, and the CI run executes the full suite on both systems.
- The PM committed and pushed.

### 2026-12-27 01:16 · Validate run 52031519997 passed; the merge is held

- Both jobs passed on `9bba2fe`, Windows and macOS.
- The session's automated check refused the command that merges into `main` and pushes it. The PM does not try another way. The user approved the merge on 2026-12-26; the PM repeats the command when the user is back.
- Step 9f starts from this branch, since `main` does not have step 9b yet.

### 2026-12-27 15:42 · Merged into `main`

- The user approved the merge at gate B after their own trial. The PM merged `change/show-agents-in-worktrees` at `2c7c280` into `main` with the merge commit `be22ff4` and pushed `main`. Nothing is archived yet.

### 2026-12-27 19:05 · Validate on `main` passed; the step is closed

- Validate run 52131960052 on `main` at `5d05d84` (the merge `be22ff4` and one records commit) passed on Windows and macOS.
- The user approved the archive. The PM ticked task 3.2, set the roadmap row to done with a completion note, gave each deferred finding a row in Follow-ups and archived the change.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| QA-001 | When the badge's text was opened by the pointer alone, one Escape closes the open diff and the text stays | Roadmap, "Step 9: completion", the note of step 9b |
| QA-003 | Tabs to the right move by 12 to 28 px when a badge appears or goes | Roadmap, the same note |
| ANALYSIS-003 to ANALYSIS-007 | Five simplifications that only remove code: two switches for one platform rule, a second check of the session's folder, a copied rule for the window in use, a third copy of the helper-copy code, a browser test that repeats a unit test | Roadmap, the same note, which links this ledger |

## Completion

- Current reports: [qa-005.md](qa-005.md), [qa-004.md](qa-004.md) for task 2.8, [qa-003.md](qa-003.md) for task 2.7, [analysis-002.md](analysis-002.md)
- Acceptance: every scenario has a test or a trial on Windows; the PM looked at the screenshots; the user saw a real session's badge in the first trial
- Findings: none open; deferred ANALYSIS-003 to ANALYSIS-007, QA-001 (Escape after a pointer-only open) and QA-003
- Gaps not verified: macOS, the real window by an agent, the time of Bell Tower's real list, forced colors
- Commit: `2c7c280` on `change/show-agents-in-worktrees`, merged into `main` as `be22ff4`. CI: Validate 52031519997 on the branch and Validate 52131960052 on `main` passed on Windows and macOS
- OpenSpec tasks: all done
