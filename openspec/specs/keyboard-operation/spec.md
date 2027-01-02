# keyboard-operation Specification

## Purpose

Lets the user operate the app without the mouse: every action is a command, one key map binds keys to commands and can be changed by the user, the keys are shown where the commands are shown, and reviewing, staging, committing and pushing work by keys alone.

## Requirements

### Requirement: Every key runs a command
Every action that a key can run SHALL be a command of the app that the command panel lists. A key SHALL do nothing but run its command, so that a command behaves the same from a key, from the command panel, from a menu and from its button. Moving inside a list, a tree or a text field is the control's own and is not a command. A command that only marks or opens the entry that has the focus MAY be left out of the command panel, because the panel takes that focus.

#### Scenario: The same from a key and from the panel
- **GIVEN** a changed file is under the cursor in the changed files list
- **WHEN** the user stages it once by its key and, after unstaging it, once from the command panel
- **THEN** both ways stage the file and move the cursor in the same way

#### Scenario: A command that cannot run now
- **GIVEN** nothing is staged
- **WHEN** the user presses the key for commit in the commit message
- **THEN** nothing is committed, and the app says why in the same words as the unavailable command does

### Requirement: One key map
Every key that runs a command SHALL come from one key map, which gives each command its key on Windows and on macOS and its place: the whole window or one panel. The key and the text that shows it SHALL always be the same. No two commands that can run in the same place SHALL have the same key; the exception is a key without a modifier, other than a function key or the menu key, that a panel and the whole window both have: it runs the panel's command in that panel.

#### Scenario: The text and the key agree
- **GIVEN** the command panel shows a key beside "Find commits"
- **WHEN** the user closes the panel and presses that key
- **THEN** the search of the commits opens

#### Scenario: No double use
- **WHEN** the default key map is checked
- **THEN** no key stands for two commands of the same place, and no single key runs where the user types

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

### Requirement: One modifier rule
A key that uses the main modifier SHALL use Ctrl on Windows and Cmd on macOS, and SHALL NOT run with the other one. A key SHALL be matched by the physical key for a letter, so that it works with any keyboard layout.

#### Scenario: The other modifier
- **GIVEN** the app runs on Windows
- **WHEN** the user presses the Windows key with Enter in the commit message
- **THEN** no commit is made

#### Scenario: Another layout
- **GIVEN** a keyboard layout whose letters are not Latin
- **WHEN** the user presses the main modifier with the key that is P on a Latin keyboard
- **THEN** the command panel opens

### Requirement: Keys do not fight with typing
A key without a modifier, other than a function key or the menu key, SHALL run a command only while the focus is in the place of that key, one panel or the whole window, and not in a text field. While a dialog, a menu, the command panel or a key series is open, only the keys of that surface SHALL run.

#### Scenario: Typing a message
- **GIVEN** the focus is in the commit message
- **WHEN** the user types letters, digits, spaces and brackets
- **THEN** every character lands in the message and no command runs

#### Scenario: A key without a modifier for the whole window
- **GIVEN** the user's key file gives the command that goes to the changed files the key D alone
- **WHEN** the user presses D with the focus in the graph, and then types a D into the commit message
- **THEN** the first press goes to the changed files, and the second lands in the message and runs nothing

#### Scenario: Behind a dialog
- **GIVEN** a question is open
- **WHEN** the user presses the keys for fetch
- **THEN** no fetch starts

### Requirement: Key series
A command MAY have a series of two strokes: a leader, then one key. After the leader the app SHALL show a strip that lists the second keys with their commands, and SHALL wait without a time limit. A listed key SHALL run its command; Escape or any other key SHALL end the series and run nothing.

#### Scenario: Push by a series
- **GIVEN** the branch has commits to push
- **WHEN** the user presses the leader of the git series and then the key that the strip shows for push
- **THEN** the push starts and the strip is gone

#### Scenario: A slip
- **GIVEN** the strip of a series is shown
- **WHEN** the user presses a key that the strip does not list
- **THEN** no command runs and the strip is gone

### Requirement: Keys that cannot do harm by a slip
In the default key map no command that can lose work SHALL run without the app's question, and no command that sends to a remote SHALL run on a single stroke.

#### Scenario: Discard asks
- **GIVEN** a changed file is under the cursor
- **WHEN** the user presses the key for discard
- **THEN** the question for discarding that file opens, and nothing is discarded before the user confirms

