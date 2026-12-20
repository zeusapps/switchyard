## ADDED Requirements

### Requirement: Discarding all unstaged changes
The Unstaged group's header, including its pinned copy while the list scrolls, and the command panel SHALL offer Discard all while the group holds at least one file. Confirming SHALL discard every unstaged change in one write: tracked files are restored from the index and untracked files are deleted. Staged changes and conflicted files SHALL be left as they are. Cancelling SHALL change nothing.

#### Scenario: Discard all
- **WHEN** the Unstaged group holds a modified file and an untracked file, the user chooses Discard all and confirms
- **THEN** the modified file matches the index, the untracked file no longer exists, and the Unstaged group is empty

#### Scenario: Staged changes stay
- **WHEN** a file has staged and unstaged changes and the user discards all
- **THEN** the staged changes remain staged and only the unstaged ones are gone

#### Scenario: Cancel
- **WHEN** the user chooses Discard all and then presses Escape
- **THEN** every file and change is as it was

#### Scenario: Nothing unstaged
- **WHEN** the Unstaged group is empty
- **THEN** Discard all is not offered

#### Scenario: Conflicted files
- **WHEN** a merge stopped on a conflict and the Unstaged group also holds a modified file, and the user discards all
- **THEN** the modified file's changes are gone and the conflicted file is unchanged

### Requirement: Discard all asks first
Discard all SHALL ask first, in a dialog that gives the number of files, lists them (up to ten, then how many more), says which new files will be deleted, and says that this cannot be undone.

#### Scenario: The question names what is lost
- **WHEN** the Unstaged group holds twelve modified files and one untracked file and the user chooses Discard all
- **THEN** the dialog says 13 files, lists ten of them and "and 3 more", says that the untracked file will be deleted, and says that this cannot be undone
