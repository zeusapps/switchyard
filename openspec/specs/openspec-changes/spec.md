# openspec-changes Specification

## Purpose

Lets the user read the OpenSpec folder of a checkout in the file list: its changes with their task progress and state, the specs and the archive, as they are on the disk now, also where git does not list them.

## Requirements

### Requirement: Where the mode is offered
The file list SHALL offer the mode OpenSpec, between Tree and All files, only in a tab whose checkout has an OpenSpec folder. An OpenSpec folder is a folder, or a link to a folder, at the place that the repository's setting names, that holds a folder `changes` or a folder `specs`. Without a setting the place SHALL be `openspec` at the top of the checkout.

#### Scenario: A checkout with the folder
- **GIVEN** the top of the checkout has a folder `openspec` with a folder `changes`
- **WHEN** the user looks at the mode switch of the file list
- **THEN** it offers List, Tree, OpenSpec and All files, in this order

#### Scenario: A checkout without the folder
- **GIVEN** the checkout has no folder `openspec`
- **WHEN** the user looks at the mode switch
- **THEN** it offers List, Tree and All files, and no OpenSpec

#### Scenario: A folder of that name with other content
- **GIVEN** the top of the checkout has a folder `openspec` that holds neither `changes` nor `specs`
- **WHEN** the user looks at the mode switch
- **THEN** the mode OpenSpec is not offered

#### Scenario: A link to the folder
- **GIVEN** `openspec` at the top of a worktree is a link to a folder that holds `changes`
- **WHEN** the user looks at the mode switch
- **THEN** the mode OpenSpec is offered

### Requirement: The place of the OpenSpec folder
A setting of the repository SHALL name the place of the OpenSpec folder as a path relative to the top of the checkout. It SHALL hold for every worktree of the repository, SHALL be kept with the app's preferences and not in the repository, and SHALL be set and cleared by a command. A path that is rooted, or that leaves the checkout, SHALL be refused with a message, and the setting SHALL keep its value.

#### Scenario: Another place
- **GIVEN** the OpenSpec folder of a repository is `docs/openspec`
- **WHEN** the user sets the place to `docs/openspec`
- **THEN** the mode OpenSpec is offered and reads that folder, in the tab of every worktree of the repository, also after a restart

#### Scenario: A place with nothing there
- **WHEN** the user sets a place where the checkout has no folder
- **THEN** the setting is kept, and the mode OpenSpec is not offered in that checkout

#### Scenario: A path that leaves the checkout
- **WHEN** the user sets the place to `../plans`
- **THEN** the app refuses it with a message that says why, and the setting is as before

#### Scenario: Back to the default
- **GIVEN** a place is set
- **WHEN** the user clears the setting
- **THEN** the place is `openspec` at the top of the checkout again

#### Scenario: Nothing is written into the repository
- **WHEN** the user sets the place
- **THEN** no file of the checkout and no git configuration has changed

### Requirement: The mode shows the disk as it is now
The mode SHALL show the OpenSpec folder as it is on the disk now, also when git ignores it, whatever commit, stash or comparison is chosen. A caption at the list SHALL say that the list shows the disk now. The modes List, Tree and All files SHALL list no file that git ignores, as before.

#### Scenario: An ignored folder
- **GIVEN** git ignores the folder `openspec` of the checkout
- **WHEN** the user switches to OpenSpec, and then to All files
- **THEN** OpenSpec lists the changes of the folder, and All files does not list the folder

#### Scenario: Another commit is chosen
- **GIVEN** the mode OpenSpec is shown for the uncommitted changes
- **WHEN** the user chooses an older commit in the graph
- **THEN** the list shows the same rows, and the caption says that it shows the disk now

### Requirement: A tab without an OpenSpec folder
While OpenSpec is the remembered mode, a tab whose checkout has no OpenSpec folder SHALL show Tree, and the remembered mode SHALL stay OpenSpec. A tab whose checkout has the folder SHALL then show OpenSpec without a click. Choosing another mode in any tab SHALL make that mode the remembered one.

#### Scenario: To a tab without the folder and back
- **GIVEN** OpenSpec is the remembered mode, and a second tab has no OpenSpec folder
- **WHEN** the user goes to the second tab
- **THEN** its file list shows the tree, with Tree marked in the mode switch
- **WHEN** the user goes back to the first tab
- **THEN** its file list shows OpenSpec

