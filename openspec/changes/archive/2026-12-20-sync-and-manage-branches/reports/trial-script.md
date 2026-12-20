# Trial script: step 8, sync and branches

This script is for your trial of step 8 on Windows. Tick each box that behaves as described. For anything else, write a short note under the item or tell the PM in chat. Your feedback goes into the ledger before the merge.

Items marked **(choice N)** were decided by the PM in your place during the night (the list is in `findings.md`). Say whether you keep each one.

## Before you start

- **Start the app** from the main checkout with its own preferences folder:

  ```
  artifacts\switchyard-0.1.0-f8f7878-win-x64\switchyard.exe --data-dir artifacts\trial-step8
  ```
- **Use a sandbox, not your real repositories.** This step writes to repositories and to remotes. Make a local remote and two clones of it, one for you and one playing "someone else":

  ```
  git clone --bare D:\Code\ZeusApps.Git D:\Temp\sy8-remote.git
  git clone D:\Temp\sy8-remote.git D:\Temp\sy8-me
  git clone D:\Temp\sy8-remote.git D:\Temp\sy8-other
  ```

  Open `D:\Temp\sy8-me` in the app. Use a terminal in `D:\Temp\sy8-other` to play the other person. Delete the three folders when you are done.
- **Sign-in to a real remote** (Git Credential Manager's window) is not tried by any test so far. If you want to try it, fetch once in a clone of one of your own GitHub repositories; fetch changes nothing of yours.

## 0. Fixed after your first look (since package `7d83c0e`)

- [ ] **0.1** Check out an older branch and change a file. Uncommitted changes stays at the top, the commits above your branch move one lane right, and the dotted line runs straight into your commit. A branch running alongside steps back at your commit's row.
- [ ] **0.2** Click in the graph: no border. Press Tab into it: a thin line inside the graph, not cut off at the top. The same in the file list and the changes view.
- [ ] **0.3** The toolbar and the Filter section have the same height, with one bottom line.

## 0b. Fixed after your second look (package `f8f7878`)

In `D:\Temp\sy8-me`, make the case from your story: `git switch -c feature/x`, commit something, then `git branch -u origin/develop` (create `develop` on the remote first from `sy8-other` if it is missing).

- [ ] **0b.1** `feature/x` shows a warning with `origin/develop` in the sidebar, and a warning sign on its graph label. The tooltip says it tracks a branch of another name.
- [ ] **0b.2** Push asks "Push to a branch of another name?". "Push to new origin/feature/x" is green and on the right, "Push to origin/develop" red beside it, and Enter right away does nothing. Choose the green one: `origin/feature/x` appears, the warning goes away, `origin/develop` stays where it was.
- [ ] **0b.3** Create a branch: the prompt offers the groups your sandbox uses (`feature/`, `bugfix/` if you make one). Clicking a group puts it at the start; Tab completes it while you type.
- [ ] **0b.4** Double-click a commit's dot that has a branch: it checks out, the status bar says "Checked out NAME" and the label lights up briefly. The same note appears for checkouts from the sidebar, the menu and the command panel.
- [ ] **0b.5** Drop a stash: the question reads "Drop this stash?", shows your message without git's codes, lists the files and says they will be lost.

## 1. The toolbar

- [ ] **1.1** Above the graph there is a toolbar: Fetch, Pull, Push, Branch, Stash (with a small menu) and Pop **(choice 3)**. Hover each: the hint says what it does, or why it cannot run now.
- [ ] **1.2** Make a commit in the app. Push shows 1. In the other clone, commit and push; then Fetch in the app: Pull shows 1.
- [ ] **1.3** Make the window narrow, start a push and look at the status bar: nothing is pushed past the right edge of the window.

## 2. Branches

- [ ] **2.1** Branch in the toolbar: type a name with a mistake such as `a..b`; the prompt says why and Create cannot be chosen. Type `feature/try` and press Enter at once: the branch is created and checked out **(choice 4)**, and the sidebar shows it inside a `feature` folder.
- [ ] **2.2** Right-click an older commit, Create branch here, turn off the check out: the branch appears at that commit and the checked-out branch stays.
- [ ] **2.3** Double-click a branch in the sidebar, and once a branch label in the graph: it is checked out **(choice 5)**. A single click still only selects its commit.
- [ ] **2.4** Change a file that differs between two branches and check out the other one: git's message names the file, and nothing changes.
- [ ] **2.5** Double-click a remote branch that has no local branch: a local branch that tracks it is created and checked out.
- [ ] **2.6** Rename a branch from its menu, also changing only upper and lower case.
- [ ] **2.7** Delete a branch whose commits are on `main`: no question **(choice 9)**. Delete one with its own commits: the question names the commits; Cancel keeps it.
- [ ] **2.8** Delete a remote branch on the remote from its menu: the question says others lose it too.

## 3. Tags

- [ ] **3.1** Right-click a commit, Create tag here, without a message and once with one. Both labels show in the graph.
- [ ] **3.2** Push a tag from its menu, then delete it from its menu: the question says the remote keeps it **(choice 10: deleting a tag on a remote is left out)**.

## 4. Stashes

- [ ] **4.1** Change a file and add a new file, then Stash: both are gone from the working tree, including the new file **(choice 6)**. The raccoon lifts a crate onto his shelf.
- [ ] **4.2** Pop: both are back and the stash is gone. A file you had staged before stashing comes back unstaged **(choice 6)**; say whether that bothers you.
- [ ] **4.3** Stash with a message from the Stash menu, then Apply and Drop from the stash's menu in the sidebar. Drop asks first and names the files.

## 5. Fetch, pull and push

- [ ] **5.1** Fetch fetches every remote and removes remote branches that were deleted there **(choice 2)**. There is no automatic fetch in the background **(choice 2)**; say if you want one.
- [ ] **5.2** In the other clone, commit and push. In the app, Pull: your branch moves forward and the files update.
- [ ] **5.3** Now commit in both clones, push from the other, and Pull in the app: it says the branch has diverged and changes nothing **(choice 1: merge or rebase on pull comes with step 10)**.
- [ ] **5.4** Push a new branch: it gets its upstream on the remote without a question **(choice 7)**.
- [ ] **5.5** While a push runs, the status bar shows its progress with Cancel, and the raccoon waves a green flag. Stage a file during the push: it waits and says so **(choice 8)**.

## 6. Rejected push and force push

- [ ] **6.1** With the diverged branch from 5.3, Push: a notice shows git's message with Pull, Force push and Dismiss, and the raccoon holds a red signal.
- [ ] **6.2** Force push: the app fetches, then asks, listing the commits the remote will lose, with the raccoon covering his eyes. Cancel: the notice stays.
- [ ] **6.3** Force push again and confirm: the remote now has your commit, and nothing plays afterwards.
- [ ] **6.4** Read the force-push question once more: is it clear what will be lost?

## 7. Your overall impression

- [ ] **7.1** Could you now do a normal day's sync and branch work without a terminal? A free note is welcome.
