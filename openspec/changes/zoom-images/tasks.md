# Tasks

## 1. The zoom

- [ ] 1.1 Add the zoom state and its pure functions (design decisions 3, 4 and 6): the steps, the limits, the fit of a picture in a frame, the zoom that keeps a point in place, the move with its clamp. Verify with unit tests for each, with pictures larger and smaller than the frame and with two pictures of different sizes.
- [ ] 1.2 Show the picture through the zoom state in the preview's frame, for one side and for Before and After together, and reset it when the file, the comparison or the picture changes (decisions 4 and 5). Verify with unit tests of the diff view and in the browser spec of 2.1.
- [ ] 1.3 Add the controls and the ways to operate (decision 2): the row of controls with names and unavailable states, Ctrl or Cmd with the wheel, the double click, the drag, the plain wheel, the keys, and the announcement of the percentage. Verify with unit tests for the controls and in the browser spec of 2.1.

## 2. Proof

- [ ] 2.1 Add a browser spec in `ui/e2e` with a generated PNG of a screenshot's size and a small icon: every scenario of the spec's five requirements. Verify that it passes in Edge and in WebKit.
- [ ] 2.2 Measure the preview with one picture near the 5 MiB limit at the largest zoom and record the result in `docs/architecture.md`, with the preview's new behavior. Verify by the recorded text.
- [ ] 2.3 Take screenshots in light and dark of: a preview fitted with its controls, the same at 100%, and Before and After zoomed into one detail. Verify that the files are in the change's `screenshots/`.
- [ ] 2.4 Run the format check, the interface unit tests and the browser specs of the diff view in Edge; verify that all pass and name them in the handoff.
- [ ] 2.5 Update the status of step 10c in `docs/roadmaps/v1.md`, with its completion note; verify that the row links the change.
