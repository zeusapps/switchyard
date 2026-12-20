## ADDED Requirements

### Requirement: Mascot during sync
At home, the mascot SHALL wave a green flag while a push runs for longer than a moment, and SHALL only swing its lantern while a fetch or pull does. When the remote rejects a push, it SHALL hold the red signal beside the stopped train until the user acts or dismisses the message. The force-push question SHALL show the mascot covering its eyes, and nothing SHALL play after a force push. Calm mode, reduced motion and the window being inactive SHALL keep these poses still, as for the other states.

#### Scenario: Push
- **WHEN** a push takes longer than 400 ms
- **THEN** the mascot waves the green flag at home until the push ends, and then rests

#### Scenario: Quick fetch
- **WHEN** a fetch ends within 400 ms
- **THEN** the mascot does not change its pose

#### Scenario: Rejected push
- **WHEN** the remote rejects a push
- **THEN** the mascot holds the red signal at home, and the message with Pull and Force push is in the interface, not beside the mascot

#### Scenario: Force-push question
- **WHEN** the force-push question opens
- **THEN** the mascot covers its eyes in the question, and after the push it returns home resting, without a reaction

### Requirement: Mascot when stashing
Stashing and popping SHALL play a short one-shot of the crate going onto or coming off the shelf. Dropping a stash, deleting a branch and the other actions that lose work SHALL play nothing. Calm mode, reduced motion and the window being inactive SHALL keep it still.

#### Scenario: Stash
- **WHEN** the user stashes changes
- **THEN** the crate one-shot plays once, shorter than 400 ms, and the mascot rests
