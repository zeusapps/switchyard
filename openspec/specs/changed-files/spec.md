# changed-files Specification

## Purpose

Lists the files that a commit, a stash or the working tree changed, so the user can see the extent of a change and open each file's diff.

## Requirements

### Requirement: Changed files of a commit
When a commit is selected, the details panel SHALL list its changed files below the commit summary. Each entry SHALL show the file's path, its kind of change (added, modified, deleted, renamed, copied or type changed), the previous path of a renamed or copied file, and the number of added and removed lines, or that the file is binary. The panel SHALL show the number of changed files and the total added and removed lines. Renamed files SHALL be detected as git detects them by default. Paths SHALL be shown exactly as they are named, including spaces and non-ASCII characters.

#### Scenario: Ordinary commit
- **WHEN** the user selects a commit that added one file, modified another and deleted a third
- **THEN** the details panel lists the three files, each with its kind of change and its line counts, and shows the totals

#### Scenario: Renamed file
- **WHEN** the selected commit moved a file to another folder and changed a few of its lines
- **THEN** the file is listed once as renamed, with its new and previous paths and the counts of the lines that changed

#### Scenario: Binary file
- **WHEN** the selected commit changed a binary file
- **THEN** the entry says that the file is binary instead of showing line counts

#### Scenario: Unusual names
- **WHEN** a changed file's name contains spaces, quotes or non-ASCII characters
- **THEN** the entry shows the name exactly as it is in the repository

#### Scenario: First commit
- **WHEN** the user selects a commit with no parent
- **THEN** all of its files are listed as added

#### Scenario: Commit with no changes
- **WHEN** the selected commit changed no files, such as an empty commit
- **THEN** the panel says that the commit changed no files

### Requirement: Changed files of a merge commit
A merge commit SHALL list its changes against its first parent, and the panel SHALL say that the list is against the first parent and name it.

#### Scenario: Merge of a branch
- **WHEN** the user selects a merge commit that brought in a branch which changed two files
- **THEN** the two files are listed, and the panel says the changes are shown against the first parent

### Requirement: Changed files of a stash
When a stash is selected, the details panel SHALL list the changes the stash saved against the commit it was made on, including the untracked files it saved, which SHALL be marked as untracked.

#### Scenario: Stash with tracked changes
- **WHEN** the user selects a stash that saved changes to two tracked files
- **THEN** the two files are listed with their kind of change and line counts

#### Scenario: Stash with untracked files
- **WHEN** the user selects a stash made with untracked files included
- **THEN** those files are listed as added and marked as untracked, together with the stash's tracked changes

### Requirement: Working tree changes
When the uncommitted changes row is selected, the details panel SHALL list the working tree's changes in two groups: unstaged changes (the working tree against the index) and staged changes (the index against `HEAD`). Untracked files SHALL appear in the unstaged group, marked as untracked. During a merge, rebase or cherry-pick, conflicted files SHALL be listed in their own group, marked as conflicted. A file with both staged and unstaged changes SHALL appear in both groups. An empty group SHALL be left out. The entries SHALL offer the staging actions that the staging capability describes; conflicted entries SHALL offer Open in editor and Mark resolved, as the merge progress capability describes, and no other staging action. Each group's header, with its count and its Stage all or Unstage all, SHALL stay at the top of the list while the group's entries scroll under it, in the path list and in the folder tree; when the next group's header reaches the top, it SHALL take the previous one's place.

#### Scenario: Staged and unstaged changes
- **WHEN** one file is staged, another is modified but not staged, and a new file is untracked
- **THEN** the staged group lists the first file, and the unstaged group lists the second and the untracked file, marked as untracked

#### Scenario: Partly staged file
- **WHEN** a file has staged changes and further unstaged changes
- **THEN** it is listed in both groups, and each entry opens its own diff

#### Scenario: Conflicted files
- **WHEN** a merge stopped with conflicts in a file
- **THEN** that file is listed in a conflicted group, marked as conflicted, and offers Open in editor and Mark resolved but no other staging action

#### Scenario: Ignored files
- **WHEN** files that git ignores are present in the working tree
- **THEN** they are not listed

#### Scenario: Long unstaged group
- **WHEN** 200 files are modified, 60 are staged, and the user scrolls halfway down the unstaged group
- **THEN** the Unstaged header with its count and Stage all stays at the top of the list, and Stage all works from there

#### Scenario: Next group arrives
- **WHEN** the user scrolls on until the Staged header reaches the top
- **THEN** the Staged header with Unstage all stays at the top and the Unstaged header has scrolled away

### Requirement: Path list and folder tree
The user SHALL be able to switch the file list between a path list, sorted by path, a folder tree, in which folders can be collapsed, and All files, which adds the unchanged files to the folder tree. A folder with a single subfolder SHALL be shown joined with it on one line. The chosen mode SHALL be remembered across restarts and SHALL apply to every file list.

#### Scenario: Switch to tree
- **WHEN** the user switches the file list to the folder tree
- **THEN** the files are grouped under their folders, a chain of single folders is shown on one line, and the choice is kept after a restart

