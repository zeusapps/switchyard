# context-menus Specification

## Purpose
Offers the actions that fit the item under the pointer or the keyboard focus, in place of a browser menu that has nothing to do with git.

## Requirements

### Requirement: Menus for items
A right click, or a Ctrl+click on macOS, SHALL open a menu of actions for the item under the pointer:

- a commit in the graph: copy the hash, copy the short hash, copy the subject, compare with the selected commit, create a branch here, and create a tag here;
- a stash in the graph or the sidebar: copy its hash, short hash or subject from the graph and its name from the sidebar, compare with the selected commit, pop, apply, and drop;
- a local branch in the sidebar or as a label in the graph: show it in the graph, copy its name, compare with the selected commit, check out, create a branch here, rename, delete, and, for the checked-out branch, pull and push; for another branch, merge it into the checked-out branch, rebase the checked-out branch onto it, and fast-forward the checked-out branch to it, where those can run;
- a remote branch: show it in the graph, copy its name, compare with the selected commit, check out, delete on the remote, and merge it into the checked-out branch, rebase the checked-out branch onto it, and fast-forward the checked-out branch to it, where those can run;
- a tag: show it in the graph, copy its name, compare with the selected commit, push to a remote, and delete;
- a worktree: open it in a tab, and copy its full path;
- a file in a list: open its changes, copy its path inside the repository, and copy its name; for a conflicted file also open in editor and mark resolved;
- a repository tab: close it, and copy its full path;
- the mascot: turn calm mode on or off.

Opening a menu SHALL NOT change the selection. The menu's item SHALL be marked while the menu is open. Actions that cannot run SHALL be disabled or left out.

#### Scenario: Copy a hash
- **WHEN** one commit is selected and the user right-clicks another commit and chooses to copy its hash
- **THEN** the clipboard holds the full hash of the commit that was right-clicked, and the first commit stays selected

#### Scenario: Compare
- **WHEN** a commit is selected and the user chooses to compare another commit with it
- **THEN** the comparison of the two starts, as with Ctrl+click

#### Scenario: Nothing to compare
- **WHEN** no commit is selected, or the menu belongs to the selected commit
- **THEN** the compare action cannot be chosen

#### Scenario: Missing worktree
- **WHEN** the user opens the menu of a worktree whose folder is gone
- **THEN** it offers to copy the path and not to open the worktree

#### Scenario: Copy fails
- **WHEN** the system refuses access to the clipboard
- **THEN** the app says that nothing was copied

#### Scenario: Branch label in the graph
- **WHEN** the user right-clicks the label of a local branch on a commit row
- **THEN** the menu is the branch's menu, not the commit's

#### Scenario: Checked-out branch
- **WHEN** the user opens the menu of the checked-out branch
- **THEN** it offers pull and push, and delete and the integration actions cannot be chosen

#### Scenario: Integration entries
- **WHEN** `main` is checked out and the user opens the menu of `feature`
- **THEN** it offers to merge `feature` into `main` and to rebase `main` onto `feature`, and to fast-forward `main` only when that is possible

### Requirement: Keyboard use of menus
The context menu key or Shift+F10 SHALL open the menu of the item that has the keyboard focus, next to that item. The arrow keys, Enter and Escape SHALL work in the menu. Closing it SHALL return the focus.

#### Scenario: Menu from the keyboard
- **WHEN** the file list has the focus and the user presses Shift+F10, chooses an action with the arrow keys and presses Enter
- **THEN** the action runs for the current file and the file list has the focus again

### Requirement: No generic browser menu
The browser's own menu SHALL NOT appear, except in text fields and on selected text, where it SHALL keep cut, copy and paste.

#### Scenario: Empty area
- **WHEN** the user right-clicks an area without an item
- **THEN** no menu appears

#### Scenario: Text field
- **WHEN** the user right-clicks in the search box
- **THEN** the usual menu with paste appears

#### Scenario: Selected text
- **WHEN** the user selects text in a diff and right-clicks the selection
- **THEN** the usual menu with copy appears

#### Scenario: Right click on an item's name on a Mac
- **WHEN** the user right-clicks the name of a tab, or another item with a menu, on a Mac, where the click also selects the word under the pointer
- **THEN** the item's own menu appears, not the browser's menu for selected text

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

### Requirement: Menu of the uncommitted changes
The row of the uncommitted changes in the graph SHALL have a menu, by mouse and by keyboard, that offers: stage all, unstage all, stash, stash with a message, ignore the untracked files, and discard all. Each entry SHALL do what the same action does elsewhere in the app, with the same question before anything is lost. An entry that has nothing to act on SHALL be unavailable.

#### Scenario: Stage all from the graph
- **GIVEN** two files are changed, and a commit is selected
- **WHEN** the user opens the menu of the uncommitted changes and chooses to stage all
- **THEN** both files are staged

#### Scenario: Discard all asks
- **WHEN** the user chooses to discard all in that menu
- **THEN** the question of "Discard all" opens with the files that would be lost, and nothing is discarded before the user confirms

#### Scenario: Nothing staged
- **GIVEN** no change is staged
- **WHEN** the user opens the menu
- **THEN** "Unstage all" cannot be chosen
