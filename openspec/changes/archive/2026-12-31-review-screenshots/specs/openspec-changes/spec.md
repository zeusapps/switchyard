# Spec Delta

## ADDED Requirements

### Requirement: The next file in the OpenSpec view
For a file that was opened from the OpenSpec view, the buttons and the keys for the next and the previous file SHALL go through the files of the same folder, in the order of the list, and the cursor of the list SHALL follow. Folders and links SHALL be passed over. At the ends of the folder the buttons SHALL be unavailable.

#### Scenario: A series of screenshots
- **GIVEN** the folder `screenshots` of a change holds three pictures, and the first is open
- **WHEN** the user presses the key for the next file twice
- **THEN** the third picture is shown, its row is marked, and "Next file" is unavailable

#### Scenario: A folder beside the files
- **GIVEN** `design.md` is open, and the change also holds `proposal.md`, the folder `specs` and `tasks.md`
- **WHEN** the user goes to the next file
- **THEN** `tasks.md` is shown

### Requirement: The current change is marked
The change of the worktree SHALL have a mark in the list that names it as the current one, also for a screen reader. No other change SHALL have it.

#### Scenario: The mark
- **GIVEN** one of four open changes is the change of the worktree
- **WHEN** the user looks at the OpenSpec view
- **THEN** the row of that change says "current", and no other row does

#### Scenario: None
- **GIVEN** no change belongs to the worktree
- **WHEN** the user looks at the OpenSpec view
- **THEN** no row says "current"

### Requirement: The current change by its ticket
Where neither the name of the worktree's folder nor the branch holds the name of an open change, the change of the worktree SHALL be the one whose name holds the same ticket as the folder, else as the branch, compared without case. A ticket is a whole part made of letters, a hyphen and digits, such as `DEP-123`. When several changes hold it, none SHALL be the change of the worktree.

#### Scenario: A longer name of the change
- **GIVEN** the branch is `feature/DEP-123` and an open change is `dep-123-add-support`
- **WHEN** the user switches to OpenSpec
- **THEN** `dep-123-add-support` is the change of the worktree

#### Scenario: Two changes of one ticket
- **GIVEN** the branch is `feature/DEP-123` and the open changes are `dep-123-server` and `dep-123-texts`
- **WHEN** the user switches to OpenSpec
- **THEN** no change is shown as the worktree's own

#### Scenario: A part of a number
- **GIVEN** the branch is `feature/DEP-12` and an open change is `dep-123-add-support`
- **WHEN** the user switches to OpenSpec
- **THEN** no change is shown as the worktree's own

## MODIFIED Requirements

### Requirement: The change of a worktree
The change of a worktree SHALL be the open change whose name equals the name of the worktree's folder, compared without case. Else it SHALL be the one whose name the branch contains as a whole part, also without case; a part ends at `/`, `-`, `_`, `.` or at an end of the branch name. When several changes fit, the longest name SHALL win. Else the ticket SHALL decide, and with no fit there the worktree SHALL have no change of its own.

#### Scenario: The folder is named like the change
- **GIVEN** the folder of the worktree is `DEP-123` and an open change is `dep-123`
- **WHEN** the user switches to OpenSpec
- **THEN** `dep-123` is the change of the worktree

#### Scenario: The branch has a prefix and a description
- **GIVEN** the branch is `feature/DEP-123-add-openspec-support`, the folder of the checkout is named otherwise, and the open changes are `dep-123` and `dep-12`
- **WHEN** the user switches to OpenSpec
- **THEN** `dep-123` is the change of the worktree, and `dep-12` is not

#### Scenario: Another prefix
- **GIVEN** the branch is `bugfix/DEP-123-fix-tree-scroll` and an open change is `dep-123`
- **WHEN** the user switches to OpenSpec
- **THEN** `dep-123` is the change of the worktree

#### Scenario: The branch ends with the change's name
- **GIVEN** the branch is `change/zoom-images`, checked out in the main checkout, and an open change is `zoom-images`
- **WHEN** the user switches to OpenSpec
- **THEN** `zoom-images` is the change of the worktree

#### Scenario: Several changes fit the branch
- **GIVEN** the branch is `feature/DEP-123-followup-texts` and the open changes are `dep-123` and `dep-123-followup`
- **WHEN** the user switches to OpenSpec
- **THEN** `dep-123-followup` is the change of the worktree

#### Scenario: Nothing fits
- **GIVEN** neither the folder nor the branch holds the name of an open change or shares a ticket with one, or no branch is checked out and the folder does neither
- **WHEN** the user switches to OpenSpec
- **THEN** no change is shown as the worktree's own
