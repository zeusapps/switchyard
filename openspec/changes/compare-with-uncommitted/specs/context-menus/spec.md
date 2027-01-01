# Spec Delta

## ADDED Requirements

### Requirement: Compare with the uncommitted changes from a menu
The menu of a commit, a stash, a branch and a tag SHALL offer to compare it with the uncommitted changes. The entry SHALL be unavailable while the working tree is clean.

#### Scenario: A branch
- **GIVEN** the working tree has changes
- **WHEN** the user opens the menu of `main` in the sidebar and chooses the entry
- **THEN** the comparison of `main` with the uncommitted changes is shown

#### Scenario: A clean working tree
- **GIVEN** the working tree is clean
- **WHEN** the user opens the menu of a commit
- **THEN** the entry cannot be chosen