#### Scenario: Another mode is chosen
- **GIVEN** OpenSpec is the remembered mode, and the user is in a tab without the folder
- **WHEN** the user chooses List
- **THEN** every tab shows List, also the tabs with an OpenSpec folder

### Requirement: The rows of the mode
The list SHALL show, in this order: the change of the worktree, open, when there is one; the other open changes; the specs; the archive. An open change is a folder in `changes` other than `archive`. With a change of the worktree, the other open changes SHALL stand folded under one row with their count; without one, they SHALL be listed, the last edited first. The specs and the archive SHALL start folded and SHALL be read when the user opens them.

#### Scenario: A worktree with its change
- **GIVEN** the OpenSpec folder holds four open changes, and one of them is the change of this worktree
- **WHEN** the user switches to OpenSpec
- **THEN** that change is the first row and shows its files, then come one folded row for the 3 other changes, the specs and the archive

#### Scenario: No change of its own
- **GIVEN** the checkout has no change of its own, and the OpenSpec folder holds three open changes
- **WHEN** the user switches to OpenSpec
- **THEN** the three changes are listed, the last edited first, each folded, and then come the specs and the archive

#### Scenario: The archive is read when it is opened
- **GIVEN** the archive holds many changes
- **WHEN** the user opens the row of the archive
- **THEN** its changes appear, and the rest of the list stayed usable while they were read

#### Scenario: No open change
- **GIVEN** the folder `changes` holds only `archive`
- **WHEN** the user switches to OpenSpec
- **THEN** the list says that there is no open change, and shows the specs and the archive

### Requirement: The files of a change
An open change SHALL list its files and folders as a tree, read one level at a time. Its planning files SHALL come first, in reading order: the proposal, the design, the specs, the tasks. The rest SHALL follow, folders first, by name. A link inside the OpenSpec folder SHALL be shown as a link and SHALL NOT be followed, and a `.git` entry SHALL NOT be listed.

#### Scenario: Reading order
- **GIVEN** a change holds `brief.md`, `design.md`, `proposal.md`, `tasks.md` and the folders `reports`, `screenshots` and `specs`
- **WHEN** the user opens the change
- **THEN** its rows are `proposal.md`, `design.md`, `specs`, `tasks.md`, `reports`, `screenshots`, `brief.md`

#### Scenario: A folder of screenshots
- **WHEN** the user opens the folder `screenshots` of a change
- **THEN** its pictures are listed by name

#### Scenario: A link inside the folder
- **GIVEN** a change holds a link to another folder
- **WHEN** the user opens the change
- **THEN** the link is shown as a link with its target, and it cannot be opened as a folder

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

### Requirement: Task progress
The row of an open change SHALL show how many tasks of its `tasks.md` are checked and how many there are, and the heading of the first task that is not checked. A task is a list line that starts with a checkbox. A change without `tasks.md`, or with no task in it, SHALL read as planning. A change whose tasks are all checked SHALL be marked as done.

#### Scenario: Work in progress
- **GIVEN** the `tasks.md` of a change has 12 tasks, 7 of them checked, and the first open task stands under the heading "3. Reviews"
- **WHEN** the mode shows the change
- **THEN** its row says 7 of 12 and names "3. Reviews"

#### Scenario: No tasks yet
- **GIVEN** a change has a proposal and no `tasks.md`
- **WHEN** the mode shows the change
- **THEN** its row says that the change is in planning, with no count

#### Scenario: All tasks checked
- **GIVEN** every task of a change is checked
- **WHEN** the mode shows the change
- **THEN** its row says 12 of 12 and is marked as done

#### Scenario: Forms of a checkbox
- **GIVEN** `tasks.md` holds tasks written `- [x]`, `- [X]`, `* [x]` and `- [ ]`, some of them indented
- **WHEN** the mode shows the change
- **THEN** all of them are counted, and the first three count as checked

### Requirement: The status line of a change
Where the file `reports/ledger.md` of an open change starts with the line `Ledger format: 1`, the change SHALL show one line with its stage and with what waits for the user, taken from the section Now of that file. Without such a file, with another first line, or without those entries, the change SHALL show no status line.

#### Scenario: A change with a ledger
- **GIVEN** the ledger of a change says under Now that the stage is "Gate A" and that the approval of the plan waits for the user
- **WHEN** the mode shows the change
- **THEN** a line under its name gives that stage and that the approval of the plan waits for the user

