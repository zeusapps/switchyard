# worktree-creation Specification Delta

## Purpose

Lets the user create a worktree with its branch, folder and links in one step, without an old starting point, a wrong upstream or files that are replaced.

## ADDED Requirements

### Requirement: Start a new worktree
The menu of a project's group, the menu of a repository tab, the Worktrees section of the sidebar and the command panel SHALL offer New worktree. The menus of a commit, a local branch and a remote branch SHALL offer New worktree from here. A window SHALL ask for the name and SHALL show the starting point with its commit, the full folder path and the links on offer. Only the name SHALL be needed.

#### Scenario: Name and Enter
- **WHEN** the user opens New worktree in the project `Shop`, types `ABC-123` and presses Enter
- **THEN** a worktree with the new branch `ABC-123` exists in `Shop-worktrees/ABC-123` beside the project, and its tab in the group of `Shop` is active

#### Scenario: From a commit
- **WHEN** the user chooses New worktree from here on a commit and types a name
- **THEN** the new branch starts at that commit

#### Scenario: Cancel
- **WHEN** the user cancels the window
- **THEN** no branch, folder or link was made

### Requirement: Fresh starting point
New worktree SHALL start from the default branch as it is on the remote, and SHALL fetch first. The user SHALL be able to type while the fetch runs. When the fetch fails, the window SHALL show the reason and SHALL offer to go on with the last known state. A repository without a remote SHALL start from its local default branch. The new branch SHALL start at exactly the commit that the window shows.

#### Scenario: The remote is ahead
- **WHEN** `main` on the remote has a commit that this computer does not have yet and the user creates a worktree
- **THEN** the new branch contains that commit, and the local `main` has not moved

#### Scenario: No network
- **WHEN** the fetch fails
- **THEN** nothing is created until the user chooses to go on with the last known state

### Requirement: Branch of the new worktree
A new branch SHALL NOT track a branch of another name. The name of a local branch SHALL open that branch in the new worktree. A name that only a remote has SHALL make a local branch that tracks it. The window SHALL say which of these will happen. A name that git does not accept SHALL be refused with the reason before anything is made. The branch groups SHALL be offered as in the create-branch prompt.

#### Scenario: Push after creating
- **WHEN** a worktree with the new branch `fix-login` was started from `origin/main`
- **THEN** `fix-login` has no upstream, so a push cannot go to `main`

#### Scenario: Branch of a colleague
- **WHEN** the user chooses New worktree from here on `origin/feature/cart` and presses Enter
- **THEN** the worktree has a local `feature/cart` that tracks `origin/feature/cart`, in the folder `cart`

#### Scenario: Held by another worktree
- **WHEN** the named branch is checked out in another worktree
- **THEN** nothing is created, and the app names that worktree and offers to open it

### Requirement: Folder of the new worktree
The folder SHALL be `<Project>-worktrees/<name>` beside the main worktree, also when the window was opened from another worktree. The name SHALL be the last part of the branch name. The user SHALL be able to change the path for this worktree. The app SHALL refuse a folder that is not empty, a file, and a path inside this repository, SHALL say why, and SHALL replace nothing.

#### Scenario: Branch in a group
- **WHEN** the user types `feature/ABC-123`
- **THEN** the folder is `ABC-123` and the branch is `feature/ABC-123`

#### Scenario: Folder is taken
- **WHEN** the folder exists and has a file
- **THEN** nothing is created, the file is unchanged, and the window says that the folder is not empty

### Requirement: Nothing left after a failure
When a worktree cannot be created, the app SHALL remove only what it made in this run, SHALL name what is left, and SHALL show git's message. It SHALL NOT delete a file. A worktree that git made completely SHALL stay and open, also when a hook fails; the app SHALL show the hook's message. The other worktrees and their uncommitted changes SHALL stay as they are.

#### Scenario: Checkout fails
- **WHEN** git cannot write the files of the new worktree
- **THEN** the new branch and the folder are gone, git does not list the worktree, and the message says why

#### Scenario: Hook fails
- **WHEN** the repository's `post-checkout` hook ends with an error
- **THEN** the worktree opens as a tab, and the app shows what the hook said

### Requirement: Links in the new worktree
The window SHALL offer each link that another worktree of the project has and that points outside of that worktree, with its target. No link SHALL be chosen the first time; later the last choice for the project SHALL be chosen. The app SHALL make the chosen links after the checkout, SHALL NOT replace anything that exists, and SHALL name a link that could not be made. The worktree SHALL stay in that case.

#### Scenario: Shared documents
- **WHEN** another worktree has a link `openspec` to a folder in the main worktree and the user chooses it
- **THEN** the new worktree has the same link, and the shared files are unchanged

#### Scenario: Next worktree
- **WHEN** the user creates another worktree of this project, also after a restart
- **THEN** the same link is chosen already

#### Scenario: Path is taken
- **WHEN** the checked-out files have a folder where the link would go
- **THEN** that folder stays, and the app says that the link was not made

#### Scenario: Target is gone
- **WHEN** the target of an offered link does not exist
- **THEN** the link cannot be chosen, and the window says why
