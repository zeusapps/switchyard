# worktree-removal Specification Delta

## Purpose

Lets the user remove worktrees that are no longer needed, without losing work, without touching files behind links, and without stopping halfway.

## ADDED Requirements

### Requirement: Remove a worktree
The menus of a linked worktree in the sidebar and of its tab, and the command panel, SHALL offer Remove worktree. It SHALL ask first, SHALL then remove the folder and git's entry for it, and SHALL close its tab. It SHALL NOT be offered for the main worktree. A worktree that is locked in git SHALL NOT be removed, and the app SHALL show the reason of the lock.

#### Scenario: Clean worktree
- **WHEN** the user removes a worktree with nothing to lose and confirms
- **THEN** the folder is gone, git no longer lists it, its tab closes, and its branch and all other worktrees are as before

#### Scenario: Cancel
- **WHEN** the user cancels the question
- **THEN** nothing has changed

#### Scenario: Locked in git
- **WHEN** the worktree is locked with the reason `agent works here`
- **THEN** nothing is removed, and the app shows this reason

### Requirement: Say what will be lost
The question SHALL name everything that would be lost: uncommitted and untracked files, ignored files, commits that no branch, tag or remote has, and a merge or rebase in progress. It SHALL name files and commits, up to a readable number, and count the rest. Ignored folders SHALL be named as one entry each. When work would be lost, the button SHALL say so and Enter SHALL NOT remove. The app SHALL read this again before it removes, and SHALL ask again when something was added.

#### Scenario: Ignored settings file
- **WHEN** the worktree has an ignored file `.env` and an ignored folder `node_modules`
- **THEN** the question names both, although git would not mention them

#### Scenario: Commits without a branch
- **WHEN** the worktree has a detached HEAD with two commits that nothing else has
- **THEN** the question names these two commits as lost

#### Scenario: An agent writes meanwhile
- **WHEN** a new file appears in the worktree while the question is open and the user confirms
- **THEN** nothing is removed, and the question comes again with that file

#### Scenario: Changes hidden from git
- **WHEN** a file of the worktree is marked skip-worktree in git, so that `git status` does not report its changes
- **THEN** the question names this file

### Requirement: Show what was checked
The question SHALL show a green checkmark beside each checked, safe statement: no changed or new files, no commits that would be lost, the branch that stays, and the targets of links that stay. It SHALL show an exclamation mark beside each kind of work that would be lost. Ignored folders, a branch that the user chose to delete, and anything not checked SHALL have neither. The meaning SHALL NOT depend on the color alone.

#### Scenario: Clean worktree with a link
- **WHEN** the user asks to remove a clean worktree that has a link to a folder outside
- **THEN** the lines about files, commits, the branch and the target of the link each have a green checkmark

#### Scenario: Some work would be lost
- **WHEN** the worktree has a new file, and all its commits are on its branch
- **THEN** the new file is named as lost beside an exclamation mark, and the line about commits has a checkmark

#### Scenario: The branch goes too
- **WHEN** the user turns on the choice to delete the branch
- **THEN** the line about the branch says that it is deleted and has neither mark

### Requirement: Links stay links
The app SHALL NEVER delete or change anything behind a link: a junction, a symbolic link or a mount point, at any depth. It SHALL remove the link itself. When a link cannot be removed, the app SHALL stop before it deletes any file.

#### Scenario: Junction to shared documents
- **WHEN** the worktree has a junction to a folder outside with shared documents and is removed
- **THEN** the junction is gone, and every shared document is unchanged

#### Scenario: Link inside an ignored folder
- **WHEN** such a link lies deep inside an ignored folder
- **THEN** what it points at is unchanged as well

### Requirement: Files in use
Before anything changes, the app SHALL check whether a program uses the folder or a file in it. If so it SHALL remove nothing, SHALL name the files, and the programs where the system tells them, and SHALL offer to try again. The app SHALL first end its own reads and watching of that worktree. It SHALL NOT end another program.

#### Scenario: A build holds a file
- **WHEN** a build process holds a DLL in the worktree
- **THEN** nothing is removed, git still lists the worktree, and the app names the file and the process

#### Scenario: A terminal stands in the folder
- **WHEN** a terminal has the worktree as its current folder
- **THEN** nothing is removed, and the app says that a program uses the folder

#### Scenario: Remove a worktree just opened
- **WHEN** the user opens a worktree in a tab and removes it at once
- **THEN** the app's own reads do not get in the way

### Requirement: No half removal
A removal SHALL either not start or SHALL leave no broken worktree. When files are left in spite of the check, git SHALL no longer list the worktree, and the app SHALL name the folder with the files that are left and SHALL offer to delete them again.

#### Scenario: A file is opened during the removal
- **WHEN** a program opens a file after the check and the file cannot be deleted
- **THEN** the app names the folder that is left, and Try again deletes it when the file is free

### Requirement: Not removable here
The app SHALL refuse to remove a worktree that has an initialized submodule or another repository inside its folder, and SHALL say why, because their commits could exist nowhere else.

#### Scenario: Repository inside
- **WHEN** a folder in the worktree is a separate clone
- **THEN** nothing is removed, and the app names that folder

### Requirement: Delete the branch too
The question SHALL have a choice to delete the worktree's branch, off at first. It SHALL be available only when the branch is merged into the default branch or into its upstream; otherwise it SHALL say why not. The branch SHALL be deleted only after the worktree was removed. A branch on a remote SHALL NOT be deleted.

#### Scenario: Merged branch
- **WHEN** the branch is merged into `main` and the user turns the choice on
- **THEN** the worktree and the local branch are gone, and the remote branch stays

#### Scenario: Squash merge
- **WHEN** the branch was merged on the remote with a squash
- **THEN** the choice is not available, and the question says how many commits git does not find in the default branch

### Requirement: Clean up worktrees
The menu of a project's group and the command panel SHALL offer Clean up worktrees when at least one looks finished. A window SHALL list these with the reason and with what each would lose. Only those with nothing to lose SHALL be chosen at first. One confirmation SHALL remove the chosen ones, each with all checks above, and the app SHALL say which were removed and which were not, with the reason.

#### Scenario: Three finished worktrees
- **WHEN** two worktrees are merged and clean, and one is merged but has an untracked file
- **THEN** the window lists three, the first two are chosen, and the third names its file

#### Scenario: One is in use
- **WHEN** two are removed together and a program uses one of them
- **THEN** the other one is removed, and the app names the one that stays and why

#### Scenario: Folder already gone
- **WHEN** a worktree's folder was deleted outside the app
- **THEN** the window offers to forget it, and only this entry of git is removed

### Requirement: Delete merged branches in the cleanup
The cleanup window SHALL have one choice to delete the branches of the chosen worktrees too, off at first. It SHALL apply only to a branch that the question of one worktree would allow to delete, SHALL name the branches that go, and SHALL say which chosen ones keep their branch and why. A branch SHALL be deleted only after its worktree was removed. A branch on a remote SHALL NOT be deleted. The result SHALL say which branches were deleted.

#### Scenario: Merged and squash merged
- **WHEN** the user chooses one merged worktree and one whose branch was merged with a squash, and turns the choice on
- **THEN** both worktrees are removed, the merged branch is deleted, the other branch stays, and the window said so before the confirmation

#### Scenario: Choice left off
- **WHEN** the user cleans up without the choice
- **THEN** all branches stay

#### Scenario: Worktree in use
- **WHEN** the choice is on and a program uses one of the chosen worktrees
- **THEN** that worktree and its branch stay
