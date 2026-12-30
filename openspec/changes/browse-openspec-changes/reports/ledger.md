Ledger format: 1

# Ledger: browse-openspec-changes

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-30 21:46
- Stage: 3. Review; QA 1 and Analysis 1 review the finished change
- Target: baseline `9bc82ef`; `files=67 diff=1341bd1c9f5c untracked=23/d90ce49e05e7`
- Waiting for the user: one question, asked on 2026-12-30 21:23: whether a file that is open from the mode is read again when it changes on the disk, also where git ignores the folder or the folder lies behind a link. The PM recommends yes. A yes goes into the fix round after this review
- Next: triage of both reports; then the fix round, or acceptance and gate B

## Current orchestrator

- Client / version: Claude Code 2.1.358
- Session identity: PM session of 2026-12-30, after the close of step 10d
- Since (UTC): 2026-12-30 17:00
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-30 | The user asked for a view of OpenSpec files in the app, as a mode of the file list beside List, Tree and All files, shown only where the project has OpenSpec. The user looks there for the state of a change, the progress of its tasks and the screenshots of its reviews | Roadmap step 10f |
| 2026-12-30 | List, Tree and All files stay true to git: a folder that git ignores stays hidden there | The mode reads the disk on its own, and the requirement "All files" keeps its text |
| 2026-12-30 | The change of a worktree is found by name, because the name of the branch or of the worktree and the name of the change belong together. A change can be named by its ticket ID, and the branch can have a prefix and a description around that name | The requirement "The change of a worktree"; no brief is read and nothing is pinned by hand |
| 2026-12-30 | A setting of the repository names the place of the OpenSpec folder, relative to the top of the checkout. This was the user's idea. In the first version it does not point outside the checkout | The requirement "The place of the OpenSpec folder" |
| 2026-12-30 | A picture opens one at a time in the first version. The button of the mode stands between Tree and All files. A tab without the folder shows Tree, and OpenSpec stays the remembered mode. The step comes right after step 10e and before steps 9g and 11 | The plan as it is written |
| 2026-12-30 | The user asked for the plans of steps 10e and 10f at once, read the draft of both, and asked to start the plan | This plan; it waits for the user at gate A and is not approved yet |
| 2026-12-30 17:20 | Gate A: the user approved the plan as it is written, after the PM named two choices of its own: a file that git sees as changed opens in the mode as the document and not as a diff, and the key of the mode is `O`. The build comes after step 10e is merged | The build may start once step 10e is on `main` |
| 2026-12-30 21:07 | The PM asked where "Go to the uncommitted changes" lands in the mode OpenSpec and recommended a switch to Tree. The user chose it: the command switches the list to Tree. In the same answer the user asked whether one key should walk through all the modes of the list, because the key for tree and flat list does not reach All files | The fix goes to the developer run after Build 4, after the plan has the rule. The question about the keys is open: the PM answers with the two ways and a recommendation, and no key is changed before the user decides |
| 2026-12-30 21:13 | The PM showed the rule for the plan and the two ways for the keys, and recommended one key for each view. The user chose that: the keys `T`, `O` and `A`. The user said nothing against the rule that was shown. The PM reads the answer as the go-ahead for both and told the user so. The part of the rule about the app's own move after a commit is the PM's choice; it is listed for the user at gate B | The plan has design decisions D14 (rewritten) and D16 (new), one new requirement in each spec delta, and tasks 2.6 and 2.7. Strict validation passes |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default) | none | Group 1: tasks 1.1-1.5 | `9bc82ef` | 2026-12-30 20:08 | 2026-12-30 20:16 | done: tasks 1.1 to 1.5; its checks passed on Windows | 5 changed and 6 new files; handoff in History | none |
| Build 2 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default) | none | Group 2, first part: tasks 2.1-2.3; one test value of group 1 | `9bc82ef`, `diff=52f78a40ab2b`, `untracked=6/ddd1bd9247ec` | 2026-12-30 20:16 | 2026-12-30 20:35 | done: tasks 2.1 to 2.3 and the test value of group 1; its checks passed on Windows in Edge | 15 changed and 19 new files in the interface, one test line; handoff in History | none |
| Build 3 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default) | none | Group 2, second part: tasks 2.4 and 2.5 | `9bc82ef`, `diff=7e4759eeba2f`, `untracked=19/0a261b25d4a2` | 2026-12-30 20:35 | 2026-12-30 20:53 | done: tasks 2.4 and 2.5; its checks passed on Windows in Edge; one choice returned to the PM | the commands, the key, the prompt, the new browser spec; handoff in History | none |
| Build 4 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default) | none | Group 3: tasks 3.1-3.3 | `9bc82ef`, `diff=f0a4e4a6170c`, `untracked=20/7e52fb66ba11` | 2026-12-30 20:53 | 2026-12-30 21:23 | done: tasks 3.1 to 3.3; its checks passed on Windows in Edge, except one older browser spec that the earlier run broke | the watch of a link's target, the notice part, reading again in the interface; handoff in History | none |
| Build 5 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default) | none | Tasks 2.6, 2.7, 4.1, 4.2 and the repair of the spec `branches` | `9bc82ef`, `diff=f2b465b2b1f9`, `untracked=22/2d28e84987f5` | 2026-12-30 21:23 | 2026-12-30 21:46 | done: tasks 2.6, 2.7, 4.1 and 4.2 and the repaired test; its checks passed on Windows in Edge | the switch to Tree, the key `A`, eight screenshots; handoff in History | none |
| QA 1 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 (role default; the report confirms the model) | none | Final review of the change; full .NET suite, full browser suite in Edge, the spec of the mode in WebKit for Windows | `9bc82ef`, `diff=1341bd1c9f5c`, `untracked=23/d90ce49e05e7` | 2026-12-30 21:46 | | running | `reports/qa-001.md`, `screenshots/qa-001-*.png` | QA-001 to QA-020 |
| Analysis 1 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6 (role default; the report confirms the model) | none | Final review of the change; targeted tests only | `9bc82ef`, `diff=1341bd1c9f5c`, `untracked=23/d90ce49e05e7` | 2026-12-30 21:46 | | running | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-020 |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

