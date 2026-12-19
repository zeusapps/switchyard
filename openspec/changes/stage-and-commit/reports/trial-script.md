# Trial script: step 6, staging and committing

This script is for your trial of step 6 on Windows. Step 6 is the first step that **writes to a repository**, so do this trial in a sandbox clone only. Tick each box that behaves as described. For anything else, write a short note under the item, or tell the PM in chat. Your feedback goes into the ledger.

Items marked **(choice N)** were decided by the PM in your place. Say whether you keep each one.

## Before you start

- **Start the app** with `artifacts\trial-step6\Start-Switchyard.cmd` in the main checkout. It uses its own preferences folder, `artifacts\trial-step6\data`.
- **Use a sandbox, not your own repositories.** Discarding is permanent:

  ```
  git clone D:\Code\ZeusApps.Git D:\Temp\sy-trial-6
  ```

  Open `D:\Temp\sy-trial-6` in the app. Edit a few files in it with any editor: change lines in two code files, add a new file, delete one, and change one Markdown file. Delete the folder when you are done.

## 1. Fixes from your step 5 trial

- [ ] **1.1** The count of uncommitted changes on the uncommitted row matches the files in the lists, also after you stage and unstage.
- [ ] **1.2** Open a long diff, then turn on more context or Whole file. The scrollbar marks sit on the changed lines in every mode.
- [ ] **1.3** The row of hidden lines and its buttons (Show more above, Show more below, Show all) fit their row in both layouts and at 125 % zoom.
- [ ] **1.4** Tab to a Show all button and press Enter. The focus stays where the lines opened, Tab moves forward, and the arrow and Page keys keep scrolling the diff.

## 2. Staging files

- [ ] **2.1** Hover a file in the unstaged group: a Stage button replaces the counts. Click it. The file moves to the staged group; nothing asks **(choice 1)**.
- [ ] **2.2** Unstage it from the staged group in the same way.
- [ ] **2.3** Stage all and Unstage all on the group headers work. Try it once with many changed files (for example, touch 1,000 files with a script): it finishes and shows no error.
- [ ] **2.4** Choose several files with Ctrl+click and Shift+click, or with Ctrl+Space and Shift+arrows, and stage them together **(choice 13)**. The choice stays within one group.
- [ ] **2.5** By keyboard: select a file, press Shift+F10 for the context menu, and stage it; or press Ctrl+P and type "stage" **(choice 17)**. There is no single-key shortcut.
- [ ] **2.6** In All files, only changed files offer staging; unchanged files offer nothing **(choice 9)**.
- [ ] **2.7** A conflicted file offers no staging action until steps 10 and 11 **(choice 8)**.

## 3. Discarding

- [ ] **3.1** Discard a changed file. A question names the file and says the change will be lost. The raccoon stands beside the question, and only the lantern stays on the rail **(choice 1)**.
- [ ] **3.2** In the question, Tab and Shift+Tab stay inside, Escape cancels, and the focus starts on Cancel.
- [ ] **3.3** Discard the new, untracked file. It is deleted permanently, not moved to the recycle bin **(choice 1)**. Say whether you want the recycle bin.
- [ ] **3.4** Change a file in your editor after opening its diff, then discard lines from the diff. The app refuses, because the diff is out of date, and asks you to look again.

## 4. Hunks and lines

- [ ] **4.1** Open a changed code file. Each hunk has Stage hunk and Discard hunk buttons, in the unified and the side-by-side layout.
- [ ] **4.2** Click a changed line's number to choose it. Shift+click extends, Ctrl+click toggles one line. A bar above the diff offers Stage lines and Discard lines **(choice 3)**.
- [ ] **4.3** By keyboard: the arrow keys move between changed lines while lines can be chosen, Space chooses, Escape clears the choice before it closes the diff **(choice 14)**. Page keys and the mouse wheel still scroll.
- [ ] **4.4** Stage some lines and check the staged group: only those lines are staged.
- [ ] **4.5** Line choice is offered only in the source view. Untracked files, rendered Markdown and diffs with whitespace ignored offer whole-file actions only **(choice 2)**.
- [ ] **4.6** A renamed file and part of an added or deleted file cannot be chosen by line; whole-file actions remain **(choice 11)**.
- [ ] **4.7** In a file without a final newline, the last line shows a small mark in the gutter. A line choice at the end must include the last change, or it is refused with a reason **(choice 12)**.
- [ ] **4.8** If git refuses a file action, its message shows under the file list, named by group. A refused line choice shows in the bar above the diff **(choice 16)**.

## 5. Committing

- [ ] **5.1** The commit box is at the bottom of the details panel: a summary, a description, and "Commit N files" **(choice 4, 15)**. Ctrl+Enter commits.
- [ ] **5.2** After the commit, the graph shows it at the top and the focus returns to the summary.
- [ ] **5.3** Type a message with a line such as `#123`: the line is kept in the commit **(choice 10)**.
- [ ] **5.4** Type a draft, switch to another tab and back: the draft is still there. Restart the app: the draft is gone **(choice 5)**.
- [ ] **5.5** Tick Amend: the last message fills the box. Commit: the last commit is replaced.
- [ ] **5.6** Amend a commit that is already on a remote branch (the sandbox's `main` is on `origin`). The question comes when you press Commit, not when you tick Amend **(choice 6, 15)**.
- [ ] **5.7** Hooks and signing run as git is configured for the sandbox. There is no "skip hooks" option **(choice 7)**.
- [ ] **5.8** During a merge or a rebase in the sandbox, committing is unavailable with a reason **(choice 6)**.

## 6. Two worktrees and outside changes

- [ ] **6.1** Add a worktree to the sandbox (`git -C D:\Temp\sy-trial-6 worktree add ..\sy-trial-6-wt`) and open it as a second tab. Stage in one tab: the other tab stays correct and is not blocked.
- [ ] **6.2** Stage a file from the command line while the app is open. The app shows it within a moment, without a notice about your own writes.

## 7. Questions elsewhere

- [ ] **7.1** Close a tab with Ctrl+W. The question keeps its focus on the close button for now **(choice 18)**.

## 8. Your overall impression

- [ ] **8.1** Is staging and committing pleasant enough that you would not open another git client for it? A free note is welcome.
