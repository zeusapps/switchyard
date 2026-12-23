# Spec Delta

## ADDED Requirements

### Requirement: Branch held by another worktree
When the user checks out a branch that another worktree holds, from any route, the app SHALL name that worktree, SHALL offer to open it in its tab, and SHALL change nothing here.

#### Scenario: Open the worktree
- **WHEN** the question is shown and the user chooses Open worktree
- **THEN** that worktree's tab becomes active, opened if needed, and the first worktree keeps its branch

#### Scenario: From the command panel
- **WHEN** the user checks out such a branch from the command panel
- **THEN** the same question is shown

## MODIFIED Requirements

### Requirement: Check out a branch
Double-clicking a local branch in the sidebar or its label in the graph, or choosing Check out in its context menu or the command panel, SHALL check it out. Uncommitted changes SHALL be kept when git can carry them; when git refuses because they would be overwritten, the app SHALL show git's message and SHALL change nothing. The app SHALL never force a check out or stash on its own.

#### Scenario: Switch branches
- **WHEN** the user double-clicks a local branch that is not checked out
- **THEN** it is checked out, the sidebar marks it, the graph marks its commit, and the working tree view shows the changes that were carried over

#### Scenario: Changes in the way
- **WHEN** a modified file differs between the two branches and the user checks out the other branch
- **THEN** git's message names the file, the branch stays as it was, and the file keeps its changes

#### Scenario: Branch in another worktree
- **WHEN** the user checks out a branch that is checked out in another worktree
- **THEN** a question names the branch and that worktree and offers Open worktree and Cancel, and nothing is checked out here

#### Scenario: Worktree with a missing folder
- **WHEN** the worktree that holds the branch has no folder any more
- **THEN** checking the branch out is refused with git's message, and opening is not offered

### Requirement: Check out a remote branch
Checking out a remote branch SHALL check out the local branch that tracks it when one exists, and SHALL otherwise create a local branch of the same name that tracks it and check that out. When a local branch of that name exists but tracks something else, the app SHALL say so and SHALL change nothing.

#### Scenario: New tracking branch
- **WHEN** the user double-clicks `origin/feature` and no local `feature` exists
- **THEN** a local `feature` that tracks `origin/feature` is created and checked out, and the sidebar shows its ahead and behind counts

#### Scenario: Existing tracking branch
- **WHEN** a local `feature` already tracks `origin/feature`
- **THEN** the local `feature` is checked out and no branch is created

#### Scenario: Tracking branch in another worktree
- **WHEN** the local branch that tracks the remote branch is checked out in another worktree
- **THEN** the app offers to open that worktree, as for a local branch
