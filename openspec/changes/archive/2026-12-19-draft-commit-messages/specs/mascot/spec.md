# Spec Delta

## ADDED Requirements

### Requirement: Mascot during a draft
While a commit message draft runs, the mascot SHALL think where it is: lantern held up, looking up, with thought dots, while the commit box offers Cancel. When the draft is ready, it SHALL hold the drafted ticket out for reading once, without celebrating, and then return to the pose that applies. After a cancel or a failure it SHALL return to the pose that applies without a reaction. Calm mode and reduced motion SHALL show the thinking pose still, and no ticket reaction.

#### Scenario: Draft runs
- **WHEN** the user chooses Draft
- **THEN** the mascot thinks until the draft ends, and the commit box offers Cancel

#### Scenario: Draft ready
- **WHEN** a draft fills the message box
- **THEN** the mascot holds the ticket out once and returns to rest

#### Scenario: Draft cancelled
- **WHEN** the user cancels a draft
- **THEN** the mascot returns to rest without a reaction
