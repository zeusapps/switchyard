# app-updates Specification

## Purpose

Lets the user install a Switchyard release once on Windows and then keep it up to date from inside the app, with the previous version kept to fall back to.

## Requirements

### Requirement: Installed layout
A release SHALL run from any folder the user can write to, through a launcher at the top of the folder that starts the selected version from `versions/<version>/` and passes its arguments on. The selection SHALL be changed only by replacing it as a whole, so that an interrupted change leaves the old or the new selection, never a broken one.

#### Scenario: First start
- **WHEN** the user extracts the 0.1.0 ZIP into `%LOCALAPPDATA%\Programs\Switchyard` and starts `switchyard.exe` there
- **THEN** version 0.1.0 opens with the user's existing preferences and open tabs from the data folder

#### Scenario: Folder handed to a running window
- **WHEN** the app already runs and the user starts the launcher again with a folder
- **THEN** the running window opens that folder, as a second start does today

### Requirement: Start menu shortcut
The first start of an installed release SHALL add a "Switchyard" shortcut to the user's Start menu that points at the launcher, and SHALL NOT replace a shortcut of that name that points somewhere else.

#### Scenario: Shortcut added
- **WHEN** an installed release starts and the user's Start menu has no Switchyard shortcut
- **THEN** a Switchyard shortcut with the app's icon appears and starts the launcher

#### Scenario: Someone else's shortcut
- **WHEN** a Switchyard shortcut exists that points at another program
- **THEN** it is left unchanged

### Requirement: Checking for updates
An installed release SHALL check the official release feed at most once a day, and immediately when the user chooses Check for updates in the command panel. It SHALL send no repository data, paths or preferences. Automatic checks SHALL be on by default and SHALL be turned off by a setting that survives updates.

#### Scenario: Daily check
- **WHEN** an installed release starts and the last check was more than a day ago
- **THEN** it checks the feed once, and does not check again that day

#### Scenario: Checks turned off
- **WHEN** the user has turned automatic checks off
- **THEN** the app contacts the feed only when the user chooses Check for updates

#### Scenario: No connection
- **WHEN** the feed cannot be reached
- **THEN** an automatic check fails quietly and tries again on a later day, and a check the user asked for says that the feed could not be reached

### Requirement: Trusted offers only
The app SHALL offer a version only if its description is signed with a key built into the running version, it is newer than the running version, it is a stable release, and its files are published at the official release address. Anything else SHALL NOT be offered, and a check the user asked for SHALL say why.

#### Scenario: Bad signature
- **WHEN** a newer release's description has a missing or invalid signature
- **THEN** no update is offered, and a check the user asked for says that the release is not trusted

#### Scenario: Not newer
- **WHEN** the newest release is the running version or older
- **THEN** no update is offered, and a check the user asked for says that Switchyard is up to date

### Requirement: Update notice
When a trusted newer version exists, the status bar SHALL show that an update to that version is available. Choosing it SHALL show the version, a link to its release notes, and Install update.

#### Scenario: Offer shown
- **WHEN** a check finds trusted version 0.1.1 while 0.1.0 runs
- **THEN** the status bar shows "Update 0.1.1 available", and choosing it shows the release notes link and Install update

### Requirement: Installing an update
Install update SHALL download the package, check its hash against the signed description and every extracted file against the description's list, and unpack it beside the running version. Nothing SHALL be installed without the user's choice. A failed or cancelled download SHALL leave the installation unchanged.

#### Scenario: Verified install
- **WHEN** the user chooses Install update and the download matches the signed description
- **THEN** the new version is unpacked under `versions/`, and the app offers Restart now or using the new version at the next start

#### Scenario: Corrupted download
- **WHEN** the downloaded package or any extracted file does not match the description
- **THEN** the new version is removed, the running version stays selected, and the app says that the download was damaged

### Requirement: Switching to the new version
After a verified install, the new version SHALL be selected for the next start. Restart now SHALL close the app and start the new version with the same tabs. While a write operation runs, Restart now SHALL be unavailable with a sentence that says why; if a commit message is typed in a tab, it SHALL ask first and name the repository.

#### Scenario: Restart now
- **WHEN** the user chooses Restart now and no write operation runs
- **THEN** the window closes, the new version opens with the same tabs, and the status bar shows the new version

#### Scenario: Later
- **WHEN** the user closes the app without restarting
- **THEN** the next start opens the new version

#### Scenario: Operation running
- **WHEN** a push runs while the update is ready
- **THEN** Restart now is unavailable and says to wait for the push to finish

#### Scenario: Typed commit message
- **WHEN** a commit message is typed in a tab and the user chooses Restart now
- **THEN** the app asks first, names the repository and says that the message will be lost

### Requirement: Falling back
If a newly selected version does not open its window, the launcher SHALL select the previous version again, start it, and the app SHALL say that the update to that version failed and was undone. The installation SHALL keep the selected version and the one before it, and remove older versions when they are not running.

#### Scenario: New version fails to start
- **WHEN** version 0.1.1 is selected and does not open its window within the start limit
- **THEN** version 0.1.0 is selected again and opens, and says that the update to 0.1.1 failed

#### Scenario: Old versions removed
- **WHEN** version 0.1.2 starts successfully after 0.1.1 and 0.1.0
- **THEN** `versions/` keeps 0.1.2 and 0.1.1, and 0.1.0 is removed once nothing runs from it

### Requirement: Versions shown
The status bar SHALL show the running version of an installed release as its number, and the commit it was built from on hover.

#### Scenario: Release version
- **WHEN** release 0.1.0 runs
- **THEN** the status bar shows "Version 0.1.0" and the commit on hover
