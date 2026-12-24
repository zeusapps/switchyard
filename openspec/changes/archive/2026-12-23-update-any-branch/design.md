# Design

## Context

`SyncRunner` plans and runs pull and push for `HEAD` and `@{upstream}`. Network work and quick writes of all worktrees of a repository share one queue. The sidebar data has each branch's upstream, counts and hash, and each worktree's branch. A fast-forward by drag runs `git merge --ff-only` after a checkout.

Probed on 2026-12-23 on Windows with git 2.51, in throwaway repositories, `git fetch . refs/remotes/origin/x:refs/heads/x`:

- moves a branch that is only behind, with a reflog entry, and changes no file here;
- refuses a branch that has diverged;
- refuses a branch that is checked out, or is being rebased, in any worktree.

`git update-ref` moves a branch that another worktree has checked out without a word, and that worktree then shows changes that nobody made.

## Goals / Non-Goals

**Goals:** a branch moves only forward, only by git's own checks, and never under a worktree; one set of rules for the checked-out branch and the others.

**Non-Goals:** a temporary worktree for merges; a new way to show progress.

## Decisions

1. **Git's local fetch moves the branch.** After the network fetch, the branch is moved with `git fetch .` from its remote-tracking branch, with full ref names and without tags, prune or `FETCH_HEAD`. Git checks the fast-forward, the worktrees and the old value under its own lock, so a commit that an agent makes meanwhile is kept. Alternative: `update-ref` with our own checks. Rejected: it can move a checked-out branch when a check misses a case.
2. **A branch is named in the request.** Pull, push, the check before a force push and the force push take an optional branch; without one they mean the checked-out branch, as today. The branch's hash and upstream go with it, and a difference is refused with "look again", as for push today.
3. **Branch in another worktree.** Pull runs `git merge --ff-only` inside that worktree. Git keeps uncommitted changes, and refuses when they are in the way. The menu names the worktree. The app first checks that the folder has its `.git` file, as step 9 does, so git cannot use a repository above it. During a merge or rebase there, Pull is refused.
4. **Update all branches.** One network operation: it fetches all remotes once with prune, then takes the branches in turn. The checked-out branch is included and is moved as Pull moves it. Left out are: a branch that has diverged; one that is checked out in another worktree, because an agent may work there; one whose upstream has another name, because its commits belong elsewhere; one whose upstream is gone. Only branches that are behind and were left out are named, with the reason. One failure does not stop the others.
5. **After the work.** A branch that moved is named in the status bar. A diverged branch leaves the notice above the graph; for a branch that is not checked out it offers Check out, after which Pull and merge or Pull and rebase work as today.
6. **Fast-forward by drag.** A target that is not checked out is moved as in decision 1, from the dragged branch. The menu entry no longer speaks of a checkout. Merge and rebase keep their checkout. A target in another worktree is still only offered to be opened.
7. **Check out and pull.** The interface runs the checkout and then the pull. When the checkout fails, nothing is pulled.
8. **The behind count is a button** inside the row. Its click neither selects the row nor, on a double click, checks the branch out. The keyboard route is the branch's menu.

## Risks / Trade-offs

- [Pull in a worktree changes files while an agent works there] → only on an explicit Pull of that branch, and the menu names the worktree; Update all leaves it out.
- [A click on the count by mistake] → it can only move the branch forward to commits that the remote already has.
- [Many branches] → each moves with one short local command; a fetch is done once.
- [Git older than 2.51 may word a refusal differently] → the app decides by its own reads before the command and shows git's text only for what it did not expect.
