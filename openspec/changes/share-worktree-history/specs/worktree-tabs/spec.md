## ADDED Requirements

### Requirement: One history for the tabs of a repository

The open tabs of one repository SHALL show the same commits, branches, tags and stashes. After a change in the repository the app SHALL read the history once for all tabs whose worktree has a branch checked out, or stands on the tip of a branch or a tag, and every one of these tabs SHALL show the result. What belongs to one worktree SHALL stay its own: the checked-out branch or commit, the uncommitted changes, the selection and the place in the list.

#### Scenario: A commit in one worktree shows in the others

- **WHEN** two worktrees of one repository are open as tabs, each with a branch checked out, and a commit is made in one of them
- **THEN** both tabs show the new commit, and the history was read once, not once for each tab

#### Scenario: Each tab keeps its own checked-out branch

- **WHEN** two worktrees of one repository are open as tabs with different branches checked out
- **THEN** each tab marks its own branch as checked out and shows its own uncommitted changes

#### Scenario: A second tab opens without a new read

- **WHEN** the tab of a worktree with a branch checked out is opened while another tab of the same repository already shows the history, and nothing changed in between
- **THEN** the new tab shows the history without reading it again

#### Scenario: Closing a tab leaves the others whole

- **WHEN** one of several tabs of a repository is closed
- **THEN** the other tabs keep showing the history, and still refresh after the next change

#### Scenario: The place in the list stays

- **WHEN** a tab is scrolled down with a commit selected, and a commit made in another worktree refreshes the history
- **THEN** the tab keeps its selected commit and its place, as after a change of its own

### Requirement: A worktree detached on another commit

A tab whose worktree is detached on a commit that is the tip of no branch or tag MAY read the history for itself. It SHALL still show every commit, branch, tag and stash that the other tabs of the repository show.

#### Scenario: A worktree detached on an older commit of a branch

- **WHEN** one worktree is detached on a commit that a branch contains and that is the tip of no branch or tag, another worktree of the repository is open too, and a commit is made in that other worktree
- **THEN** both tabs show the new commit, and the detached tab may have read the history for itself

### Requirement: A tab with commits of its own

A tab whose worktree has checked out a commit that no branch, tag or stash reaches SHALL still show that commit and its ancestors. The other tabs of the repository SHALL NOT show them until a branch or a tag reaches them.

#### Scenario: Detached commit in one worktree

- **WHEN** one worktree has checked out a commit that no branch, tag or stash reaches, and another worktree of the repository is open too
- **THEN** the first tab shows that commit in its history, and the second tab does not

#### Scenario: The commit gets a branch

- **WHEN** a branch is created on that commit
- **THEN** both tabs show the commit and the branch
