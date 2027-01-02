# qa-002 probe results (Windows, Edge headless, real git, disposable repositories and data folders)

Run a probe with `QA_WORKTREE` set to the top of the worktree: `node probe-writer.mjs`.

## probe-writer.mjs

- 24 special names, endings, folder, 14 invalid requests, unknown tab, nine byte cases, linked worktree, 20 requests at once: the same results as in qa-001.
- Another process appended 300 lines while 100 ignores ran, three rounds (3, 6 and 9 ms between appends): 300 answers 204, no line of either side lost.
- `.gitignore` held by another process: share `Read` with read access, share `ReadWrite` with write access, no share, and share `Read` with write access: 409 "cannot be written", file unchanged. Read access with share `ReadWrite`: 204, line added.
- Read-only: 409, unchanged. Hidden: 204, the hidden attribute stays.

## probe-menu.mjs

- List read delayed by 1.5 s. Nothing pressed: the menu opens. Click on another commit, typing in either search box, Escape, command panel: no menu. A second right click: one menu.
- Chosen entry with the second read delayed: "Discard all" and "Ignore the untracked files" ask when nothing is pressed, and do not ask after a key or a click. "Stage all" runs in both cases.
- Enter on "Discard all" opens the question. The menu opens by mouse and by Shift+F10, and Escape returns the focus to the graph.
- Refused "Stage all" and refused ignore: the notice goes away after the same action works, also after "Stage" on one file in the list.
- The notice "The changed files could not be read" stays after a write that works.
- Refusal while another tab is in view: nothing in that tab. Back in the first tab: the notice (commit selected) or the message under the lists (lists in view).
