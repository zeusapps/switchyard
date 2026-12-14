# Spec Delta

## MODIFIED Requirements

### Requirement: Unified and side-by-side layouts
The source view of a text diff, including Markdown Source, SHALL be shown either unified, with removed and added lines in one column, or side by side, with the old version on the left and the new version on the right and unchanged lines aligned. Each line SHALL show its line number in the old version, the new version, or both. Removed and added lines SHALL be marked by color and by a sign or gutter marker, so that they differ without color. The chosen layout SHALL be remembered across restarts. Long lines SHALL stay unwrapped and scroll sideways. Both panes SHALL scroll together.

#### Scenario: Unified layout
- **WHEN** the layout is unified and a hunk replaces two lines with three
- **THEN** the two removed lines appear above the three added lines, each with its own line number and marker

#### Scenario: Side-by-side layout
- **WHEN** the user switches to side by side
- **THEN** the old version is on the left and the new version on the right, unchanged lines line up, and replaced lines face each other, with empty space opposite lines that exist on one side only

#### Scenario: Distinguish the two sides while scrolling
- **WHEN** the user reads a side-by-side diff in either theme and scrolls horizontally or vertically
- **THEN** a visible vertical divider SHALL separate the old and new panes at their shared edge, including opposite an empty cell
- **AND** code SHALL stay within its own text column, leaving line numbers and change signs readable and the ends of long lines reachable

#### Scenario: Layout remembered
- **WHEN** the user switches the layout and restarts the app
- **THEN** diffs open in the chosen layout

#### Scenario: Scroll long lines with the scrollbar or thumb wheel
- **WHEN** a line is wider than the unified view or either side of a side-by-side diff
- **THEN** a horizontal scrollbar is available at the bottom of the viewport, visible on Windows without scrolling to the last row
- **AND** dragging the thumb or using a horizontal wheel over the code scrolls left and right to reach the ends of long lines, with both sides moving together in side-by-side mode
- **AND** horizontal input preserves the vertical reading position and the ordinary vertical wheel continues to scroll vertically

### Requirement: Syntax highlighting
In the source view, code SHALL be highlighted according to the language indicated by the file name. Highlighting SHALL follow the light or dark theme and SHALL take the whole file into account, so a line inside a block comment or a multi-line string is highlighted as such. A file whose language is not recognized SHALL be shown as plain text. A file larger than the highlighting limit set in the design SHALL be shown as plain text, and the diff SHALL say that highlighting is off because of its size. The diff SHALL be readable before highlighting finishes, and highlighting SHALL NOT stop the window from responding to input. Source view SHALL display file content literally and SHALL NOT interpret it as markup. Only the separate Rendered view of Markdown can format document structure.

#### Scenario: Known language
- **WHEN** the user opens the diff of a C# or TypeScript file
- **THEN** keywords, strings, comments and other parts are colored, in colors that suit the current theme

#### Scenario: Block comment across a hunk
- **WHEN** a changed line lies inside a block comment that starts above the shown context
- **THEN** the line is colored as a comment

#### Scenario: Unknown language
- **WHEN** the file's type is not recognized
- **THEN** the diff is shown as plain text

#### Scenario: Markup in a file
- **WHEN** a file contains text that looks like HTML, such as a script tag
- **THEN** the text is shown as written, and nothing in it runs or is loaded

#### Scenario: Markdown source stays literal
- **WHEN** the user switches a Markdown diff containing a heading, raw HTML and an image to Source
- **THEN** the original Markdown characters and HTML are visible as text, with no markup executed and no image request

### Requirement: Changed words
In Source, when a changed line is paired with the line that replaced it, the parts of the two lines that differ SHALL be marked more strongly than the rest of the line.

#### Scenario: One word changed
- **WHEN** a line changes only one word
- **THEN** the removed line marks the old word and the added line marks the new word, and the rest of both lines is marked only as changed

### Requirement: Context and unchanged lines
The source view SHALL show three unchanged lines around each change. Each hidden run of unchanged lines SHALL be shown as a single row that says how many lines are hidden and lets the user show more lines above, more lines below, or all of them. A switch SHALL show the whole file with its changes.

#### Scenario: Reveal adjacent lines in the indicated direction
- **WHEN** lines 40 through 461 are hidden between lines 39 and 462 and the user chooses Show more below
- **THEN** lines 40 through 59 appear immediately after 39, and another click reveals 60 through 79
- **WHEN** the user chooses Show more above at the other end of the remaining gap
- **THEN** lines 442 through 461 appear immediately before 462, and the gap shrinks without skips or duplicates

#### Scenario: Show hidden lines
- **WHEN** two changes are 40 lines apart and the user chooses to show all hidden lines between them
- **THEN** the 34 hidden lines appear in place, with their line numbers and highlighting

#### Scenario: Whole file
- **WHEN** the user switches on the whole file
- **THEN** every line of the file is shown, with the changes marked in place

### Requirement: Ignoring whitespace
In the source view a switch SHALL hide changes that only add, remove or alter whitespace. The setting SHALL be remembered across restarts. When the only changes in a file are whitespace and the switch is on, the diff SHALL say so.

#### Scenario: Reindented code
- **WHEN** a commit reindents a block and changes one line inside it, and the user switches on ignoring whitespace
- **THEN** only the line with the real change is marked

#### Scenario: Whitespace only
- **WHEN** a file's changes are whitespace only and ignoring whitespace is on
- **THEN** the diff says that only whitespace changed

### Requirement: Large diffs
The source view SHALL render only the lines near the visible area, so a file with 100,000 lines scrolls without the window stopping. In every view a diff larger than the limit set in the design SHALL remain unloaded until the user asks for it. Until then the diff SHALL state its size and offer to show it.

#### Scenario: Long file
- **WHEN** the user opens the diff of a file with 100,000 lines and switches on the whole file
- **THEN** scrolling from the top to the bottom shows every line once scrolling stops, and the window keeps responding to input

#### Scenario: Diff over the limit
- **WHEN** the user opens the diff of a generated file larger than the limit
- **THEN** the diff says how large the file is and offers to show it, and shows it when asked

### Requirement: Copying from a diff
The user SHALL be able to select and copy text from a diff. Copying SHALL take only the selected content, without line numbers, change markers or generated change labels. A button in the header SHALL copy the file's path.

#### Scenario: Copy lines
- **WHEN** the user selects several lines of a diff and copies them
- **THEN** the clipboard holds those lines' text without line numbers or signs

#### Scenario: Copy path
- **WHEN** the user chooses the copy path button
- **THEN** the clipboard holds the file's path relative to the repository
