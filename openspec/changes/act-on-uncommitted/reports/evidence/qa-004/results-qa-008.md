# qa-008 results (ANALYSIS-062, ANALYSIS-063, QA-074)

All on Windows. Target: `head=e263052 baseline=566b787 files=33 diff=89e7303ea73d untracked=1/df9468cb11e5`.

## Commands, through `./scripts/quiet.ps1`

| Command | Result |
| --- | --- |
| `dotnet build -c Release --no-restore` | passed |
| `./scripts/format.ps1 -Verify` | passed |
| `npm test` | 1,444 passed in 97 files; 13 script tests passed |
| Playwright `overlays`, `keys-and-hints`, `uncommitted-menu`, `commit-message-drafts`, `worktree-creation`, Edge, `--workers=2` | 81 passed, 4 skipped, 0 failed |
| The same, WebKit | 81 passed, 4 skipped, 0 failed |

## Rings per control (live observation)

`probe-ring-states-qa-008.mjs`: every control from Tab, and every enabled field, checkbox and radio button after a mouse click; a press on the title before, during and after; Edge and WebKit, light and dark.

- Dialogs: "New worktree", "Clean up worktrees", command panel, theme panel, shortcuts, commit message drafts, update panel (stubbed), "Ignore", "Discard all".
- The outline of every element is the same before, during and after: width, style, color and offset.
- Edge: differences of a few pixels at the rounded corners of dialogs and at the left corners of the draft text fields, and about 340 pixels in the first entry of the theme list while the button is down. The two pictures of that entry look the same. No ring is involved.
- The first run reported a lost ring in "Clean up worktrees". The probe pressed while the window was still loading, and the title moved. With a wait of 2 s there is no change.

## Other cases

`probe-second-control-held-gone-qa-008.mjs`, Edge and WebKit:

- A press and a drag from a field to a second field, a checkbox or a radio button: at most one ring, and no `data-held` stays. In the draft settings, a press and drag on a radio label in WebKit leaves the focus on the dialog, because the dialog text is selected (known limit).
- Prompts "Stash with a message" and "Create branch": select the title, then click the title or an empty place: the field has the focus, its ring and its old caret.
- Held button disabled or removed during the press (set by the probe): "Cancel" (autofocus) gets the focus. With no ring before, no ring after. With a ring before (Tab), "Cancel" shows a ring (QA-075).

The probes of qa-007 and qa-006, both engines: hints and button widths in "Ignore" and "Discard all" during a press, releases outside and on the backdrop, Escape while down, drag and Copy, Enter after the release, and edge presses 72 of 72 in each of the two dialogs.
