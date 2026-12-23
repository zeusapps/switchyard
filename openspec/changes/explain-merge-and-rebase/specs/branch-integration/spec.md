# branch-integration Specification Delta

## ADDED Requirements

### Requirement: Pictures in the drop menu
The drop menu SHALL show a small picture of the history of the two branches as it is now. Each entry that can run SHALL show a picture of the history as it would be, and one sentence that says what happens. The pictures SHALL name the branches and SHALL show how many commits each side has of its own. They SHALL be visible without a click. The entries SHALL keep their order, their names and their use by keyboard and screen reader.

#### Scenario: Diverged branches
- **WHEN** `main` has one commit of its own, `feature` has two, and the user drops `feature` on `main`
- **THEN** the picture of now shows one and two commits after a common one, Merge shows both sides joined by a new commit on `main`, and Rebase shows two new commits of `feature` after `main`'s

#### Scenario: Fast-forward
- **WHEN** `main` has no commit of its own and the user drops `feature` on it
- **THEN** the picture of Fast-forward shows `main` at `feature`'s last commit and no new commit

#### Scenario: Many commits
- **WHEN** a side has twelve commits of its own
- **THEN** the picture stays small and shows the number twelve

#### Scenario: Small window
- **WHEN** the menu is higher than the window
- **THEN** it stays inside the window and scrolls, and every entry can be reached with the keyboard

### Requirement: Explanation window
The notice of a diverged branch that offers a merge and a rebase, and the menu of a branch that offers them, SHALL offer "What is the difference?". It SHALL open a window with the picture of now and, for each action that can run, its picture, an explanation and a button that runs it. Opening the window SHALL change nothing. The command panel SHALL offer the same for a diverged checked-out branch.

#### Scenario: From the diverged notice
- **WHEN** Pull found that `feature` and `origin/feature` have diverged and the user opens the explanation
- **THEN** the window shows both with their own commits, and offers Pull and merge, and Pull and rebase

#### Scenario: Run from the window
- **WHEN** the user chooses the button of Rebase in the window
- **THEN** the window closes, and the rebase runs as from the menu, with the same question for pushed commits first

#### Scenario: Close without a choice
- **WHEN** the user presses Escape in the window
- **THEN** nothing has changed, and the focus is back where it was

#### Scenario: Branches changed meanwhile
- **WHEN** an agent commits to one of the branches while the window is open and the user then chooses an action
- **THEN** the action is refused as it is from the menu, and the app says that the branch has changed

### Requirement: Words of the explanations
An explanation SHALL say in plain words what stays, what is new, and which branch changes. A fast-forward SHALL say that no commit is made. A merge SHALL say that all commits stay and one is added. A rebase SHALL say that the commits are copied and the old ones are replaced. When commits of the rebased branch are already on a remote, it SHALL say that a force push will be needed. The app SHALL NOT recommend an action. The window SHALL also say what a squash merge is.

#### Scenario: Pushed commits
- **WHEN** two commits of `feature` are on a remote branch
- **THEN** the text of Rebase says so and says that a force push will be needed

#### Scenario: Nothing pushed
- **WHEN** no commit of `feature` is on a remote branch
- **THEN** the text of Rebase says nothing of a force push
