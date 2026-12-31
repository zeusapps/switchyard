# Tasks

## 1. Pictures

- [x] 1.1 Fit into the room of the view (design decision 2). Verify with unit tests of the size, and a browser spec with a tall and a wide picture and a collapsed panel.
- [x] 1.2 Keep the zoom between pictures (decision 1). Verify with unit tests and a browser spec for every scenario of "The zoom stays between pictures".
- [x] 1.3 Add the fit to the width with its command, key and button (decision 3). Verify with unit tests of the key map in both layouts and a browser test.

## 2. OpenSpec view

- [x] 2.1 Go to the next and the previous file of the folder (decision 4). Verify with unit tests and a browser spec for both scenarios, by key and by button.
- [x] 2.2 Add the ticket rule to `OpenSpecRules` (decision 6). Verify with .NET tests for its three scenarios and the older rules.
- [x] 2.3 Mark the current change (decision 5). Verify with a unit test and in the browser spec.

## 3. Proof

- [x] 3.1 Take screenshots in light and dark: a tall picture fitted and by its width, and the OpenSpec view with the mark. Verify that they are in the change's `screenshots/`.
- [x] 3.2 Update `docs/architecture.md` and "Keyboard" in `README.md`. Verify by reading them against the code.
- [ ] 3.3 Update the status of step 10i in `docs/roadmaps/v1.md` with its completion note. Verify that the row links the change.
