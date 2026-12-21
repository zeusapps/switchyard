# Spec Delta

## ADDED Requirements

### Requirement: Development builds do not update
A build from the development build command, and an app run from a build or source folder, SHALL say in the status bar that it is a development build, SHALL NOT check for updates or offer them, and SHALL NOT add a Start menu shortcut. It SHALL use the same data folder as an installed release unless another one is given.

#### Scenario: Trial package
- **WHEN** the user starts a trial package built with the development build command
- **THEN** the status bar shows its version with the commit and "development build", no update check runs, and Check for updates says that development builds do not update