### Requirement: Key hints
A button whose command has a key SHALL show that key as a small badge, and every menu entry and every entry of the command panel SHALL show it beside the name, each key of a stroke drawn as a keycap, with a sign for a key that has a common one. A button of a row or of a change SHALL show its badge only where the cursor is. A setting SHALL hide the badges of buttons; they are shown by default.

#### Scenario: The toolbar
- **WHEN** a repository is open
- **THEN** the buttons for fetch, pull and push show the strokes of their series

#### Scenario: A menu entry
- **GIVEN** "Close tab" has a key
- **WHEN** the user opens the menu of a tab
- **THEN** the entry "Close tab" shows that key at its right

#### Scenario: Only where the cursor is
- **GIVEN** ten changed files are listed
- **WHEN** the cursor is on the third
- **THEN** only the third row shows the badges for stage and discard

#### Scenario: Hidden
- **WHEN** the user turns the key hints off
- **THEN** no button shows a badge, and menus and the command panel still show the keys

#### Scenario: Keycaps with signs
- **GIVEN** the app runs on Windows and a command has the key Ctrl+Shift+Enter
- **WHEN** a button, a menu entry or the shortcuts screen shows that key
- **THEN** it shows three keycaps: Ctrl as a word, Shift and Enter by their signs

#### Scenario: On a Mac
- **WHEN** the app runs on macOS
- **THEN** keys are shown with the Mac's signs for its modifier keys

### Requirement: The shortcuts screen
A command SHALL open a screen that shows, on top, the main scenario as steps with their current keys, and below every key of the key map by group, with the keys that move inside lists, trees and the diff. The screen SHALL have a field that filters it, SHALL show the user's own keys, and SHALL close with Escape. It SHALL open from the command panel and by a key of its own.

#### Scenario: Look up a key
- **WHEN** the user opens the screen and types "stash"
- **THEN** it shows the keys for stash and unstash

#### Scenario: From the command panel
- **WHEN** the user opens the command panel, types "keys" and presses Enter
- **THEN** the shortcuts screen opens

#### Scenario: The screen is complete
- **WHEN** the key map gets a new key
- **THEN** the screen shows it without a second change

### Requirement: Go to the uncommitted changes
One command SHALL select the uncommitted changes and put the focus into the changed files list, on the first unstaged file or, when nothing is unstaged, on the first staged one, with that file's diff shown. When the working tree is clean, the app SHALL say so.

#### Scenario: Straight to the first file
- **GIVEN** the focus is in the sidebar and three files are changed, none staged
- **WHEN** the user presses the key for the uncommitted changes
- **THEN** the focus is on the first changed file and its diff is shown

#### Scenario: Nothing to review
- **GIVEN** a clean working tree
- **WHEN** the user presses that key
- **THEN** the app says that there are no changes

### Requirement: Go in and go back
One command SHALL go in: from a commit to its changed files, and from a file into its diff. One command SHALL go back: from the diff to the file, and from the files to the commit. Going back SHALL land on the entry that led in. In a file tree the left and right arrows SHALL still fold and unfold a folder.

#### Scenario: In twice, back twice
- **GIVEN** the focus is on a commit in the graph
- **WHEN** the user goes in, moves down to the second file, goes in, and then goes back twice
- **THEN** the focus was in the diff of the second file, then on the second file, and is now on that commit

#### Scenario: A folder
- **GIVEN** the cursor is on an open folder of the file tree
- **WHEN** the user presses the left arrow
- **THEN** the folder closes and the focus stays in the list

### Requirement: Step through the changes
Commands for the next and the previous change SHALL move through the shown diff, with the focus in the changed files list or in the diff. After the last change of a file the next change SHALL be the first one of the next file, and the list's cursor SHALL follow. After the last change of the last file the app SHALL say that there are no more.

#### Scenario: One key reads everything
- **GIVEN** two changed files with two changes each, the cursor on the first file
- **WHEN** the user presses the key for the next change four times
- **THEN** the view showed each change in order, and the cursor of the list is on the second file

#### Scenario: A file without lines
- **GIVEN** the next file is an image
- **WHEN** the user steps on from the last change of the file before
- **THEN** the image is shown as one stop, and the next step goes to the file after it

### Requirement: See a change after a step
The change that a step lands on SHALL be shown in the middle of the view; a change that is taller than the view SHALL be shown from its top. Commands SHALL scroll the open diff down and up by half of its height, with the focus in the changed files list or in the diff, and SHALL move neither the list's cursor nor the place that the next step starts from.

