# Spec Delta

## ADDED Requirements

### Requirement: The cursor stays in view
After a move by keys in a file list, the row of the keyboard cursor SHALL be fully inside the list and below a pinned group header. This SHALL hold also after the height of the list changed without a resize of the window. At the last row the list SHALL be scrolled to its end. When the list gets shorter while the keyboard is on it, the row of the cursor SHALL come back into view. When the list gets taller, its rows SHALL fill it.

#### Scenario: The commit message box grew
- **GIVEN** the unstaged group holds more files than the list shows, and a commit message of many lines made the list shorter
- **WHEN** the user moves down by the arrow key to the last file
- **THEN** after each move the row of the cursor is fully inside the list, and at the last file the list is scrolled to its end

#### Scenario: The list gets taller again
- **GIVEN** a long commit message made the list short, and the list is scrolled to its end
- **WHEN** the user clears the message
- **THEN** rows fill the whole list, with no empty band at its bottom

#### Scenario: The list gets shorter under the cursor
- **GIVEN** the keyboard is on the list and the cursor is on a row near its bottom edge
- **WHEN** the list gets shorter so that this row would be cut off
- **THEN** the list scrolls, and the row of the cursor is fully inside it

#### Scenario: The files of a commit
- **GIVEN** a selected commit with more files than the list shows
- **WHEN** the user expands or collapses the details of the commit and then moves down by the arrow key to the last file
- **THEN** after each move the row of the cursor is fully inside the list, and at the last file the list is scrolled to its end
