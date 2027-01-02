# Tasks

## 1. Words and badges

- [x] 1.1 Take pictures of the commit box with text and empty, the tab bar, and the empty main view, in light and dark, before the first edit, with a browser spec that can take them again. Verify that the pictures are in the change's `screenshots/` with "before" in their names.
- [x] 1.2 Take the key words of the five texts from the key map's writing (design decision 1), and give "Open repository" in the empty main view its tooltip (decision 3). Verify with unit tests for the words on Windows and on a Mac, and with the browser spec of the search in Edge.
- [x] 1.3 Draw the badges of Draft, Commit, Commands and Open repository with the shared badge (decision 2). Verify with the unit tests of the three components: the key, no badge with the setting off, and Draft's key with an empty box; and with the browser specs that read these badges, in Edge.
- [x] 1.4 Take the pictures of task 1.1 again after the last edit. Verify that the badges have the same size, color and place in each pair, and name each difference in the handoff.

## 2. Parts and the store

- [x] 2.1 Mark the parts that product code finds with `data-part`, and find them by it (decision 4). Verify with the unit tests of the panels, the keys, the navigation and the actions, and in Edge with the browser specs of the panel keys, the side panels and the tabs.
- [x] 2.2 Make the check before the unit tests fail on a selector by test id in product code (decision 5). Verify with a test of the script: a selector by test id fails, a test id as an attribute passes, and the app's code passes.
- [x] 2.3 Remove the ten optional calls that exist for the specs, and complete the stores of the specs (decision 6). Verify that the unit tests pass, and that a search of the app's code finds no optional call on the store or on the panels service.
- [x] 2.4 Update `docs/architecture.md`: how product code finds its parts, what test ids are for, and the check. Verify that the text names the attribute and the script.

## 3. Close

- [ ] 3.1 Update the status of step 10l in `docs/roadmaps/v1.md` with its completion note. Verify that the row links the change.
