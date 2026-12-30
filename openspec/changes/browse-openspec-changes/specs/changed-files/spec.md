# Spec Delta

## MODIFIED Requirements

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
