# qa-004 probe results (Windows, real git, disposable repositories and data folders)

Set `QA_WORKTREE` to the top of the worktree. `probe-press.mjs` takes the engine from `B` (`edge` or `webkit`).

## probe-press.mjs: a real press on "Cancel", from 1.5 px to 29.5 px from its left edge, focus as the question opens

- WebKit, "Discard all", press held 0 ms: nothing happens at 1.5, 3.5, 5.5 and 9.5 to 17.5. Held 100 ms: at every point from 1.5 to 17.5.
- WebKit, "Ignore the untracked files": the same (0 ms: 1.5, 3.5 and 7.5 to 17.5; 100 ms: 1.5 to 17.5).
- Edge: every press reached "Cancel".
- During a WebKit press the focus is on the dialog. "Cancel" is then 18.6 px further right, and the click goes to the footer.

## probe-question.mjs (Edge)

- "Discard all" and "Ignore", with each button focused: clicks on title, text, list, list entry and two empty corners leave the focus and the hints. No ring.
- Press inside and release outside, the reverse, and a press on the backdrop close the question.
- Text selected by a drag is copied with Ctrl+C.
- 136 presses near the edges in each of the two questions, at 1440, 520 and 380 px wide, with the hints on and off: every click on its button.

## probe-prompt.mjs (Edge)

- "Create branch" and "Stash changes with a message": a click on the title or an empty part keeps the field, its text and its selection. A drag over the title selects and copies it; the next click gives the field back.
- Right and middle press on the text: focus stays.
- With `mousedown` and `mouseup` kept from the app's handlers, a drag from inside to the backdrop also closes the dialog.
- A list of files that scrolls: a click in it and on its scroll bar leaves the focus.
- A press on the disabled button of a prompt: the focus goes to the dialog and stays (QA-072).
