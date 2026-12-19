## MODIFIED Requirements

### Requirement: Commit message box
When the uncommitted changes row is selected, the details panel SHALL show a message box with a summary line and a description below the working tree lists, and a Commit button that names the number of staged files. The summary and the description SHALL sit in one bordered box, split by a line, with the Draft and Commit buttons inside the box at its bottom edge. The description SHALL grow with its text, also when a draft fills it, up to the space the panel has, and then scroll. Commit and Draft SHALL show their keys: Ctrl+Enter commits and Ctrl+Shift+Enter drafts, with Cmd in place of Ctrl on macOS. When the summary and the description are both empty and Draft is available, Ctrl+Enter SHALL draft instead of committing, and the shown key SHALL say so; it never commits a draft in the same press. The draft SHALL be kept for each repository tab while the app runs, also when the selection changes, and SHALL be cleared after a successful commit. When git has prepared a message, such as during a merge or after `git merge --squash`, the box SHALL start with it.

#### Scenario: Draft kept
- **WHEN** the user types a message, selects a commit in the graph, and selects the uncommitted changes row again
- **THEN** the message is still there

#### Scenario: Count on the button
- **WHEN** three files are staged
- **THEN** the button reads "Commit 3 files"

#### Scenario: One box
- **WHEN** the message box is shown
- **THEN** the summary and the description share one border with a line between them, and Draft and Commit are inside it at the bottom, each with its key shown

#### Scenario: Long draft
- **WHEN** a draft fills the description with twelve lines
- **THEN** the description grows so that all twelve lines show without scrolling, if the panel has the room

#### Scenario: Ctrl+Enter on an empty box
- **WHEN** files are staged, the summary and the description are empty, a client is available, and the user presses Ctrl+Enter
- **THEN** a draft starts and fills the box, nothing is committed, and a second Ctrl+Enter commits the drafted message
