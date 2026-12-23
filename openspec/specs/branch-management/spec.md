# branch-management Specification

## Purpose

Lets the user create, check out, rename and delete branches in the app, and delete a branch on its remote, without losing work silently.

## Requirements

### Requirement: Create a branch
The app SHALL create a local branch at the checked-out commit from the toolbar, and at any commit from the commit's context menu, the graph's labels and the command panel. A prompt SHALL ask for the name and SHALL offer to check the new branch out, which SHALL be on by default. A name that git does not accept as a branch name, or that a local branch already has, SHALL be refused in the prompt with the reason, before anything runs.

#### Scenario: Create and check out
- **WHEN** the user chooses Branch in the toolbar, types `feature/login` and confirms
- **THEN** the branch exists at the checked-out commit, it is checked out, the sidebar lists it inside a `feature` folder, and the graph's label moves with it

#### Scenario: Create at an older commit
- **WHEN** the user right-clicks a commit that is not checked out, chooses to create a branch there, and turns off the check out
- **THEN** the branch exists at that commit, and the checked-out branch does not change

#### Scenario: Invalid name
- **WHEN** the user types `bad..name` or the name of an existing branch
- **THEN** the prompt says why the name cannot be used, and its confirm button cannot be chosen

#### Scenario: Before the first commit
- **WHEN** the repository has no commit yet
- **THEN** creating a branch cannot be chosen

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

### Requirement: Rename a branch
The context menu of a local branch SHALL offer Rename, with a prompt that starts with the current name and refuses names as for creating. Renaming SHALL keep the branch's upstream setting and SHALL NOT rename anything on a remote.

#### Scenario: Rename
- **WHEN** the user renames `feature` to `feature-2`
- **THEN** the sidebar lists `feature-2` at the same commit with the same upstream, and `feature` is gone

### Requirement: Delete a branch
The context menu of a local branch SHALL offer Delete, except for the checked-out branch. A branch whose commits are all on another branch, tag or remote branch SHALL be deleted without a question. Otherwise the app SHALL ask first and say how many commits will no longer be on any branch or tag, with the newest of their subjects.

#### Scenario: Merged branch
- **WHEN** the user deletes a branch whose commits are all on `main`
- **THEN** it is deleted without a question

#### Scenario: Unmerged branch
- **WHEN** the user deletes a branch with two commits that no other branch, tag or remote branch holds
- **THEN** a question says that two commits will no longer be on any branch, lists their subjects, and the branch is deleted only after the user confirms

#### Scenario: Checked-out branch
- **WHEN** the user opens the menu of the checked-out branch
- **THEN** Delete cannot be chosen

### Requirement: Delete a branch on its remote
The context menu of a remote branch SHALL offer to delete it on the remote, after a question that names the remote and the branch and says that other people who use the remote lose it too. It SHALL run as network work with progress and cancel, as in remote sync.

#### Scenario: Delete on the remote
- **WHEN** the user deletes `origin/old` on its remote and confirms
- **THEN** the branch is gone from the remote and from the sidebar, and a local branch named `old` stays

### Requirement: Branch writes in order
Branch writes SHALL run one at a time with the repository's other writes. After each, the sidebar, the graph, the working tree view and the status bar SHALL update at once, and the app SHALL NOT announce its own writes as outside changes. A refused or failed write SHALL show git's own message.

#### Scenario: Hook or lock
- **WHEN** another program holds a lock that git needs for a branch write
- **THEN** git's message is shown and the app does not retry

### Requirement: Branch groups when creating a branch
The create-branch prompt SHALL offer the repository's branch groups (the part before the first `/` of local and remote branch names, a name present locally and on a remote counted once), at most six, most used first and then by name. Choosing a group SHALL put it at the start of the name, replacing a group already typed; Tab or Right at the end of the text SHALL complete the suggested group. No groups SHALL be shown when the repository has none.

#### Scenario: Feature and bugfix branches
- **WHEN** the repository has `feature/a`, `feature/b` and `bugfix/c` and the user opens Create branch
- **THEN** the prompt shows `feature/` then `bugfix/`, and clicking `bugfix/` puts it at the start of the name

### Requirement: Checkout feedback
Every checkout, from any route, SHALL say "Checked out NAME" in the status bar and briefly highlight the branch's label, without motion when the system asks for reduced motion. A checkout git refuses SHALL show git's message and no feedback.

#### Scenario: Checked out from the command panel
- **WHEN** the user checks out `beta` from the command panel
- **THEN** the status bar says "Checked out beta" and the `beta` label lights up briefly

### Requirement: Double-click a commit dot
A double-click on a commit dot SHALL check out its only local branch, or offer a menu of its local branches when it has several; it SHALL do nothing when the commit has no other local branch than the checked-out one.

#### Scenario: Double-click a branch's dot
- **WHEN** the user double-clicks the dot of a commit that only `alpha` points at
- **THEN** `alpha` is checked out, the status bar says "Checked out alpha", and its label lights up briefly

### Requirement: Branch held by another worktree
When the user checks out a branch that another worktree holds, from any route, the app SHALL name that worktree, SHALL offer to open it in its tab, and SHALL change nothing here.

#### Scenario: Open the worktree
- **WHEN** the question is shown and the user chooses Open worktree
- **THEN** that worktree's tab becomes active, opened if needed, and the first worktree keeps its branch

#### Scenario: From the command panel
- **WHEN** the user checks out such a branch from the command panel
- **THEN** the same question is shown