#### Scenario: Collapse a folder
- **WHEN** the user collapses a folder in the tree
- **THEN** its files are hidden until the folder is expanded again

#### Scenario: Switch to all files
- **WHEN** the user switches the file list to All files and restarts the app
- **THEN** the file list shows All files after the restart

### Requirement: Expand and collapse the whole file tree
In tree mode the file list SHALL offer keyboard-accessible Expand all and Collapse all buttons for all folders in the current list, including nested folders and all working tree groups. The actions SHALL preserve the current selection and open diff. The buttons SHALL be absent in path list mode.

#### Scenario: Collapse and reopen a nested tree
- **WHEN** the user collapses all folders with a nested file open
- **THEN** root files and top-level folder rows remain visible and the open diff stays in place
- **WHEN** the user expands all folders
- **THEN** every nested file is available again, including the marked selection

### Requirement: Choosing a file
Choosing an entry in a file list SHALL open that file's diff. The chosen entry SHALL be marked. The file list SHALL be usable with the keyboard: the up and down arrows move between entries, Enter opens the diff, and the left and right arrows collapse and expand folders in the tree.

#### Scenario: Open by mouse
- **WHEN** the user clicks a file in the list
- **THEN** its diff opens and the entry is marked as chosen

#### Scenario: Open by keyboard
- **WHEN** the file list has focus and the user moves to an entry with the arrow keys and presses Enter
- **THEN** that file's diff opens

### Requirement: Large change lists
The file list SHALL stay responsive for a commit that changed at least 5,000 files and SHALL render only the entries near the visible area.

#### Scenario: Very large commit
- **WHEN** the user selects a commit that changed 5,000 files
- **THEN** the list shows its count and first entries, and scrolling through it shows every entry while the window keeps responding to input

### Requirement: Reading failures
When git cannot list a commit's changes, the details panel SHALL show git's message in place of the list and keep the commit summary.

#### Scenario: Git reports an error
- **WHEN** listing the changed files fails with an error from git
- **THEN** the panel shows git's message where the list would be, and the summary stays visible

### Requirement: All files
In All files mode the file list SHALL show the folder tree of the version under review, with changed and unchanged files together. Changed files SHALL keep their status badges and their order rules; unchanged files SHALL have no badge and SHALL look quieter than changed ones. Folders that contain changes SHALL start expanded, and other folders collapsed. The contents of a collapsed folder SHALL be read when the user first expands it, and that read SHALL NOT delay the rest of the list. Every folder shown expanded SHALL show its contents: when the user returns to All files from List or Tree, the folders the user had expanded SHALL be read again and shown, and a click on such a folder SHALL collapse it, not only make its contents appear. Files that git ignores and git's own folder SHALL NOT be listed.

The version under review SHALL be:

- for a commit, the commit itself, also when the working folder differs;
- for a merge commit, the merge commit;
- for a stash, the files the stash saved, with its untracked files;
- for a comparison, the second side;
- for the staged group, the index;
- for the unstaged group, the working folder: the files git tracks and the untracked files that git does not ignore.

A deleted file SHALL stay in its folder, marked as deleted. A renamed file SHALL appear once, at its new path. In the uncommitted changes, unchanged files SHALL appear only in the unstaged group, which All files shows also when it has no changes. Expand all SHALL expand the folders that are already read or contain changes, and SHALL NOT read the rest of the repository.

#### Scenario: Files beside a change
- **WHEN** a commit changed one file in `src/app` and the user switches to All files
- **THEN** `src/app` is expanded and lists the changed file with its badge and the other files of that folder without one, and the other top-level folders are collapsed

#### Scenario: Open a collapsed folder
- **WHEN** the user expands a folder without changes
- **THEN** its files and subfolders appear, all unchanged, and the rest of the list stays usable while they are read

#### Scenario: Back to All files
- **WHEN** the user expands a folder without changes in All files, switches to List or Tree, and returns to All files
- **THEN** that folder is still expanded and lists its files, and the first click on it collapses it

#### Scenario: Old commit
- **WHEN** the user selects a commit from before a file was deleted from the working folder
- **THEN** All files lists that file in that commit's folder, and opening it shows the version of that commit

#### Scenario: Deleted file
- **WHEN** a commit deleted a file
- **THEN** All files lists it in its folder, marked as deleted, beside the files that remain

#### Scenario: Working folder
- **WHEN** the uncommitted changes row is selected, one file is staged, and the working folder holds an ignored build folder
- **THEN** the staged group lists the staged file, the unstaged group lists the working folder's other files as unchanged, and the ignored folder is not listed

#### Scenario: Comparison
- **WHEN** two commits are compared and the user switches to All files
- **THEN** the unchanged files are those of the second commit

#### Scenario: Large folder
- **WHEN** the user expands a folder with 20,000 files
- **THEN** the list shows them and keeps responding to input while scrolling

#### Scenario: Expand all
- **WHEN** the user chooses Expand all in All files mode
- **THEN** the folders with changes and the folders already read are expanded, and no other folder is read

#### Scenario: Folder cannot be read
- **WHEN** reading a folder's contents fails
- **THEN** git's message appears under that folder, and the rest of the list stays usable
