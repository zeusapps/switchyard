# Spec Delta

## ADDED Requirements

### Requirement: Pull from the behind count
The behind count of a local branch SHALL be a button that pulls that branch, with a hint that names the branch and the number of commits. Using it SHALL NOT select the branch's commit or check the branch out. While a network operation runs in the repository, it SHALL start nothing.

#### Scenario: Click on the count
- **WHEN** the user clicks the behind count of a branch that is not checked out
- **THEN** the branch is pulled, the count goes away, and the selection and the checked-out branch are as before

#### Scenario: Double click on the count
- **WHEN** the user double-clicks the count
- **THEN** the branch is pulled once and is not checked out
