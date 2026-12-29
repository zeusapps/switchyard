# Tasks

## 1. State and layout

- [x] 1.1 Add the two saved flags to the preferences, in the backend (`Preferences.cs` and the two preference records of `LocalServer.cs`) and in the interface, and read older preferences without them as both open (design decision 4). Verify with unit tests of the interface and with a test in `PreferencesTests.cs` for save, load and an older file.
- [x] 1.2 Give the workspace its collapsed states: the grid, the sizes of the other panel and the main view, the saved width kept (decisions 1 and 9). Verify with unit tests for each of the four combinations, also in a small window.
- [x] 1.3 Take a collapsed panel out of the tab order and move the focus when it was inside (decision 8). Verify with unit tests and in the browser spec of 3.1.

## 2. Ways to collapse and open

- [x] 2.1 Add the two buttons at the right of the tab bar's row, with their key hints, and the three commands in `COMMANDS` with their names for both states (decisions 2 and 5). Verify with unit tests for the states and names.
- [x] 2.2 Add the default keys of the three commands to the key map, for the whole window (decision 3); add no key handling outside `keys.ts`. Verify that `keyMapProblems` finds no clash, with a unit test that each key runs its command and that a key file can change one, and name what you checked for the two window hosts.
- [x] 2.3 Collapse and open by the border: the drag rule, the click on the edge, the keys on the handle (decision 7). Verify with unit tests of the handle and in the browser spec.
- [x] 2.4 Open a collapsed panel for the commands and panel keys that put the focus into it, let the next and previous panel keys skip it, and send the focus to the main view where the app itself would put it into a collapsed panel (decision 8). Verify with a unit test for each such command and key.
- [x] 2.5 Hide the mascot's home with the sidebar and bring him back in his current state (decision 6). Verify with a unit test and in the browser spec.

## 3. Proof

- [x] 3.1 Add a browser spec in `ui/e2e`: every scenario of the two spec files, with a restart of the app for the remembered state. Verify that it passes in Edge and in WebKit.
- [x] 3.2 Take screenshots in light and dark of: both panels open with the new buttons, the sidebar collapsed, the details panel collapsed, and both collapsed with a diff. Verify that the files are in the change's `screenshots/`.
- [x] 3.3 Describe the collapsed states in `docs/architecture.md`, in the layout's section and in "The keyboard" (the three commands, and the panel keys with a collapsed panel). Verify by the recorded text.
- [x] 3.4 Run the format check, the interface unit tests and the browser specs of the touched views in Edge; verify that all pass and name them in the handoff.
- [x] 3.5 Update the status of step 10b in `docs/roadmaps/v1.md`, with its completion note; verify that the row links the change.
- [x] 3.6 Add the three keys to "Keyboard" in `README.md`; verify that they are the keys of the key map.
