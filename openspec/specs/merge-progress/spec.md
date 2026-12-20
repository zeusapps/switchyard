# merge-progress Specification

## Purpose

Shows a merge or rebase that is in progress, whether the app or another program started it, and lets the user get through its conflicts and continue or abort.

## Requirements

### Requirement: Progress bar
While a merge or rebase is in progress in the repository, a bar above the graph SHALL say what is in progress and with which branches, for a rebase which commit of how many, and how many files are still conflicted. It SHALL offer Continue and Abort. Continue SHALL be available only when no conflicted file remains. The bar SHALL also appear for a merge or rebase started outside the app, and SHALL disappear when it ends.

#### Scenario: Merge with conflicts
- **WHEN** a merge stops with conflicts in two files
- **THEN** the bar says that `feature` is being merged into `main` with two conflicted files, Continue cannot be chosen, and the working tree view lists the two files as conflicted

#### Scenario: Started in a terminal
- **WHEN** an agent starts a rebase in a terminal that stops on a conflict
- **THEN** the bar appears without a manual refresh and says which commit of how many the rebase stopped at

### Requirement: Resolving files
Each conflicted file SHALL offer Open in editor, which opens it with the system's default application for its type, and Mark resolved, which stages it. Mark resolved SHALL ask first when the file still contains conflict markers.

#### Scenario: Mark resolved
- **WHEN** the user edits a conflicted file to remove its markers and chooses Mark resolved
- **THEN** the file leaves the conflicted group and the bar's count goes down

#### Scenario: Markers left
- **WHEN** the file still contains a line starting with `<<<<<<<`
- **THEN** a question says that conflict markers remain, and the file stays conflicted unless the user confirms

### Requirement: Continue and abort
Continue SHALL finish a merge with git's prepared message, and SHALL continue a rebase to its next commit or its end; it SHALL never open a text editor. Abort SHALL ask first, say that the resolutions made so far will be lost, and then return the branch to where it was before the merge or rebase.

#### Scenario: Continue a merge
- **WHEN** every conflicted file is marked resolved and the user chooses Continue
- **THEN** the merge commit is made, and the bar disappears

#### Scenario: Rebase with two conflicts
- **WHEN** a rebase stops on a conflict, the user resolves it and continues, and it stops again on the next commit
- **THEN** the bar shows the new position and the new conflicted files

#### Scenario: Abort
- **WHEN** the user chooses Abort and confirms
- **THEN** the branch and its files are as they were before the merge started, and the bar disappears
