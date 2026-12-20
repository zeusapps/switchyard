# Tasks

Every test uses temporary repositories, with local bare repositories as remotes and git isolated from the user's configuration (`GIT_CONFIG_GLOBAL`, `GIT_CONFIG_NOSYSTEM`, no credential helper). No test or check reaches a network remote or the project's own `origin`.

## 1. Branches, tags and stashes in Core and Server

- [x] 1.1 Add name checks and the hash guard (decision 3): the `ref-name` endpoint, and the server's re-check of names and hashes inside the queue. Test with real git: valid and invalid branch and tag names (`a..b`, `-x`, `HEAD`, trailing `.lock`, spaces, non-ASCII), an existing name, and a hash that moved since it was read.
- [x] 1.2 Add create, check out, check out remote, rename and delete for branches, with their endpoints and the `branches/lost` read (decisions 1 to 3). Test: create at HEAD and at an older commit, with and without check out; check out with carried changes, with changes in the way (nothing changes), and of a branch checked out in another worktree; a remote branch with and without a local tracking branch, and a local branch of that name that tracks something else; rename keeps the upstream; delete of a merged branch, of an unmerged one (count, subjects, `-D` only with the matching hash), and of the checked-out branch refused; a repository without commits; a failing `post-checkout` hook; git's message when `index.lock` exists.
- [x] 1.3 Add create and delete for tags, lightweight and annotated, the message on standard input (quotes, a leading dash, non-ASCII, several paragraphs).
- [x] 1.4 Add stash, stash with a message, pop, apply and drop by index with the hash guard. Test: modified, staged and untracked files (ignored files stay), a clean working tree refused, pop and apply of an older stash, a conflict on pop that keeps the stash, and a stash made in between that makes the guard refuse.
- [x] 1.5 Make every write of this group take the write queue and refresh with `ownWrite`, and test that the sidebar data, the graph and the status after each write are current when the request returns.

## 2. Network work in Core and Server

- [x] 2.1 Add the streaming mode of `ProcessRunner`, the progress parser and the cancel of a whole process tree (decision 4). Unit test the parser on recorded progress output of fetch and push (Counting, Compressing, Receiving, Resolving, Writing; `\r` updates; lines without a percentage).
- [x] 2.2 Add `SyncManager`, its endpoints and hub messages (decision 1), holding the write queue for the whole operation. Test: 202 with an operation ID, a second operation refused, a quick write that waits and then runs, cancel by request, cancel when the tab closes, and the outcome after the tab's own check.
- [x] 2.3 Add fetch, pull and push with their outcomes (decision 2) against local bare remotes. Test: fetch of two remotes with prune and upstream gone; pull fast-forward, up to date, diverged (nothing changes), no upstream, changes in the way, and `pull.rebase=true` in the repository's configuration that still only fast-forwards; push, first push with `--set-upstream`, push with two remotes and the chosen remote, a failing `pre-push` hook, a rejected push with the last fetched hash, force push with the lease, and a force push refused because the remote moved after the last fetch.
- [x] 2.4 Add push of a tag and delete on a remote. Test: a tag that differs on the remote is refused and nothing is forced; delete on the remote keeps the local branch.
- [x] 2.5 Add the credential rules and URL redaction (decision 5). Test: an unreachable remote on `127.0.0.1` with a closed port fails with git's message and does not hang; a remote URL with `user:token@` never shows the user info in the outcome or the log file; no terminal prompt waits; the environment passes no askpass or SSH command override. Test cancel with a slow local remote (`remote.<name>.uploadpack` set to a script that waits, and a `pre-push` hook that waits), and that a fetch after a cancel works.

## 3. Interface for branches, tags and stashes

- [x] 3.1 Add the `prompt` overlay (decision 6) with name validation against the `ref-name` endpoint, the check box and the remote choice. Unit test its validation states; browser test focus, Enter, Escape and the disabled confirm.
- [x] 3.2 Add the toolbar with its disabled states and hints, and the store methods and failure messages for the writes of group 1. Browser test the toolbar's scenarios, by mouse and keyboard.
- [x] 3.3 Add the menu entries of the context-menus delta, double-click to check out in the sidebar and on graph labels, and the actions in the command panel. Browser test the scenarios of branch management, tag management and stashing, including the delete and drop questions and the changed-list refusals, with disposable repositories.

## 4. Interface for sync and the mascot

- [x] 4.1 Add `withSync` and `SyncService`, Fetch, Pull and Push in the toolbar, menus and command panel, the remote choice on a first push with several remotes, progress and Cancel in the status bar, "Waiting for push…" on a waiting write, and the outcomes. Browser test the remote sync scenarios against local bare remotes, with a slow remote for progress and cancel.
- [x] 4.2 Add the rejected push notice with Pull, Force push and Dismiss, and the force-push question with the commits the remote loses. Browser test rejected, force push and the refused lease.
- [x] 4.3 Add the mascot poses and the crate reaction (decision 7) with their priorities, calm mode, reduced motion and the inactive window. Unit test the pose choice; browser test the mascot scenarios.

## 5. Acceptance

- [x] 5.1 Run the release build, format verification, the .NET and interface suites and the full browser suite on Windows, and the new browser specs in WebKit for Windows. Map every scenario to evidence. Take screenshots of the toolbar, the prompt, the progress, the rejected notice, the force-push question and the new mascot poses in both themes, and look at them.
- [x] 5.2 Update `docs/architecture.md` with the quick writes, the sync manager, progress, cancel, credentials and redaction, and add the Mac items of this step to `docs/roadmaps/macos-checklist.md` (keychain sign-in, SSH agent, Cmd shortcuts, the toolbar). Add the SSH agent note to the README. Verify against the code.
- [x] 5.3 Prepare the trial package and a trial script that also lists the choices the PM made in the user's place.
- [ ] 5.4 After the user's trial and approval, merge into the local `main` without a push. Update step 8 in `docs/roadmaps/v1.md` with the result and the remaining limitations, and verify its links.
