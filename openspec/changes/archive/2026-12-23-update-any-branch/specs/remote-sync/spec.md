# Spec Delta

## ADDED Requirements

### Requirement: Pull any branch
The context menu of every local branch with an existing upstream, and the command panel, SHALL offer Pull. For a branch that is not checked out it SHALL fetch the upstream's remote and SHALL then only fast-forward that branch, by the rules of Pull. The checked-out branch, the files and the index of this worktree SHALL NOT change.

#### Scenario: Branch that is not checked out
- **WHEN** `main` is checked out with uncommitted changes, `feature` is two commits behind, and the user chooses Pull in the menu of `feature`
- **THEN** `feature` is at its upstream's commit and no longer behind, and `main`, the files and the uncommitted changes are as before

#### Scenario: Already up to date
- **WHEN** the fetch brings nothing new for the branch
- **THEN** the app says that the branch is up to date

#### Scenario: Diverged
- **WHEN** the branch and its upstream each have commits of their own
- **THEN** the branch does not move, and the app names it, says that it has diverged and offers to check it out

#### Scenario: Commit made meanwhile
- **WHEN** another program commits to the branch between the fetch and the fast-forward
- **THEN** the branch keeps that commit, and the app says that it was not moved

#### Scenario: No upstream
- **WHEN** a branch has no upstream, or its upstream is gone
- **THEN** its menu does not offer Pull

### Requirement: Pull a branch of another worktree
When the branch is checked out in another worktree, the menu entry SHALL name that worktree, and Pull SHALL fast-forward the branch there together with its files. When git refuses because of uncommitted changes, or a merge or rebase is in progress there, nothing SHALL change and the app SHALL say why.

#### Scenario: Clean worktree
- **WHEN** `ABC-101` is checked out in another worktree without changes and the user pulls it from this tab
- **THEN** the branch and the files of that worktree are at the upstream's commit, and `git status` there shows no change

#### Scenario: Changes in the way
- **WHEN** a file that the pull would change has uncommitted changes in that worktree
- **THEN** git's message is shown, and the branch and the file stay as they were

#### Scenario: Folder is gone
- **WHEN** the worktree's folder no longer exists
- **THEN** the app says so and changes nothing

### Requirement: Update all branches
Update all branches SHALL fetch every remote and SHALL then fast-forward each local branch that is only behind its upstream, the checked-out one included. It SHALL leave out a branch that has diverged, that is checked out in another worktree, or whose upstream has another name. It SHALL say how many branches moved and SHALL name each branch that is behind and was left out, with the reason. A branch that cannot be moved SHALL NOT stop the others.

#### Scenario: Several branches behind
- **WHEN** `main` is checked out and `main`, `feature/a` and `feature/b` are only behind
- **THEN** all three are at their upstreams' commits, and the app says that three branches were updated

#### Scenario: Some left out
- **WHEN** `feature/a` is behind, `feature/b` has diverged and `ABC-101` is behind and checked out in another worktree
- **THEN** only `feature/a` moves, and the app names the other two with the reasons

#### Scenario: Uncommitted changes in the way
- **WHEN** the checked-out branch is behind and a changed file is in the way
- **THEN** it stays as it was and is named with the reason, and the other branches are updated

#### Scenario: Nothing to do
- **WHEN** no branch is behind after the fetch
- **THEN** the app says that all branches are up to date

#### Scenario: Cancel
- **WHEN** the user cancels during the fetch
- **THEN** no local branch moves

### Requirement: Push any branch
The context menu of every local branch, and the command panel, SHALL offer Push when the repository has a remote. For a branch that is not checked out it SHALL follow the rules of Push, of an upstream of another name, and of a rejected push and force push, for that branch. Every question and message SHALL name the branch.

#### Scenario: Push without a checkout
- **WHEN** `feature` is one commit ahead and not checked out, and the user chooses Push in its menu
- **THEN** the remote branch is at `feature`'s commit, and the checked-out branch is not pushed

#### Scenario: First push
- **WHEN** the branch has no upstream and there is one remote
- **THEN** the remote gets a branch of the same name, which becomes its upstream

#### Scenario: Rejected
- **WHEN** the remote branch has a commit that the branch lacks
- **THEN** the notice names the branch and offers to check it out and to force push, and a force push asks first with the commits that the remote loses

### Requirement: Check out and pull
The context menu of a local branch that is not checked out here or in another worktree and has an upstream SHALL offer Check out and pull, which checks the branch out and then pulls it. When the checkout fails, nothing SHALL be pulled.

#### Scenario: Behind branch
- **WHEN** the user chooses Check out and pull for `feature`, which is behind
- **THEN** `feature` is checked out and at its upstream's commit

#### Scenario: Checkout refused
- **WHEN** uncommitted changes stand in the way of the checkout
- **THEN** git's message is shown, and no branch changes
