# Spec Delta

## Purpose

Gives the app a friendly character that shows what the app is doing, without slowing work down or taking the place of clear text.

## ADDED Requirements

### Requirement: Mascot states
The app SHALL show a raccoon switchman whose pose follows what the app is doing:

- resting, when nothing else applies;
- napping, in an empty view;
- swinging a lantern, while a history is being read for longer than a moment;
- looking through a magnifier, while a commit search runs for longer than a moment;
- holding a red signal, beside a problem: git is missing, a repository cannot be opened or its folder is gone, a history cannot be read or refreshed, or the connection is lost.

#### Scenario: Resting
- **WHEN** a commit is selected and nothing is being read
- **THEN** the mascot's head is shown in the status bar, and it blinks now and then

#### Scenario: No repository open
- **WHEN** no repository is open
- **THEN** the main view shows the napping mascot above the message and the button to open a repository

#### Scenario: Nothing selected
- **WHEN** a repository is open and nothing is selected
- **THEN** the details panel shows the napping mascot with the text that nothing is selected

#### Scenario: Long read
- **WHEN** the history of a repository takes longer than 400 ms to appear
- **THEN** the main view shows the mascot swinging its lantern beside the text that the history is being read

#### Scenario: Quick read
- **WHEN** the history appears within 400 ms
- **THEN** the mascot does not change its pose, so nothing flashes

#### Scenario: Problem
- **WHEN** the folder of the active tab no longer exists
- **THEN** the mascot with the red signal stands beside the message, and the message and its button are the same as without the mascot

#### Scenario: Recovery
- **WHEN** the connection is lost and then returns
- **THEN** the mascot shows the problem pose while the connection is lost and goes back to the pose that applies

### Requirement: Small reactions
The mascot SHALL react briefly and then return to the pose that applies:

- it shrugs once when a commit search finds nothing and the user has stopped typing for 600 ms;
- an ear perks up once for each burst of changes that something outside the app makes to the active repository;
- it tips its cap when the user clicks it or activates it with the keyboard, at most once in two seconds.

A problem SHALL take precedence over a reaction. No reaction SHALL follow a loss of work, such as a discard.

#### Scenario: Nothing found
- **WHEN** a search for text that no commit contains ends and the user has stopped typing
- **THEN** the mascot shrugs once, and the search says that nothing was found

#### Scenario: Still typing
- **WHEN** the user keeps typing while searches come back empty
- **THEN** the mascot does not shrug until the typing pauses

#### Scenario: Cap tip
- **WHEN** the user clicks the mascot three times within a second
- **THEN** it tips its cap once, and the selection, the search and the keyboard focus in the graph are as before

#### Scenario: Reaction during a problem
- **WHEN** the connection is lost and the user clicks the mascot
- **THEN** the problem pose stays

### Requirement: Notice of outside changes
When something outside the app changes the active repository, the status bar SHALL say so in text for 10 seconds, and name what changed: the number of files with uncommitted changes, the history, or branches and tags. Changes that arrive in one burst SHALL make one notice. When the app's window is not active, the notice and the mascot's reaction SHALL wait until the user returns to it.

#### Scenario: Agent changes files
- **WHEN** the window is active and an agent edits five files of the active repository that had no changes
- **THEN** the status bar says that the repository was changed outside Switchyard and that five files have uncommitted changes, and the mascot's ear perks up once

#### Scenario: Back from a terminal
- **WHEN** the user commits in a terminal and then returns to the window
- **THEN** the notice says that the history changed and stays for 10 seconds from the return

#### Scenario: Nothing new
- **WHEN** the user returns to the window and the repository is as before
- **THEN** there is no notice and no reaction

#### Scenario: Another tab
- **WHEN** something changes a repository whose tab is not active
- **THEN** there is no notice for it

### Requirement: One mascot at a time
At most one mascot SHALL be visible. The main view SHALL take precedence over the details panel, and the details panel over the status bar.

#### Scenario: Larger mascot appears
- **WHEN** the main view or the details panel shows the mascot
- **THEN** the status bar does not show it, and the text of the status bar does not move

### Requirement: Mascot never in the way
The mascot SHALL NOT delay a result, an action or a key press, SHALL NOT move the keyboard focus on its own and SHALL NOT cover text or controls. A message SHALL always say in text what the pose shows. Screen readers SHALL get that text and not the drawing, and the mascot SHALL be a button with a name. In a view too small for both, the text and controls SHALL remain and the mascot SHALL be left out.

#### Scenario: Result during an animation
- **WHEN** a history arrives while the mascot swings its lantern
- **THEN** the graph appears at once

#### Scenario: Screen reader
- **WHEN** a history is being read for longer than a moment
- **THEN** the text that says so is announced once, and the drawing is hidden from the screen reader

#### Scenario: Small window
- **WHEN** the window has its minimum size
- **THEN** the messages and buttons of empty and problem views are fully visible

### Requirement: Calm mode
The app SHALL offer a calm mode that shows every pose without motion. It SHALL be off by default, available from the command panel and the mascot's context menu, and remembered between runs. When the operating system asks for reduced motion, the mascot SHALL be still as well.

#### Scenario: Turn on calm mode
- **WHEN** the user turns calm mode on and restarts the app
- **THEN** the mascot changes its pose but does not move, before and after the restart

#### Scenario: System setting
- **WHEN** the operating system asks for reduced motion and calm mode is off
- **THEN** the mascot is still

### Requirement: Quiet in the background
The mascot SHALL NOT move while the app's window is hidden or is not the active window.

#### Scenario: Another program is active
- **WHEN** the user switches to another program and later back
- **THEN** the animation pauses and then continues
