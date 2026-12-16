# Spec Delta

## MODIFIED Requirements

### Requirement: Commit graph
The main view SHALL show the commits reachable from local branches, remote branches, tags and `HEAD` as one list, newest first, with every commit below all of its children. Lines SHALL connect each commit to its parents, and merge commits SHALL show a line to every parent. Each row SHALL have these columns, from left to right:

- the commit's branch and tag labels;
- its place in the graph, with a node that shows the author's initials, or a smaller node without initials for a merge commit;
- its date and time;
- its message: the subject, followed on the same line by the start of the body in a dimmer style.

The author's name and the short hash SHALL appear on hover over the node. The labels column SHALL be resizable, and its width SHALL be remembered.

#### Scenario: Branches and merges
- **WHEN** a repository has two branches that split from a common commit and were later merged
- **THEN** the graph shows both lines of development side by side from the split down to the merge commit, which connects to both

#### Scenario: Merge node
- **WHEN** the graph shows a merge commit
- **THEN** its node is smaller than that of other commits, has the color of its lane, and shows the author's name and short hash on hover

#### Scenario: Labels
- **WHEN** a commit is the tip of local branches, remote branches or tags
- **THEN** its row shows a label for each, styled differently for local branches, remote branches and tags, the checked-out branch is marked, and a line joins the labels to the commit's node

#### Scenario: Local and remote branch at the same commit
- **WHEN** a local branch and its upstream branch point at the same commit
- **THEN** they share one label that shows both the local and the remote marker

#### Scenario: More labels than fit
- **WHEN** a commit has more labels than fit in the labels column
- **THEN** the row shows as many as fit and a "+N" count of the rest, and all of them are listed on hover

#### Scenario: Message columns
- **WHEN** a commit's message has a body
- **THEN** the row shows the subject and, after it, the start of the body in a dimmer style, cut off at the column's edge

#### Scenario: Detached HEAD
- **WHEN** `HEAD` points at a commit and not at a branch
- **THEN** that commit's row shows a `HEAD` label

#### Scenario: Empty repository
- **WHEN** the repository has no commits yet
- **THEN** the main view says that the repository has no commits

#### Scenario: Shallow clone
- **WHEN** a commit's parent is missing because the clone is shallow
- **THEN** the graph shows the commit, and its line ends below it without an error

#### Scenario: Notes and other references
- **WHEN** the repository has notes or other references outside branches, tags and stashes
- **THEN** commits reachable only from them are not shown in the graph

### Requirement: Stashes in the graph
Each stash SHALL appear in the graph as its own row, placed by the time it was made, with a dull, dashed node that holds a stash icon and differs from the nodes of commits and of the uncommitted changes row, and a dashed line to the commit it was made on. The row SHALL show the stash's message. The extra commits git keeps inside a stash for the index and untracked files SHALL NOT be shown.

#### Scenario: Stash shown
- **WHEN** the repository has a stash made on a commit in the graph
- **THEN** a stash row with a dashed node and a stash icon appears above that commit and a dashed line connects it to that commit

#### Scenario: Several stashes
- **WHEN** the repository has several stashes
- **THEN** each has its own row, ordered by when it was made among the commits

#### Scenario: Select a stash
- **WHEN** the user selects a stash row
- **THEN** the details panel shows the stash's name, message, date and the commit it was made on

### Requirement: Selecting a commit
The user SHALL be able to select one commit with the mouse or the keyboard. The details panel SHALL initially show its subject and a compact summary with a keyboard-accessible control to expand or collapse details. The compact summary SHALL show the author, the date, a labeled badge for each co-author, and the short hash with a button that copies the full hash. Expanded details SHALL show the full message, author and committer with email and date, the full hash, and parents. When the author and the committer are the same person, the details SHALL name them once, with the commit date added if it differs. The message, people, parents and changed files SHALL each have a heading or label that sets them apart. Choosing a parent SHALL select it. Expanded details SHALL scroll independently and leave at least half of the panel for changed files at normal desktop sizes.

#### Scenario: Select by mouse
- **WHEN** the user clicks a commit row
- **THEN** the row is marked as selected and the panel shows its compact summary with details collapsed

#### Scenario: Select by keyboard
- **WHEN** the graph has focus and the user presses the up or down arrow, Page Up, Page Down, Home or End
- **THEN** the selection moves accordingly and the selected row is scrolled into view

#### Scenario: Copy the hash
- **WHEN** the user presses the copy button beside the short hash
- **THEN** the clipboard holds the full hash, and the button says that it was copied

#### Scenario: Co-authors
- **WHEN** the message has two `Co-Authored-By` lines with different people, in any letter case
- **THEN** the compact summary shows a badge labeled as co-author with the name of each, their email on hover, and the full message still contains the lines

#### Scenario: Repeated or incomplete co-author
- **WHEN** the message names the same co-author twice, or has a `Co-Authored-By` line without an email
- **THEN** the repeated person has one badge, and the line without an email shows its name

#### Scenario: Same author and committer
- **WHEN** the author and the committer have the same name and email
- **THEN** the details name that person once

#### Scenario: Different committer
- **WHEN** the committer is someone else than the author
- **THEN** the details show both, each with email and date

#### Scenario: Review files with a long message
- **WHEN** the user expands details for a long commit with a file open
- **THEN** the entire message and metadata are reachable while the file list stays usable and the window does not scroll
- **WHEN** the user collapses details again
- **THEN** the same file stays selected and open, and the list retains its place as far as the viewport allows

#### Scenario: Go to a parent
- **WHEN** the user chooses a parent in the details panel
- **THEN** the parent commit becomes selected and is scrolled into view

#### Scenario: Nothing selected
- **WHEN** no commit is selected
- **THEN** the details panel says that nothing is selected
