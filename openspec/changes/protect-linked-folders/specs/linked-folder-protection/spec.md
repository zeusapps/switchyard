# Spec Delta

## Purpose

Keeps git from writing or deleting in a folder outside the worktree through a junction that stands where committed files belong. The app refuses the actions that would do so, before anything changes, and names the link.

## ADDED Requirements

### Requirement: Actions that write the working folder are refused at a link over committed paths
The app SHALL refuse an action that makes git write the working folder when a junction stands at a committed path, or at a folder above a committed path, of the worktree that git would write. Committed paths are those of the checked-out commit, of the index, and of each commit or stash that the action brings in. The actions are Stash, Pop, Apply, check-out, Pull, fast-forward, Merge, Rebase, Continue and Abort. A refused action SHALL run no git command that writes.

#### Scenario: Stash with a junction in place of a committed folder
- **GIVEN** a worktree where a junction stands in place of the committed folder `docs`
- **WHEN** the user stashes the changes
- **THEN** no stash is made
- **AND** every file in the folder that the junction points at is unchanged

#### Scenario: Stash with a junction in place of a committed file
- **GIVEN** a worktree where a junction stands at the path of the committed file `notes`
- **WHEN** the user stashes the changes
- **THEN** no stash is made
- **AND** the folder that the junction points at keeps all its files

#### Scenario: Check-out with a junction above committed paths
- **GIVEN** a worktree where a junction stands in place of the committed folder `docs`, and the target holds the same files as the commit
- **WHEN** the user checks out another branch that changes and deletes files in `docs`
- **THEN** the checked-out branch stays the same
- **AND** every file in the target is unchanged

#### Scenario: A path that only the incoming commit has
- **GIVEN** a worktree with a junction at `shared`, where no committed path of the current branch lies
- **WHEN** the user checks out a commit that has the file `shared/readme.md`
- **THEN** the check-out is refused
- **AND** the target gets no new file

#### Scenario: Pull, merge and rebase
- **GIVEN** a worktree where a junction stands in place of the committed folder `docs`
- **WHEN** the user pulls, fast-forwards, merges or rebases the checked-out branch
- **THEN** the branch does not move and no merge or rebase starts
- **AND** every file in the target is unchanged

#### Scenario: Abort of a stopped rebase
- **GIVEN** a rebase that stopped in a worktree, and a junction that stands in place of the committed folder `docs`, with a changed file in its target
- **WHEN** the user chooses Abort
- **THEN** the rebase is still stopped
- **AND** the changed file in the target keeps its content

#### Scenario: Pop of a stash onto a junction
- **GIVEN** a stash that holds changes of `docs/a.md`, and a junction that now stands at `docs`
- **WHEN** the user pops or applies the stash
- **THEN** the stash is still in the list
- **AND** every file in the target is unchanged

#### Scenario: A branch that another worktree holds
- **GIVEN** a branch that is checked out in another worktree, where a junction stands in place of a committed folder
- **WHEN** the user updates that branch from this tab, alone or with Update all branches
- **THEN** that branch does not move, and the result names it with the reason
- **AND** the other branches of Update all branches are still updated

### Requirement: Links that are safe do not block
The app SHALL NOT refuse an action because of a symbolic link, or because of a junction that has no committed path at or below it in the commits that the action involves.

#### Scenario: A symbolic link in place of a committed folder
- **GIVEN** a worktree where a symbolic link to a folder stands in place of the committed folder `docs`
- **WHEN** the user stashes, checks out, pulls, merges or rebases
- **THEN** the action runs as without this capability

#### Scenario: A junction that is only ignored
- **GIVEN** a worktree with a junction at an ignored path, and no commit of the action has a path at or below it
- **WHEN** the user stashes, checks out, pulls, merges or rebases
- **THEN** the action runs
- **AND** the target of the junction is unchanged

#### Scenario: A worktree without links
- **WHEN** the user runs any of the actions in a worktree with no junction
- **THEN** the action runs as without this capability

### Requirement: A refusal names the link and what to do
A refusal SHALL say which action did not run and that nothing was changed, the path of the link, the folder that it points at when that can be read, that git would write and delete files there, and how to fix it: remove the link, which leaves the files in that folder, and repeat the action. The message SHALL NOT advise a symbolic link. The message SHALL appear where a failure of that action appears. There SHALL be no way to run the action anyway from the app.

#### Scenario: The message of a refused check-out
- **GIVEN** a junction at `docs` that points at `D:\Shared\docs`, in place of a committed folder
- **WHEN** the user checks out another branch
- **THEN** the message names the check-out, `docs` and `D:\Shared\docs`
- **AND** it says that nothing was changed and what the user can do
- **AND** it offers no entry that runs the check-out anyway

#### Scenario: The message of a refused Abort
- **GIVEN** a stopped rebase and a junction in place of a committed folder
- **WHEN** the user chooses Abort
- **THEN** the message also says that an abort in a terminal would overwrite the files behind the link

#### Scenario: A folder that cannot be looked at
- **GIVEN** a committed folder of the worktree that the app cannot read, so it cannot tell whether a link stands there
- **WHEN** the user runs one of the actions
- **THEN** the action is refused, and the message names that folder

### Requirement: The check does not slow the actions noticeably
The app's own looks SHALL be only at the working folder's own entries on the way to committed paths, and SHALL NOT go through a link. The git commands of the check MAY read the size and the time of committed files behind a junction, as `git status` does; nothing SHALL read a file's content there or change anything there. In a worktree without links it SHALL NOT make an action noticeably slower.

#### Scenario: A large repository without links
- **GIVEN** a repository with 20,000 committed files and no link
- **WHEN** the user stashes or checks out a branch
- **THEN** the action takes about as long as before this capability
