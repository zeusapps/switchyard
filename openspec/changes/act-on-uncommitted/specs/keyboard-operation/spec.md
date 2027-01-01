# Spec Delta

## MODIFIED Requirements

### Requirement: Key hints in dialogs
In a dialog, the button that Escape stands for SHALL show Escape, and the button that Enter would press now SHALL show Enter. The hint of Enter SHALL follow the focus and SHALL NOT stand on a button that Enter does not press. The setting that hides the hints of buttons SHALL hide these too. A button SHALL be as wide as its name and the hints that it shows, with no free room for a hint that it does not show.

#### Scenario: Close a tab
- **WHEN** the question to close a tab opens
- **THEN** "Cancel" shows Escape and "Close tab" shows Enter

#### Scenario: A question that loses work
- **GIVEN** a question whose confirmation loses work, with the focus on "Cancel"
- **WHEN** the dialog is shown
- **THEN** Enter is shown on "Cancel" and not on the button that loses work

#### Scenario: The focus moves
- **GIVEN** that question, for which Enter also presses the confirmation when it has the focus
- **WHEN** the user presses Tab until the confirmation has the focus
- **THEN** Enter is shown on the confirmation and no longer on "Cancel"

#### Scenario: A field of a prompt
- **GIVEN** a prompt whose name field has the focus and holds a valid name
- **WHEN** the user looks at its buttons
- **THEN** the button that confirms shows Enter

#### Scenario: No room for a hint that is not shown
- **GIVEN** a question with the focus on its confirmation
- **WHEN** the user looks at "Cancel"
- **THEN** the button ends after the hint of Escape, with the same space as before its name

## ADDED Requirements

### Requirement: A click on a dialog keeps the focus
A click on a part of a dialog that is no control SHALL leave Enter with the control that had the focus. Text in a dialog SHALL stay selectable.

#### Scenario: A click on the text
- **GIVEN** a question with the focus on its confirmation
- **WHEN** the user clicks the text of the question
- **THEN** Enter is still shown on the confirmation, and pressing it confirms
