# Spec Delta

## ADDED Requirements

### Requirement: Keys named in text
A tooltip, a sentence or a text for a screen reader that names a key SHALL write the key in the words of its keycaps on that system, with "+" between the keys of one stroke. This SHALL hold for the keys of the key map and for the keys that belong to one control and cannot be changed, such as Enter in the search of commits and Tab in a name field.

#### Scenario: The search of commits
- **GIVEN** the search of commits is open
- **WHEN** the pointer rests on each of its three buttons
- **THEN** the tooltips read "Previous match (Shift+Enter)", "Next match (Enter)" and "Close search (Esc)"

#### Scenario: The completion of a name
- **GIVEN** a name field offers the rest of a name
- **WHEN** a screen reader reads the status of the field
- **THEN** it reads "Press Tab to complete" and the whole name

#### Scenario: The same button in two places
- **GIVEN** no repository is open and "Open repository" has the key Ctrl+O
- **WHEN** the pointer rests on the button "Open repository" of the empty view
- **THEN** its tooltip reads "Open repository (Ctrl+O)", as the tooltip of the same button of the tab bar does

#### Scenario: On a Mac
- **GIVEN** the app runs on macOS and "Open repository" has the key Command+O
- **WHEN** the pointer rests on a button "Open repository"
- **THEN** its tooltip reads "Open repository (Command+O)"
