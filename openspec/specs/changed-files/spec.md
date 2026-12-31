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
The user SHALL be able to switch the file list between a path list, sorted by path, a folder tree, in which folders can be collapsed, and All files, which adds the unchanged files to the folder tree. Where the checkout has an OpenSpec folder, the mode OpenSpec SHALL stand between the folder tree and All files. A folder with a single subfolder SHALL be shown joined with it on one line. The chosen mode SHALL be remembered across restarts and SHALL apply to every file list.

#### Scenario: Switch to tree
- **WHEN** the user switches the file list to the folder tree
- **THEN** the files are grouped under their folders, a chain of single folders is shown on one line, and the choice is kept after a restart

#### Scenario: Collapse a folder
- **WHEN** the user collapses a folder in the tree
- **THEN** its files are hidden until the folder is expanded again

#### Scenario: Switch to all files
- **WHEN** the user switches the file list to All files and restarts the app
- **THEN** the file list shows All files after the restart

#### Scenario: Switch to OpenSpec
- **GIVEN** the checkout has an OpenSpec folder
- **WHEN** the user switches the file list to OpenSpec and restarts the app
- **THEN** the file list shows OpenSpec after the restart

### Requirement: Expand and collapse the whole file tree
In tree mode the file list SHALL offer keyboard-accessible Expand all and Collapse all buttons for all folders in the current list, including nested folders and all working tree groups. The actions SHALL preserve the current selection and open diff. The buttons SHALL be absent in path list mode.

#### Scenario: Collapse and reopen a nested tree
- **WHEN** the user collapses all folders with a nested file open
- **THEN** root files and top-level folder rows remain visible and the open diff stays in place
- **WHEN** the user expands all folders
- **THEN** every nested file is available again, including the marked selection

### Requirement: Choosing a file
Choosing an entry in a file list SHALL open that file's diff. The chosen entry SHALL be marked. The file list SHALL be usable with the keyboard: the up and down arrows move between entries and show the diff of the file that they reach at once, with the focus staying in the list; the command that goes in puts the focus into the diff; and the left and right arrows collapse and expand folders in the tree.

#### Scenario: Open by mouse
- **WHEN** the user clicks a file in the list
- **THEN** its diff opens and the entry is marked as chosen

#### Scenario: Open by keyboard
- **WHEN** the file list has focus and the user moves to an entry with the arrow keys
- **THEN** that file's diff opens, the entry is marked as chosen, and the focus is still in the list

#### Scenario: Go into the diff
- **GIVEN** the arrows brought the user to a file and its diff is shown
- **WHEN** the user presses the key that goes in
- **THEN** the focus is in the diff

#### Scenario: Held arrow
- **GIVEN** a commit with 200 changed files
- **WHEN** the user holds the down arrow and lets go
- **THEN** the list moved without stopping, and the diff that is shown is the one of the entry where the user stopped

#### Scenario: Folders and marks
- **WHEN** the arrows reach a folder, or the user extends a mark with Shift and an arrow
- **THEN** the folder is not opened or closed by the move, the diff in view stays, and the marks are as before this change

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

### Requirement: Links in All files
For the unstaged group, All files SHALL show the links of the working folder, also those that git ignores, as the one exception to its rule about ignored files. A link SHALL have its own icon and SHALL show its target. Its menu SHALL offer to open the target folder and to copy the target. Links inside ignored folders SHALL NOT be shown.

#### Scenario: Ignored link
- **WHEN** the working folder has an ignored link `openspec` to a folder of the main worktree and the user switches to All files
- **THEN** one row `openspec` shows the link icon and its target, collapsed

#### Scenario: Open the target
- **WHEN** the user chooses to open the target folder
- **THEN** the system's file manager shows that folder

#### Scenario: Target is gone
- **WHEN** the target of the link was deleted
- **THEN** the row says that the target is missing, and the menu does not offer to open it

### Requirement: Links without changes
When the working folder has no changes, All files of the checked-out commit SHALL show the links of the working folder in the same way, because there is no uncommitted changes row. All files of any other commit SHALL NOT show them.

#### Scenario: New worktree with an ignored link
- **WHEN** a worktree has no changes and an ignored link `docs`, and the user selects its checked-out commit and All files
- **THEN** `docs` is listed with its target, and the files behind it can be opened

### Requirement: Expanding a link
A link to a folder SHALL expand like a folder, and SHALL start expanded only when it has changes behind it, in at most ten folders. A link whose target is gone SHALL say so and SHALL NOT expand.

#### Scenario: Link with changes behind it
- **WHEN** git lists changes behind the link `plans`, and `docs` is an ignored link
- **THEN** `plans` starts expanded with those changes, and `docs` starts collapsed

### Requirement: Files behind a link
Expanding a link to a folder in All files SHALL list the files and folders of its target, read one level at a time. Opening such a file SHALL show it read-only, like an unchanged file, and the header SHALL say that it is behind a link. Only links that the app shows for the working folder SHALL be followed. A link inside the target SHALL be shown as a link and SHALL NOT be followed, and a `.git` entry SHALL NOT be listed.

