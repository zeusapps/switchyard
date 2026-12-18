# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: All files
In All files mode the file list SHALL show the folder tree of the version under review, with changed and unchanged files together. Changed files SHALL keep their status badges and their order rules; unchanged files SHALL have no badge and SHALL look quieter than changed ones. Folders that contain changes SHALL start expanded, and other folders collapsed. The contents of a collapsed folder SHALL be read when the user first expands it, and that read SHALL NOT delay the rest of the list. Files that git ignores and git's own folder SHALL NOT be listed.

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
