## ADDED Requirements

### Requirement: Commit box at every panel width
The commit box SHALL fit inside the details panel at every width the panel can take, from its narrowest to its widest: no control is cut off or drawn outside the box. When the controls do not fit on one line, they SHALL wrap or shorten their labels while keeping their accessible names and keyboard shortcuts.

#### Scenario: Narrowest panel
- **WHEN** the details panel is dragged to its narrowest width
- **THEN** Draft, Commit and Amend are fully inside the commit box and can be used with the mouse and the keyboard
