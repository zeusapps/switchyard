# qa-001 probe results (Windows, Edge headless, real git, disposable repositories and data folders)

Run a probe with `QA_WORKTREE` set to the top of the worktree: `node probe-writer.mjs`.

`probe-writer.mjs`:
- 24 untracked names (brackets, `#`, `!`, leading space, braces, `%`, `&`, Cyrillic, CJK, emoji, composed and decomposed accents, `x]`, `[x`, `.env`): each ignored alone, and `git status` lost only that name. All files kept their content.
- Endings `*.y\[z\]`, `*.local`, `*.txt`, `*.a b` and folder `/\[dir\]/`: as expected.
- 14 invalid requests: 400, `.gitignore` unchanged. Unknown tab: 404.
- Byte cases (byte order mark with CRLF, no final line end with LF and CRLF, mixed, non-UTF-8 bytes with NUL, empty, mark only, duplicate line): old bytes kept as a prefix, git ignores the file, nothing staged, no temporary file left.
- Linked worktree: the `.gitignore` of that worktree only.
- 20 requests at once: 20 lines, no loss.
- Another process appended 300 lines while 100 ignores ran: 99 answers 204, one 409, no line of the app lost, no temporary file left, one appended line lost.

`probe-menu.mjs` and follow-up probes:
- Menu with a commit and with a comparison selected: the selection stays; "Discard all" read the lists again and named a file made while the menu was open.
- Escape and Enter on the default button of that question changed nothing.
- Tab switch while the lists were read: no menu, no question, no write, for Stage all, Discard all and Ignore the untracked files.
- Shift+F10, arrows, Enter, Escape: the focus returns to the graph.
- Refused write with nothing selected, a commit or comparison selected, or the panel collapsed: one notice, only in its tab. With the lists in view: the message under the lists.
- Lists read delayed by 1.5 s: the menu opened after a click on another commit, typing in the search box or Escape, and took the focus (QA-002). It did not open over the command panel.
- Successful retry after a refusal: the notice stayed (QA-001).
- Failed list read (500): a notice, and the entries that need the lists are unavailable.