#### Scenario: A change without a ledger
- **GIVEN** a change has no folder `reports`
- **WHEN** the mode shows the change
- **THEN** it shows its task progress and no status line

#### Scenario: A ledger of another format
- **GIVEN** the first line of `reports/ledger.md` is not `Ledger format: 1`
- **WHEN** the mode shows the change
- **THEN** it shows no status line, and the ledger can still be opened as a file

### Requirement: Opening a file
Choosing a file in the mode SHALL show it read-only in the main view as it is on the disk now. A Markdown file SHALL follow the remembered Rendered or Source choice, without change marks. A picture SHALL open in the image preview with its zoom. Other files SHALL be shown as an unchanged file is shown. The header SHALL say that the file comes from the disk. The mode SHALL offer no Stage, Unstage or Discard.

#### Scenario: A plan as a document
- **GIVEN** the remembered Markdown view is Rendered
- **WHEN** the user chooses `proposal.md` of a change
- **THEN** the main view shows the document rendered, without change marks, and the header says that it comes from the disk

#### Scenario: A screenshot
- **WHEN** the user chooses a picture in the folder `screenshots` of a change
- **THEN** the image preview shows it fitted, and it can be zoomed

#### Scenario: A file with an uncommitted change
- **GIVEN** git tracks `tasks.md` of a change, and an agent has checked two tasks since the last commit
- **WHEN** the user chooses that file in the mode
- **THEN** the main view shows the document as it is now, without change marks, and the row offers no Stage and no Discard

#### Scenario: A file that is too large
- **WHEN** the user chooses a file over the size limit of the diff view
- **THEN** the main view describes it as the diff view describes such a file

### Requirement: Marks of uncommitted changes
A file of the OpenSpec folder that has an uncommitted change in this checkout SHALL carry the status badge that it has in the changed files. A file that git ignores, and a file behind a link, SHALL carry no badge.

#### Scenario: A changed file that git tracks
- **GIVEN** git tracks the OpenSpec folder, and `tasks.md` of a change is modified and not committed
- **WHEN** the mode shows the change
- **THEN** the row of `tasks.md` carries the badge for a modified file

#### Scenario: A new file
- **GIVEN** git tracks the OpenSpec folder, and a report was added and is not committed
- **WHEN** the mode shows its folder
- **THEN** the row of the report carries the badge for an added file

#### Scenario: An ignored folder
- **GIVEN** git ignores the OpenSpec folder
- **WHEN** a file in it is edited
- **THEN** its row carries no badge

### Requirement: The list follows the disk
While the mode is shown, a change of the OpenSpec folder on the disk SHALL show in the list without a reload and without an action of the user. This SHALL hold also when git ignores the folder and when the folder lies behind a link.

#### Scenario: A task is checked
- **GIVEN** the mode shows a change with 7 of 12 tasks checked
- **WHEN** another program checks one more task in its `tasks.md`
- **THEN** the row says 8 of 12 without an action of the user

#### Scenario: A new change
- **GIVEN** the mode is shown
- **WHEN** another program creates a folder for a new change in `changes`
- **THEN** the new change appears among the open changes

#### Scenario: Behind a link, in an ignored folder
- **GIVEN** `openspec` of a worktree is a link that git ignores, and the mode shows a change behind it
- **WHEN** another program checks a task of that change at the place where the link points
- **THEN** the count in the worktree's tab follows without an action of the user

### Requirement: The open file follows the disk
While a file that was opened from the mode is shown, a change of that file on the disk SHALL show in the main view without a reload and without an action of the user, and the view SHALL keep its scroll place. This SHALL hold whatever is selected in the history, and also when git ignores the folder and when the folder lies behind a link.

#### Scenario: A plan is edited while it is open
- **GIVEN** `design.md` of a change is open from the mode and scrolled to its middle
- **WHEN** another program changes a line of that file
- **THEN** the main view shows the new line without an action of the user, and it is still scrolled to the same place

#### Scenario: A commit is selected
- **GIVEN** git tracks the OpenSpec folder, a commit is selected in the history, and `proposal.md` of a change is open from the mode
- **WHEN** another program changes that file
- **THEN** the main view shows the new text without an action of the user

