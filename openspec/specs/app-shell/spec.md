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
The app SHALL offer the modes system, light and dark, with system as the default. The light mode SHALL use the color theme chosen for light, and the dark mode the one chosen for dark.

#### Scenario: Following the system
- **WHEN** the theme is system and the operating system switches between light and dark
- **THEN** the interface switches without a restart to the color theme chosen for that mode

#### Scenario: Fixed theme
- **WHEN** the user chooses light or dark
- **THEN** the interface uses that theme regardless of the operating system setting

### Requirement: Remembered preferences
The app SHALL remember the theme mode, the color themes for light and dark, calm mode, the sizes of the sidebar and details panel, and the window's size, position and maximized state between runs.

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

### Requirement: Color themes
The app SHALL offer the VS Code color themes that its code highlighter includes, each as a choice for light or for dark according to its kind, and its own Switchyard colors for both. Switchyard SHALL be the default. A color theme SHALL apply to the whole window: tabs, sidebar, graph, details, diffs, highlighted code, rendered Markdown, menus and dialogs. It SHALL NOT change sizes, spacing or the colors of the mascot. Choosing one SHALL need no network access.

#### Scenario: Choose a dark theme
- **WHEN** the app is in dark mode and the user chooses One Dark Pro for dark
- **THEN** the whole window, including the code in an open diff, uses its colors, and the place in the diff does not change

#### Scenario: Choose for the other mode
- **WHEN** the app is in dark mode and the user moves through the list of light themes and chooses one
- **THEN** each light theme shows in the window while it is marked, and afterwards the app is in light mode with the chosen theme

#### Scenario: Choose while following the system
- **WHEN** the mode is system, the system is dark, and the user chooses a light theme
- **THEN** the mode becomes light, and the app uses the chosen theme

#### Scenario: Restart
- **WHEN** the user chooses a theme and restarts the app
- **THEN** the window shows that theme from the start, without first showing other colors

#### Scenario: Colors that a theme does not define
- **WHEN** a theme defines no colors for added and removed lines or for secondary text
- **THEN** the app derives them from the theme's other colors, and added and removed lines can be told apart

#### Scenario: Unknown theme
- **WHEN** the saved theme is not in this build
- **THEN** the app uses Switchyard, and keeps the saved choice until the user makes another

### Requirement: Choosing a color theme
The command panel and a button beside the mode switch SHALL offer a list of the color themes for light and one for dark. Moving through either list SHALL preview each theme in the window. Enter or a click SHALL keep it, and when it belongs to the other mode, the app SHALL switch to that mode (light or dark). Escape SHALL restore the theme and the mode from before.

#### Scenario: Preview and cancel
- **WHEN** the user opens either list, moves over three themes and presses Escape
- **THEN** each theme shows in the window while it is marked, and the earlier theme and mode are back afterwards and after a restart

#### Scenario: Current theme
- **WHEN** the list opens
- **THEN** the theme in use is marked as current and is in view

### Requirement: Readable in every theme
In every color theme, text SHALL have a contrast of at least 4.5:1 on the backgrounds it appears on, including added, removed and marked text in diffs. Where a theme's own color is below that, the app SHALL change its lightness as little as needed and keep its hue, so that comments, strings and keywords still differ.

#### Scenario: Faint comments
- **WHEN** a theme colors comments with less contrast than that
- **THEN** comments in a diff are readable and still differ from ordinary code

### Requirement: Consistent controls
Controls with the same purpose SHALL look and behave the same in the sidebar, graph, details panel, file list and both diff views, in every color theme. A control that shows only an icon SHALL have a name for screen readers and on hover.

#### Scenario: Same kind of control
- **WHEN** the details panel, the code diff and the rendered Markdown diff are shown in a light or a dark theme
- **THEN** their buttons, switches and section headings share the same height, text size, corner and states for hover, focus, pressed and disabled

#### Scenario: Small window
- **WHEN** the window has its minimum size
- **THEN** every control stays reachable and no text covers another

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

### Requirement: Shortcuts behind a dialog
While a question, a menu or the command panel is open, the app's other shortcuts SHALL NOT act on the window behind it, and the keyboard focus SHALL stay inside it. Only one of them SHALL be open at a time.

#### Scenario: Shortcut during a question
- **WHEN** the question about closing a tab is shown and the user presses Ctrl+W, Ctrl+Tab or Ctrl+F
- **THEN** nothing happens in the window behind it and no second question appears

#### Scenario: Escape
- **WHEN** a file's diff is open under the command panel and the user presses Escape once
- **THEN** only the command panel closes

### Requirement: macOS menu bar
On macOS the app menu SHALL be named Switchyard, and its About, Hide and Quit items SHALL name Switchyard. The menu bar SHALL have an Edit menu with Undo, Redo, Cut, Copy, Paste and Select All and their usual keys, which act in the focused text box.

#### Scenario: App menu
- **WHEN** the app runs on macOS
- **THEN** the app menu reads Switchyard and its last item reads Quit Switchyard

#### Scenario: Edit keys
- **WHEN** the user types in the commit message box on macOS and presses Cmd+A, Cmd+C, Cmd+V and Cmd+Z
- **THEN** the text is selected, copied, pasted and the paste undone, and the Edit menu shows those items
