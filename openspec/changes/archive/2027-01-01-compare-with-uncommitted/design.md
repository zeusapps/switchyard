# Design

## Context

A target of changes is a commit, a stash, the unstaged or the staged changes, or two commits (`ChangeTarget`). `ChangePlan` turns it into one `git diff` for each pair of sides; the unstaged changes read a copy of the index and add the untracked files. In the interface a comparison is a selection and a second row by its index in the graph (`with-graph.ts`, `app.store.ts`), and the row of the uncommitted changes has no index.

## Goals / Non-Goals

**Goals:** the readers of today, with one more kind of target.

**Non-Goals:** a write from this view; a second reader of the working tree.

## Decisions

1. **One more kind of target:** a base commit against the working tree, with the switch for the split. It is read by `git diff <base>` with the copy of the index and without optional locks, and untracked files join it as they join the unstaged changes. For the split the base is the merge base of the commit and `HEAD`.
2. **The commit is always the base.** The working tree is newer by nature, and git has no plain form for the other direction here. "Swap" is unavailable.
3. **Each path once.** A path that the commit has and that is untracked now would come from both readers. It is listed once, as untracked. PM's choice, for a rare case.
4. **The second side in the interface** becomes a commit or the uncommitted changes. The details panel names it "Uncommitted changes". When the working tree becomes clean its row goes and the comparison stays (PM's choice): a commit in a terminal must not take the view away.
5. **Refresh.** The comparison is read again by the same signal as the uncommitted changes.

## Risks / Trade-offs

- [A comparison with an old commit in a large repository is read again at each change of a file] -> one read at a time, as for the uncommitted changes; the developer measures it on a repository that a test made.
- [Files with a stale time in the index] -> the copy of the index, as for the unstaged changes.

## Open Questions

None.
