# Spec Delta

## MODIFIED Requirements

### Requirement: The user's own keys
The app SHALL read a key file from its data folder at the start and when the user runs the command that reloads the key map. An entry of the file SHALL replace the key that the chosen layout gives its command, and an entry with an empty key SHALL remove it. An entry that names an unknown command, a key that cannot be read, or a key that another command of the same place already has SHALL be ignored and named in a notice, and the other entries SHALL apply.

#### Scenario: Change a key without a new build
- **GIVEN** the user's key file gives the command "Fetch" another key
- **WHEN** the user runs "Reload key map" and presses that key
- **THEN** a fetch starts, the old key no longer starts one, and the badge, the menu and the shortcuts screen show the new key

#### Scenario: A faulty entry
- **GIVEN** the key file has one entry for a command that does not exist and one valid entry
- **WHEN** the key map is reloaded
- **THEN** a notice names the faulty entry, the valid entry applies, and every other command keeps the key of the chosen layout

#### Scenario: No key file
- **WHEN** the app starts with no key file in the data folder
- **THEN** the keys of the chosen layout apply, and the command "Open key file" makes a file that lists every command with its current key as a comment, and opens it

#### Scenario: The key file over a layout
- **GIVEN** the layout for the left hand is chosen, and the key file gives the command for the next change the key X
- **WHEN** the user presses X, and then the key that the layout gives that command
- **THEN** the first goes to the next change, the second does not, and the other keys of the layout work

## ADDED Requirements

### Requirement: Key layouts
The app SHALL have two built-in key layouts, the default one and one for the left hand, and a command of the command panel SHALL choose between them. The chosen layout SHALL apply at once, everywhere that a key runs or is shown, and SHALL be remembered between runs. Without a choice the default layout SHALL apply.

#### Scenario: Switch without a file
- **GIVEN** the data folder has no key file
- **WHEN** the user opens the command panel, runs "Choose the key layout" and picks the layout for the left hand
- **THEN** S goes to the next change and W to the previous one, and the buttons, the menus and the shortcuts screen show the keys of that layout

#### Scenario: After a restart
- **GIVEN** the user chose the layout for the left hand
- **WHEN** the app is closed and started again
- **THEN** that layout applies

#### Scenario: Back to the default
- **GIVEN** the layout for the left hand is in use
- **WHEN** the user chooses the default layout
- **THEN** S no longer goes to the next change, and every command has its default key

#### Scenario: Which one is in use
- **WHEN** the user opens the choice of the layouts
- **THEN** the layout in use is marked

#### Scenario: A layout that this build does not know
- **GIVEN** the saved choice names a layout of a newer build
- **WHEN** the app starts
- **THEN** the default layout applies, and the saved choice stays until the user chooses another

### Requirement: Key settings on the shortcuts screen
The shortcuts screen SHALL offer the choice of the key layout and a switch that shows or hides the key hints on buttons. Both SHALL do what their commands do.

#### Scenario: Hide the hints
- **GIVEN** buttons show their keys
- **WHEN** the user opens the shortcuts screen and turns the switch off
- **THEN** no button shows a key hint, and the screen still lists every key

#### Scenario: Change the layout there
- **WHEN** the user picks the other layout on the shortcuts screen
- **THEN** the screen lists the keys of that layout at once

### Requirement: Hints light up with a held modifier
While Ctrl, Alt or Cmd is held, every shown key hint whose first stroke uses exactly the held modifiers SHALL be highlighted, without a change of any size or place. Shift SHALL count only together with one of them, and AltGr SHALL NOT count. Releasing the key, or leaving the window, SHALL end the highlight.

#### Scenario: Hold Ctrl
- **GIVEN** the toolbar shows the hints of the series that begin with Ctrl+G, and a button of the open diff shows a key with Alt
- **WHEN** the user holds Ctrl
- **THEN** the hints of the toolbar are highlighted, the hint with Alt is not, and nothing moves

#### Scenario: Release
- **GIVEN** hints are highlighted
- **WHEN** the user releases the key, or switches to another program with it held
- **THEN** no hint is highlighted

#### Scenario: Typing
- **GIVEN** the focus is in the commit message
- **WHEN** the user types a capital letter with Shift or a letter with AltGr
- **THEN** no hint is highlighted

### Requirement: Key hints in dialogs
In a dialog, the button that Escape stands for SHALL show Escape, and the button that Enter would press now SHALL show Enter. The hint of Enter SHALL follow the focus and SHALL NOT stand on a button that Enter does not press. The setting that hides the hints of buttons SHALL hide these too. A button SHALL keep its size when a hint comes or goes with the focus.

#### Scenario: Close a tab
- **WHEN** the question to close a tab opens
- **THEN** "Cancel" shows Escape and "Close tab" shows Enter

#### Scenario: A question that loses work
- **GIVEN** a question whose confirmation loses work, with the focus on "Cancel"
- **WHEN** the dialog is shown
- **THEN** Enter is shown on "Cancel" and not on the button that loses work

#### Scenario: The focus moves
- **GIVEN** that question, for which Enter also presses the confirmation when it has the focus
- **WHEN** the user presses Tab until the confirmation has the focus
- **THEN** Enter is shown on the confirmation and no longer on "Cancel"

#### Scenario: A field of a prompt
- **GIVEN** a prompt whose name field has the focus and holds a valid name
- **WHEN** the user looks at its buttons
- **THEN** the button that confirms shows Enter
