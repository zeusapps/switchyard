# qa-007 results (the hint while the mouse is down)

All on Windows. Target: `head=e263052 baseline=566b787 files=31 diff=27a20f14b960 untracked=0/e3b0c44298fc`.

## Commands, through `./scripts/quiet.ps1`

| Command | Result |
| --- | --- |
| `dotnet build -c Release --no-restore` | passed |
| `./scripts/format.ps1 -Verify` | passed |
| `npm test` | 1,444 passed in 97 files; 13 script tests passed |
| Playwright `overlays`, `keys-and-hints`, `uncommitted-menu`, `branches`, `keyboard-operation`, Edge, `--workers=2` | 82 passed, 4 skipped, 0 failed |
| The same, WebKit | 82 passed, 4 skipped, 0 failed |

## Pixels before, during and after a press (live observation)

`probe-press-pixels-qa-007.mjs`: a press on the empty corner (about 1 s) and on the title, from each control, with and without a ring.

- Hint and button widths: unchanged in "Ignore", "Discard all", close a tab, "Stash with a message", "Create branch" and "New worktree", in Edge and WebKit.
- Buttons of the footers: no ring comes or goes.
- WebKit: identical pictures, except the ring in "New worktree" (QA-074).
- Edge: also differences of 4 to 32 pixels at the rounded corners of the dialog, and 10 pixels at the edge of a field. They also show between "before" and "after" and are read as smoothing noise.
- "Clean up worktrees" did not open from the command panel and was not probed.

`probe-ring-by-control-qa-007.mjs`: the ring moves from 1 px (-1 px on the draft instructions) to 2 px from the control while the mouse is down, in both engines (QA-074). The draft dialog was probed in Edge only.

## Releases and other cases

`probe-press-cases-qa-007.mjs` and the qa-006 probe of drags and edges, Edge and WebKit:

- Released outside the page, on the title with the right button, and after Tab while down: no hint stands on a button that Enter does not press. In the prompt with selected dialog text, no hint shows, and Enter does nothing there (known limit).
- Released on the backdrop, and Escape while down: the dialog closes; the next dialog starts clean.
- A drag of selected text ends with `dragend`, and the focus returns.
- A branch made while the mouse was down did not change the worktree window during the run, so a change of a dialog during a press was tried by closing it only.
- Drag, Copy (read in the cancelled `copy` event), Enter after the release, and the command panel by mouse: as in qa-006.
- Presses at the edges: "Discard all" 72 of 72, "Ignore" 72 of 72, in each engine.
- Ring outside the dialogs, after Tab and a mouse press: no element gets `data-held`.
- Simulated lost release (the `mouseup` events stopped by the probe): the hint stays on a button while the focus is on the dialog, until the next release. No real way to lose the release was found.
