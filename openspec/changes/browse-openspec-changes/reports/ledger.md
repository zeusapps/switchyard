Ledger format: 1

# Ledger: browse-openspec-changes

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-30 20:53
- Stage: 2. Build; Build 4 (developer) runs task group 3, following the disk
- Target: baseline `9bc82ef`; after Build 3 `files=53 diff=f0a4e4a6170c untracked=20/7e52fb66ba11`
- Waiting for the user: one choice, asked on 2026-12-30 20:53. In the mode OpenSpec the command "Go to the uncommitted changes" cannot put the keyboard on a changed file, because the list shows OpenSpec files. Option 1, recommended by the PM: the command switches the list to Tree, as a click on Tree does, and lands on the first changed file. Option 2, as built now: the mode stays, the diff of the first changed file opens, and the arrows still walk the OpenSpec rows. The build of group 3 does not depend on the answer
- Next: after Build 4, one developer run for the user's choice and for the proof of group 4, then the final review by QA and the code analyzer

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

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default) | none | Group 1: tasks 1.1-1.5 | `9bc82ef` | 2026-12-30 20:08 | 2026-12-30 20:16 | done: tasks 1.1 to 1.5; its checks passed on Windows | 5 changed and 6 new files; handoff in History | none |
| Build 2 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default) | none | Group 2, first part: tasks 2.1-2.3; one test value of group 1 | `9bc82ef`, `diff=52f78a40ab2b`, `untracked=6/ddd1bd9247ec` | 2026-12-30 20:16 | 2026-12-30 20:35 | done: tasks 2.1 to 2.3 and the test value of group 1; its checks passed on Windows in Edge | 15 changed and 19 new files in the interface, one test line; handoff in History | none |
| Build 3 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default) | none | Group 2, second part: tasks 2.4 and 2.5 | `9bc82ef`, `diff=7e4759eeba2f`, `untracked=19/0a261b25d4a2` | 2026-12-30 20:35 | 2026-12-30 20:53 | done: tasks 2.4 and 2.5; its checks passed on Windows in Edge; one choice returned to the PM | the commands, the key, the prompt, the new browser spec; handoff in History | none |
| Build 4 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default; the handoff confirms the model) | none | Group 3: tasks 3.1-3.3 | `9bc82ef`, `diff=f0a4e4a6170c`, `untracked=20/7e52fb66ba11` | 2026-12-30 20:53 | | running | handoff in History | none |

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
