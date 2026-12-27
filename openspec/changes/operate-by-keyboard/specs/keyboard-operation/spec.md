# Spec Delta

## Purpose

Lets the user operate the app without the mouse: one set of shortcuts that is shown wherever a command is shown, keys to move between the panels of the window, and a list of all shortcuts.

## ADDED Requirements

### Requirement: One key map
Every shortcut of the app SHALL come from one key map, which gives each command at most one key for Windows and one for macOS. The key that runs a command and the text that shows its shortcut SHALL always be the same. No two commands that can run in the same place SHALL have the same key.

#### Scenario: The text and the key agree
- **GIVEN** the command panel shows a shortcut beside "Fetch"
- **WHEN** the user closes the panel and presses that shortcut
- **THEN** a fetch starts

#### Scenario: No double use
- **WHEN** the key map is checked
- **THEN** no key stands for two commands of the same place, and no key takes one that a text field needs for typing or editing

### Requirement: Shortcuts for the daily actions
The app SHALL have a shortcut for each of these: open the command panel; open a repository; close the tab; the next and the previous tab; find commits; fetch; pull; push; stage all; unstage all; commit; put the focus in the commit message; draft a commit message; create a branch; stash; pop; the next and the previous file; close the diff; switch the diff between unified and split, and between rendered and source; show the uncommitted changes; and show the list of shortcuts.

#### Scenario: Commit without the mouse
- **GIVEN** a repository with changed files
- **WHEN** the user presses the shortcuts for stage all and for the commit message, types a message and presses the shortcut for commit
- **THEN** the commit is made

#### Scenario: A command that cannot run now
- **GIVEN** nothing is staged
- **WHEN** the user presses the shortcut for commit
- **THEN** nothing is committed, and the app says why in the same words as the unavailable command does

### Requirement: Shortcuts are shown where commands are shown
A command that has a shortcut SHALL show it in the command panel, in every menu that offers the command, and in the hint of its button. The text SHALL name the keys as the user's system names them.

#### Scenario: A menu entry
- **GIVEN** "Close tab" has a shortcut
- **WHEN** the user opens the menu of a tab
- **THEN** the entry "Close tab" shows that shortcut at its right

#### Scenario: A button's hint
- **WHEN** the user points at the Fetch button or reaches it by keyboard
- **THEN** its hint names the shortcut for fetch

#### Scenario: On a Mac
- **WHEN** the app runs on macOS
- **THEN** shortcuts are shown with the Mac's signs for its modifier keys, and they run with Cmd where Windows uses Ctrl

### Requirement: One modifier rule
A shortcut that uses the main modifier SHALL use Ctrl on Windows and Cmd on macOS, and SHALL NOT run with the other one. A shortcut SHALL act on the physical key for a letter, so that it works with any keyboard layout.

#### Scenario: The other modifier
- **GIVEN** the app runs on Windows
- **WHEN** the user presses the Windows key with Enter in the commit message
- **THEN** no commit is made

#### Scenario: Another layout
- **GIVEN** a keyboard layout whose letters are not Latin
- **WHEN** the user presses the main modifier with the key that is P on a Latin keyboard
- **THEN** the command panel opens

### Requirement: Shortcuts do not fight with typing
A shortcut without a modifier or a function key SHALL run only when the focus is not in a text field. While a dialog, a menu or the command panel is open, only the shortcuts of that surface SHALL run.

#### Scenario: Typing a message
- **GIVEN** the focus is in the commit message
- **WHEN** the user types letters, digits and brackets
- **THEN** every character lands in the message and no command runs

#### Scenario: Behind a dialog
- **GIVEN** a question is open
- **WHEN** the user presses the shortcut for fetch
- **THEN** no fetch starts

### Requirement: Move between the panels
The window's panels SHALL be: the tabs, the sidebar, the toolbar, the main view (the commit graph or the diff), the changed files, and the commit message. One key SHALL move the focus to the next panel and one to the previous, in that order and around the ends, and each of the sidebar, the main view, the changed files and the commit message SHALL also have a key of its own. The focus SHALL land on the entry that the panel last had, or on its chosen or first entry, and SHALL be clearly visible.

#### Scenario: Around the window
- **GIVEN** the focus is in the commit graph
- **WHEN** the user presses the key for the next panel again and again
- **THEN** the focus goes to the changed files, the commit message, the tabs, the sidebar, the toolbar and back to the graph, skipping a panel that is not shown

#### Scenario: Straight to the changed files
- **GIVEN** the focus is anywhere in the window and a commit is selected
- **WHEN** the user presses the key of the changed files
- **THEN** the focus is on the chosen file of the list, or on the first one

#### Scenario: Come back to the same place
- **GIVEN** the user moved down to a branch in the sidebar and then went to the graph
- **WHEN** the user goes back to the sidebar by its key
- **THEN** the focus is on that branch

### Requirement: Arrows inside a row of controls
Inside the tab bar and inside the toolbar, the left and right arrows SHALL move between the controls, Home and End SHALL go to the first and the last, and Tab SHALL leave the row. In a menu's row of colors, the left and right arrows SHALL move between the colors.

#### Scenario: Along the tabs
- **GIVEN** the focus is on a tab
- **WHEN** the user presses the right arrow, then Enter
- **THEN** the focus is on the next tab, and Enter switches to it

#### Scenario: Leave the toolbar
- **GIVEN** the focus is on a button of the toolbar
- **WHEN** the user presses Tab
- **THEN** the focus leaves the toolbar in one step

### Requirement: The diff by keyboard
An open diff SHALL be able to take the focus in every one of its views, and SHALL take it when the user opens a file with Enter. With the focus in the diff, the keys for scrolling SHALL scroll it, and keys SHALL move to the next and the previous change. Closing the diff, or Escape from it, SHALL put the focus back on the entry from which the user opened it.

#### Scenario: Open, read, go back
- **GIVEN** the focus is on a file in the changed files list
- **WHEN** the user presses Enter, scrolls with Page Down, and presses Escape
- **THEN** the diff had the focus and scrolled, and after Escape the diff is closed and the focus is on that file

#### Scenario: A diff without lines to choose
- **GIVEN** the diff of a commit's file, where no line can be chosen
- **WHEN** the user moves to the main view by its key
- **THEN** the diff has the focus and the arrow keys scroll it

### Requirement: The list of shortcuts
A command with a shortcut of its own SHALL open a window that lists every shortcut of the key map by group, with the same texts as elsewhere, and the keys that move inside lists, trees and the diff. The window SHALL have a field that filters the list, and SHALL close with Escape.

#### Scenario: Look up a key
- **WHEN** the user opens the list and types "stash"
- **THEN** the list shows the shortcuts for stash and pop

#### Scenario: The list is complete
- **WHEN** the key map gets a new shortcut
- **THEN** the list shows it without a second change
