# Spec Delta

## MODIFIED Requirements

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
