# qa-003 probe results (Windows, Edge headless, real git, disposable repository and data folder)

Run `probe-question.mjs` with `QA_WORKTREE` set to the top of the worktree.

Three states: uncommitted changes selected (menu by Shift+F10), a commit selected, and a commit selected with the list reads delayed by 1.5 s. With a commit selected the menu opens by a right click, then arrows and Enter.

- Enter held on "Ignore the untracked files", also after the question opened: the question stays, nothing is written, focus on "Ignore".
- Escape: the question closes, nothing is written, focus on the graph.
- Hints: at open `Cancel [Esc]`, `Ignore [Enter]`. After Tab `Cancel [Esc, Enter]`, `Ignore []`, and Enter then cancels. Shift+Tab gives the first state again.
- Space held on the entry: nothing is written.
- A new Enter: both lines are written.
- "Discard all" from the same menu: focus on Cancel, `Cancel [Esc, Enter]`, and Enter discards nothing.
- Text: "2 untracked files ... a line for each ... The files stay"; "1 untracked file ... a line for it ... The file stays".