#### Scenario: A change in the middle
- **GIVEN** a long file with a change of five lines far down, and the focus in the changed files list
- **WHEN** the user steps to that change
- **THEN** the five lines are in the middle of the view, with unchanged lines above and below

#### Scenario: Read a tall change
- **GIVEN** the user stepped to a change that is three times as tall as the view
- **WHEN** the user presses the key that scrolls down four times, and then the key for the next change
- **THEN** the rest of the tall change came into view, the list's cursor did not move, and the step went to the change after the tall one

#### Scenario: More context around a small change
- **GIVEN** the user stepped to a small change, with the focus in the changed files list
- **WHEN** the user presses the key that scrolls up
- **THEN** the lines above the change come into view, and the same file is still chosen

### Requirement: View switches keep the place
Commands SHALL switch the diff between the whole file and the changes only, and between side by side and one column, and the file list between tree and flat list. After a switch of the diff the change that was in view SHALL still be in view, and the choice SHALL stay for the next files. After a switch of the list the cursor SHALL be on the same file.

#### Scenario: Whole file
- **GIVEN** the third change of a long file is in view
- **WHEN** the user switches to the whole file
- **THEN** the whole file is shown with that change in view

#### Scenario: The choice stays
- **GIVEN** the user switched to side by side
- **WHEN** the user moves to the next file
- **THEN** its diff is shown side by side

### Requirement: Stage and unstage by one key
One command SHALL stage or unstage files: the cursor's file or the marked files in the list, and the shown file from inside the diff. Another SHALL do it in the diff for the change under the cursor or the chosen lines. When a file leaves its group because the user ran the command that stages, unstages or discards it, the cursor SHALL move to the entry that followed it there, or to the one before, or to the other group when the group is empty, and its diff SHALL show.

#### Scenario: Look, stage, look, stage
- **GIVEN** three unstaged files, the cursor on the first
- **WHEN** the user presses the key for stage three times
- **THEN** all three are staged, and after each of the first two strokes the cursor was on the next unstaged file with its diff shown

#### Scenario: Take it back
- **GIVEN** the cursor is on a staged file
- **WHEN** the user presses the same key
- **THEN** the file is unstaged

#### Scenario: Only a part
- **GIVEN** the focus is in the diff of an unstaged file with two changes, the cursor in the first
- **WHEN** the user presses the key that stages a part
- **THEN** the first change is staged and the second is not

#### Scenario: The whole file from inside the diff
- **GIVEN** the focus is in the diff of an unstaged file with two changes
- **WHEN** the user presses the key for stage, the same key as in the list
- **THEN** both changes are staged, and the next unstaged file shows

#### Scenario: Where staging cannot run
- **GIVEN** the diff of a commit of the history
- **WHEN** the user presses the key for stage
- **THEN** nothing changes

### Requirement: Nothing is staged unseen
A key SHALL NOT stage, unstage or discard a file that is not under the shown cursor. When the cursor was put by the user or by the chosen file, and its file leaves its group for another reason than the user's own command, such as another program that changed the repository, the cursor SHALL NOT go to another entry, and these keys SHALL do nothing until the user moves the cursor. A cursor that nobody put MAY go to another entry.

#### Scenario: Another program takes the file
- **GIVEN** the cursor is on an unstaged file with its diff open, and other unstaged files are listed
- **WHEN** another program reverts that file, and the user then presses the key for stage
- **THEN** the diff says that the file has no changes, nothing is staged, and the next press of Down puts the cursor on the file that followed

#### Scenario: A second stroke at once
- **GIVEN** the cursor is on the last unstaged file, and staged files are listed
- **WHEN** the user presses the key for stage, and again before the list shows the result
- **THEN** that one file is staged, and the second press stages and unstages nothing

#### Scenario: A cursor that nobody put
- **GIVEN** no file is chosen, the focus came into the list by Tab, and the list shows the cursor on its first file
- **WHEN** another program reverts that file, and the user then presses the key for stage
- **THEN** the cursor is shown on the file that is now first, and that file and no other is staged

### Requirement: Commit and push by keys
One command SHALL put the focus into the commit message and, pressed there, SHALL commit. After a commit the focus SHALL go to the changed files list when changes are left, otherwise to the graph on the new commit. A notice that a git action leaves, with the actions that it offers, SHALL be reachable by the keys that move between the panels.

#### Scenario: The whole run
- **GIVEN** three changed files that are all right
- **WHEN** the user presses, by keys alone: go to the changes, stage three times, the commit key, a typed message, the commit key, and the series for push
- **THEN** one commit with the three files is made and pushed

