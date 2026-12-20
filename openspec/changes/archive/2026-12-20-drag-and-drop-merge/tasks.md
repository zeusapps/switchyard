# Tasks

Every test uses temporary repositories with real merges and conflicts, local bare remotes for pull, and git isolated from the user's configuration. No test reaches a network remote or the project's own `origin`. No test opens a real editor window: the open-in-editor adapter is replaced by a recording fake, except in one Windows check of the real adapter on a plain text file.

## 1. Core and Server

- [x] 1.1 Add the options read (decision 2). Test: fast-forward possible and not, already contained, the branch to check out for each action, a target checked out in another worktree, a remote source, and the count of pushed commits for rebase.
- [x] 1.2 Add fast-forward, merge and rebase with the hash guard (decision 3). Test: each with and without the check out, merge when a fast-forward was possible makes a merge commit, changes in the way refuse with nothing changed, a moved hash refuses, a conflict answers `conflicts`, `merge.autoStash` and `rebase.autoStash` set in the repository still stash nothing, and a failing `pre-merge-commit` hook.
- [x] 1.3 Add the operation state read and its change part (decision 4), including a merge and a rebase started outside the app. Test: merge, rebase at commit 2 of 3, rebase-apply, none, and the watcher's notice for each.
- [x] 1.4 Add continue, abort and mark resolved with the marker check (decisions 3 and 5). Test: continue a merge with git's message and no editor, continue a rebase through two conflicts, continue refused while files are conflicted, abort of each, mark resolved with and without markers, a binary conflicted file.
- [x] 1.5 Add the network kinds `pullMerge` and `pullRebase` and the `conflicts` outcome. Test: both, with and without conflicts, and `pull.rebase` set the other way.
- [x] 1.6 Add the open-in-editor adapter and endpoint (decision 6) for Windows and macOS. Test the refusals: outside the working tree, a link, each denied type on each system's list, and the recorded call for an allowed file.

## 2. Interface

- [x] 2.1 Add dragging branches in the sidebar and on graph labels with the drop menu (decisions 1, 2 and 7). Browser test the scenarios of Drag a branch onto a branch and The drop menu, including Escape, a click that still selects, a double-click that still checks out, the worktree entry and edge scrolling in a long list.
- [x] 2.2 Add the integration actions to the branch menus and the command panel, the rebase question, and Pull and merge, Pull and rebase in step 8's diverged notice. Browser test the scenarios of Fast-forward, merge and rebase, Pull with merge or rebase, and Integration from the keyboard.
- [x] 2.3 Add the progress bar, Continue and Abort, and the conflicted entries' actions. Browser test the merge progress scenarios, including a rebase started outside the app.
- [x] 2.4 Add the mascot's merge, conflict and green signal (decision 8). Unit test the pose choice; browser test the mascot scenarios.

## 3. Acceptance

- [x] 3.1 Run the release build, format verification, the .NET and interface suites and the full browser suite on Windows, and this step's browser specs in WebKit for Windows. Map every scenario to evidence. Take screenshots of a drag in progress, the drop menu, the rebase question, the progress bar with conflicts and the mascot poses in both themes, and look at them. Try the real open-in-editor adapter once on Windows.
- [x] 3.2 Update `docs/architecture.md` and add the Mac items of this step to `docs/roadmaps/macos-checklist.md` (dragging with a trackpad, `open` of a conflicted file, Ctrl+click menus). Verify against the code.
- [x] 3.3 Prepare the trial package and a trial script that lists the choices the PM made in the user's place.
- [x] 3.4 After the user's trial and approval, merge into the local `main` without a push, after step 8. Update step 10 in `docs/roadmaps/v1.md` with the result and the remaining limitations, and verify its links.
