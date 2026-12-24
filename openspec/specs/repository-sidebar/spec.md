# repository-sidebar Specification

## Purpose
Lists a repository's branches, remotes, worktrees, stashes and tags next to the graph. The user can find an entry quickly and jump to its commit.

## Requirements

### Requirement: Sidebar sections
The sidebar SHALL show the active repository's local branches, remotes with their branches, worktrees, stashes and tags, each in its own section. Each section SHALL show how many entries it holds and SHALL be collapsible. Branch names with slashes SHALL be grouped into collapsible folders. Collapsed sections and folders SHALL be remembered per repository. The last state that the user chose SHALL be kept also when the page reloads or the window closes right after the choice.

#### Scenario: Local branches
- **WHEN** the repository has local branches
- **THEN** the sidebar lists them, marks the checked-out branch, and shows for each branch with an upstream how many commits it is ahead and behind

#### Scenario: Upstream gone
- **WHEN** a local branch's upstream branch no longer exists on the remote
- **THEN** the branch is marked as having lost its upstream

#### Scenario: Remotes
- **WHEN** the repository has remotes
- **THEN** the sidebar lists each remote with its remote branches under it

#### Scenario: Worktrees
- **WHEN** the repository has more than one worktree
- **THEN** the sidebar lists each worktree with its folder name and checked-out branch or commit, shows its full path on hover, marks the one this tab shows, and marks each one that has uncommitted changes

#### Scenario: Changes in a worktree without a tab
- **WHEN** files change in a worktree that is not open in a tab
- **THEN** its mark is right again at the latest when the window comes back to the foreground or the sidebar is read again

#### Scenario: Stashes
- **WHEN** the repository has stashes
- **THEN** the sidebar lists them newest first with their messages

#### Scenario: Grouped names
- **WHEN** branches are named `feature/a` and `feature/b`
- **THEN** they appear as `a` and `b` inside a `feature` folder

#### Scenario: Empty section
- **WHEN** a section has no entries
- **THEN** it shows a count of zero and no error

#### Scenario: Reload right after a collapse
- **WHEN** the user collapses a section and the page reloads or the window closes before the save was answered
- **THEN** the section is collapsed when the repository is shown again

#### Scenario: Several quick changes before a reload
- **WHEN** the user collapses two sections quickly and the page reloads while the first save is still running
- **THEN** both sections are collapsed when the repository is shown again

### Requirement: Jumping from the sidebar
Choosing a branch, tag or stash in the sidebar SHALL select its row in the graph. Choosing a worktree SHALL open it in a tab.

#### Scenario: Choose a branch or tag
- **WHEN** the user chooses a branch or tag in the sidebar
- **THEN** its commit is selected in the graph and scrolled into view

#### Scenario: Choose a stash
- **WHEN** the user chooses a stash
- **THEN** the stash's row is selected in the graph and scrolled into view

#### Scenario: Choose a worktree
- **WHEN** the user chooses a worktree other than the one this tab shows
- **THEN** that worktree opens in its own tab, or its existing tab becomes active

#### Scenario: Missing worktree
- **WHEN** a worktree's folder no longer exists
- **THEN** the sidebar marks it as missing and does not offer to open it

#### Scenario: Keyboard
- **WHEN** the sidebar has focus and the user moves with the arrow keys and presses Enter
- **THEN** the entry under the focus is chosen as if clicked, and Left and Right collapse and expand sections and folders

### Requirement: Sidebar filter
The sidebar SHALL have a filter that hides every entry whose name does not contain the typed text, ignoring case. Sections and folders with matches SHALL be expanded while the filter is active.

#### Scenario: Filter
- **WHEN** the user types text in the sidebar filter
- **THEN** only entries whose names contain the text are shown, and the sections show how many entries match

#### Scenario: Clear the filter
- **WHEN** the user clears the filter or presses Escape in it
- **THEN** all entries return, and sections and folders go back to how the user left them

### Requirement: Pull from the behind count
The behind count of a local branch SHALL be a button that pulls that branch, with a hint that names the branch and the number of commits. Using it SHALL NOT select the branch's commit or check the branch out. While a network operation runs in the repository, it SHALL start nothing.

#### Scenario: Click on the count
- **WHEN** the user clicks the behind count of a branch that is not checked out
- **THEN** the branch is pulled, the count goes away, and the selection and the checked-out branch are as before

#### Scenario: Double click on the count
- **WHEN** the user double-clicks the count
- **THEN** the branch is pulled once and is not checked out

### Requirement: Finished worktrees
The sidebar SHALL mark a linked worktree whose branch is merged into the default branch, whose branch is gone on its remote, or whose folder is gone. The mark SHALL say the reason on hover and for a screen reader, and SHALL NOT depend on color alone. A new branch without commits of its own SHALL NOT count as merged.

#### Scenario: Merged
- **WHEN** the branch of a worktree is merged into `main`
- **THEN** the worktree has a mark that says so

#### Scenario: New branch
- **WHEN** a worktree was just made with a new branch at the last commit of `main`
- **THEN** it has no such mark

#### Scenario: Gone on the remote
- **WHEN** the remote branch was deleted after a pull request and the user fetches
- **THEN** the worktree has a mark that says that its branch is gone on the remote
