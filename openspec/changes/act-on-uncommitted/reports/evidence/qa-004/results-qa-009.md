# qa-009 results (the mouse does not move Enter)

All on Windows. Target: `head=8f9bda8 baseline=566b787 files=34 diff=16f082906368 untracked=0/e3b0c44298fc`.

## Commands, through `./scripts/quiet.ps1`

| Command | Result |
| --- | --- |
| `dotnet build -c Release --no-restore` | passed |
| `./scripts/format.ps1 -Verify` | passed |
| `npm test` | 1,444 passed in 97 files; 13 script tests passed |
| Full Playwright suite, Edge, `--workers=2` | 944 tests: 805 passed, 139 skipped, 0 failed, 26.4 min |
| Playwright, WebKit, `--workers=2` | 212 tests: 190 passed, 22 skipped, 0 failed |

WebKit specs: `overlays`, `keys-and-hints`, `uncommitted-menu`, `branches`, `worktree-creation`, `repository-tabs`, `key-layouts`, `app-updates`, `keyboard-operation`, `commit-message-drafts`, `working-tree-follow-ups`.

## Dialogs, Edge and WebKit (live observation)

Close a tab; "Ignore"; "Discard all"; push to a branch of another name (three buttons); push with a remote list; stash; create a branch; create a tag; commit message drafts; New worktree; Remove worktree; Clean up worktrees; "What is the difference?"; command panel; theme panel; shortcuts; Updates (stubbed).

Not probed: the other prompts and questions (same two parts), and the result views of the worktree windows after a run.

`probe-matrix-qa-009.mjs`: press and hold with a move away, right press, click, double click and drag, on buttons, disabled buttons, text, list entries, mascot, scrolling parts, links, empty corner and backdrop; at the first focus and after Tab. Place, size, hint and ring of every button were compared.

- A drag that ended outside the dialog, and a press on the backdrop released inside, closed the dialog (QA-080).
- Edge, stash and tag: a drag across a text field moved the focus into it (QA-076).
- Edge, Updates: a press on the link took the focus (QA-078).
- No other change.

## Other probes

- The fake `claude` and `codex` of the browser tests were first on `PATH`. No real client was started.
- Enter after selected text: question, prompt, remote list and draft instructions acted as the hint said, once. A held Enter on "Discard all" acted once.
- Checkbox, checkbox label, radio and radio label work with the mouse. In WebKit a click on a radio leaves the focus in the text area, which had it.
- The shortcuts list takes no focus from a click, scrolls with the wheel, and Tab reaches it.
- Typing in the name of "New worktree" while the checks run keeps the focus.
- A click on the list of "Remove worktree" and "Clean up worktrees" leaves Enter on "Cancel".
- QA-075: with the held button disabled or removed during a press, "Cancel" gets the focus with no ring (Edge).
- The disabled "Draft" button gets no pointer events, so its tooltip does not show. The same reason stands as text beside it.

## Pictures

Run qa-010 replaced these pictures with `screenshots/qa-010-ignore-*.png`. The pictures of this run were `screenshots/qa-009-ignore-*.png`, Edge, 1440 x 900. The Git version in the status bar is masked.
