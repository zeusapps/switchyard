# repository-tabs Specification Delta

## MODIFIED Requirements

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