#### Scenario: Read a shared document
- **WHEN** the working folder has an ignored link `docs`, and the user expands it and opens `doc-1.md`
- **THEN** the main view shows the document as it is in the target, rendered or as source like other Markdown files

#### Scenario: Link inside the target
- **WHEN** the target has a link to its own parent folder
- **THEN** that link is one row that does not expand

### Requirement: Nothing is changed through a link
The app SHALL NOT delete or change a file behind a link of the working folder on Discard. When a discard names such a file, the app SHALL discard nothing and SHALL say that the file is behind a link and where it is.

#### Scenario: Discard all with a link that is not ignored
- **WHEN** git lists the files behind the link `plans` as untracked and the user confirms Discard all
- **THEN** no file is discarded, the files in the target are unchanged, and the message names `plans` as a link

### Requirement: Discard never clears a taken place
When a committed file is to be restored and a folder, a junction or another file now takes its place or the place of one of its folders, the app SHALL discard nothing and SHALL name what is in the way. A folder that holds nothing but empty folders SHALL NOT be in the way. A symbolic link at the path itself and a submodule SHALL stay possible to discard as before.

#### Scenario: Junction where a committed file was
- **WHEN** git has the committed file `docs`, a junction `docs` stands there now, and the user discards the row `docs`
- **THEN** nothing is discarded, every file in the junction's target is unchanged, and the message says that a folder is in the way

#### Scenario: New file where a folder was
- **WHEN** `d/f.txt` was deleted with its folder, a new file `d` stands there, and the user discards `d/f.txt`
- **THEN** nothing is discarded and the new file stays

### Requirement: The cursor stays in view
After a move by keys in a file list, the row of the keyboard cursor SHALL be fully inside the list and below a pinned group header, also after the height of the list changed without a window resize. At the last row the list SHALL be scrolled to its end. A key that cannot move the cursor further, at the first or the last row, SHALL still bring the row of the cursor into view.

#### Scenario: The commit message box grew
- **GIVEN** the unstaged group holds more files than the list shows, and a commit message of many lines made the list shorter
- **WHEN** the user moves down by the arrow key to the last file
- **THEN** after each move the row of the cursor is fully inside the list, and at the last file the list is scrolled to its end

#### Scenario: The files of a commit
- **GIVEN** a selected commit with more files than the list shows
- **WHEN** the user expands or collapses the details of the commit and then moves down by the arrow key to the last file
- **THEN** after each move the row of the cursor is fully inside the list, and at the last file the list is scrolled to its end

#### Scenario: An arrow at the last row
- **GIVEN** the cursor is on the last row, and that row is out of view
- **WHEN** the user presses the down arrow
- **THEN** the list scrolls, and the row of the cursor is fully inside it

### Requirement: The list follows a change of its size
When the size of a file list changes while the keyboard is on it, a row of the cursor that was in view SHALL stay in view, and a row that the user had scrolled out of view SHALL NOT be brought back. A list that gets taller SHALL be filled with rows.

#### Scenario: The list gets taller again
- **GIVEN** a long commit message made the list short, and the list is scrolled to its end
- **WHEN** the user clears the message
- **THEN** rows fill the whole list, with no empty band at its bottom

#### Scenario: The list gets shorter under the cursor
- **GIVEN** the keyboard is on the list and the cursor is on a row near its bottom edge
- **WHEN** the list gets shorter so that this row would be cut off
- **THEN** the list scrolls, and the row of the cursor is fully inside it

#### Scenario: The user scrolled away from the cursor
- **GIVEN** the keyboard is on the list, and the user scrolled the list so that the row of the cursor is out of view
- **WHEN** the size of the list changes without an act of the user on the list
- **THEN** the list does not scroll to the cursor

### Requirement: A key for each mode of the file list
Each mode of the file list SHALL be reached by a command with a key of its own in the key map: one key SHALL switch between the path list and the folder tree, one SHALL show OpenSpec, and one SHALL show All files. The keys SHALL work in the whole window, except in a text field. After such a switch the focus SHALL stay where it was, a collapsed panel that holds the list SHALL open, and the choice SHALL be remembered as a choice by the mouse is.

#### Scenario: All files by its key
- **GIVEN** the focus is in the file list, which shows the folder tree
- **WHEN** the user presses the key of All files
- **THEN** the list shows All files, the focus is still in the list, and the list shows All files after a restart

#### Scenario: The hint of the key
- **GIVEN** the key hints are shown
- **WHEN** the user looks at the buttons of the modes
- **THEN** the button All files carries the hint of its key, as the buttons of the other modes carry theirs

#### Scenario: From the graph
- **GIVEN** the focus is in the graph and a commit with changed files is chosen
- **WHEN** the user presses the key of All files
- **THEN** the list shows All files, and the focus is still in the graph

#### Scenario: In a text field
- **GIVEN** the focus is in the commit message
- **WHEN** the user types the letters of these keys
- **THEN** the letters land in the message, and the mode of the list does not change