#### Scenario: A refused push
- **GIVEN** the remote has commits that the branch does not have
- **WHEN** the user pushes by keys and the push is refused
- **THEN** the notice with its offered actions can be reached and one of them run by keys alone

### Requirement: Move between the panels
The window's panels SHALL be: a shown notice, the tabs, the sidebar, the toolbar, the main view, the changed files, and the commit message. One key SHALL move the focus to the next panel and one to the previous, around the ends, and the sidebar, the main view, the changed files and the commit message SHALL each have a key of their own. The focus SHALL land on the entry that the panel last had, or on its chosen or first entry, and SHALL be clearly visible.

#### Scenario: Around the window
- **GIVEN** the focus is in the commit graph and no notice is shown
- **WHEN** the user presses the key for the next panel again and again
- **THEN** the focus goes to the changed files, the commit message, the tabs, the sidebar, the toolbar and back to the graph, skipping a panel that is not shown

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
An open diff SHALL be able to take the focus in every one of its views. With the focus in the diff, the keys for scrolling SHALL scroll it when no line can be chosen, and SHALL move the cursor through the lines when lines can be chosen.

#### Scenario: A diff without lines to choose
- **GIVEN** the diff of a commit's file, where no line can be chosen
- **WHEN** the user goes into the diff and presses Page Down
- **THEN** the diff has the focus and scrolls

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
In a dialog, the button that Escape stands for SHALL show Escape, and the button that Enter would press now SHALL show Enter. The hint of Enter SHALL follow the focus and SHALL NOT stand on a button that Enter does not press. The setting that hides the hints of buttons SHALL hide these too. A button SHALL be as wide as its name and the hints that it shows, with no free room for a hint that it does not show.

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

#### Scenario: No room for a hint that is not shown
- **GIVEN** a question with the focus on its confirmation
- **WHEN** the user looks at "Cancel"
- **THEN** the button ends after the hint of Escape, with the same space as before its name

### Requirement: The mouse does not move Enter in a dialog
In a dialog, a press, a hold, a drag or a click of the mouse SHALL leave Enter, its hint, the focus ring and the width of every button as they were, on a button too. Only a click into a field or another control that takes input, on a button that fills a field or opens a page with one, or one that takes away the control with Enter, SHALL move the focus. Text in a dialog SHALL stay selectable.

#### Scenario: A press on another button
- **GIVEN** a question with Enter on its confirmation
- **WHEN** the user holds the mouse down on "Cancel"
- **THEN** Enter is still shown on the confirmation and not on "Cancel", and no button changes its width

#### Scenario: A press that is taken back
- **GIVEN** the mouse is down on "Cancel"
- **WHEN** the user moves it away from the button, releases it and presses Enter
- **THEN** the confirmation is carried out

#### Scenario: A click on the text
- **GIVEN** a question with Enter on its confirmation
- **WHEN** the user clicks the text of the question, or selects some of it
- **THEN** Enter is still shown on the confirmation, and pressing it confirms

#### Scenario: A press on a disabled button
- **GIVEN** a prompt with the focus in its field and a disabled confirmation
- **WHEN** the user clicks the disabled button
- **THEN** the field still has the focus

### Requirement: Enter does not pass to another action
When something takes away or disables the control that has Enter, Enter SHALL NOT go to a button that acts or that closes the dialog, unless the dialog shows a new view with a button of its own for Enter. A button that refuses Enter, because work would be lost, SHALL refuse it with Shift, Ctrl, Alt or Cmd too.

#### Scenario: The button with Enter goes away
- **GIVEN** the update panel with Enter on "Check for updates"
- **WHEN** the user clicks that button and it becomes disabled
- **THEN** Enter does not stand on "Install update"

#### Scenario: A draft started with Enter
- **GIVEN** the stash prompt with a typed name and Enter on "Draft"
- **WHEN** the user presses Enter twice
- **THEN** the draft starts, and the prompt stays open with the name

#### Scenario: Shift+Enter on a removal that loses work
- **GIVEN** the removal of a worktree with changes, with the focus on the button that removes it
- **WHEN** the user presses Shift+Enter
- **THEN** nothing is removed

### Requirement: A click beside a dialog closes it
Only a click that begins and ends beside the dialog SHALL close it.

#### Scenario: A drag past the edge
- **GIVEN** a prompt with a typed name
- **WHEN** the user selects text and releases the mouse beside the dialog
- **THEN** the prompt stays open with the name
