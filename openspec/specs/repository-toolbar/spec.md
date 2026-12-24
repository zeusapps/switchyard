# repository-toolbar Specification

## Purpose

Gives the active repository one place for its frequent actions: Fetch, Pull, Push, Branch, Stash and Pop, with their working and unavailable states.

## Requirements

### Requirement: Toolbar
A toolbar above the graph SHALL offer Fetch, Pull, Push, Branch, Stash and Pop for the active repository. Each button SHALL have a label and an icon, and a hint with its shortcut where it has one. A button whose action cannot run now SHALL be disabled, and its hint SHALL say why. Pull and Push SHALL show how many commits the checked-out branch is behind and ahead.

#### Scenario: Counts
- **WHEN** the checked-out branch is one commit behind and two ahead of its upstream
- **THEN** Pull shows 1 and Push shows 2

#### Scenario: Unavailable
- **WHEN** HEAD is detached
- **THEN** Pull and Push are disabled, and their hints say that no branch is checked out

#### Scenario: Keyboard
- **WHEN** the user moves to the toolbar with Tab and presses Enter on Fetch
- **THEN** the fetch starts

### Requirement: Working state
While an operation of the toolbar runs, its button SHALL show that it works, and the other buttons that would write SHALL stay usable and queue their work. A running network operation SHALL be cancellable from the status bar.

#### Scenario: Working
- **WHEN** a push runs
- **THEN** Push shows that it works, and the status bar shows its progress with Cancel

#### Scenario: Repository without commits
- **WHEN** the repository has no commit yet
- **THEN** Branch, Pull, Push and Pop are disabled, and Fetch is available when a remote exists

### Requirement: More ways to pull
Beside Pull, the toolbar SHALL have a menu with Update all branches. It SHALL be available whenever the repository has a remote and a commit, also when HEAD is detached. The command panel SHALL offer the same action.

#### Scenario: Detached HEAD
- **WHEN** HEAD is detached and the repository has a remote
- **THEN** Pull is disabled, and Update all branches can be chosen
