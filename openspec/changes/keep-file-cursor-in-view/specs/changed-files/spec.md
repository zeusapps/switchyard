# Spec Delta

## ADDED Requirements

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
