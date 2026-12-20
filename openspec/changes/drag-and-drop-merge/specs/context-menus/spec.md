## MODIFIED Requirements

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
