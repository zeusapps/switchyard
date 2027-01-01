# qa-005 results (recheck of QA-071 / ANALYSIS-061)

All on Windows. Target: `head=d6170e0 baseline=566b787 files=30 diff=eaf4649dee05 untracked=0/e3b0c44298fc`.

## Commands, through `./scripts/quiet.ps1`

| Command | Result |
| --- | --- |
| `dotnet build -c Release --no-restore` | passed |
| `./scripts/format.ps1 -Verify` | passed |
| `npm test` | 1,444 passed in 97 files; script tests passed |
| Playwright, 8 specs, Edge, `--workers=2` | 127 passed, 18 skipped, 0 failed |
| Playwright, 8 specs, WebKit, `--workers=2` | 127 passed, 18 skipped, 0 failed |
| `uncommitted-menu`, `-g "Discard all asks" --repeat-each=20`, WebKit | 20 passed |

Specs: `overlays`, `keys-and-hints`, `uncommitted-menu`, `branches`, `worktree-creation`, `repository-tabs`, `key-layouts`, `app-updates`.

## Probes in the running app (live observation)

Presses at the edges, each from another focus. A press counts when the click reaches that button and no other.

| Dialog | Edge | WebKit |
| --- | --- | --- |
| Discard all | 296 of 296 | 296 of 296 |
| Ignore | 296 of 296 | 296 of 296 |
| Create branch | 148 of 148 | 148 of 148 |
| Stash with a message | 888 of 888 | 21 of 21 (short sweep) |

- The first long WebKit sweep of "Stash with a message" ended with a crash of the probe's page after the "Create branch" part. A short sweep of the same prompt passed in both engines, with no crash.
- A press on a button, released elsewhere inside the dialog: no click on a button, the dialog stays open.
- A press on "Discard all", released on the backdrop: the dialog closes and nothing is discarded. The same happens with the dialog's mouse handlers blocked, so this is not from the fix.
- Ring: none during and after a mouse press; shown after Tab; gone after a later click on text.
- Right and middle press on "Cancel": the dialog stays open. In Edge the button takes the focus; in WebKit the focus stays. The code returns early for these buttons.
- Branch group chips: a click puts the group into the name and the field has the focus.
- Command panel and theme switches: a click works and the field keeps the focus. A right or middle press on a switch moves the focus to the switch in Edge only; the code does not handle these buttons.
- Shortcuts list: a click on the heading keeps the focus; a click on a layout button works.
- Click on text and empty places: the focus and Enter stay.

## Selected text in a question (outside the fix)

Drag over the title, the paragraph and a list entry of "Discard all" and "Ignore", then release.

| State | Edge | WebKit |
| --- | --- | --- |
| App handlers | selection stays | **selection is gone** |
| `mouseup` handler blocked (no focus return) | stays | stays |

`probe-selection-qa-005.mjs` repeats the comparison on "Discard all".
