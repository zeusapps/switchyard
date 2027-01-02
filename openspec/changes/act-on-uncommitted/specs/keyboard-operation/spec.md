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

### Requirement: The mouse does not move Enter in a dialog
In a dialog, a press, a hold, a drag or a click of the mouse SHALL leave Enter, its hint, the focus ring and the width of every button as they were, on a button too. Only a click into a field or another control that takes input, on a button that fills a field or opens a page with one, or one that takes away the control with Enter, SHALL move the focus. Text in a dialog SHALL stay selectable.

#### Scenario: A press on another button
- **GIVEN** a question with Enter on its confirmation
- **WHEN** the user holds the mouse down on "Cancel"
- **THEN** Enter is still shown on the confirmation and not on "Cancel", and no button changes its width

#### Scenario: A press that is taken back
- **GIVEN** the mouse is down on "Cancel"
- **WHEN** the user moves it away from the button, releases it and presses Enter
- **THEN** the confirmation is carried out

#### Scenario: A click on the text
- **GIVEN** a question with Enter on its confirmation
- **WHEN** the user clicks the text of the question, or selects some of it
- **THEN** Enter is still shown on the confirmation, and pressing it confirms

#### Scenario: A press on a disabled button
- **GIVEN** a prompt with the focus in its field and a disabled confirmation
- **WHEN** the user clicks the disabled button
- **THEN** the field still has the focus

### Requirement: Enter does not pass to another action
When something takes away or disables the control that has Enter, Enter SHALL NOT go to a button that acts or that closes the dialog, unless the dialog shows a new view with a button of its own for Enter. A button that refuses Enter, because work would be lost, SHALL refuse it with Shift, Ctrl, Alt or Cmd too.

#### Scenario: The button with Enter goes away
- **GIVEN** the update panel with Enter on "Check for updates"
- **WHEN** the user clicks that button and it becomes disabled
- **THEN** Enter does not stand on "Install update"

#### Scenario: A draft started with Enter
- **GIVEN** the stash prompt with a typed name and Enter on "Draft"
- **WHEN** the user presses Enter twice
- **THEN** the draft starts, and the prompt stays open with the name

#### Scenario: Shift+Enter on a removal that loses work
- **GIVEN** the removal of a worktree with changes, with the focus on the button that removes it
- **WHEN** the user presses Shift+Enter
- **THEN** nothing is removed

### Requirement: A click beside a dialog closes it
Only a click that begins and ends beside the dialog SHALL close it.

#### Scenario: A drag past the edge
- **GIVEN** a prompt with a typed name
- **WHEN** the user selects text and releases the mouse beside the dialog
- **THEN** the prompt stays open with the name
