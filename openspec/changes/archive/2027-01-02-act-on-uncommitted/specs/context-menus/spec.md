# Spec Delta

## ADDED Requirements

### Requirement: Menu of the uncommitted changes
The row of the uncommitted changes in the graph SHALL have a menu, by mouse and by keyboard, that offers: stage all, unstage all, stash, stash with a message, ignore the untracked files, and discard all. Each entry SHALL do what the same action does elsewhere in the app, with the same question before anything is lost. An entry that has nothing to act on SHALL be unavailable.

#### Scenario: Stage all from the graph
- **GIVEN** two files are changed, and a commit is selected
- **WHEN** the user opens the menu of the uncommitted changes and chooses to stage all
- **THEN** both files are staged

#### Scenario: Discard all asks
- **WHEN** the user chooses to discard all in that menu
- **THEN** the question of "Discard all" opens with the files that would be lost, and nothing is discarded before the user confirms

#### Scenario: Nothing staged
- **GIVEN** no change is staged
- **WHEN** the user opens the menu
- **THEN** "Unstage all" cannot be chosen
