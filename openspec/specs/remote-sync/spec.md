# remote-sync Specification

## Purpose

Lets the user exchange commits with remotes from the app: fetch, pull and push, with progress, cancel and git's own credential handling.

## Requirements

### Requirement: Fetch
Fetch in the toolbar and the command panel SHALL fetch every remote of the repository and SHALL remove remote branches that are gone on their remote. Afterwards the sidebar, the graph and the ahead and behind counts SHALL show the new state. Fetch SHALL be unavailable when the repository has no remote.

#### Scenario: New commits on the remote
- **WHEN** the remote has a new commit on `main` and the user chooses Fetch
- **THEN** `origin/main` moves to it in the sidebar and the graph, and the local `main` shows one behind

#### Scenario: Branch deleted on the remote
- **WHEN** `feature` was deleted on the remote and the local `feature` tracked it
- **THEN** after Fetch `origin/feature` is gone and the local `feature` is marked as having lost its upstream

### Requirement: Pull
Pull in the toolbar and the command panel SHALL fetch the upstream of the checked-out branch and SHALL then only fast-forward the branch. When the branch has commits that the upstream does not have, Pull SHALL say that the branch has diverged and SHALL change nothing. When uncommitted changes are in the way, the app SHALL show git's message and SHALL change nothing. Pull SHALL be unavailable, with the reason on hover, when no branch is checked out or the branch has no upstream.

#### Scenario: Fast-forward
- **WHEN** the upstream has two new commits and the local branch has none of its own
- **THEN** the branch moves to the upstream's commit, the files update, and the branch is no longer behind

#### Scenario: Already up to date
- **WHEN** there is nothing new
- **THEN** the app says the branch is up to date

#### Scenario: Diverged
- **WHEN** both the local branch and its upstream have new commits
- **THEN** the app says that the branch has diverged and cannot be fast-forwarded, and the branch and files stay as they were

#### Scenario: No upstream
- **WHEN** the checked-out branch has no upstream
- **THEN** Pull cannot be chosen, and its hint says why

### Requirement: Push
Push in the toolbar and the command panel SHALL push the checked-out branch to its upstream. When the branch has no upstream, Push SHALL push it to a branch of the same name and set that as its upstream: on the only remote, or on a remote the user chooses when there are several. Git's hooks SHALL run. Push SHALL be unavailable when no branch is checked out or the repository has no remote.

#### Scenario: Push new commits
- **WHEN** the branch is two commits ahead and the user chooses Push
- **THEN** the remote branch moves to the local commit, and the branch is no longer ahead

#### Scenario: First push
- **WHEN** a new branch without an upstream is pushed with one remote
- **THEN** the remote has the branch, the local branch tracks it, and the sidebar shows it under the remote

#### Scenario: Several remotes
- **WHEN** the branch has no upstream and the repository has two remotes
- **THEN** the app asks which remote to push to before it pushes

#### Scenario: Pre-push hook fails
- **WHEN** a pre-push hook exits with an error
- **THEN** the hook's output is shown and nothing is pushed

### Requirement: Rejected push and force push
When the remote rejects a push because it has commits the local branch lacks, the app SHALL say so with git's message and SHALL offer Pull and Force push. Force push SHALL ask first, SHALL list the commits that the remote branch will lose as far as the last fetch knows them, and SHALL always use a lease on that remote branch's last fetched commit, so that a remote that changed since then refuses the push. The app SHALL NEVER force push without that question.

#### Scenario: Rejected
- **WHEN** the remote branch has a commit the local branch lacks and the user pushes
- **THEN** git's message is shown, the remote and local branches stay as they were, and Pull and Force push are offered

#### Scenario: Force push
- **WHEN** the user chooses Force push, reads that one commit will be lost on the remote, and confirms
- **THEN** the remote branch is at the local commit

#### Scenario: Remote changed since the last fetch
- **WHEN** someone pushed to the remote branch after the last fetch and the user force pushes
- **THEN** the push is refused with git's message, and the remote keeps the new commit

### Requirement: Progress and cancel
Fetch, pull and push, and the other network work of this step, SHALL start at once and report their phase and, where git gives it, a percentage, while the interface stays responsive. They SHALL be cancellable. Cancelling SHALL end git's processes and SHALL leave the repository usable. Only one network operation SHALL run per repository at a time; the repository's other writes SHALL wait for it and SHALL say what they wait for. Closing the tab or the app SHALL cancel the network work of that tab.

#### Scenario: Progress
- **WHEN** a push sends many objects
- **THEN** the status bar shows the phase and its percentage until the push ends

#### Scenario: Cancel
- **WHEN** the user cancels a slow fetch
- **THEN** the fetch stops, the app says it was cancelled, and a later fetch works

#### Scenario: Write during a push
- **WHEN** the user stages a file while a push runs
- **THEN** the staging waits, says that it waits for the push, and runs when the push ends

### Requirement: Credentials and failures
The app SHALL leave sign-in to git and its configured credential helpers, which may show their own windows. The app SHALL NEVER ask for, read, show, log or store a password or token, and git SHALL NEVER wait for an answer typed in a terminal. A URL in a message or log SHALL be shown without any user name or password it contains. A network or authentication failure SHALL show git's message, and the app SHALL NOT retry by itself.

#### Scenario: Sign-in needed
- **WHEN** the remote needs credentials that no helper provides
- **THEN** the operation ends with git's message and does not hang

#### Scenario: Remote unreachable
- **WHEN** the remote's host cannot be reached
- **THEN** git's message is shown and the app does not retry

#### Scenario: Token in a remote URL
- **WHEN** a remote URL contains `user:token@` and an operation fails
- **THEN** the message and the log show the URL without `user:token@`

### Requirement: Upstream of another name
A local branch whose upstream is a remote branch of another name SHALL carry a warning mark naming that upstream in the sidebar and on its graph label. Push from any route SHALL then ask first, offering Cancel, a push to `<remote>/<name>` that then becomes the upstream, and a push to the other-named upstream. The same-named push SHALL be the primary choice and the other SHALL look dangerous; the keyboard SHALL start on Cancel.

#### Scenario: The remote branch of the same name exists
- **WHEN** `origin/feature/x` already exists and the user pushes `feature/x`, which tracks `origin/develop`
- **THEN** the question says that `origin/feature/x` exists and will be updated, and its button does not say "new"

#### Scenario: An agent set the wrong upstream
- **WHEN** `feature/x` tracks `origin/develop` and the user chooses Push
- **THEN** the app asks, and "Push to new origin/feature/x" creates that branch on the remote, makes it the upstream and removes the mark, while `origin/develop` stays where it was

### Requirement: Pushes go where they were shown
A push SHALL carry the upstream that was shown, and a force push the branch its question named; the app SHALL refuse either with "look again", pushing nothing, when its plan differs. After a rejected push to `<remote>/<name>`, Force push SHALL name and move only that branch, and Pull SHALL not be offered.

#### Scenario: Upstream changed behind the app
- **WHEN** an agent changes the branch's upstream after the app showed it, and the user chooses Push
- **THEN** the app refuses with "look again" and nothing is pushed

#### Scenario: Rejected push to the same-named branch
- **WHEN** `origin/feature/x` exists and has diverged, so that push is rejected, and the user then chooses Force push
- **THEN** the question names `origin/feature/x`, only that branch moves, and `origin/develop` never moves, even when the notice was dismissed meanwhile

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
