# commit-graph Specification

## Purpose
Shows a repository's history as a graph of commits with their branches and merges. The user can select a commit to see its summary and search the history.

## Requirements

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

### Requirement: Uncommitted changes row
When the working tree of the open tab has uncommitted changes, the graph SHALL show a "WIP" row above every other row. It SHALL be connected to the checked-out commit with a dashed node and SHALL show how many files are modified, added and deleted, each with its own marker. The row SHALL be selectable with the mouse and the keyboard like a commit row, and selecting it SHALL show the working tree changes in the details panel.

#### Scenario: Changes present
- **WHEN** the working tree has modified, staged, deleted or untracked files
- **THEN** the top row shows separate counts of modified, added and deleted files, where untracked files count as added and a count of zero is left out, and is connected to the `HEAD` commit

#### Scenario: Clean working tree
- **WHEN** the working tree has no changes
- **THEN** no such row is shown

#### Scenario: Select the row
- **WHEN** the user clicks the uncommitted changes row, or moves the selection onto it with the up arrow or Home
- **THEN** the row is marked as selected and the details panel shows the working tree changes

#### Scenario: Working tree becomes clean
- **WHEN** the uncommitted changes row is selected and the working tree becomes clean, for example after a commit from a terminal
- **THEN** the row disappears, nothing is selected, and the details panel says so

### Requirement: Large histories
The graph SHALL stay responsive on histories with at least 80,000 commits. It SHALL load commits as they are needed and SHALL render only the rows near the visible area.

#### Scenario: Scroll through a long history
- **WHEN** the user scrolls from the top of a history with 80,000 commits to the bottom and back
- **THEN** every row shows its content and lines once scrolling stops, and the window keeps responding to input

#### Scenario: Measured target
- **WHEN** a clone of the public git repository is opened in a release build on the user's Windows machine
- **THEN** the first screen of rows appears within the target recorded in the design, and the measured value is recorded in the change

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

### Requirement: Search
The user SHALL be able to search the graph's commits by text in their full message, author name or email, and by a hash prefix of at least four characters. Matching SHALL ignore case. Matching rows SHALL be highlighted, and the user SHALL be able to move between matches.

#### Scenario: Find by message
- **WHEN** the user presses Ctrl+F (Cmd+F on macOS) and types text that occurs in the bodies of some commit messages but not their subjects
- **THEN** those commits are highlighted, the search shows the number of matches, and the first match is selected and scrolled into view

#### Scenario: Find by author or hash
- **WHEN** the user types part of an author's name or email, or the first characters of a commit hash
- **THEN** the matching commits are highlighted

#### Scenario: Next and previous
- **WHEN** the user presses Enter or Shift+Enter in the search box
- **THEN** the next or previous match is selected and scrolled into view, wrapping at the ends

#### Scenario: No match
- **WHEN** no commit matches
- **THEN** the search says that nothing was found and the selection does not change

#### Scenario: Close search
- **WHEN** the user presses Escape in the search box
- **THEN** the search closes, highlights are removed and the selected commit stays selected

### Requirement: Author pictures in graph nodes
A commit node SHALL be 20 px across. When the author has a picture, the node SHALL show it in place of the initials, clipped to the circle, with a ring in the lane's color. Otherwise the node SHALL show the initials as before. Merge and stash nodes SHALL NOT change.

#### Scenario: Author picture in the node
- **WHEN** the author of a commit has a picture
- **THEN** the commit's node shows the picture clipped to a circle 20 px across, with a ring in the lane's color, and the author's name and short hash on hover

#### Scenario: Node without a picture
- **WHEN** the author has no picture, the picture is not known yet, or pictures are off
- **THEN** the node shows the author's initials in the lane's color

#### Scenario: Merge node unchanged
- **WHEN** the graph shows a merge commit whose author has a picture
- **THEN** its node is the smaller node without a picture or initials

### Requirement: Pictures of people in the details panel
The details panel SHALL show the author's picture before their name in the compact summary and in the expanded details, and a smaller picture in each co-author badge. Where a person has no picture, the same circle SHALL show their initials. The committer, when different from the author, SHALL have no picture.

#### Scenario: Pictures of the author and co-authors
- **WHEN** the user selects a commit by an author with a picture and with a co-author `Claude <noreply@anthropic.com>`
- **THEN** the compact summary shows the author's picture before their name and Claude's built-in picture in the co-author badge, and the expanded details show the author's picture before their name

#### Scenario: Co-author without a picture
- **WHEN** a co-author has no picture
- **THEN** their badge shows their initials in the place of the picture, and their email still appears on hover
