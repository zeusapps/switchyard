# Spec Delta

## MODIFIED Requirements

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
