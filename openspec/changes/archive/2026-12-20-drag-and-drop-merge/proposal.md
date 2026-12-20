# Proposal

## Why

Switchyard can now create, check out, pull and push branches, but bringing one branch into another still needs a terminal. This change is step 10 of the [version 1 roadmap](../../../docs/roadmaps/v1.md): drag a branch onto another to fast-forward, merge or rebase, and get through conflicts with a list of conflicted files, an editor, continue and abort. On 2026-12-20 the user asked for it to follow step 8 that night, before step 9, with the PM approving the plan in their place ("Night of 2026-12-20" in the roadmap). It also brings what step 8 left for it: Pull that merges or rebases when the branch has diverged.

## What Changes

- **Drag and drop.** Drag a local or remote branch from the sidebar or from a label in the graph onto a local branch. Dropping never runs anything: it opens a menu that names both branches and the direction, such as "Merge `feature` into `main`", "Rebase `feature` onto `main`", and "Fast-forward `main` to `feature`" when that is possible. When the branch that changes is not checked out, the menu says it will be checked out first. Escape cancels a drag.
- **Fast-forward, merge and rebase.** Fast-forward moves the target branch. Merge always makes a merge commit with git's default message. Rebase replays the dragged branch onto the target and asks first when that rewrites commits a remote branch already has.
- **Pull when diverged.** When Pull finds a diverged branch, it offers Pull and merge, and Pull and rebase.
- **Conflicts.** When a merge, rebase or pull stops on conflicts, a bar above the graph says what is in progress, how many files are conflicted, and offers Continue and Abort. Each conflicted file can be opened in the system's editor for its type and marked as resolved. The same bar appears when a merge or rebase was started outside the app.
- **Keyboard.** Every drop action is also in the branch's context menu and the command panel.
- **Worktrees.** A branch that would need to be checked out but is checked out in another worktree is refused with a message that names that worktree, and offers to open it in a tab.
- **Mascot.** The switch lever after a merge, the conflict pose while conflicts remain, and the signal turning green when the last one is resolved.

## Non-goals

- The in-app conflict view with ours, theirs, both and editing the result (step 11). In this step the user edits conflicted files in their own editor.
- Interactive rebase, squash, cherry-pick, revert and reset.
- Creating and removing worktrees (step 9).
- Choosing an editor in the app. The system's default application for the file type opens it.
- The raccoon following a dragged branch with its eyes (marked low priority in the mascot research).

## Capabilities

### New Capabilities

- `branch-integration`: drag and drop of branches, the drop menu, fast-forward, merge, rebase, and pull with merge or rebase.
- `merge-progress`: the bar for a merge or rebase in progress, conflicted files, opening them in an editor, marking them resolved, continue and abort.

### Modified Capabilities

- `changed-files`: conflicted entries offer Open in editor and Mark resolved instead of nothing.
- `context-menus`: branches get the integration actions.
- `mascot`: the merge, conflict and green-signal moments.

## Impact

- Core: merge, rebase and fast-forward commands, reading the state of a merge or rebase in progress, continue and abort, and the check for rewriting pushed commits. All through the write queue.
- Server: write endpoints, and opening a file with the system's default application through a small platform adapter in the window host (Windows and macOS).
- Interface: dragging branches in the sidebar and the graph, the drop menu, the progress bar for a merge or rebase, the conflicted entries' actions, menus, commands, and the mascot.
- Tests use temporary repositories with real conflicts. No network and no new dependency.