#### Scenario: An open file behind a link
- **GIVEN** `openspec` of a worktree is a link that git ignores, and `tasks.md` of a change behind it is open from the mode
- **WHEN** another program checks a task of that file at the place where the link points
- **THEN** the main view shows the checked task without an action of the user

### Requirement: Icons of the mode
In the mode, the rows of the specs, of the archive and of the other changes SHALL carry the icon that the app's icon set gives a folder of that name. Each change SHALL carry the same plain folder icon, whatever its name. The proposal, the design and the tasks of a change SHALL carry icons of their own, different from each other and from the icon of a Markdown file. The other modes of the file list SHALL keep their icons.

#### Scenario: A change named like a known folder
- **GIVEN** the open changes are `docs` and `add-search`
- **WHEN** the mode lists them
- **THEN** both carry the same plain folder icon

#### Scenario: The sections
- **GIVEN** the checkout has a change of its own, other open changes, specs and an archive
- **WHEN** the user switches to OpenSpec
- **THEN** the rows of the other changes, of the specs and of the archive each carry an icon of their own, and none of them is the icon of a change

#### Scenario: The main documents
- **GIVEN** a change holds `proposal.md`, `design.md`, `tasks.md` and `brief.md`
- **WHEN** the user opens the change in the mode
- **THEN** the first three carry three different icons, and `brief.md` carries the icon of a Markdown file

#### Scenario: The other modes
- **GIVEN** git tracks the OpenSpec folder
- **WHEN** the user looks at `proposal.md` of a change in All files
- **THEN** it carries the icon of a Markdown file

### Requirement: The mode by keyboard
Switching to the mode SHALL be a command with a key in the key map and an entry in the command panel. In a tab without an OpenSpec folder the command panel SHALL NOT list the command, and its key SHALL only say why. In the list the up and down arrows SHALL move between rows and show the file that they reach at once, the left and right arrows SHALL fold and unfold, and the list SHALL stand where the changed files stand in the order of the panels.

#### Scenario: Switch by key
- **GIVEN** the checkout has an OpenSpec folder and the focus is in the file list
- **WHEN** the user presses the key of the mode
- **THEN** the list shows OpenSpec with the cursor on its first row, and the mode is remembered

#### Scenario: No folder
- **GIVEN** the checkout has no OpenSpec folder
- **WHEN** the user opens the command panel and types the name of the command
- **THEN** the panel does not list the command

#### Scenario: The key without a folder
- **GIVEN** the checkout has no OpenSpec folder
- **WHEN** the user presses the key of the mode
- **THEN** the file list stays as it is, and a message says that this checkout has no OpenSpec folder

#### Scenario: Read the files of a change by the arrows
- **GIVEN** the cursor is on `proposal.md` of an open change
- **WHEN** the user presses the down arrow
- **THEN** the cursor is on `design.md`, the main view shows that file, and the focus is still in the list

#### Scenario: Fold and unfold
- **GIVEN** the cursor is on the folded row of the archive
- **WHEN** the user presses the right arrow, and then the left arrow
- **THEN** the archive opens and shows its changes, and then folds again

#### Scenario: The panel keys
- **GIVEN** the mode is shown
- **WHEN** the user presses the key that goes to the changed files
- **THEN** the focus is in the OpenSpec list

### Requirement: To the uncommitted changes from the mode
When the app goes to the uncommitted changes while the list shows OpenSpec, the list SHALL switch to the folder tree, as a choice of that mode by the user does, and the focus SHALL be on the first changed file with its diff shown. This SHALL hold for the command and for the app's own move after a commit that leaves changes. With a clean working tree the mode SHALL stay.

#### Scenario: The command
- **GIVEN** the list shows OpenSpec and two files are changed
- **WHEN** the user presses the key for the uncommitted changes
- **THEN** the list shows the folder tree, the focus is on the first changed file, and its diff is shown

#### Scenario: Back to the mode
- **GIVEN** that command switched the list to the folder tree
- **WHEN** the user presses the key of the mode
- **THEN** the list shows OpenSpec again

#### Scenario: After a commit
- **GIVEN** the list shows OpenSpec, one file is staged and another file is changed
- **WHEN** the user commits
- **THEN** the list shows the folder tree, and the focus is on the changed file that is left

#### Scenario: Nothing to review
- **GIVEN** the list shows OpenSpec and the working tree is clean
- **WHEN** the user presses the key for the uncommitted changes
- **THEN** the app says that there are no changes, and OpenSpec is still the mode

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
