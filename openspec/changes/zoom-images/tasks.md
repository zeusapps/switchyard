# Tasks

## 1. The zoom

- [x] 1.1 Add the zoom state and its pure functions (design decisions 3, 4 and 6): the steps, the limits, the fit of a picture in a frame, the zoom that keeps a point in place, the move with its clamp. Verify with unit tests for each, with pictures larger and smaller than the frame and with two pictures of different sizes.
- [x] 1.2 Show the picture through the zoom state in the preview's frame, for one side and for Before and After together, and reset it when the file, the comparison or the picture changes (decisions 4 and 5). Verify with unit tests of the diff view and in the browser spec of 2.1.
- [x] 1.3 Add the controls and the ways to operate (decision 2): the row of controls with names, key hints and unavailable states, Ctrl or Cmd with the wheel, the double click, the drag, the plain wheel, the arrows in a zoomed and in a fitted picture, and the announcement of the percentage. Verify with unit tests for the controls and in the browser spec of 2.1.
- [x] 1.4 Add the four zoom commands to `COMMANDS` and their default keys to the key map, for the diff (decision 2); add no key handling of their own outside `keys.ts`. Verify that `keyMapProblems` finds no clash, and with unit tests that each key runs its command only while a picture is shown and that a key file can change one.

## 2. Proof

- [x] 2.1 Add a browser spec in `ui/e2e` with a generated PNG of a screenshot's size and a small icon: every scenario of the spec's five requirements. Verify that it passes in Edge and in WebKit.
- [x] 2.2 Measure the preview with one picture near the 5 MiB limit at the largest zoom and record the result in `docs/architecture.md`, with the preview's new behavior and, in "The keyboard", the four commands and the arrows in a picture. Verify by the recorded text.
- [x] 2.3 Take screenshots in light and dark of: a preview fitted with its controls, the same at 100%, and Before and After zoomed into one detail. Verify that the files are in the change's `screenshots/`.
- [x] 2.4 Run the format check, the interface unit tests and the browser specs of the diff view in Edge; verify that all pass and name them in the handoff.
- [x] 2.5 Update the status of step 10c in `docs/roadmaps/v1.md`, with its completion note; verify that the row links the change.
- [x] 2.6 Add the four keys to "Keyboard" in `README.md`; verify that they are the keys of the key map.
