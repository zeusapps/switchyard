# Tasks

## 1. The reader

- [x] 1.1 Add the pure functions (design decisions D3, D5, D6 and D7): the task progress of a `tasks.md`, the change of a worktree from the folder's name, the branch and the open changes, the status of a ledger, and the check of a place. Verify with unit tests that hold every example of the spec's requirements "Task progress", "The change of a worktree" and "The status line of a change", and the refused paths of "The place of the OpenSpec folder".
- [x] 1.2 Add the place of the OpenSpec folder to the preferences, by git's common folder, and the fourth value of the saved file list mode (D3, D8). Verify with tests: a place is set and cleared, all worktrees of a repository share it, it is there after the preferences are read again, a stored value that is not valid is not used, and a mode value that a build does not know gives List.
- [x] 1.3 Add the check for the OpenSpec folder of a checkout and the reader with its three reads: the overview, one folder, one file (D2, D4). Verify with tests on real folders in a temporary repository: a tracked folder, an ignored folder, a real link as the root, a link above the last part of the place, a link and a `.git` inside the root, the reading order of a change, and the order of the open changes by their last edit.
- [x] 1.4 Add the endpoints: the overview, one folder, one file's content, and set or clear the place (D8). Verify with endpoint tests: a tab with and without an OpenSpec folder, a path that leaves the root, and a place that leaves the checkout.
- [x] 1.5 Describe the reader in a new section of `docs/architecture.md`: what it reads, what it never follows, the copied task count, the status line, and the limit that an ignored folder has no diff. Verify by the text.

## 2. The mode

- [x] 2.1 Add the service calls and the store feature for the OpenSpec folder of a tab, and derive the mode that a tab shows (D9). Verify with unit tests: the saved mode OpenSpec gives Tree in a tab without the folder, the saved mode stays, and a choice of the user saves the chosen mode.
- [x] 2.2 Add the list of the mode and its place in the details panel (D10, D12): the button between Tree and All files, the caption, the rows in their order, folding, reads when a row opens, the task progress, the status line, and the badges of uncommitted changes. Take the shared pieces out of the file list and do not copy them. Verify with unit tests for the row builder and the list, and that the unit tests of the file list still pass.
- [x] 2.3 Open a file of the mode read-only in the main view, with its header (D11): a Markdown file, a picture, another text file, and a file over the size limit. Verify with unit tests of the diff view.
- [x] 2.4 Add the two commands and the key (D14): the command of the mode with the key `O`, unavailable with its reason in a tab without the folder; the command that sets or clears the place, with its prompt and the message for a refused path; the arrows in the list; the list at the changed files' place in the order of the panels. Verify that `keyMapProblems` finds no clash, and with unit tests for each. Add the command to "The keyboard" in `docs/architecture.md`.
- [x] 2.5 Add a browser spec in `ui/e2e` with the real backend and repositories that the test makes, for the scenarios of every requirement of `openspec-changes` except "The list follows the disk", and for the new scenario of `changed-files`. Verify that it passes in Edge.
- [ ] 2.6 Make the move to the uncommitted changes leave the mode (D16): the command, and the app's own move after a commit that leaves changes, switch the list from OpenSpec to Tree and land on the first changed file; with a clean working tree the mode stays. Remove the limit about this command from `docs/architecture.md`. Verify with a unit test for each of the three cases, and with the scenarios of "To the uncommitted changes from the mode" in the browser spec, in Edge.
- [ ] 2.7 Give All files the key `A` (D14): the key in the key map where `T` and `O` are, its hint at the button, and the key at the entry of the command panel. Verify that `keyMapProblems` finds no clash, with a unit test for the command and its key, and with the scenarios of "A key for each mode of the file list" in the browser spec, in Edge.

## 3. Following the disk

- [x] 3.1 Probe on Windows, in a repository that the probe makes: which file events reach the tab for an edit in an ignored folder, and for an edit at the target of a link (D13). Verify by the result, recorded in the handoff and in `docs/architecture.md`.
- [x] 3.2 Add the part `openspec` to the tab's notice, and the watch of a link's target (D13). Verify with tests that use an injected source of file events: an event below the root gives the part, an event elsewhere does not, the target of a link is watched, and the watch ends with the tab.
- [x] 3.3 Make the interface read the overview and the open folders again on that part, when the mode is entered, and when the window comes back to the foreground (D13). Verify with unit tests, and with the three scenarios of "The list follows the disk" in the browser spec, in Edge.

## 4. Proof and records

- [ ] 4.1 Take screenshots in light and dark of: the mode in a worktree with its change open, with task progress and a status line; the mode in a checkout with no change of its own; a plan opened from the mode as a rendered document. Verify that the files are in the change's `screenshots/`.
- [ ] 4.2 Run the format check, the .NET test classes of the touched code, the interface unit tests, and in Edge the browser spec of this change and the specs of the views that hold the file list: `changed-files`, `all-files`, `sticky-group-headers`, `stage-and-commit-files`, `keyboard-operation` and `keyboard-scenario`. Verify that all pass and name them in the handoff.
- [ ] 4.3 Add the mode, its key, the key of All files and the setting for the folder's place to `README.md`; verify that the keys are the keys of the key map.
- [ ] 4.4 Update the status of step 10f in `docs/roadmaps/v1.md`, with its completion note; verify that the row links the change.
