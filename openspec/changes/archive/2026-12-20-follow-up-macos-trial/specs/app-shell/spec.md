# Spec Delta

## MODIFIED Requirements

### Requirement: App icon
The app SHALL use the raccoon icon for the program file, the window and the taskbar, the page, and beside the app's name in the top bar; on macOS, for the Dock and the app bundle. Sizes up to 32 pixels SHALL use the simplified drawing. Failing to set the icon SHALL leave the default icon and SHALL NOT keep the window from opening in its remembered place.

#### Scenario: Running on Windows
- **WHEN** the app runs on Windows
- **THEN** Explorer, the title bar, the taskbar and the window switcher show the raccoon icon

#### Scenario: Running on macOS
- **WHEN** the app runs on macOS, from a terminal or as the installed app
- **THEN** the Dock shows the raccoon icon, and the installed app shows it in the Finder

#### Scenario: Top bar
- **WHEN** the window is open in a light or a dark theme
- **THEN** the icon stands beside the name Switchyard, and screen readers get only the name

## ADDED Requirements

### Requirement: macOS menu bar
On macOS the app menu SHALL be named Switchyard, and its About, Hide and Quit items SHALL name Switchyard. The menu bar SHALL have an Edit menu with Undo, Redo, Cut, Copy, Paste and Select All and their usual keys, which act in the focused text box.

#### Scenario: App menu
- **WHEN** the app runs on macOS
- **THEN** the app menu reads Switchyard and its last item reads Quit Switchyard

#### Scenario: Edit keys
- **WHEN** the user types in the commit message box on macOS and presses Cmd+A, Cmd+C, Cmd+V and Cmd+Z
- **THEN** the text is selected, copied, pasted and the paste undone, and the Edit menu shows those items
