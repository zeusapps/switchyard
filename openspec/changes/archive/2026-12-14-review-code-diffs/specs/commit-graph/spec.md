# Spec Delta

## MODIFIED Requirements

### Requirement: Selecting a commit
The user SHALL be able to select one commit with the mouse or the keyboard. The details panel SHALL initially show its subject and a compact summary with a keyboard-accessible control to expand or collapse details. Expanded details SHALL show the full message, author and committer with email and date, full hash with a copy button, and parents. Choosing a parent SHALL select it. Expanded details SHALL scroll independently and leave at least half of the panel for changed files at normal desktop sizes.

#### Scenario: Select by mouse
- **WHEN** the user clicks a commit row
- **THEN** the row is marked as selected and the panel shows its compact summary with details collapsed

#### Scenario: Select by keyboard
- **WHEN** the graph has focus and the user presses the up or down arrow, Page Up, Page Down, Home or End
- **THEN** the selection moves accordingly and the selected row is scrolled into view

#### Scenario: Review files with a long message
- **WHEN** the user expands details for a long commit with a file open
- **THEN** the entire message and metadata are reachable while the file list stays usable and the window does not scroll
- **WHEN** the user collapses details again
- **THEN** the same file stays selected and open, and the list retains its place as far as the viewport allows

#### Scenario: Go to a parent
- **WHEN** the user chooses a parent in the details panel
- **THEN** the parent commit becomes selected and is scrolled into view

#### Scenario: Nothing selected
- **WHEN** no commit is selected
- **THEN** the details panel says that nothing is selected

### Requirement: Uncommitted changes row
When the working tree of the open tab has uncommitted changes, the graph SHALL show a "WIP" row above every other row. It SHALL be connected to the checked-out commit with a dashed node and SHALL show how many files are modified, added and deleted, each with its own marker. The row SHALL be selectable with the mouse and the keyboard like a commit row, and selecting it SHALL show the working tree changes in the details panel.

#### Scenario: Changes present
- **WHEN** the working tree has modified, staged, deleted or untracked files
- **THEN** the top row shows separate counts of modified, added and deleted files, where untracked files count as added and a count of zero is left out, and is connected to the `HEAD` commit

#### Scenario: Clean working tree
- **WHEN** the working tree has no changes
- **THEN** no such row is shown

#### Scenario: Select the row
- **WHEN** the user clicks the uncommitted changes row, or moves the selection onto it with the up arrow or Home
- **THEN** the row is marked as selected and the details panel shows the working tree changes

#### Scenario: Working tree becomes clean
- **WHEN** the uncommitted changes row is selected and the working tree becomes clean, for example after a commit from a terminal
- **THEN** the row disappears, nothing is selected, and the details panel says so
