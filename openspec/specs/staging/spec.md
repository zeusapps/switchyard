# staging Specification

## Purpose

Moves changes between the working tree and the index by file, hunk or line, and discards changes after a question, one write at a time per repository, so the user can prepare a commit without leaving the app.

## Requirements

### Requirement: Staging files
Each entry in the unstaged group SHALL offer Stage and Discard, and each entry in the staged group SHALL offer Unstage. The actions SHALL be buttons on the entry, entries in its context menu, and entries in the command panel for the chosen file. Each group SHALL offer Stage all or Unstage all. Several entries chosen together SHALL be staged or unstaged together. Staging an untracked file SHALL add it; staging a deleted file SHALL stage its deletion; staging a renamed file SHALL stage both paths. Unstaging SHALL restore the index to `HEAD` for those paths, or remove them from the index before the first commit. The working tree SHALL NOT change when staging or unstaging.

#### Scenario: Stage a file
- **WHEN** the user chooses Stage on a modified file
- **THEN** the file moves to the staged group, and its working tree content is unchanged

#### Scenario: Unstage a file
- **WHEN** the user chooses Unstage on a staged file
- **THEN** the file moves back to the unstaged group, with its changes kept

#### Scenario: Stage all
- **WHEN** the unstaged group lists a modified, a deleted and an untracked file and the user chooses Stage all
- **THEN** all three are in the staged group, and the unstaged group is left out

#### Scenario: Before the first commit
- **WHEN** a repository has no commit yet and the user unstages a staged file
- **THEN** the file is untracked again and its content is unchanged

#### Scenario: By keyboard
- **WHEN** the file list has focus on an unstaged entry and the user opens its context menu with Shift+F10 and chooses Stage
- **THEN** the file is staged and the focus stays in the list

### Requirement: Staging hunks and lines
The source view of an unstaged diff SHALL offer Stage and Discard for each hunk, and the source view of a staged diff SHALL offer Unstage for each hunk. The user SHALL be able to choose single lines or a range of changed lines, by mouse or keyboard, and stage, unstage or discard only those. Lines that are not chosen SHALL stay as they are. The actions SHALL work in both layouts. They SHALL be unavailable, with a short reason, while whitespace is ignored, for an untracked, renamed, copied, binary, image, symbolic link or submodule entry, for a change of mode or type only, for part of an added or deleted file other than unstaging part of a new file, and in the rendered Markdown view. A choice that would join a line without a final newline to the next line SHALL be refused with a reason and change nothing. After the action the diff SHALL be read again and keep the user's place as far as the file allows.

#### Scenario: Stage one hunk
- **WHEN** an unstaged diff has two hunks and the user stages the second
- **THEN** the staged diff of that file holds the second hunk only, and the unstaged diff still shows the first

#### Scenario: Stage chosen lines
- **WHEN** a hunk replaces three lines with three others and the user chooses the first removed and the first added line and stages them
- **THEN** the staged diff shows only that one replacement, and the other two pairs stay unstaged

#### Scenario: Unstage lines
- **WHEN** the user chooses one added line in a staged diff and unstages it
- **THEN** that line leaves the staged diff and appears in the unstaged diff, and the working tree file is unchanged

#### Scenario: Whitespace ignored
- **WHEN** whitespace is ignored
- **THEN** the hunk and line actions are unavailable and say that they need whitespace to be shown

#### Scenario: Line endings kept
- **WHEN** a file with CRLF line endings has a hunk staged
- **THEN** the staged content keeps the file's line endings

### Requirement: Discarding changes
Discarding SHALL ask for confirmation first, in a dialog that names the files, or the number of lines, that will be lost and says that this cannot be undone. Discarding a tracked file SHALL restore it from the index. Discarding an untracked file SHALL delete it. Discarding a hunk or lines SHALL remove only those changes from the working tree. Cancelling SHALL change nothing. Discarding SHALL be available for unstaged changes only.

#### Scenario: Discard a file
- **WHEN** the user chooses Discard on a modified file and confirms
- **THEN** the file's unstaged changes are gone and the file leaves the unstaged group

#### Scenario: Cancel
- **WHEN** the user chooses Discard and then cancels the dialog with Escape
- **THEN** the file and its changes are unchanged

#### Scenario: Untracked file
- **WHEN** the user discards an untracked file
- **THEN** the dialog says that the file will be deleted, and after confirmation the file no longer exists

#### Scenario: Discard lines
- **WHEN** the user chooses two added lines in an unstaged diff, discards them and confirms
- **THEN** the dialog said that two lines will be lost, and the working tree file no longer holds them while its other changes remain

### Requirement: One write at a time
The app SHALL run at most one writing git command at a time for each repository, and further writes SHALL wait in order. While a write runs, its controls SHALL show that it is working, and the interface SHALL stay responsive. When git refuses or fails, the app SHALL show git's own message and SHALL NOT retry by itself. When another program holds the index lock, the message SHALL say so. After a write, the working tree lists, the open diff, the graph and the sidebar SHALL update at once, and the app SHALL NOT announce its own writes as changes made outside it.

#### Scenario: Quick clicks
- **WHEN** the user stages three files in quick succession
- **THEN** all three are staged, one after another, and none is lost

#### Scenario: Index locked
- **WHEN** another program holds `index.lock` and the user stages a file
- **THEN** git's message is shown, the file stays unstaged, and the app does not retry

#### Scenario: Own write
- **WHEN** the user stages a file
- **THEN** the lists update within a moment, and the status bar does not say that the repository was changed outside Switchyard

#### Scenario: Outside change during a write
- **WHEN** an agent edits another file while the app stages one
- **THEN** both changes show in the lists after the write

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
