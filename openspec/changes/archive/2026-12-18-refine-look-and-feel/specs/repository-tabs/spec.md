# Spec Delta

## MODIFIED Requirements

### Requirement: Repository tabs
Each open repository SHALL have one tab labelled with its folder name and showing its full path on hover. The user SHALL be able to switch, close and reorder tabs with the mouse and the keyboard. Two tabs with the same folder name SHALL be told apart by their parent folder. Closing a tab SHALL ask for confirmation first, with a question that names the tab. The button that a tab offers when its repository cannot be shown SHALL close it without a question.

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

#### Scenario: Same folder names
- **WHEN** two open working trees have folders with the same name
- **THEN** each tab label also shows its parent folder
