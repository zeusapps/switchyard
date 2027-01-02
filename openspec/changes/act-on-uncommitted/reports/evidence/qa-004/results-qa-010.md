# Results of qa-010 (Windows, Edge and WebKit)

Target: `head=8f9bda8 baseline=566b787 files=35 diff=42ae43b3f307 untracked=0/e3b0c44298fc`.
The probes need `QA_WORKTREE` (top of the worktree) and `B=edge` or `B=webkit`. They use disposable repositories and fake AI clients.

## Suites

| Check | Result |
| --- | --- |
| Build through `quiet.ps1` | passed, 0 warnings |
| `format.ps1 -Verify` | passed |
| `npm test` | passed: 1,444 tests in 97 files, and 13 |
| Full browser suite, Edge, 948 tests | 809 passed, 139 skipped, 0 failed |
| 11 dialog specs, WebKit, 216 tests | 194 passed, 22 skipped, 0 failed |

The probes ran at the same time as the Edge suite. No test failed.

## Matrix of mouse actions (`probe-matrix-qa-010.mjs`)

Hold, right press, click, double click and drag on each part of a dialog, at the first focus and after Tab. A change is a different button width, Enter hint or outline, or a closed dialog.

| Dialog | Actions in each engine | Changes |
| --- | --- | --- |
| ignore, discard, close tab | 62 each | 0 |
| three-button question, worktree-elsewhere question | 66, 62 | 0 |
| push remote, stash, branch, tag, drafts, new worktree | 52, 56, 66, 58, 52, 60 | 0 |
| rename, delete branch, delete on remote, delete tag, drop stash | 58, 72, 62, 62, 72 | 0 |
| removal, cleanup, removal result, cleanup result, create result | 72, 72, 62, 68, 58 | 0 |
| explanation, update, command panel, themes, shortcuts | 76, 66, 34, 42, 62 | 0 |

The first cleanup-result run stopped after two actions. The probe held a stale corner point outside the shorter dialog, so its own click beside closed it. The probe now reads the box before each action.

## Rechecks, the same in both engines unless said

- Disabled confirmation: click, double click, drag, right and middle press keep the field and its text.
- Drag from the text over a field (tag, stash): Enter and its hint stay. In WebKit the tag dialog holds the focus until the next key; the hint stays.
- Left, right and middle press on "Release notes": Enter stays on "Install update".
- Drag past the left and top edge, out of the window, and from the backdrop into the dialog: the prompt stays with its text. A click or double click beside closes it.
- No `data-pressing`, no lost `tabindex` and no field that ignores the mouse after each release, also outside the window.
- Updates, mouse and held Enter: one request for each action. No second action runs. With Tab on "Install update", a click on "Check" keeps Enter on "Install update".
- Worktree with changes, removal and cleanup: button focused by Tab, mouse held on the text, Enter twice: nothing removed. The same after the release and after selected text.
- A clean worktree in cleanup: Enter during the press carries out the focused button, as without the press.
- Command panel with selected text: Enter runs the marked choice.
- After selected text, Tab goes to the control after the one with the hint. Shift+Tab goes to the one before it.

## Held and repeated Enter

| Start | Result |
| --- | --- |
| "Draft" by Tab, typed name, Enter twice | prompt closed, name lost (QA-081) |
| "Keep mine" by Enter, Enter again | prompt closed, name lost (QA-081) |
| "Draft" by Tab, typed name, Enter held | prompt stays |
| "Draft" by Tab, empty name, Enter held past the draft | stash made (QA-082) |
| "Replace" by Tab, Enter held past the draft | stash made (QA-082) |
| "Replace" by Tab, Enter once | draft in the field, no stash |
| "Cancel draft" by Tab, Enter held | prompt stays |
| Command panel, "Stash with a message", Enter held | prompt opens and stashes (QA-082) |

## Pictures

`screenshots/qa-010-ignore-*.png` and `screenshots/qa-081-draft-question.png`, Edge. The Git version is masked.
