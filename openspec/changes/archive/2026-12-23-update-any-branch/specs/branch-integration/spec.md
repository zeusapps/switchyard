# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
