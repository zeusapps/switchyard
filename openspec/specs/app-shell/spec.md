# app-shell Specification

## Purpose
Provides the desktop window in which every feature appears: its lifetime, layout, theme, remembered preferences and the check that git is available.

## Requirements

### Requirement: Desktop window
The app SHALL show its interface in its own native window on Windows and macOS, without opening a browser. Closing the window SHALL end the app and everything it started. Only one copy of the app SHALL run for each user and data folder: starting it again SHALL bring the running window to the front and hand over a folder given on the command line. Only the same user SHALL be able to reach the running copy this way.

#### Scenario: Start
- **WHEN** the user starts the app
- **THEN** one window opens and shows the app's interface

#### Scenario: Close
- **WHEN** the user closes the window
- **THEN** the app's process ends and its local server stops accepting connections

#### Scenario: Window cannot be created
- **WHEN** the system component that displays the interface is missing or fails to start
- **THEN** the app exits with a non-zero code and records a message that names the problem in its log file

#### Scenario: Second launch
- **WHEN** the app is running and the user starts it again
- **THEN** no second window opens, the running window is restored if minimized and comes to the front, and the second process exits with code 0

#### Scenario: Second launch with a folder
- **WHEN** the app is running and the user runs `switchyard <folder>`
- **THEN** the running window comes to the front and opens that folder as a tab, or activates its existing tab

#### Scenario: Different data folder
- **WHEN** a copy of the app is running and another is started with a different `--data-dir`
- **THEN** the second copy runs separately with its own window, so tests never reach the user's running app

#### Scenario: Another user
- **WHEN** a process of another user on the same machine tries to reach the running copy
- **THEN** the connection is refused

### Requirement: Layout
The window SHALL have areas for repository tabs, a sidebar, a main view and a details panel. With no repository open, the main view SHALL say so.

#### Scenario: No repository open
- **WHEN** the app starts
- **THEN** the main view shows that no repository is open

#### Scenario: Resizing an area
- **WHEN** the user drags the border of the sidebar or details panel, or moves it with the keyboard
- **THEN** that area changes size and the main view uses the remaining space

### Requirement: Theme
The app SHALL offer system, light and dark themes, with system as the default.

#### Scenario: Following the system
- **WHEN** the theme is system and the operating system switches between light and dark
- **THEN** the interface switches without a restart

#### Scenario: Fixed theme
- **WHEN** the user chooses light or dark
- **THEN** the interface uses that theme regardless of the operating system setting

### Requirement: Remembered preferences
The app SHALL remember the theme, the sizes of the sidebar and details panel, and the window's size, position and maximized state between runs.

#### Scenario: Restart
- **WHEN** the user changes a remembered preference, closes the app and starts it again
- **THEN** the app starts with the changed value

#### Scenario: Screen no longer available
- **WHEN** the remembered window position is not on any connected screen
- **THEN** the window opens fully visible on an available screen

#### Scenario: Unreadable preferences
- **WHEN** the preferences file cannot be parsed
- **THEN** the app starts with defaults and keeps a copy of the unreadable file

### Requirement: Git detection
The app SHALL find the installed git and show its version. Detection SHALL NOT depend on the app being started from a terminal.

#### Scenario: Git found
- **WHEN** git is installed
- **THEN** the interface shows the git version

#### Scenario: Git missing
- **WHEN** no git executable is found
- **THEN** the interface says that git is required and offers to check again

#### Scenario: Git installed while the app is running
- **WHEN** git was missing, the user installs it in a standard location and chooses to check again
- **THEN** the interface shows the git version without a restart

### Requirement: Lost connection
The interface SHALL show when it has lost its connection to the backend and SHALL recover on its own when the connection returns.

#### Scenario: Connection interrupted
- **WHEN** the live connection drops and later becomes available again
- **THEN** the interface shows the interruption and then returns to normal without user action
