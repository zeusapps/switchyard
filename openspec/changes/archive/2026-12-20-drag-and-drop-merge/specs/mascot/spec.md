## ADDED Requirements

### Requirement: Mascot during merges and conflicts
After a merge or fast-forward made in the app, the mascot SHALL pull a switch lever once, in about 0.8 seconds. While a merge or rebase has conflicted files, it SHALL hold the conflict pose at home: the red signal with a puzzled look. When the last conflicted file is marked resolved, the signal SHALL turn green once, and the mascot SHALL then rest. Aborting SHALL play nothing. Calm mode, reduced motion and an inactive window SHALL keep these still, as for the other states. The conflict pose SHALL have the highest priority.

#### Scenario: Merge
- **WHEN** a merge finishes without conflicts
- **THEN** the lever one-shot plays once and the mascot rests

#### Scenario: Conflicts and the last resolution
- **WHEN** a merge stops with conflicts and the user marks the last file resolved
- **THEN** the conflict pose holds until then, the signal turns green once, and the mascot rests

#### Scenario: Abort
- **WHEN** the user aborts a merge
- **THEN** the mascot rests without a reaction
