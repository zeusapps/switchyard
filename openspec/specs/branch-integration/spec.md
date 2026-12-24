# branch-integration Specification

## Purpose

Lets the user bring one branch into another by dragging it, or from a menu: fast-forward, merge or rebase, always after a menu that names both branches and the direction.

## Requirements

### Requirement: Drag a branch onto a branch
The user SHALL be able to drag a local or remote branch, from the sidebar or from its label in the graph, onto a local branch in the sidebar or its label in the graph. While dragging, the branches that accept the drop SHALL be marked, and the one under the pointer SHALL be highlighted. Escape, or a drop anywhere else, SHALL cancel the drag without any change. A drag SHALL start only after the pointer has moved a few pixels, so a click, a double-click and a right-click keep working as before.

#### Scenario: Drag and cancel
- **WHEN** the user drags `feature` over `main` and presses Escape
- **THEN** the drag ends and nothing changes

#### Scenario: Drop on itself
- **WHEN** the user drops a branch on itself or on a remote branch
- **THEN** nothing is offered and nothing changes

#### Scenario: Click still selects
- **WHEN** the user clicks a branch without moving the pointer
- **THEN** its commit is selected, as before

### Requirement: The drop menu
Dropping SHALL NEVER run anything by itself. It SHALL open a menu at the drop point that names both branches and the direction:

- "Fast-forward `<target>` to `<dragged>`", only when the target has no commit that the dragged branch lacks;
- "Merge `<dragged>` into `<target>`";
- "Rebase `<dragged>` onto `<target>`", only when the dragged branch is a local branch.

Entries that would change nothing, such as merging a branch that is already contained, SHALL be left out, and when none remains the menu SHALL say that the branches are already together.

#### Scenario: Merge menu
- **WHEN** `main` is checked out and the user drops `feature`, which has two new commits, on `main`
- **THEN** the menu offers to fast-forward `main` to `feature`, to merge `feature` into `main`, and to rebase `feature` onto `main`, with the last saying that `feature` will be checked out first

#### Scenario: Already merged
- **WHEN** the dragged branch is already contained in the target
- **THEN** the menu says that the branches are already together and offers nothing to run

#### Scenario: Target in another worktree
- **WHEN** the target branch is checked out in another worktree
- **THEN** the merge entry names that worktree and offers to open it, and nothing runs here

### Requirement: Fast-forward, merge and rebase
Fast-forward SHALL move the target to the dragged branch's commit without a merge commit and without a checkout; when the target is checked out here, its files SHALL follow. Merge SHALL check out the target when needed and make a merge commit with git's default message, also when a fast-forward would be possible. Rebase SHALL check out the dragged branch when needed and replay its own commits onto the target.

#### Scenario: Fast-forward
- **WHEN** the user chooses to fast-forward `main` to `feature`
- **THEN** `main` points at `feature`'s commit, and no new commit exists

#### Scenario: Merge
- **WHEN** the user chooses to merge `feature` into `main`
- **THEN** a merge commit with git's default message is on `main`, and the graph shows the two lanes joined

#### Scenario: Fast-forward without a checkout
- **WHEN** `main` is checked out and the user fast-forwards `feature`, which is not checked out, to `origin/feature`
- **THEN** `feature` points at `origin/feature`'s commit, and `main` is still checked out with its files as before

#### Scenario: Rebase a pushed branch
- **WHEN** `feature` has three commits that `origin/feature` contains and the user chooses to rebase it
- **THEN** a question says that three pushed commits will be rewritten and that a force push will be needed, and nothing runs until the user confirms

#### Scenario: Changes in the way
- **WHEN** a modified file would be overwritten by the merge
- **THEN** git's message is shown and nothing changes

### Requirement: Pull with merge or rebase
When Pull finds that the checked-out branch has diverged from its upstream, the app SHALL offer Pull and merge, and Pull and rebase, in its message and in the command panel. Pull and merge SHALL merge the upstream into the branch as Merge does; Pull and rebase SHALL rebase the branch onto the upstream as Rebase does, with the same question for pushed commits. Neither SHALL follow `pull.rebase` or `pull.ff` silently: the user's choice decides.

#### Scenario: Pull and merge
- **WHEN** the branch and its upstream each have a new commit and the user chooses Pull and merge
- **THEN** the branch has a merge commit that joins both, and it is no longer behind

#### Scenario: Pull and rebase
- **WHEN** the user chooses Pull and rebase instead
- **THEN** the branch's own commit is replayed on top of the upstream's

### Requirement: Integration from the keyboard
The context menu of a local or remote branch, and the command panel, SHALL offer the same actions against the checked-out branch: merge it into the checked-out branch, rebase the checked-out branch onto it, and fast-forward the checked-out branch to it, with the same rules as the drop menu.

