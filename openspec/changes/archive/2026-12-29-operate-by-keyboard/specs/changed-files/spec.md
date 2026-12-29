# Spec Delta

## MODIFIED Requirements

### Requirement: Choosing a file
Choosing an entry in a file list SHALL open that file's diff. The chosen entry SHALL be marked. The file list SHALL be usable with the keyboard: the up and down arrows move between entries and show the diff of the file that they reach at once, with the focus staying in the list; the command that goes in puts the focus into the diff; and the left and right arrows collapse and expand folders in the tree.

#### Scenario: Open by mouse
- **WHEN** the user clicks a file in the list
- **THEN** its diff opens and the entry is marked as chosen

#### Scenario: Open by keyboard
- **WHEN** the file list has focus and the user moves to an entry with the arrow keys
- **THEN** that file's diff opens, the entry is marked as chosen, and the focus is still in the list

#### Scenario: Go into the diff
- **GIVEN** the arrows brought the user to a file and its diff is shown
- **WHEN** the user presses the key that goes in
- **THEN** the focus is in the diff

#### Scenario: Held arrow
- **GIVEN** a commit with 200 changed files
- **WHEN** the user holds the down arrow and lets go
- **THEN** the list moved without stopping, and the diff that is shown is the one of the entry where the user stopped

#### Scenario: Folders and marks
- **WHEN** the arrows reach a folder, or the user extends a mark with Shift and an arrow
- **THEN** the folder is not opened or closed by the move, the diff in view stays, and the marks are as before this change
