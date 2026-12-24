# repository-tabs Specification

## Purpose
Lets the user open git repositories in tabs and find them open again after a restart. It also says what happens when a folder cannot be opened.

## Requirements

### Requirement: Opening a repository
The app SHALL open a repository from a folder that the user chooses in the system folder dialog. A folder inside a working tree SHALL open that working tree's top folder. Opening SHALL NOT change the repository.

#### Scenario: Choose a folder
- **WHEN** the user chooses "Open repository" in the empty main view or the tab bar, or presses Ctrl+O (Cmd+O on macOS), and picks the top folder of a working tree
- **THEN** a new tab for that repository opens, becomes active and shows its graph

#### Scenario: Subfolder
- **WHEN** the user picks a folder inside a working tree
- **THEN** the tab opens for the top folder of that working tree

#### Scenario: Cancel
- **WHEN** the user closes the folder dialog without choosing
- **THEN** nothing opens and the current tab stays active

#### Scenario: Already open
- **WHEN** the user opens a working tree that already has a tab
- **THEN** that tab becomes active and no second tab opens

#### Scenario: Not a repository
- **WHEN** the chosen folder is not inside a git working tree
- **THEN** no tab opens and the app says that the folder is not a git repository

#### Scenario: Bare repository
- **WHEN** the chosen folder is a bare repository or a repository's git folder
- **THEN** no tab opens and the app says that bare repositories and git folders cannot be opened

#### Scenario: Git refuses the repository
- **WHEN** git refuses to read the repository, for example because of its ownership check
- **THEN** no tab opens and the app shows git's own message

#### Scenario: Repository left unchanged
- **WHEN** a repository is opened and its graph, sidebar and commits are browsed
- **THEN** no file in its working tree or git folder is created, changed or removed by the app

### Requirement: Opening from the command line
The app SHALL accept one folder as a command-line argument and open it as a tab, the same way as a chosen folder. A relative path SHALL be resolved against the folder the command was started in.

#### Scenario: Start with a folder
- **WHEN** the app is not running and the user runs `switchyard <folder>` for a working tree
- **THEN** the app starts with its remembered tabs plus a tab for that folder, and that tab is active

#### Scenario: Folder that cannot be opened
- **WHEN** the folder given on the command line is not a repository or does not exist
- **THEN** the app starts normally and says why the folder could not be opened

### Requirement: Repository tabs
Each open working tree SHALL have one tab with its folder name, its short name in a group, or the name that the user gave it, and its full path on hover. The user SHALL switch, close and reorder tabs with the mouse and the keyboard. Tabs outside a group with the same folder name SHALL also show their parent folder, unless renamed. Closing a tab SHALL ask first, naming the tab. The button that a tab offers when its repository cannot be shown SHALL close it without a question.

#### Scenario: Switch
- **WHEN** the user clicks a tab, or presses Ctrl+Tab or Ctrl+Shift+Tab
- **THEN** that tab, or the next or previous one, becomes active and the sidebar, graph and details panel show its repository

#### Scenario: Close
- **WHEN** the user closes the active tab with its close button, a middle click, its menu, the command panel or Ctrl+W (Cmd+W on macOS), and confirms the question
- **THEN** the tab is removed and the neighbouring tab becomes active, or the main view shows that no repository is open when it was the last one

#### Scenario: Cancel closing
- **WHEN** the question is shown and the user chooses Cancel or presses Escape
- **THEN** the tab stays open, and the selection, the open file, the scroll position and the focus are as before

#### Scenario: Close another tab
- **WHEN** the user closes a tab that is not active
- **THEN** the question names that tab, and the active tab does not change

#### Scenario: Tab disappears
- **WHEN** the question is shown and the tab closes in another way
- **THEN** the question closes and no other tab is closed

#### Scenario: Reorder
- **WHEN** the user drags a tab to another place, or presses Ctrl+Shift+Page Up or Ctrl+Shift+Page Down
- **THEN** the tab moves there, or one place left or right, and the new order is remembered

#### Scenario: Reorder inside a group
- **WHEN** the user moves a tab of a group with the mouse or the keyboard
- **THEN** it changes places only with the other worktrees of its group, and Main stays first

#### Scenario: Move past the edge of a group
- **WHEN** the active tab cannot move further inside its group and the user presses the same shortcut again
- **THEN** the whole group moves one place past the next tab or group

#### Scenario: Same folder names
- **WHEN** two open working trees of different repositories have folders with the same name and neither is in a group
- **THEN** each tab label also shows its parent folder

#### Scenario: Renamed tab
- **WHEN** one of two single tabs with the same folder name was renamed
- **THEN** it shows only its new name, and the other shows its folder name alone

### Requirement: Remembered tabs
The app SHALL remember the open tabs, their order and the active tab between runs.

#### Scenario: Restart
- **WHEN** the user closes the app with tabs open and starts it again
- **THEN** the same tabs open in the same order and the same tab is active

#### Scenario: Folder gone
- **WHEN** a remembered repository folder no longer exists or is no longer a repository
- **THEN** its tab opens with a message that says so and offers to close the tab, and the other tabs work normally
