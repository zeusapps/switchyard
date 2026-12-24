# worktree-tabs Specification Delta

## ADDED Requirements

### Requirement: Rename a tab of a group
The menu of a tab in a group, and the command panel for the active tab, SHALL offer Rename. The name SHALL belong to the worktree's folder and SHALL be remembered between runs and after the tab was closed. Only the label in the app SHALL change. Questions, command panel entries and messages that name the tab SHALL use the new name. The command panel's entry that goes to the tab SHALL also be found by the folder name.

#### Scenario: Rename a worktree tab
- **WHEN** the user renames the tab `ABC-101` to `Login page`
- **THEN** the tab shows `Login page`, its hover still shows the full path, and the folder, its branch and the sidebar are as before

#### Scenario: Remembered
- **WHEN** a renamed tab is closed and its worktree is opened again after a restart
- **THEN** the tab shows the name that the user gave

#### Scenario: Find it by its folder
- **WHEN** the tab of the folder `ABC-101` is named `Login page` and the user types `ABC-101` in the command panel
- **THEN** the entry that goes to this tab is found

#### Scenario: Close question
- **WHEN** the user closes a renamed tab
- **THEN** the question names the tab by its new name

### Requirement: Rename a project
The group's menu, the menu of a single tab, and the command panel SHALL offer to rename the project. A project SHALL have one name, whether its tabs form a group or not: a group shows it in front of its tabs, and a single tab shows it as its label. The name SHALL belong to the repository and SHALL be remembered between runs. It SHALL NOT change how the names of the group's other tabs are shortened.

#### Scenario: Rename a group
- **WHEN** the user renames the project of a group to `Shop`
- **THEN** the group begins with `Shop`, and its tabs keep their names

#### Scenario: A renamed single tab becomes a group
- **WHEN** a single tab was named `Shop` and a second worktree of its repository is opened
- **THEN** the group is named `Shop`, and the first tab is named `Main` in it

#### Scenario: A group shrinks to its main worktree
- **WHEN** all tabs of the group `Shop` but Main are closed
- **THEN** the single tab that is left shows `Shop`

#### Scenario: Folder without a known repository
- **WHEN** a single tab's folder is missing and its repository is not known
- **THEN** the tab's menu does not offer Rename

### Requirement: Type a name in place
Rename SHALL turn the label into a text field with the shown name selected. Enter, and leaving the field, SHALL save the name; Escape SHALL keep the old one. An empty name, or the ordinary one, SHALL bring the ordinary name back. Spaces around a name SHALL be dropped, and a name SHALL have at most 100 characters. While the user types, keys SHALL NOT act on the app, and changes of the tabs SHALL NOT end or change the typing.

#### Scenario: Cancel
- **WHEN** the user types a name and presses Escape
- **THEN** the label is as before, and the focus is back where it was

#### Scenario: Back to the ordinary name
- **WHEN** the user empties the field and presses Enter
- **THEN** the tab or the group shows its ordinary name, also after a restart

#### Scenario: Another tab changes meanwhile
- **WHEN** an agent changes files in a worktree of another tab while the user types
- **THEN** that tab gets its mark, and the typed text and the cursor stay

#### Scenario: The tab closes meanwhile
- **WHEN** the tab that is being renamed closes in another way
- **THEN** the field goes away and no name is saved

#### Scenario: Name cannot be saved
- **WHEN** the preferences file cannot be written
- **THEN** the old label is shown, and the app says that the name was not saved

## MODIFIED Requirements

### Requirement: Grouped tabs
Open tabs that belong to the same repository SHALL form one visual group. The group SHALL begin with the project name, which is the folder name of the main worktree unless the user gave another. Belonging SHALL be decided by the repository, not by folder names. A repository whose only open tab is its main worktree SHALL keep a plain tab with no group.

#### Scenario: Main worktree and two others
- **WHEN** the main worktree `Project` and the worktrees `Project-worktrees/ABC-101` and `Project-worktrees/ABC-117` are open
- **THEN** one group shows `Project`, then the tabs `Main`, `ABC-101` and `ABC-117`

#### Scenario: Worktree without the main one
- **WHEN** only the worktree `Project-worktrees/ABC-101` is open
- **THEN** it is shown in a group named `Project`

#### Scenario: Only the main worktree
- **WHEN** the main worktree is the only open tab of its repository
- **THEN** it is a plain tab with its folder name

#### Scenario: Unrelated repositories
- **WHEN** two separate clones in folders with similar names are open
- **THEN** they are not grouped

### Requirement: Short names
In a group the main worktree SHALL be named `Main`. Another worktree SHALL be named by its folder, without a leading project name and the separator after it. When two names in a group are the same, ignoring case, those tabs SHALL show their full folder names, and their parent folders when these are the same too. A name given by the user SHALL be shown unchanged. Hovering SHALL show the full path. Questions and command panel entries that name a tab of a group SHALL name the project too.

#### Scenario: Project name in the folder
- **WHEN** the worktree folder of `Project` is named `Project-fix`
- **THEN** its tab is named `fix`

#### Scenario: Folder without the project name
- **WHEN** the worktree folder is named `ABC-101`
- **THEN** its tab is named `ABC-101`

#### Scenario: Same short names
- **WHEN** the group holds worktrees in the folders `Project-fix` and `fix`
- **THEN** their tabs show `Project-fix` and `fix`

#### Scenario: Close question
- **WHEN** the user closes the tab `ABC-101` of the group `Project`
- **THEN** the question names both `Project` and `ABC-101`

#### Scenario: Renamed tab beside the same ordinary name
- **WHEN** a tab was renamed to `fix` and another worktree of the group has the ordinary name `fix`
- **THEN** both show `fix`
