# qa-006 results (recheck of QA-073)

All on Windows. Target: `head=d6170e0 baseline=566b787 files=30 diff=424f1806081f untracked=0/e3b0c44298fc`.

## Commands, through `./scripts/quiet.ps1`

| Command | Result |
| --- | --- |
| `dotnet build -c Release --no-restore` | passed |
| `./scripts/format.ps1 -Verify` | passed |
| `npm test` | 1,444 passed in 97 files; 13 script tests passed |
| Playwright `overlays`, `keys-and-hints`, `uncommitted-menu`, Edge, `--workers=2` | 41 passed, 2 skipped, 0 failed |
| The same, WebKit | 41 passed, 2 skipped, 0 failed |

## Probes in the running app (live observation), Edge and WebKit alike

The text of a copy was read in the `copy` event, which was then cancelled. The clipboard sequence number of Windows did not change during the probes.

`probe-select-copy-qa-006.mjs`, "Discard all" and "Ignore":

- Drags in both directions: the title, the paragraph lines, the list lines, and from the title to the end of the list and back. The selection after the release is the same as during the press, and Copy gives that text. The focus and the Enter hint stay with the button.
- Double and triple click on the title, paragraph and a list entry: the selection stays and Copy gives it.
- A plain click ends the selection: on the selected text (short and held 600 ms), on other text, on an empty place, on a list entry of the selection.
- A right press on the selection keeps it. Shift+click changes it.
- With Tab to the confirming button, a drag over the text, then Enter: the action runs ("Discard all" discards, "Ignore" writes `.gitignore`).

`probe-outside-edges-prompt-qa-006.mjs`:

| Drag from the paragraph | App handlers | Mouse handlers blocked |
| --- | --- | --- |
| Released on the backdrop | dialog closes, nothing runs | the same |
| Released outside the page | 35 characters selected, focus on the dialog, the next click gives it to "Cancel" | 35 selected, focus on the dialog and stays |
| Out and back inside | 16 selected, focus on "Cancel" | 16 selected, focus on the dialog |

- The release outside the page is automated. A release outside a real window was not tried.
- Presses at the edges, with and without a selection, from both buttons: "Discard all" 72 of 72, "Ignore" 72 of 72, in each engine.
- "Stash with a message": the title can be selected and copied, and the field waits. A click on the selected text ends the selection, and the field has the focus with its caret where it was, and the Enter hint is back on "Stash". With a button focused, the selection and the focus both stay. Enter in the field stashes.
- No page error.
