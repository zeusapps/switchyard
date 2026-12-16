# Spec Delta

## Purpose

Gives the app a friendly character that shows what the app is doing, without slowing work down or taking the place of clear text.

## ADDED Requirements

### Requirement: Mascot states
The app SHALL show a raccoon switchman whose pose follows what the app is doing:

- resting, when nothing else applies;
- napping, in an empty view;
- swinging a lantern, while a history is being read for longer than a moment;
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

### Requirement: One mascot at a time
At most one mascot SHALL be visible. The main view SHALL take precedence over the details panel, and the details panel over the status bar.

#### Scenario: Larger mascot appears
- **WHEN** the main view or the details panel shows the mascot
- **THEN** the status bar does not show it, and the text of the status bar does not move

### Requirement: Mascot never in the way
The mascot SHALL NOT delay a result, an action or a key press, SHALL NOT take the keyboard focus and SHALL NOT cover text or controls. A message SHALL always say in text what the pose shows. Screen readers SHALL get that text and not the drawing. In a view too small for both, the text and controls SHALL remain and the mascot SHALL be left out.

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
