## MODIFIED Requirements

### Requirement: No generic browser menu
The browser's own menu SHALL NOT appear, except in text fields and on selected text, where it SHALL keep cut, copy and paste.

#### Scenario: Empty area
- **WHEN** the user right-clicks an area without an item
- **THEN** no menu appears

#### Scenario: Text field
- **WHEN** the user right-clicks in the search box
- **THEN** the usual menu with paste appears

#### Scenario: Selected text
- **WHEN** the user selects text in a diff and right-clicks the selection
- **THEN** the usual menu with copy appears

#### Scenario: Right click on an item's name on a Mac
- **WHEN** the user right-clicks the name of a tab, or another item with a menu, on a Mac, where the click also selects the word under the pointer
- **THEN** the item's own menu appears, not the browser's menu for selected text
