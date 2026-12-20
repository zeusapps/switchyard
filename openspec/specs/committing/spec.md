# committing Specification

## Purpose

Records the staged changes as a commit, or amends the last commit, from a message box in the details panel.

## Requirements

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

### Requirement: Commit
Commit SHALL create a commit from the index with the typed message, using git's own configuration for the author, hooks and signing, and SHALL pass the message to git without a shell. Commit SHALL be unavailable with an empty summary, with nothing staged unless amending, and while a merge, rebase, cherry-pick or revert is in progress, with a sentence that says why. A failing hook or a missing author identity SHALL show git's message and keep the draft. After a commit the graph SHALL show and select the new commit's row only if the uncommitted changes row is empty; otherwise the uncommitted changes row stays selected.

#### Scenario: Commit staged files
- **WHEN** two files are staged, one is not, and the user commits with the summary "Fix the parser"
- **THEN** a new commit with that message holds the two files, the third stays unstaged, and the draft is empty

#### Scenario: Hook refuses
- **WHEN** a pre-commit hook exits with an error
- **THEN** the hook's message is shown, no commit is made, and the draft is kept

#### Scenario: Message with special characters
- **WHEN** the message has quotes, a leading dash, several paragraphs and non-ASCII characters
- **THEN** the commit's message is exactly the text typed, apart from git's own cleanup of trailing spaces and blank lines; lines that start with `#` are kept

#### Scenario: Merge in progress
- **WHEN** a merge has stopped and its files are resolved and staged
- **THEN** Commit is unavailable and says that finishing a merge comes in a later version

### Requirement: Amend
An Amend option SHALL replace the last commit with the index and the typed message. Choosing it SHALL fill an empty box with the last commit's message. It SHALL be unavailable before the first commit and while `HEAD` is detached. When a remote-tracking branch already contains the last commit, amending SHALL ask for confirmation first and say that the commit was already pushed.

#### Scenario: Amend the message
- **WHEN** nothing is staged, the user chooses Amend, edits the message and commits
- **THEN** the last commit has the new message and the same content, and the graph shows it in place of the old one

#### Scenario: Pushed commit
- **WHEN** the last commit is on `origin/main` and the user amends it
- **THEN** a dialog says that the commit was already pushed and that amending it rewrites history, and cancelling changes nothing

### Requirement: Commit box at every panel width
The commit box SHALL fit inside the details panel at every width the panel can take, from its narrowest to its widest: no control is cut off or drawn outside the box. When the controls do not fit on one line, they SHALL wrap or shorten their labels while keeping their accessible names and keyboard shortcuts.

#### Scenario: Narrowest panel
- **WHEN** the details panel is dragged to its narrowest width
- **THEN** Draft, Commit and Amend are fully inside the commit box and can be used with the mouse and the keyboard