No review has run, so there are no findings yet.

## History

### 2026-12-30 17:00 · Plan written

- The PM explored the idea with the user and read the code that the plan builds on: the reader for files behind a link, the saved file list mode, the preferences for one repository and the tab's watcher.
- The plan was written with the OpenSpec propose skill on the branch `change/browse-openspec-changes`, in the change's own worktree. `crew migrate` found no older ledger.
- The PM's choices in the design that the user has not seen as such: the mode gets a list of its own in the interface and not a branch in the file list (D10); a file that git sees as changed opens as the document and not as a diff (D11); the key of the mode is `O` (D14); the task count is the rule of Bell Tower, copied (D5). The PM names D11 and D14 at gate A.
- Not confirmed in the code: whether a file event from behind a link reaches the tab. Task 3.1 probes it before the watch is built.
- The build waits for step 10e, which changes the same file of the file list.

### 2026-12-30 17:24 · Gate A

- Gate A: the user approved the plans of steps 10e and 10f together. No run starts here yet: step 10e is built first in the main checkout, and this change follows its merge.

### 2026-12-30 20:08 · Step 10e is merged; the branch moved onto `main`; Build 1 starts

- Step 10e is merged into `main`, archived and pushed. `main` is merged into this branch as `9bc82ef`, with no conflict. The plan still passes `openspec validate --strict`.
- Step 10e ended with two requirements for the keyboard cursor of a file list, after the user's decisions in its review. The brief now says that they hold for the new list too.
- Build 1: the developer gets task group 1 (tasks 1.1 to 1.5) in the change's worktree. The review setting has no group review, so the PM checks the handoff and assigns group 2 next.
- The review identity command for this change: `review-identity.ps1 -Baseline 9bc82ef -Paths src tests ui/src ui/e2e docs/architecture.md`.

