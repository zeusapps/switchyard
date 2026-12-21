# development-builds Specification

## Purpose
Lets the user run current builds on their own machines, including one without development tools, before versioned releases exist.

## Requirements

### Requirement: Self-contained Windows build
One command SHALL produce a folder and a zip of it that run on 64-bit Windows 11 without an installed .NET runtime, Node.js or administrator rights.

#### Scenario: Running on another machine
- **WHEN** the folder is copied to a Windows 11 machine without development tools and the app is started from it
- **THEN** the window opens and shows the interface

### Requirement: Identifiable builds
The app SHALL show its version and the commit it was built from, and SHALL mark a build made from uncommitted changes.

#### Scenario: Build from a clean commit
- **WHEN** the app was built without uncommitted changes
- **THEN** it shows the version and the short commit ID

#### Scenario: Build from uncommitted changes
- **WHEN** the app was built with uncommitted changes
- **THEN** the shown version is marked as modified

### Requirement: Data separate from the build
The app SHALL keep preferences and logs in the user's application data folder, not next to the executable, and SHALL allow a different folder to be chosen at start.

#### Scenario: Replacing a build
- **WHEN** the user replaces the build folder with a newer one
- **THEN** preferences are kept

#### Scenario: Separate data folder
- **WHEN** the app is started with a different data folder
- **THEN** it reads and writes only that folder and leaves the default one unchanged

### Requirement: Local macOS app
One command SHALL build the app on a Mac with Apple silicon as a self-contained `Switchyard.app`, signed for that Mac only, and, with an option, copy it to the Applications folder. Until the app is packaged in step 13 it SHALL NOT be notarized or update itself. The command SHALL stop with a clear message, before building, on a Mac without Apple silicon and when asked to install while the installed app runs. A failed copy SHALL leave the installed app as it was. The bundle SHALL name the oldest macOS that .NET 10 supports.

#### Scenario: Install
- **WHEN** the tester runs the command with the install option on a Mac with Apple silicon and the app is not running
- **THEN** `Switchyard.app` in the Applications folder is replaced by the new build and starts from the Finder, the Dock and Spotlight

#### Scenario: App still running
- **WHEN** the tester runs the command with the install option while the installed app runs
- **THEN** the command stops before building and says to quit the app first

#### Scenario: Failed copy
- **WHEN** the copy into the Applications folder fails
- **THEN** the app that was installed before is still there and starts

### Requirement: Restore on a Mac
The committed lock files SHALL restore on Windows and on a Mac with Apple silicon without changes, so that the documented restore command works on both.

#### Scenario: Fresh checkout on a Mac
- **WHEN** the tester restores a fresh checkout on a Mac with the documented commands
- **THEN** the restore succeeds without a manual step and leaves `ui/package-lock.json` unchanged

### Requirement: Development builds do not update
A build from the development build command, and an app run from a build or source folder, SHALL say in the status bar that it is a development build, SHALL NOT check for updates or offer them, and SHALL NOT add a Start menu shortcut. It SHALL use the same data folder as an installed release unless another one is given.

#### Scenario: Trial package
- **WHEN** the user starts a trial package built with the development build command
- **THEN** the status bar shows its version with the commit and "development build", no update check runs, and Check for updates says that development builds do not update