#### Scenario: Merge from the menu
- **WHEN** `main` is checked out and the user opens the menu of `feature` with Shift+F10 and chooses "Merge `feature` into `main`"
- **THEN** the merge runs as if `feature` had been dropped on `main`

### Requirement: Checkout for an entry of the drop menu
When a merge or rebase changes a branch that is not checked out, the entry SHALL say that it will be checked out first. A fast-forward SHALL NOT need a checkout and SHALL NOT speak of one. When the branch that changes is checked out in another worktree, the entry SHALL NOT run; it SHALL name that worktree and offer to open it in a tab.

#### Scenario: Fast-forward entry
- **WHEN** the user drops `origin/feature` on `feature`, which is behind and not checked out
- **THEN** the menu offers to fast-forward `feature` to `origin/feature` and says nothing of a checkout

### Requirement: Safeguards of merge and rebase
Before a rebase that rewrites commits a remote branch already contains, the app SHALL ask and say how many there are. It SHALL speak of a force push only when the remote branch that the rebased branch pushes to has them; otherwise it SHALL say that the other remote branch keeps the old ones. Git's hooks and signing configuration SHALL apply. Uncommitted changes that git cannot carry SHALL stop the action with git's message, and the app SHALL NOT stash on its own.

#### Scenario: No stash
- **WHEN** uncommitted changes stand in the way of a rebase
- **THEN** git's message is shown, nothing changes, and no stash was made

#### Scenario: Commits on another remote branch
- **WHEN** the user rebases `feature`, which was never pushed, and two of its commits are on `origin/other`
- **THEN** the question says that two commits are on another remote branch, which keeps the old ones, and says nothing of a force push

#### Scenario: Tracked under another name, pushed under its own
- **WHEN** `feature` tracks `origin/main`, two of its commits are on `origin/feature`, and the user rebases it onto the newer `main`
- **THEN** the question says that `feature` will need a force push

#### Scenario: Pull and rebase
- **WHEN** `feature` has diverged from `origin/feature` and the user chooses Pull and rebase
- **THEN** nothing says that a force push will be needed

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

### Requirement: Entries that cannot run here
An entry of the drop menu that cannot run because another worktree has the branch SHALL still show its picture and its sentence. It SHALL look clearly different from an entry that can run, by a mark and words and not by color alone, and SHALL NOT get the highlight of an entry that can run. It SHALL say why, and the way to open that worktree SHALL stand with it. An entry that can run and changes something SHALL have the first focus when there is one.

#### Scenario: Rebase of a branch in another worktree
- **WHEN** `feature` is checked out in worktree `feature-wt` and the user drops it on the checked-out `main`
- **THEN** Merge has the focus and can run, and Rebase shows its picture, is marked as not available here, names `feature-wt` and offers to open it

#### Scenario: Merge into a branch in another worktree
- **WHEN** the user drops `feature` on `main` in the worktree of `feature`, and the main worktree has `main`
- **THEN** Merge, which stands first, is marked as not available here and has no highlight, and Rebase has the focus

#### Scenario: Choose an entry that cannot run
- **WHEN** the user clicks the entry that is not available here, or presses Enter on it
- **THEN** nothing runs and the menu stays open

### Requirement: Drop menu of another tab
The drop menu SHALL close when another tab becomes active, so that no entry of it runs in another repository or worktree.

#### Scenario: Another tab becomes active
- **WHEN** the drop menu is open and another tab becomes active
- **THEN** the menu closes and nothing runs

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

#### Scenario: Out-of-date notice
- **WHEN** the branch was merged with its upstream in a terminal and the user then asks for the difference in the old notice
- **THEN** no window opens, and the app says that the branches have changed

### Requirement: Words of the explanations
An explanation SHALL say in plain words what stays, what is new, and which branch changes. A fast-forward SHALL say that no commit is made. A merge SHALL say that all commits stay and one is added. A rebase SHALL say that the commits are copied and the old ones are replaced. What it says of commits on a remote SHALL be what the question before a rebase says. The app SHALL NOT recommend an action. The window SHALL also say what a squash merge is.

#### Scenario: Pushed commits
- **WHEN** two commits of `feature` are on `origin/feature`, to which `feature` pushes, and the user looks at Rebase onto `main`
- **THEN** the text says so and says that `feature` will need a force push

#### Scenario: Nothing pushed
- **WHEN** no commit of `feature` is on a remote branch
- **THEN** the text of Rebase says nothing of a remote or a force push

#### Scenario: Nothing to rebase
- **WHEN** `main` has no commit of its own and `feature` has two pushed commits and no merge commit
- **THEN** the text of Rebase says that nothing changes, and choosing it asks nothing about pushed commits
