# worktree-tabs Specification

## Purpose
Shows the open worktrees of one repository as one group of tabs, so that the user can see and switch between the places where agents work.

## Requirements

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

### Requirement: Group order
The tabs of a group SHALL stay next to each other, with Main first. A worktree that is opened SHALL be placed at the end of its group. The user SHALL be able to move the whole group. The order SHALL be remembered between runs.

#### Scenario: Open another worktree
- **WHEN** the user opens a worktree of a repository whose group is followed by other tabs
- **THEN** its tab appears at the end of that group and becomes active

#### Scenario: Move a group
- **WHEN** the user drags the project name of a group past another tab or group
- **THEN** all tabs of the group move together

#### Scenario: Tabs from an older version
- **WHEN** the app starts with remembered tabs of one repository that are apart from each other
- **THEN** they are shown together at the place of the first one

### Requirement: Mark for uncommitted changes
A tab whose working tree has uncommitted changes, untracked files included, SHALL carry a mark that does not depend on color alone, with the number of changed files on hover and for a screen reader. The mark SHALL follow changes made outside the app, also for tabs that are not active and were not shown since the start.

#### Scenario: An agent edits files
- **WHEN** a program changes a file in the worktree of a tab that is not active
- **THEN** that tab gets the mark within a few seconds, and the active tab does not change

#### Scenario: Changes committed
- **WHEN** all changes of that worktree are committed
- **THEN** the mark goes away

#### Scenario: After a start
- **WHEN** the app starts with several remembered tabs
- **THEN** each tab whose worktree has changes gets its mark without being opened

### Requirement: Removed worktree
A tab whose worktree was removed SHALL say that the worktree was removed and SHALL offer to open the main worktree, which also closes this tab, or to close the tab. A worktree counts as removed when its folder is gone, or when the folder is left but is no longer a worktree. This SHALL hold also when it was removed while the app was closed. The app SHALL NOT close the tab by itself.

#### Scenario: Removed while open
- **WHEN** the worktree of an open tab is removed outside the app
- **THEN** the tab says that the worktree was removed, names its path, and offers Open main worktree and Close tab

#### Scenario: Open the main worktree
- **WHEN** the user chooses Open main worktree
- **THEN** the main worktree's tab becomes active, opened if needed, and the tab of the removed worktree closes without a question

#### Scenario: Files left behind
- **WHEN** a removal stopped halfway, so that the folder still has files but is no longer a worktree
- **THEN** the tab shows the same message and says that files are left in the folder

#### Scenario: Removed while the app was closed
- **WHEN** the app starts with a remembered worktree tab whose worktree was removed meanwhile
- **THEN** the tab shows the same message in its group

#### Scenario: Main worktree gone too
- **WHEN** the main worktree's folder does not exist either
- **THEN** only Close tab is offered

#### Scenario: Folder of a plain repository gone
- **WHEN** the folder of a main worktree no longer exists
- **THEN** the tab says that the folder is gone, as before

### Requirement: Many tabs
When the tabs do not fit in the bar, the user SHALL be able to scroll them, and the active tab SHALL be brought into view whenever it changes.

#### Scenario: Switch to a tab out of view
- **WHEN** the user switches with the keyboard to a tab that is outside the visible part of the bar
- **THEN** the bar scrolls until that tab is fully visible

### Requirement: Group color
Each group SHALL have a color of its own on its project name, its frame and the border of its selected tab, one of eight colors of the current color theme. A project that gets its first group SHALL take a color that no other open group or single tab uses while one is free. The user SHALL be able to choose another. The color SHALL be remembered for the repository, also between runs and after its tabs were closed. The project name SHALL stay readable in every color theme.

#### Scenario: Two projects
- **WHEN** worktrees of two projects are opened for the first time
- **THEN** their groups have different colors

#### Scenario: Choose a color
- **WHEN** the user chooses another color in the group's menu
- **THEN** the group shows it at once, and has it after a restart

#### Scenario: Selected tab in a group
- **WHEN** a tab inside a group is selected
- **THEN** its border has the group's color, and a selected tab without a color keeps the ordinary border

#### Scenario: Closed and opened again
- **WHEN** all tabs of a project are closed and one of its worktrees is opened later
- **THEN** its group has the color that it had before

#### Scenario: More than eight groups
- **WHEN** a ninth project gets its first group while all eight colors are in use
- **THEN** it gets one of the colors that the fewest open groups use

#### Scenario: Another color theme
- **WHEN** the user switches the color theme
- **THEN** each group keeps its place in the eight colors and shows the color of the new theme

### Requirement: Color of a single tab
A tab outside a group SHALL show the remembered color of its repository, and SHALL have no color when none is remembered. The app SHALL NOT choose a color for it. The tab's context menu and the command panel SHALL offer the eight colors and No color. A chosen color SHALL be remembered for the repository, and No color SHALL remove it.

#### Scenario: Repository opened alone
- **WHEN** a repository without a remembered color is opened and forms no group
- **THEN** its tab has no color, also after a restart

#### Scenario: Choose a color for a single tab
- **WHEN** the user chooses a color in the tab's menu
- **THEN** the tab shows it at once, and has it after a restart

#### Scenario: No color
- **WHEN** the user chooses No color for a single tab that has one
- **THEN** the tab looks like any tab without a color, also after a restart

### Requirement: One color for a project
A project SHALL have one remembered color, whether its tabs form a group or not.

