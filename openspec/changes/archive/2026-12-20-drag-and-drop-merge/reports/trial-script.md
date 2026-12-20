# Trial script: step 10, drag and drop merge

This script is for your trial of step 10 on Windows. Tick each box that behaves as described. For anything else, write a short note under the item or tell the PM in chat. Your feedback goes into the ledger before the merge.

Items marked **(choice N)** were decided by the PM in your place during the night (the list is in `findings.md`). Say whether you keep each one.

Step 10 is built on top of the finished step 8 that you accepted, with all its trial fixes (package `7406395`). The earlier step 10 package `0c2c71d` lacks them; do not use it.

## Before you start

- **Start the app** from the main checkout with its own preferences folder:

  ```
  artifacts\switchyard-0.1.0-7406395-win-x64\switchyard.exe --data-dir artifacts\trial-step10
  ```
- **Use a sandbox, not your real repositories.** This step merges, rebases and writes files. In PowerShell, make a local remote and two clones of it, one for you and one playing "someone else":

  ```
  git clone --bare D:\Code\ZeusApps.Git D:\Temp\sy10-remote.git
  git clone D:\Temp\sy10-remote.git D:\Temp\sy10-me
  git clone D:\Temp\sy10-remote.git D:\Temp\sy10-other
  ```
- **Make branches that conflict.** In PowerShell:

  ```
  cd D:\Temp\sy10-me
  git switch -c trial-base
  Set-Content trial.txt "first line"
  git add trial.txt; git commit -m "Add the trial file"
  git switch -c trial-a
  Set-Content trial.txt "changed on a"
  git commit -am "Change on a"
  git switch -c trial-b trial-base
  Set-Content trial.txt "changed on b"
  git commit -am "Change on b"
  git switch trial-base
  ```

  Open `D:\Temp\sy10-me` in the app. Delete the three folders, and `D:\Temp\sy10-wt` if you make it in part 7, when you are done.

## 1. Dragging a branch

- [ ] **1.1** Press on `trial-a` in the sidebar and move the mouse a little. The drag starts only after a few pixels; a small label with the branch name follows the pointer.
- [ ] **1.2** While dragging, the local branches that accept a drop are marked, and the one under the pointer is highlighted. Remote branches can be dragged but do not accept a drop **(choice 3)**.
- [ ] **1.3** Press Escape during a drag, or drop on empty space: nothing happens.
- [ ] **1.4** A plain click, a double-click and a right-click on a branch behave as before.
- [ ] **1.5** Drag a label in the graph onto a branch in the sidebar, and the other way round: both work.

## 2. Fast-forward

- [ ] **2.1** Drag `trial-a` onto `trial-base`. The menu offers "Fast-forward trial-base to trial-a" as its own entry, next to "Merge trial-a into trial-base" **(choice 1)**.
- [ ] **2.2** Choose Fast-forward. `trial-base` moves to `trial-a`'s commit; no merge commit appears. The mascot pulls the lever once.
- [ ] **2.3** Put it back for the next parts: in PowerShell, `git switch trial-base; git reset --hard HEAD~1` in `D:\Temp\sy10-me`.

## 3. A merge with a conflict

- [ ] **3.1** Drag `trial-b` onto `trial-a`. The entry reads "Merge trial-b into trial-a (trial-a will be checked out first)" **(choice 2)**. Choose it.
- [ ] **3.2** A bar above the graph reads "Merging trial-b into trial-a · 1 conflicted file". Continue is disabled; Abort is there. The mascot holds a red signal with a question mark.
- [ ] **3.3** In the changed files, `trial.txt` is under Conflicted, with Open in editor and Mark resolved and no stage or discard. The commit box below says "Finish the merge with Continue in the bar at the top." **(choice 13)**
- [ ] **3.4** Click Open in editor. `trial.txt` opens in your default program for `.txt` files **(choice 5)**. Only a file that is in conflict right now can be opened this way **(choice 10)**.
- [ ] **3.5** Without editing the file, click Mark resolved. The app asks, because conflict markers remain, and offers "Mark resolved anyway" **(choice 6)**. Cancel.
- [ ] **3.6** Edit `trial.txt` to one line of your choice, save it, then click Mark resolved. The conflicted count drops to 0, the mascot shows a green signal once, and Continue is enabled.
- [ ] **3.7** Click Continue. A merge commit with git's prepared message appears; the bar goes away.

