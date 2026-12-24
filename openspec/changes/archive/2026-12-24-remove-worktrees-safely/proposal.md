# Proposal

## Why

Agents leave many worktrees behind, and removing one by hand can lose data: git deletes the files behind a folder link, deletes ignored files such as `.env` without a word, drops commits that are on no branch, and stops halfway when a file is in use. This is step 9a of the [roadmap](../../../docs/roadmaps/v1.md).

## What Changes

- Remove worktree in the menus of a worktree in the sidebar, of its tab, and in the command panel.
- One question that says what will be lost, and what stays.
- Nothing is removed while a program uses the folder. The app names the program where the system tells it.
- Links in the folder are taken away; what they point at stays.
- The branch can be deleted too, when it is merged.
- Marks on worktrees that look finished, and one cleanup for them.

## Non-goals

- Creating worktrees (step 9c) and a badge for agents (step 9b)
- Removing the main worktree, or one that is locked in git
- Removing a worktree with submodules or another repository inside
- Moving files to the recycle bin, and undo
- Removing by itself, without a question

## Capabilities

### New Capabilities

- `worktree-removal`: remove worktrees without losing work, and clean up finished ones

### Modified Capabilities

- `repository-sidebar`: marks on worktrees that look finished

## Impact

- Server: a read of what a removal would lose, the removal, a check for files in use with one adapter for each system
- Interface: menus, one question, marks, the cleanup window
- No new dependency
