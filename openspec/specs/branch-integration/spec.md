# branch-integration Specification

## Purpose

Lets the user bring one branch into another by dragging it, or from a menu: fast-forward, merge or rebase, always after a menu that names both branches and the direction.

## Requirements

### Requirement: Drag a branch onto a branch
The user SHALL be able to drag a local or remote branch, from the sidebar or from its label in the graph, onto a local branch in the sidebar or its label in the graph. While dragging, the branches that accept the drop SHALL be marked, and the one under the pointer SHALL be highlighted. Escape, or a drop anywhere else, SHALL cancel the drag without any change. A drag SHALL start only after the pointer has moved a few pixels, so a click, a double-click and a right-click keep working as before.

#### Scenario: Drag and cancel
- **WHEN** the user drags `feature` over `main` and presses Escape
- **THEN** the drag ends and nothing changes

#### Scenario: Drop on itself
- **WHEN** the user drops a branch on itself or on a remote branch
- **THEN** nothing is offered and nothing changes

#### Scenario: Click still selects
- **WHEN** the user clicks a branch without moving the pointer
- **THEN** its commit is selected, as before

### Requirement: The drop menu
Dropping SHALL NEVER run anything by itself. It SHALL open a menu at the drop point that names both branches and the direction:

- "Fast-forward `<target>` to `<dragged>`", only when the target has no commit that the dragged branch lacks;
- "Merge `<dragged>` into `<target>`";
- "Rebase `<dragged>` onto `<target>`", only when the dragged branch is a local branch.

Entries that would change nothing, such as merging a branch that is already contained, SHALL be left out, and when none remains the menu SHALL say that the branches are already together.

#### Scenario: Merge menu
- **WHEN** `main` is checked out and the user drops `feature`, which has two new commits, on `main`
- **THEN** the menu offers to fast-forward `main` to `feature`, to merge `feature` into `main`, and to rebase `feature` onto `main`, with the last saying that `feature` will be checked out first

#### Scenario: Already merged
- **WHEN** the dragged branch is already contained in the target
- **THEN** the menu says that the branches are already together and offers nothing to run

#### Scenario: Target in another worktree
- **WHEN** the target branch is checked out in another worktree
- **THEN** the merge entry names that worktree and offers to open it, and nothing runs here

### Requirement: Fast-forward, merge and rebase
Fast-forward SHALL move the target to the dragged branch's commit without a merge commit and without a checkout; when the target is checked out here, its files SHALL follow. Merge SHALL check out the target when needed and make a merge commit with git's default message, also when a fast-forward would be possible. Rebase SHALL check out the dragged branch when needed and replay its own commits onto the target.

#### Scenario: Fast-forward
- **WHEN** the user chooses to fast-forward `main` to `feature`
- **THEN** `main` points at `feature`'s commit, and no new commit exists

#### Scenario: Merge
- **WHEN** the user chooses to merge `feature` into `main`
- **THEN** a merge commit with git's default message is on `main`, and the graph shows the two lanes joined

#### Scenario: Fast-forward without a checkout
- **WHEN** `main` is checked out and the user fast-forwards `feature`, which is not checked out, to `origin/feature`
- **THEN** `feature` points at `origin/feature`'s commit, and `main` is still checked out with its files as before

#### Scenario: Rebase a pushed branch
- **WHEN** `feature` has three commits that `origin/feature` contains and the user chooses to rebase it
- **THEN** a question says that three pushed commits will be rewritten and that a force push will be needed, and nothing runs until the user confirms

#### Scenario: Changes in the way
- **WHEN** a modified file would be overwritten by the merge
- **THEN** git's message is shown and nothing changes

### Requirement: Pull with merge or rebase
When Pull finds that the checked-out branch has diverged from its upstream, the app SHALL offer Pull and merge, and Pull and rebase, in its message and in the command panel. Pull and merge SHALL merge the upstream into the branch as Merge does; Pull and rebase SHALL rebase the branch onto the upstream as Rebase does, with the same question for pushed commits. Neither SHALL follow `pull.rebase` or `pull.ff` silently: the user's choice decides.

#### Scenario: Pull and merge
- **WHEN** the branch and its upstream each have a new commit and the user chooses Pull and merge
- **THEN** the branch has a merge commit that joins both, and it is no longer behind

#### Scenario: Pull and rebase
- **WHEN** the user chooses Pull and rebase instead
- **THEN** the branch's own commit is replayed on top of the upstream's

### Requirement: Integration from the keyboard
The context menu of a local or remote branch, and the command panel, SHALL offer the same actions against the checked-out branch: merge it into the checked-out branch, rebase the checked-out branch onto it, and fast-forward the checked-out branch to it, with the same rules as the drop menu.

#### Scenario: Merge from the menu
- **WHEN** `main` is checked out and the user opens the menu of `feature` with Shift+F10 and chooses "Merge `feature` into `main`"
- **THEN** the merge runs as if `feature` had been dropped on `main`

### Requirement: Checkout for an entry of the drop menu
When a merge or rebase changes a branch that is not checked out, the entry SHALL say that it will be checked out first. A fast-forward SHALL NOT need a checkout and SHALL NOT speak of one. When the branch that changes is checked out in another worktree, the entry SHALL NOT run; it SHALL name that worktree and offer to open it in a tab.

#### Scenario: Fast-forward entry
- **WHEN** the user drops `origin/feature` on `feature`, which is behind and not checked out
- **THEN** the menu offers to fast-forward `feature` to `origin/feature` and says nothing of a checkout

### Requirement: Safeguards of merge and rebase
Before a rebase that rewrites commits a remote branch already contains, the app SHALL ask, say how many such commits there are, and say that the branch will then need a force push. Git's hooks and configuration for signing SHALL apply. Uncommitted changes that git cannot carry SHALL stop the action with git's message, and the app SHALL NOT stash on its own.

#### Scenario: No stash
- **WHEN** uncommitted changes stand in the way of a rebase
- **THEN** git's message is shown, nothing changes, and no stash was made
