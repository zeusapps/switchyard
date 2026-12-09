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
