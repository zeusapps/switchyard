# Spec Delta

## MODIFIED Requirements

### Requirement: Compact rows and whole-file overview
Both layouts SHALL use compact, equally spaced code rows without clipping text or controls. A narrow strip at the vertical scrollbar SHALL mark additions and removals at their proportional positions among the rows shown, including changes outside the visible area, whether the view shows the changes with context, more context or the whole file. When every row fits in the view, there SHALL be no strip. The marks SHALL update when the file, layout, whitespace setting, shown lines or diff content change.

#### Scenario: Find changes in a long file
- **WHEN** a whole-file diff has additions near the beginning, removals in the middle and a replacement near the end
- **THEN** the scrollbar shows their positions and distinguishes additions from removals in both themes and layouts, while the scrollbar remains usable

#### Scenario: Marks with more context
- **WHEN** the whole file is off and the user shows the hidden lines between two changes until the view scrolls
- **THEN** the scrollbar marks both changes at their positions among the rows shown, as in Whole file mode

#### Scenario: Drag past a change
- **WHEN** the user drags the vertical scrollbar through a marked part of a diff
- **THEN** marks SHALL remain visible in a separate wider strip beside the track without overlapping the thumb or intercepting the drag in either layout

#### Scenario: Switch files
- **WHEN** the user moves to a different file or changes which lines are shown
- **THEN** no markers from the previous view remain, and the marks match the rows shown

### Requirement: Context and unchanged lines
The source view SHALL show three unchanged lines around each change. Each hidden run of unchanged lines SHALL be shown as a single row that says how many lines are hidden and lets the user show more lines toward each change next to it, or all of them. A run before the first change SHALL offer only to show more above that change, and a run after the last change only to show more below it. The row's actions SHALL be buttons beside its text, in the app's shared style for small buttons, and the row SHALL be as tall as they need. A switch SHALL show the whole file with its changes.

#### Scenario: Reveal adjacent lines in the indicated direction
- **WHEN** lines 40 through 461 are hidden between lines 39 and 462 and the user chooses Show more below
- **THEN** lines 40 through 59 appear immediately after 39, and another click reveals 60 through 79
- **WHEN** the user chooses Show more above at the other end of the remaining gap
- **THEN** lines 442 through 461 appear immediately before 462, and the gap shrinks without skips or duplicates

#### Scenario: Run at the end of the file
- **WHEN** the last change ends at line 8 of a file with 14 lines
- **THEN** the row for lines 9 through 14 offers to show more below and to show all, and not to show more above

#### Scenario: Show hidden lines
- **WHEN** two changes are 40 lines apart and the user chooses to show all hidden lines between them
- **THEN** the 34 hidden lines appear in place, with their line numbers and highlighting

#### Scenario: Whole file
- **WHEN** the user switches on the whole file
- **THEN** every line of the file is shown, with the changes marked in place
