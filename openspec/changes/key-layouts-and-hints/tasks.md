# Tasks

## 1. Key layouts

- [ ] 1.1 Add the preference `keyLayout` to the backend and the interface (design decision 2). Verify with `PreferencesTests.cs` (save, load, an older file, an unknown ID that is kept) and a unit test of the interface.
- [ ] 1.2 Add the left-hand layout to `keymap.ts` and build the keys in use from the defaults, the layout and the key file (decision 1). Verify with unit tests: no clash on both systems, the key file over a layout, an unknown layout.
- [ ] 1.3 Add the command "Choose the key layout" with its page in the command panel, and the two controls of the shortcuts screen (decisions 3 and 4). Verify with unit tests, and with a browser spec for every scenario of "Key layouts" and "Key settings on the shortcuts screen", a restart included.

## 2. Keys and hints

- [ ] 2.1 Make `T`, `O` and `L` keys of the whole window (decision 7). Verify with unit tests of the key map and a browser spec for the graph, a text field and a collapsed panel.
- [ ] 2.2 Light up the hints of a held modifier (decision 5). Verify with unit tests for each rule of the requirement and one browser test of its first scenario.
- [ ] 2.3 Show Escape and Enter on the buttons of every dialog (decision 6). Verify with unit tests for the close question, a question that loses work, a prompt and the removal window, and with a browser test in which the focus moves.

## 3. Code diff

- [ ] 3.1 Add the buttons and the counter for the changes of a code diff (decision 8). Verify with unit tests and a browser spec for every scenario of the requirement, in both layouts of the diff.

## 4. Proof

- [ ] 4.1 Take screenshots in light and dark, on a repository that the test created: the choice of the layout, the shortcuts screen with its controls, a dialog with its hints, hints that are lit, and a code diff with the buttons, also at a narrow width. Verify that they are in the change's `screenshots/`.
- [ ] 4.2 Update "The keyboard" in `docs/architecture.md` and "Keyboard" in `README.md` (the layouts, the three keys, the clash of decision 7). Verify by reading them against the key map.
- [ ] 4.3 Update the status of step 10h in `docs/roadmaps/v1.md` with its completion note. Verify that the row links the change.