### 2026-12-30 20:16 · Build 1 handed off; Build 2 starts

- Build 1 returned `done` for tasks 1.1 to 1.5. New in Core: the pure rules (task progress, the change of a worktree, the ledger's status, the check of a place) and the reader with its three reads. New in the server: four routes of a repository tab, for the overview, one folder, one file's content, and the place. Changed: the preferences (the place for each repository, and the mode value `openspec`), the open repository, two endpoint files, and a new section of `docs/architecture.md`. Three new test classes.
- The developer's checks, on Windows, through the quiet script: restore, the build with no warning, the test classes of the touched code (132 passed, none skipped), the format step. Not run: the full .NET suite, the interface tests, any browser spec.
- The developer's choices where the design left room: the reading order holds in an archived change too; a link inside `changes` is not an open change; a change with no planning file and no ledger sorts last; the counts of specs and archived changes are real folders; a root link to a network place or into a `.git` folder reads as missing; a place takes a backslash as a slash on Windows and refuses `*` and `?`; a stored place that is not valid stays in the file and is not used. Not verified: macOS; the refusal of a network or `.git` link target has no test.
- The PM compared the handoff with the files and the identity: they match. One test value has the shape of a ticket number with four digits; it is made up, but the brief asks for the placeholder only. Build 2 replaces it with a case of the placeholder.
- The review setting has no group review. Group 2 is large, so the PM splits it into two developer runs in the same worktree, one after the other: Build 2 for tasks 2.1 to 2.3 (the service, the state, the list, opening a file), then Build 3 for tasks 2.4 and 2.5 (the commands, the key, the browser spec).

### 2026-12-30 20:35 · Build 2 handed off; Build 3 starts

- Build 2 returned `done` for tasks 2.1 to 2.3. New in the interface: the list of the mode with its row builder, the store feature with the derived mode, and the read-only view of a file in the diff view, each with unit tests. Changed: the service and its types, the store, the details panel (the fourth button), the diff view, and the file list.
- Shared with the file list, as D10 asks: the rules for the scroll and for a change of the list's size are now one piece that both lists use; so are the fold mark and the link mark of a row, and the look of the frame and the rows.
- The words that the user sees, for gate B: the caption "Shows the disk as it is now."; the header of an opened file "On disk now"; the status line as the stage, then "Waiting for you:" and its text; "N other changes"; "planning"; "There is no open change."
- The developer's choices where the design left room: an opened OpenSpec file stays open when the selection changes; a tab shows Tree until its first overview answer; the overview is read again on the status and sidebar notices, until group 3 gives it its own notice; a new staged file keeps the badge "added"; these files have no previous and next file and no row menu.
- The developer's checks, on Windows, through the quiet script: the build passed; the interface unit tests, 1343 passed; the corrected test class, 14 passed; the format check of that file; seven browser specs of the views that hold the file list in Edge, 104 passed and 6 skipped. Not run: WebKit, macOS, the full suites, a picture or a large file in a real browser.
- The build warns that the first bundle is 1.17 MB against a budget of 1.00 MB. The warning is older than this change: step 10a recorded 1.06 MB before it and 1.09 MB after it. How much this change adds is not measured; QA measures the base and the target in the final review.
- The PM compared the handoff with the files and the identity: they match, no file is outside the permitted paths, the files of group 1 are the same set, and the test value is now the placeholder.
- Build 3: tasks 2.4 and 2.5, in the same worktree.

### 2026-12-30 20:53 · Build 3 handed off; one choice goes to the user; Build 4 starts

- Build 3 returned `done` for tasks 2.4 and 2.5. The two commands are "Show OpenSpec", with the key `O`, and "Set the OpenSpec folder", with no key. The new list takes the arrow keys and stands at the changed files' place in the order of the panels. The new browser spec `openspec-mode` has 13 tests with the real backend.
- The words that the user sees, for gate B. The prompt: the title "OpenSpec folder", the text "A path from the top of the checkout, for every worktree of this repository. Leave it empty for the default, openspec.", the field "Path of the folder", the button "Set". In a tab without the folder the command says "This checkout has no OpenSpec folder."
- The developer's map of scenarios to tests covers every scenario of the named requirements. One part is not asserted: that the list stays usable while the archive is read.
- The developer's choices where the design left room: the command panel lists this one unavailable command with its reason; a refused prompt stays open; the key `O` in a tab with the folder but with no file list says "No changed files are shown."; the command of the place appears once the overview is read; `O` and `T` between the two lists keep the keyboard in the list.
- The developer's checks, on Windows, through the quiet script: the build passed with no warning in its report; the interface unit tests, 1353 passed; in Edge six specs, 90 passed; the new spec three times in a row, 13 of 13 each time; the format check. Not run: the .NET tests (no .NET file changed in this run), WebKit, macOS, the full suites, the panel at its smallest width, a change of the new list's size.
- A choice returned to the PM. The main spec `keyboard-operation` says that "Go to the uncommitted changes" puts the focus into the changed files list, on the first changed file. In the mode OpenSpec that list is not shown. As built, the diff of the first changed file opens and the keyboard goes to the OpenSpec list, which does not show that file; the developer noted it in the document as a limit. The two ways out feel different to the user, so the PM asks the user and recommends the first: the command switches the list to Tree, as a click on Tree does, and lands on the first changed file, so the main spec stays true with no change of the plan. The other way keeps the mode and needs a changed requirement in the plan.
- The PM compared the handoff with the files and the identity: they match, and no file is outside the permitted paths.
- Build 4: task group 3, in the same worktree. It does not touch the command in question.

### 2026-12-30 21:13 · Plan update: the move to the uncommitted changes, and a key for each view

- The user decided both points on 2026-12-30; the User decisions table has them.
- Written with the update skill of OpenSpec. Design: D14 is now "The keys" (`T`, `O`, and `A` for All files; one key that walks through all views is the rejected alternative), and D16 is new (the list switches from OpenSpec to Tree when the app goes to the uncommitted changes). Specs: the delta of `openspec-changes` has the new requirement "To the uncommitted changes from the mode" with four scenarios; the delta of `changed-files` has the new requirement "A key for each mode of the file list" with two scenarios. The proposal names both. Tasks: 2.6 and 2.7 are new, and 4.3 names the key of All files.
- The PM's choice inside D16: the app's own move after a commit that leaves changes follows the same rule as the command, so that there is one rule. For gate B: the other option is that the mode stays after a commit.
- The tasks of the handed off runs are checked: 1.1 to 1.5 and 2.1 to 2.5. The change has 19 tasks, 10 of them done.
- `openspec validate --strict` passes. The roadmap's note of step 10f has the two decisions.
- These files are written while Build 4 runs and are committed after its handoff. None of them is in the paths of the review identity.

### 2026-12-30 21:23 · Build 4 handed off; Build 5 starts

- Build 4 returned `done` for tasks 3.1 to 3.3.
- The probe, on Windows, in a temporary repository that it removed: an edit and a new folder in an ignored folder reach the watch of the checkout; an edit and a new folder at the target of a junction reach only a watch on the target. So the extra watch is for links only. It is set up when the tab starts to watch and before each read of the overview, so a change of the setting or of the link moves it.
- The interface reads again on the part `openspec` while OpenSpec is the chosen mode, when the mode is entered, when the tab becomes the active one, when the window comes back to the foreground, and after a reconnect. The stand-in read on the status notice is removed. The one on the sidebar notice stays: after a switch of the branch with an ignored folder no file event says that the change of the worktree is another one.
- The developer's choices: lost file events give the part, so one assertion of an older test class now includes it; an open file of an ignored or linked folder is not read again when it changes, which the document names as a limit and which the developer asks the user about; Windows refuses to rename a folder above a watched target, named in the document.
- The developer's checks, on Windows, through the quiet script: the build passed; 191 of 191 .NET tests of the touched code and of the tab's watcher; 1361 of 1361 interface unit tests; the format check of its files; in Edge the spec `openspec-mode`, now 15 tests, three times in a row; seven specs that follow the disk or hold the file list once: 170 passed, 22 skipped, 1 failed. Not verified: macOS, a network place, an unreadable target.
- The one failure is an older test of the spec `branches`, "lists the actions of branches, tags and stashes", 10 of 10 times. With an empty search the command panel shows the first 50 entries and says how many more there are. The two commands of this change push "Stash changes" past the 50th place in that test's repository. The panel does what it did before; the test depends on how many commands exist. PM's triage: Build 5 makes the test type what it looks for, without making it prove less. That actions can now fall past the 50th entry before the user types is a thing for QA to look at in the final review, and for gate B.
- For the Mac checklist, from the developer: file events for the target of a symbolic link and for its creation; event paths under a resolved path against git's top folder; a rename or a removal of a watched target or of a folder above it; how a network place is told apart.
- The PM compared the handoff with the files and the identity: they match, and no file is outside the permitted paths. The tasks 3.1 to 3.3 are checked; the change has 13 of 19 tasks done.
- The plan update of the entry before this one is committed with this record.
- Build 5: tasks 2.6 and 2.7, the repair of the spec `branches`, and the proof of group 4 (tasks 4.1 and 4.2), in the same worktree.

### 2026-12-30 21:46 · Build 5 handed off; the final review starts

- Build 5 returned `done` for tasks 2.6, 2.7, 4.1 and 4.2 and for the repair of the older test.
- The switch to Tree is built for the command and for the app's own move after a commit. All files has the key `A`; its command has the id `show-all-files` and the title "All files". The hint `T` stands after Tree, and `O` and `A` stand in their buttons. At the smallest width of the details panel, 260 px, the button All files goes to a second line and the status line of a change is cut with an ellipsis.
- The developer's choice: the key `A` in the list and in the diff now wins over a command of the user's own key file on the same letter, as `T` and `O` do; an example in an older browser test and one unit test use another letter for that case.
- The older test of the spec `branches` now types the name of each action; the limit of the command panel is unchanged.
- Eight screenshots are in the change's `screenshots/` folder, each in light and dark: the mode in a worktree with its change open, a checkout with no change of its own, a plan as a rendered document, and the panel at 260 px with the three key hints. The PM looked at three of them: made-up content with the placeholder ticket, readable, nothing cut except the status line at 260 px, and no path or name of this computer.
- The developer's checks, on Windows, through the quiet script: the format step; the build; 71 .NET tests of the touched classes; 1368 interface unit tests; in Edge the spec of the mode three times, 60 passed; nine other specs once, 148 passed and 2 skipped; the repaired test three times; the screenshot spec. Not run: the full suites, WebKit, macOS, a real window. The build warns again about the first bundle: 1.18 MB against a budget of 1.00 MB.
- Task 4.3 by the PM: the README has a row for the three keys in its keyboard table and a section "OpenSpec" on the view and on the setting. QA checks it against the key map. The tasks 2.6, 2.7 and 4.1 to 4.3 are checked: 18 of 19 done; 4.4, the roadmap, is done at acceptance.
- The PM compared the handoff with the files and the identity: they match, and no file is outside the permitted paths.
- The final review of the `review` setting starts on this target: QA 1 and Analysis 1, at the same time, on reserved reports and finding IDs. QA alone runs the full suites.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none yet
- Acceptance: not started
- Findings: none yet
- Gaps not verified: none recorded yet
- Commit: the plan is committed on `change/browse-openspec-changes`; no implementation commit yet, and no CI run
- OpenSpec tasks: none done
