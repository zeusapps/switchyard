# Tasks

## A. The foundation

- [x] A.1 Try each default key of design decision 20 against the window host and the test browsers, and check whether a list finds entries by typed letters today. Verify by a short table in the handoff: each key, taken or free, and the nearest free key for a taken one.
- [x] A.2 Make every action of decision 1 an entry of `actions.ts`, with where it can run and why it cannot run now. Commands whose behavior belongs to group B or C may answer "not available yet" until then. Verify with a unit test for each new command.
- [x] A.3 Add the key map with its three kinds of key, the lookup for Windows and macOS, and its check (decision 2), and the one function for the main modifier and the physical key (decision 18). Verify with unit tests: no key twice in one place, no single key where the user types, every id is a command, both systems.
- [x] A.4 Move the key handling of the tab bar, the graph, the diff, the commit box, the file list's marks and the context menus into one handler that reads the key map (decisions 2 and 6). Verify with a unit test for each key that moved, and for the rule that only the open surface's keys run.
- [x] A.5 Add the key series with its strip (decision 5) and the git series (decision 15). Verify with unit tests: a listed key runs its command, another key and Escape run nothing, no time limit, typing is not caught.
- [x] A.6 Read the user's key file in the backend, apply it over the defaults, and add the commands "Reload key map" and "Open key file" (decision 3). Verify with backend tests for reading the file and its faults, and unit tests for an override, a removed key, an unknown command, an unreadable key and a clash.
- [x] A.7 Show the keys: badges on buttons with the preference that hides them, keys in menus and in the command panel, all from the key map (decision 4). Verify with unit tests for each place on both systems, for a series, and for the hidden state.
- [x] A.8 Add the shortcuts screen with the main scenario on top, the groups and the filter (decision 19). Verify with unit tests that it lists every entry of the key map, shows an overridden key, and filters.
- [x] A.9 Browser spec for group A: each key that existed before still works, the git series with its strip, the texts in the three places, typing in the commit message, a key changed in the key file and read again, the shortcuts screen from the command panel. Verify in Edge and WebKit.

## B. The main scenario around the file list

- [x] B.1 Add the panel order with the next and previous keys and the four direct keys, each panel's remembered entry, and a shown notice as a panel (decisions 15 and 16). Verify with unit tests for the order, a panel that is not shown, the remembered entry, and a notice with offered actions.
- [x] B.2 Make the tab bar and the toolbar one Tab stop each with arrows inside, and add Left and Right to the color row of a menu (decision 16). Verify with unit tests.
- [x] B.3 Add go in and go back between a commit, its files and the diff, with the entry that led in remembered (decision 7), and the command that goes to the uncommitted changes (decision 8). Verify with unit tests for each step, a folder of the tree, and a clean working tree.
- [x] B.4 Make the arrows show the file at once by the rule of decision 9. Verify with unit tests for: a file, a folder, a row that opens nothing, Shift with an arrow, a held arrow with the pause, a read that is dropped.
- [x] B.5 Add stage or unstage and discard by key in the file list, with the cursor's move after a file leaves its group, and the row's badges where the cursor is (decisions 4, 12 and 13). Verify with unit tests for a file, marked files, the staged group, the last file of a group, an unavailable state, and the question before a discard.
- [x] B.6 Add the commit command's two steps and the focus after a commit (decision 14). Verify with unit tests for both steps, nothing staged, changes left and none left.
- [x] B.7 Measure the list with 2,000 files while an arrow is held, and record the result in `docs/architecture.md`. Verify by the recorded number.
- [x] B.8 Browser spec for group B: the main scenario with whole files by keys alone, from the uncommitted changes to a push to a local bare remote; a refused push whose offered action is run by keys; around the window by the panel keys; the scenarios of "Choosing a file". Verify in Edge and WebKit.

## C. The diff

- [x] C.1 Let the diff take the focus in every view and scroll by keys (decision 17). Verify with unit tests for a diff with and without lines to choose, in unified, split and whole-file view.
- [x] C.2 Add the next and previous change with the step across files and the list's cursor following, and the next and previous file from inside the diff (decision 10). Verify with unit tests for the middle of a file, the last change of a file, an image, a binary file and the very end.
- [x] C.3 Add the view switches that keep the place and stay for the next files (decision 11). Verify with unit tests for whole file, side by side, tree and flat list, and rendered or source.
- [x] C.4 Add stage or unstage of the change or the chosen lines, of the whole file from the diff, and discard, by key (decisions 12 and 13). Verify with unit tests for a change, chosen lines, the whole file, a staged diff, and a diff where staging cannot run.
- [x] C.5 Browser spec for group C: a commit read change by change across its files; a part of a file staged by keys; each view switch with the place kept. Verify in Edge and WebKit.

## D. Proof

- [x] D.1 Describe commands, the key map, the key file with an example, the series, and the panel order in `docs/architecture.md`. Verify by the recorded text.
- [x] D.2 Take screenshots in light and dark of: the toolbar and the changed files with badges, a menu with keys, the strip of the git series, the shortcuts screen. Verify that the files are in the change's `screenshots/`.
- [x] D.3 Run the format check and the unit tests of the touched parts after each group, and name them in the handoff. The full suites are QA's.
## E. After the user's trial at gate B

- [x] E.1 After the user's trial: the four panel keys on Windows are Alt+1 to Alt+4, the sidebar's key never lands on the mascot, and a step to the next change from the file list shows its place in a code diff. Verify with unit tests and the keyboard specs.
- [x] E.2 Let a command of the whole window, and the leader of a series, take a single key that runs anywhere but in a text field (decision 6). Verify with unit tests for the check of the key map, the handler in and outside a text field, a panel's own single key that wins, and a browser test with a key file.
- [x] E.3 Draw each key as a keycap with signs for Shift, Enter, Tab, Backspace, Delete and the arrows, by one function for badges, menus, the command panel, the strip and the shortcuts screen (decision 4). Verify with unit tests on both systems, the room of the row's badges, and screenshots in light and dark.
- [x] E.4 Show the change that a step lands on in the middle of the view, a taller one from its top, and add the two commands that scroll the diff by half of its height from the list and from the diff (decision 10). Verify with unit tests for a small and a tall change, both directions, both views, and a browser test of the three scenarios of "See a change after a step".
- [x] E.5 Exchange the keys inside the diff: Space for the whole file, Shift+Space for the change or the chosen lines (decision 12). Verify with unit tests of the key map and the handler, the badges and the hint line, and the browser tests that stage from inside the diff.
- [x] D.4 Update the status of step 10a in `docs/roadmaps/v1.md`, with its completion note, and add the list of shortcuts for a reader of the repository; verify that the row links the change.
