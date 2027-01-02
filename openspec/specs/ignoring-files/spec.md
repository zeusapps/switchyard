# ignoring-files Specification

## Purpose

Lets the user tell git to ignore untracked files from inside the app, by lines that the app adds to the `.gitignore` of the checkout.

## Requirements

### Requirement: Ignore an untracked file
The menu of an untracked file SHALL offer to ignore that file, the folder that holds it, and every file with the same ending. The app SHALL add one line to `.gitignore` at the top of the checkout, SHALL make that file when there is none, and SHALL NOT delete or change the ignored file. The entries SHALL NOT be offered for a file that git tracks.

#### Scenario: One file
- **GIVEN** the untracked file `logs/run.txt`
- **WHEN** the user chooses to ignore the file
- **THEN** `.gitignore` has a line for that path and no other, the file is gone from the list and still on the disk, and `.gitignore` is in the list as changed or new

#### Scenario: By the ending
- **GIVEN** the untracked files `a.log` and `logs/b.log`
- **WHEN** the user chooses on `a.log` to ignore every file with its ending
- **THEN** both are gone from the list

#### Scenario: A file at the top of the checkout
- **GIVEN** an untracked file that no folder of the checkout holds
- **WHEN** the user opens its menu
- **THEN** ignoring its folder is not offered

#### Scenario: A tracked file
- **WHEN** the user opens the menu of a modified file
- **THEN** it does not offer to ignore the file

### Requirement: Ignore several untracked files
Untracked files that are marked together SHALL be ignored together, one line for each. Ignoring all untracked files SHALL ask first, with their number and their names as the question of "Discard all" lists them, and SHALL leave out the `.gitignore` at the top of the checkout when that file is untracked itself.

#### Scenario: All untracked files
- **GIVEN** three untracked files and one modified file
- **WHEN** the user chooses to ignore the untracked files in the menu of the uncommitted changes and confirms
- **THEN** `.gitignore` has three new lines, and the list holds the modified file and `.gitignore`

#### Scenario: A new ignore file is not ignored
- **GIVEN** `.gitignore` is untracked, beside one other untracked file
- **WHEN** the user ignores the untracked files in the menu of the uncommitted changes and confirms
- **THEN** the other file is gone from the list, and `.gitignore` stays in it

### Requirement: The ignore file stays as it was otherwise
The app SHALL add its lines at the end of `.gitignore` and SHALL keep every other byte, the line ends of the file included. A line that is already there SHALL NOT be added again. A name with characters that have a meaning in `.gitignore` SHALL be written so that it means that name only.

#### Scenario: No final line end
- **GIVEN** the last line of `.gitignore` has no line end
- **WHEN** the user ignores a file
- **THEN** the new entry stands on a line of its own, and the line before it means what it meant

#### Scenario: A name with special characters
- **GIVEN** the untracked files `notes[1].txt` and `notes1.txt`
- **WHEN** the user ignores the first
- **THEN** only the first is gone from the list

### Requirement: When the ignore file cannot be written
When `.gitignore` is a link, is a folder, or cannot be written, the app SHALL change nothing and SHALL say why.

#### Scenario: A link
- **GIVEN** `.gitignore` at the top of the checkout is a link to another file
- **WHEN** the user ignores a file
- **THEN** neither the link nor its target changes, and the app says why