## 4. Aborting

- [ ] **4.1** Put it back: `git switch trial-a; git reset --hard HEAD~1`. Drag `trial-b` onto `trial-a` again and merge.
- [ ] **4.2** Click Abort. The app asks first and says resolutions are lost. Confirm: the bar goes away and `trial-a` is as before. The mascot plays nothing.

## 5. Rebase of commits that are already pushed

- [ ] **5.1** Push `trial-b`: `git push -u origin trial-b` in `D:\Temp\sy10-me` (the remote is the sandbox folder).
- [ ] **5.2** Drag `trial-b` onto `trial-a` and choose "Rebase trial-b onto trial-a (trial-b will be checked out first)". The app asks first: it counts the commits already on the remote and says a force push will be needed **(choice 7)**. Choose Rebase.
- [ ] **5.3** The rebase stops on the conflict. The bar reads "Rebasing trial-b onto trial-a · commit 1 of 1" and the conflicted count. Resolve as in 3.6 and Continue, or Abort; both work.

## 6. Keyboard and menus

- [ ] **6.1** Right-click a branch other than the checked-out one: the menu has Merge, Rebase and, when possible, Fast-forward, all against the checked-out branch **(choice 4)**. Shift+F10 opens the same menu.
- [ ] **6.2** Ctrl+P: the command panel lists the same actions for the branches.

## 7. A branch checked out in another worktree

- [ ] **7.1** `git worktree add D:\Temp\sy10-wt trial-a` in `D:\Temp\sy10-me`. Drag `trial-b` onto `trial-a`: the entries are disabled and name the worktree, and "Open worktree" is offered.
- [ ] **7.2** Remove it afterwards: `git worktree remove D:\Temp\sy10-wt`.

## 8. Pull when your branch and the remote both moved

- [ ] **8.1** In `D:\Temp\sy10-other`: `git switch main`, change any file, commit and `git push`. In the app, on `main`, make one commit of your own, then Fetch. The notice offers Pull and merge, and Pull and rebase **(choice 8)**.
- [ ] **8.2** Try one of them. Without a conflict it finishes; with one, the bar appears as in part 3.
- [ ] **8.3** In a fresh case where you have no commits of your own on `main`, Pull and merge just moves `main` forward, with no merge commit **(choice 11)**.

## 9. A merge started in a terminal

- [ ] **9.1** In PowerShell: `git switch trial-a; git merge trial-b`. Without refreshing, the app shows the bar and the conflicted file. Abort it from the app.

## 10. A narrow details panel

- [ ] **10.1** Start a conflict as in part 3 and drag the details panel's edge to make it as narrow as it goes. The conflicted file's buttons become small icons with tooltips; the file name stays visible and clicking it shows the changes **(choice 12)**.
- [ ] **10.2** Known and left for later: at the narrowest width the commit box's Draft button is cut off on its left. It has been there since step 8 and is recorded as a follow-up.

## 11. The mascot when you want calm

- [ ] **11.1** Turn on the calm mascot setting, or the system's reduced motion, and merge again: the poses stay still, and the lever is not shown.

## What was not tried

- Nothing has run on a Mac: dragging with a trackpad, `open` of a conflicted file, the Mac list of refused file types and the Mac menus are on the macOS checklist.
- The refusal of runnable file types (for example a conflicted `.cmd` or `.ps1`) is covered by tests; you do not need to try it.
- A `git am` started in a terminal is not shown or refused by the app; finish it there.

Left out on purpose **(choice 9)**: the raccoon following the dragged branch with his eyes, and a setting for which editor opens.
