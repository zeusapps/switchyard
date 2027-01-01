# Spec Delta

## MODIFIED Requirements

### Requirement: Choosing two commits
With one commit selected, Ctrl+click (Cmd+click on macOS) on another commit or stash row in the graph, or on a branch, tag or stash in the sidebar, SHALL choose it as the second side of a comparison. Both rows SHALL be marked in the graph, the first as the selection and the second in a different style. Ctrl+click (Cmd+click) on the second side again, Escape in the graph, or a plain click on any row SHALL end the comparison. The uncommitted changes row MAY be either side.

#### Scenario: Two commits in the graph
- **WHEN** one commit is selected and the user Ctrl+clicks (Cmd+clicks on macOS) another commit
- **THEN** both rows are marked, and the details panel shows the comparison of the two commits

#### Scenario: Branch from the sidebar
- **WHEN** a commit is selected and the user Ctrl+clicks (Cmd+clicks) a branch in the sidebar
- **THEN** the commit at the tip of that branch becomes the second side, and its row is marked and scrolled into view

#### Scenario: End the comparison
- **WHEN** a comparison is shown and the user clicks a single row without Ctrl (Cmd)
- **THEN** the comparison ends and that row is selected as usual

#### Scenario: Uncommitted changes row
- **GIVEN** a commit is selected
- **WHEN** the user Ctrl+clicks (Cmd+clicks) the uncommitted changes row
- **THEN** both rows are marked, and the details panel shows what changed from that commit to the files as they are now

#### Scenario: From the uncommitted changes to a commit
- **GIVEN** the uncommitted changes row is selected
- **WHEN** the user Ctrl+clicks (Cmd+clicks) a commit
- **THEN** the same comparison is shown as in the other order

## ADDED Requirements

### Requirement: Comparison with the files as they are now
A comparison with the uncommitted changes SHALL list every file that differs between the commit and the working tree, staged, unstaged and untracked changes together, each file once. The commit SHALL be the base, and swapping SHALL be unavailable. Ignored files SHALL NOT be listed. A file that the commit has and that is untracked now SHALL be listed as untracked, with its whole content as added.

#### Scenario: Committed, staged, unstaged and untracked
- **GIVEN** since the chosen commit one file was changed by a later commit, one is staged, one is changed and not staged, and one is untracked
- **WHEN** the user compares that commit with the uncommitted changes
- **THEN** the four files are listed once each, and the diff of each shows the change from the commit to the file on the disk

#### Scenario: A change that was taken back
- **GIVEN** a later commit changed a file, and the working tree holds its old content again
- **WHEN** the user compares the older commit with the uncommitted changes
- **THEN** the file is not listed

#### Scenario: Everything that a branch did
- **GIVEN** the checked-out branch has two commits since it split from `main`, and uncommitted changes
- **WHEN** the user compares `main` with the uncommitted changes and turns on the switch for the changes since the split
- **THEN** the changes of the two commits and the uncommitted ones are listed, and the changes made on `main` since then are not

### Requirement: The comparison follows the disk
While a comparison with the uncommitted changes is shown, its list and the open diff SHALL follow changes of the files, as the uncommitted changes do. When the working tree becomes clean, the comparison SHALL stay until the user ends it.

#### Scenario: An agent goes on working
- **GIVEN** the comparison is shown
- **WHEN** another program changes one more file
- **THEN** the file appears in the list without an action of the user

#### Scenario: After a commit
- **GIVEN** the comparison is shown
- **WHEN** everything is committed in a terminal
- **THEN** the comparison still lists what changed since the chosen commit

### Requirement: The comparison only reads
A comparison with the uncommitted changes SHALL NOT offer to stage, unstage or discard, and its keys for these SHALL do nothing.

#### Scenario: The key for stage
- **GIVEN** the cursor is on a file of the comparison that has unstaged changes
- **WHEN** the user presses the key for stage
- **THEN** nothing is staged
