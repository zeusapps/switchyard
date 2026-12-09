# Spec Delta

## MODIFIED Requirements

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