#### Scenario: A group shrinks to one tab
- **WHEN** all tabs of a group but one are closed
- **THEN** the tab that is left shows the color of the group

#### Scenario: A single tab becomes a group
- **WHEN** a second worktree of a repository whose tab has a color is opened
- **THEN** the group has that color

#### Scenario: A group forms after No color
- **WHEN** a repository without a remembered color forms a group
- **THEN** the group gets a color as any new group does

#### Scenario: Folder without a known repository
- **WHEN** a single tab's folder is missing and its repository is not known
- **THEN** the tab's menu offers no colors

### Requirement: Group menu
A right click on the project name, or a Ctrl+click on macOS, SHALL open a menu for the group: choose its color, open all worktrees, fetch, copy the path of the main worktree, and close the group. It SHALL offer to close the removed worktrees when there are any, and to close all but Main when Main and another tab are open. The command panel SHALL offer the same for the group of the active tab and SHALL name the project.

#### Scenario: Open the menu
- **WHEN** the user right-clicks the project name
- **THEN** the group's menu appears, and the active tab does not change

#### Scenario: Open all worktrees
- **WHEN** the user chooses Open all worktrees and two worktrees of the project have no tab
- **THEN** both get a tab at the end of the group, and the active tab does not change

#### Scenario: Worktree that cannot be opened
- **WHEN** the folder of a listed worktree is gone
- **THEN** Open all worktrees leaves it out and opens the others

#### Scenario: All worktrees are open
- **WHEN** every worktree of the project has a tab
- **THEN** Open all worktrees cannot be chosen

#### Scenario: Fetch
- **WHEN** the user chooses Fetch for a group that is not active
- **THEN** the repository is fetched once, and a failure is shown to the user

### Requirement: Close several tabs
Close group and Close all but Main SHALL ask one question that names the project and the number of tabs, and SHALL then close these tabs together. Close removed worktrees SHALL close them without a question. Closing tabs SHALL NOT change a worktree or its files. Tabs of other projects SHALL stay as they are.

#### Scenario: Close a group
- **WHEN** the user chooses Close group and confirms
- **THEN** all tabs of the group close, the other tabs stay, and the worktrees are still on the disk

#### Scenario: Cancel
- **WHEN** the user cancels the question
- **THEN** no tab closes

#### Scenario: The active tab is in the group
- **WHEN** the closed group held the active tab and other tabs are open
- **THEN** a neighbor of the group becomes active

#### Scenario: Close all but Main
- **WHEN** the user chooses Close all but Main and confirms
- **THEN** only the main worktree's tab is left, and it is active if a closed tab was

#### Scenario: Close removed worktrees
- **WHEN** two tabs of the group say that their worktree was removed and the user chooses Close removed worktrees
- **THEN** both close without a question, and the others stay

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

### Requirement: One history for the tabs of a repository

The open tabs of one repository SHALL show the same commits, branches, tags and stashes. After a change in the repository the app SHALL read the history once for all tabs whose worktree has a branch checked out, or stands on the tip of a branch or a tag, and every one of these tabs SHALL show the result. What belongs to one worktree SHALL stay its own: the checked-out branch or commit, the uncommitted changes, the selection and the place in the list.

#### Scenario: A commit in one worktree shows in the others

- **WHEN** two worktrees of one repository are open as tabs, each with a branch checked out, and a commit is made in one of them
- **THEN** both tabs show the new commit, and the history was read once, not once for each tab

#### Scenario: Each tab keeps its own checked-out branch

- **WHEN** two worktrees of one repository are open as tabs with different branches checked out
- **THEN** each tab marks its own branch as checked out and shows its own uncommitted changes

#### Scenario: A second tab opens without a new read

- **WHEN** the tab of a worktree with a branch checked out is opened while another tab of the same repository already shows the history, and nothing changed in between
- **THEN** the new tab shows the history without reading it again

#### Scenario: Closing a tab leaves the others whole

- **WHEN** one of several tabs of a repository is closed
- **THEN** the other tabs keep showing the history, and still refresh after the next change

#### Scenario: The place in the list stays

- **WHEN** a tab is scrolled down with a commit selected, and a commit made in another worktree refreshes the history
- **THEN** the tab keeps its selected commit and its place, as after a change of its own

### Requirement: A worktree detached on another commit

A tab whose worktree is detached on a commit that is the tip of no branch or tag MAY read the history for itself. It SHALL still show every commit, branch, tag and stash that the other tabs of the repository show.

#### Scenario: A worktree detached on an older commit of a branch

- **WHEN** one worktree is detached on a commit that a branch contains and that is the tip of no branch or tag, another worktree of the repository is open too, and a commit is made in that other worktree
- **THEN** both tabs show the new commit, and the detached tab may have read the history for itself

### Requirement: A tab with commits of its own

A tab whose worktree has checked out a commit that no branch, tag or stash reaches SHALL still show that commit and its ancestors. The other tabs of the repository SHALL NOT show them until a branch or a tag reaches them.

#### Scenario: Detached commit in one worktree

- **WHEN** one worktree has checked out a commit that no branch, tag or stash reaches, and another worktree of the repository is open too
- **THEN** the first tab shows that commit in its history, and the second tab does not

#### Scenario: The commit gets a branch

- **WHEN** a branch is created on that commit
- **THEN** both tabs show the commit and the branch
