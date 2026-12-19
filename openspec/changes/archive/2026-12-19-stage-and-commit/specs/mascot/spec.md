# Spec Delta

## MODIFIED Requirements

### Requirement: Mascot in questions
While the app asks a question in a dialog, such as whether to close a tab, discard changes or amend a commit that was already pushed, the mascot SHALL stand in the dialog beside the question, resting and without its lantern, and its home SHALL show only the lantern, so that one lantern is on screen. It SHALL move there in steam, and the dialog, its text and its buttons SHALL appear at once without waiting for the move. When the question closes, the mascot SHALL move in steam to the place that applies then. The app's smallest window leaves room for it in every question.

#### Scenario: Question about closing a tab
- **WHEN** a repository is open and the user asks to close its tab
- **THEN** the question appears at once, the mascot leaves the corner in steam and arrives in the question, and the corner shows only its lantern

#### Scenario: One lantern
- **WHEN** the mascot stands in any question
- **THEN** it is drawn without its lantern and makes no lantern gesture, and the lantern stands on the track at home

#### Scenario: Cancel
- **WHEN** the mascot stands in the question and the user chooses Cancel or presses Escape
- **THEN** the question closes and the mascot returns to the corner in steam, and the focus is where it was

#### Scenario: Last tab closed
- **WHEN** the user confirms closing the last open repository
- **THEN** the mascot moves from the question to the main view, where it naps

#### Scenario: Question in calm mode
- **WHEN** calm mode is on and the question appears
- **THEN** the mascot is shown in the question at once, without steam
