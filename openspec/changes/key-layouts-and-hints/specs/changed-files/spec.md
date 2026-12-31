# Spec Delta

## MODIFIED Requirements

### Requirement: A key for each mode of the file list
Each mode of the file list SHALL be reached by a command with a key of its own in the key map: one key SHALL switch between the path list and the folder tree, one SHALL show OpenSpec, and one SHALL show All files. The keys SHALL work in the whole window, except in a text field. After such a switch the focus SHALL stay where it was, a collapsed panel that holds the list SHALL open, and the choice SHALL be remembered as a choice by the mouse is.

#### Scenario: All files by its key
- **GIVEN** the focus is in the file list, which shows the folder tree
- **WHEN** the user presses the key of All files
- **THEN** the list shows All files, the focus is still in the list, and the list shows All files after a restart

#### Scenario: The hint of the key
- **GIVEN** the key hints are shown
- **WHEN** the user looks at the buttons of the modes
- **THEN** the button All files carries the hint of its key, as the buttons of the other modes carry theirs

#### Scenario: From the graph
- **GIVEN** the focus is in the graph and a commit with changed files is chosen
- **WHEN** the user presses the key of All files
- **THEN** the list shows All files, and the focus is still in the graph

#### Scenario: In a text field
- **GIVEN** the focus is in the commit message
- **WHEN** the user types the letters of these keys
- **THEN** the letters land in the message, and the mode of the list does not change
