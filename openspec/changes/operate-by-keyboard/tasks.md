# Tasks

## A. The key map and its texts

- [ ] A.1 Add the key map with the keys of design decision 3 and its check (decisions 1 and 4). Verify with unit tests: no key twice in one place, no key of a text field, every id is a command, the lookup for Windows and for macOS.
- [ ] A.2 Add one function for the main modifier and the physical key, and use it in every handler (decision 10). Verify with unit tests of the commit box, the diff's lines and the file list's marks for both systems.
- [ ] A.3 Move the global keys to one handler that reads the key map, and remove the separate handlers and texts (decision 1). Verify with unit tests for each key that moved, and for the rule that only the open surface's keys run behind a dialog, a menu or the command panel.
- [ ] A.4 Make the missing commands entries of `actions.ts` (decision 9) and give the new shortcuts their keys. Verify with a unit test for each new command, also when it cannot run.
- [ ] A.5 Show the shortcut in the command panel, in menus and in the hints of buttons, from the key map, with the system's names for the keys. Verify with unit tests for each of the three places on both systems.
- [ ] A.6 Add the list of shortcuts with its filter (decision 11). Verify with unit tests that it lists every entry of the key map and filters.
- [ ] A.7 Browser spec for group A: each new shortcut once, the texts in the three places, typing in the commit message, a commit made by keys alone, the list of shortcuts. Verify in Edge and WebKit.

## B. Panels and focus

- [ ] B.1 Add the panel order with the next and previous keys and the four direct keys, with each panel's remembered entry (decision 5). Verify with unit tests for the order, a panel that is not shown, and the remembered entry.
- [ ] B.2 Make the tab bar and the toolbar one Tab stop each with arrows inside, and add Left and Right to the color row of a menu (decision 8). Verify with unit tests.
- [ ] B.3 Let the diff take the focus in every view, scroll by keys, and give the focus back to the entry that opened it (decision 7). Verify with unit tests for a diff with and without lines to choose, opened from the file list and from the graph.
- [ ] B.4 Browser spec for group B: around the window by the keys, the four direct keys, the rows of controls, open a file by Enter and come back by Escape. Verify in Edge and WebKit.

## C. The changed files list

- [ ] C.1 Make the arrows show the file at once by the rule of decision 6. Verify with unit tests for: a file, a folder, a row that opens nothing, Shift with an arrow, a held arrow with the pause, a read that is dropped, Enter and Space.
- [ ] C.2 Measure the list with 2,000 files while an arrow is held, and record the result in `docs/architecture.md`. Verify by the recorded number.
- [ ] C.3 Browser spec for group C: read a commit file by file with the arrows; the scenarios of "Choosing a file". Verify in Edge and WebKit.

## D. Proof

- [ ] D.1 If the macOS menu bar can show shortcuts with a small change, take them from the key map (decision 12); otherwise name it in the handoff. Verify by the window check and the smoke test if the window host changed.
- [ ] D.2 Describe the key map, the panel order and the rules in `docs/architecture.md`. Verify by the recorded text.
- [ ] D.3 Take screenshots in light and dark of: the command panel with shortcuts, a menu with shortcuts, the list of shortcuts. Verify that the files are in the change's `screenshots/`.
- [ ] D.4 Run the format check, the interface unit tests and the full browser suite in Edge after each group; verify that all pass and name them in the handoff.
- [ ] D.5 Update the status of step 10a in `docs/roadmaps/v1.md`, with its completion note, and add the list of shortcuts for a reader of the repository; verify that the row links the change.
