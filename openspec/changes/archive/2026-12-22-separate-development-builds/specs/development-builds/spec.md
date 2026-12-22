# Spec Delta

## ADDED Requirements

### Requirement: What counts as a development build
Only a build that the packaging command made as a release, running from an installation, SHALL count as a release. Every other copy SHALL count as a development build. Packaging with uncommitted changes allowed, or for a trial feed, SHALL NOT make a release.

#### Scenario: Release package
- **WHEN** a package made from a clean working tree without a trial option is extracted and started through its launcher
- **THEN** it runs as a release, with the normal title and icon

#### Scenario: Package for a trial
- **WHEN** a package made with uncommitted changes allowed is extracted and started through its launcher
- **THEN** it runs as a development build, also when the working tree had no uncommitted changes

#### Scenario: Source or build folder
- **WHEN** the app is started from a source folder or a build folder
- **THEN** it runs as a development build

### Requirement: Separate development data
A development build SHALL use a default data folder of its own, beside the one of an installed release, and SHALL NOT read or change the installed release's folder. All development builds SHALL share that folder. A folder chosen at start SHALL still take its place.

#### Scenario: Side by side
- **WHEN** an installed release runs and the user starts a development build, both without a chosen data folder
- **THEN** each has its own window, tabs and settings, and starting either one again brings its own window forward

#### Scenario: First start
- **WHEN** a development build starts for the first time without a chosen data folder
- **THEN** it opens with default settings and no tabs, and the installed release's preferences and tabs are unchanged

#### Scenario: Chosen folder
- **WHEN** a development build is started with a chosen data folder
- **THEN** it uses only that folder

### Requirement: Development marker
A development build SHALL have the window title "Switchyard (development build)" and the app's icon with a colored badge, in the window, the taskbar, the program file and, on macOS, the Dock. The badge SHALL be recognizable at 16 pixels. A release SHALL keep the title "Switchyard" and the icon without a badge.

#### Scenario: Telling the windows apart
- **WHEN** an installed release and a development build run at the same time on Windows
- **THEN** the taskbar shows the development build with the badge and the release without it, and their titles differ

#### Scenario: Chosen data folder
- **WHEN** a development build runs with a chosen data folder
- **THEN** its title and icon still mark it as a development build

## MODIFIED Requirements

### Requirement: Development builds do not update
A development build SHALL say in the status bar that it is a development build, SHALL NOT check for updates or offer them, and SHALL NOT add a shortcut to the user's Start menu. As the one exception, a package made for a trial feed SHALL check that feed and install from it, so that updates can be tried.

#### Scenario: Trial package
- **WHEN** the user starts a trial package built with the development build command, or a package made with uncommitted changes allowed
- **THEN** the status bar shows its version with the commit and "development build", no update check runs, and Check for updates says that development builds do not update

#### Scenario: Trial feed
- **WHEN** a package made for a trial feed starts and its feed has a newer version
- **THEN** the status bar shows "trial feed" and "development build", and the update is offered and can be installed

#### Scenario: Start menu
- **WHEN** any development build starts and the user's Start menu has no Switchyard shortcut
- **THEN** none is added
