# Tasks

## 1. State and layout

- [ ] 1.1 Add the two saved flags to the preferences and read older preferences without them as both open (design decision 4). Verify with unit tests for save, load and an older file.
- [ ] 1.2 Give the workspace its collapsed states: the grid, the sizes of the other panel and the main view, the saved width kept (decisions 1 and 9). Verify with unit tests for each of the four combinations, also in a small window.
- [ ] 1.3 Take a collapsed panel out of the tab order and move the focus when it was inside (decision 8). Verify with unit tests and in the browser spec of 3.1.

## 2. Ways to collapse and open

- [ ] 2.1 Add the two buttons at the right of the tab bar's row and the three commands with their names for both states (decisions 2 and 5). Verify with unit tests for the states and names.
- [ ] 2.2 Add the three shortcuts to the global key handling, off behind a dialog (decision 3), and show them on the commands. Verify with unit tests, and check by reading and by a trial that no shortcut is taken in the app; name what you checked for the two window hosts.
- [ ] 2.3 Collapse and open by the border: the drag rule, the click on the edge, the keys on the handle (decision 7). Verify with unit tests of the handle and in the browser spec.
- [ ] 2.4 Open a collapsed panel for the commands that put the focus into it (decision 8). Verify with a unit test for each such command.
- [ ] 2.5 Hide the mascot's home with the sidebar and bring him back in his current state (decision 6). Verify with a unit test and in the browser spec.

## 3. Proof

- [ ] 3.1 Add a browser spec in `ui/e2e`: every scenario of the two spec files, with a restart of the app for the remembered state. Verify that it passes in Edge and in WebKit.
- [ ] 3.2 Take screenshots in light and dark of: both panels open with the new buttons, the sidebar collapsed, the details panel collapsed, and both collapsed with a diff. Verify that the files are in the change's `screenshots/`.
- [ ] 3.3 Describe the collapsed states in `docs/architecture.md`. Verify by the recorded text.
- [ ] 3.4 Run the format check, the interface unit tests and the browser specs of the touched views in Edge; verify that all pass and name them in the handoff.
- [ ] 3.5 Update the status of step 10b in `docs/roadmaps/v1.md`, with its completion note; verify that the row links the change.
