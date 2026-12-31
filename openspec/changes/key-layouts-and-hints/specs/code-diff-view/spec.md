# Spec Delta

## ADDED Requirements

### Requirement: Buttons for the changes of a diff
A diff that is shown as code SHALL offer buttons for the previous and the next change, with their key hints, and SHALL say which change the last step landed on and how many there are. A button SHALL move as the key of its command does inside the file, and SHALL be unavailable where the file has no change in its direction. A file without changes SHALL NOT offer them.

#### Scenario: Step by the button
- **GIVEN** the diff of a code file with seven changes, on the first change
- **WHEN** the user chooses "Next change"
- **THEN** the second change is shown in the middle of the view, and the counter says 2 of 7

#### Scenario: The key and the button agree
- **GIVEN** the user went to the third change by the key
- **WHEN** the user looks at the counter and chooses "Previous change"
- **THEN** the counter said 3 of 7, and the second change is shown

#### Scenario: At the last change
- **GIVEN** the last change of the file is the current one
- **WHEN** the user looks at the buttons
- **THEN** "Next change" is unavailable, and the key still goes on to the next file

#### Scenario: An unchanged file
- **WHEN** the user opens an unchanged file
- **THEN** the view shows no buttons for changes
