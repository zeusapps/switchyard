# code-diff-view Specification

## Purpose

Shows what changed in one file as a readable, highlighted diff, so the user can review a commit, a stash, the working tree or a comparison file by file.

## Requirements

### Requirement: Diff in the main view
Opening a file's diff SHALL show it in the main view in place of the graph. A header SHALL name the file, its previous path if it was renamed, its kind of change, and what is compared (for example the commit and its parent, or the index and the working tree). Closing the diff with its close button or Escape SHALL return to the graph with the same selection and scroll position. The details panel SHALL stay visible while a diff is open, so the user can choose other files.

#### Scenario: Match the file list status
- **WHEN** the user opens a file from the list or navigates to another file
- **THEN** the header SHALL show the same status badge as the entry inside the full status label, with the symbol and text centered vertically on one shared background

#### Scenario: Open and close
- **WHEN** the user opens a file's diff from the details panel and then presses Escape
- **THEN** the diff replaces the graph, and after Escape the graph is shown again with the same commit selected and the same rows in view

#### Scenario: Another file from the list
- **WHEN** a diff is open and the user chooses another file in the details panel
- **THEN** the diff of that file replaces the open one

#### Scenario: Another commit selected
- **WHEN** a diff is open and the selection changes to a different commit, stash or the uncommitted changes row
- **THEN** the diff closes and the graph is shown with the new selection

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

### Requirement: Syntax highlighting
In the source view, code SHALL be highlighted according to the language indicated by the file name. Highlighting SHALL follow the color theme in use and SHALL take the whole file into account, so a line inside a block comment or a multi-line string is highlighted as such. A file whose language is not recognized SHALL be shown as plain text. A file larger than the highlighting limit set in the design SHALL be shown as plain text, and the diff SHALL say that highlighting is off because of its size. The diff SHALL be readable before highlighting finishes, and highlighting SHALL NOT stop the window from responding to input. Source view SHALL display file content literally and SHALL NOT interpret it as markup. Only the separate Rendered view of Markdown can format document structure.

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

### Requirement: Ignoring whitespace
In the source view a switch SHALL hide changes that only add, remove or alter whitespace. The setting SHALL be remembered across restarts. When the only changes in a file are whitespace and the switch is on, the diff SHALL say so.

#### Scenario: Reindented code
- **WHEN** a commit reindents a block and changes one line inside it, and the user switches on ignoring whitespace
- **THEN** only the line with the real change is marked

#### Scenario: Whitespace only
- **WHEN** a file's changes are whitespace only and ignoring whitespace is on
- **THEN** the diff says that only whitespace changed

### Requirement: Files that are not shown as text
The diff SHALL describe, instead of showing as lines:

- a binary file, with its old and new sizes;
- a change of file mode only, with the old and new mode;
- a symbolic link, with its old and new target;
- a submodule, with its old and new commit;
- a file whose only change is its line endings, saying which endings it had and has;
- an added or deleted empty file, saying that it is empty.

#### Scenario: Binary file
- **WHEN** the user opens the diff of a changed binary file
- **THEN** the diff says that the file is binary and shows its old and new sizes

#### Scenario: Mode change
- **WHEN** a commit only made a script executable
- **THEN** the diff says that the file mode changed from 100644 to 100755

#### Scenario: Line endings only
- **WHEN** a file's only change is from CRLF to LF line endings
- **THEN** the diff says that only the line endings changed, from CRLF to LF

#### Scenario: Submodule
- **WHEN** a commit moved a submodule to another commit
- **THEN** the diff shows the submodule's old and new commit

### Requirement: Raster image previews
Opening a changed PNG, JPEG, GIF or WebP image SHALL show the available Before and After versions and retain the binary size summary. Each preview SHALL use the version from the selected comparison, fit the viewer in either theme, and update with the diff. Preview data SHALL be local, restricted to supported raster formats and limited to 5 MiB per side.

#### Scenario: Modified image
- **WHEN** both compared versions are supported images within the limit
- **THEN** the viewer labels and shows both versions with the corresponding sizes

#### Scenario: Added or deleted image
- **WHEN** only the new or only the old version exists
- **THEN** the viewer shows the new image as After or the old image as Before, without a broken image placeholder
- **AND** the single side SHALL span the full available preview width with its size and label visible, preserving the image's proportions and avoiding upscaling small originals

#### Scenario: Navigation and refresh
- **WHEN** the user changes files, swaps the comparison or an open working tree image changes
- **THEN** the displayed images match the new diff and no stale preview or stale failure remains

#### Scenario: Unavailable preview
- **WHEN** a side is oversized, corrupt or unsupported, including a file with a misleading image extension
- **THEN** the summary remains usable, any valid other side is still shown, and the viewer executes no repository markup and requests no remote content

### Requirement: Large diffs
The source view SHALL render only the lines near the visible area, so a file with 100,000 lines scrolls without the window stopping. In every view a diff larger than the limit set in the design SHALL remain unloaded until the user asks for it. Until then the diff SHALL state its size and offer to show it.

#### Scenario: Long file
- **WHEN** the user opens the diff of a file with 100,000 lines and switches on the whole file
- **THEN** scrolling from the top to the bottom shows every line once scrolling stops, and the window keeps responding to input

#### Scenario: Diff over the limit
- **WHEN** the user opens the diff of a generated file larger than the limit
- **THEN** the diff says how large the file is and offers to show it, and shows it when asked

### Requirement: Moving between files
The diff header SHALL offer previous and next file buttons that open the diff of the neighboring entry in the current file list, in the list's order, and mark that entry. The buttons SHALL be unavailable at the ends of the list.

#### Scenario: Read a commit file by file
- **WHEN** the diff of the first file of a commit is open and the user chooses next file
- **THEN** the second file's diff opens and the second entry is marked in the list

#### Scenario: Last file
- **WHEN** the diff of the last file in the list is open
- **THEN** the next file button is unavailable

### Requirement: Copying from a diff
The user SHALL be able to select and copy text from a diff. Copying SHALL take only the selected content, without line numbers, change markers or generated change labels. A button in the header SHALL copy the file's path.

#### Scenario: Copy lines
- **WHEN** the user selects several lines of a diff and copies them
- **THEN** the clipboard holds those lines' text without line numbers or signs

#### Scenario: Copy path
- **WHEN** the user chooses the copy path button
- **THEN** the clipboard holds the file's path relative to the repository

### Requirement: Diff reading failures
When git cannot produce a file's diff, the main view SHALL show git's message in place of the diff and keep the header, so the user can move to another file or close it.

#### Scenario: File missing from the working tree
- **WHEN** a working tree file is deleted while its diff is being read and git reports an error
- **THEN** the diff area shows git's message and the header still offers close, previous and next

### Requirement: Reading an unchanged file
Opening an unchanged file from the All files list SHALL show its content read-only in the main view, in the version under review. The header SHALL name the file, say that it is unchanged and name the version. The content SHALL be highlighted like a diff, with line numbers, in one column in both layouts. A Markdown file SHALL follow the remembered Rendered or Source choice, without change marks. A binary file, an image, a symbolic link, a submodule, an empty file and a file over the size limit SHALL be described as the diff view describes them, with one side. A symbolic link SHALL show its target and SHALL NOT be followed. Copying text and copying the path SHALL work as in a diff. The previous and next file buttons SHALL move between the changed files of the list and skip unchanged ones. Closing SHALL return to the graph as for a diff.

#### Scenario: Read the caller of a changed function
- **WHEN** the user opens an unchanged TypeScript file from All files
- **THEN** the main view shows the whole file highlighted, with line numbers and without change marks, and the header says that it is unchanged in the selected commit

#### Scenario: Unchanged Markdown
- **WHEN** the remembered Markdown view is Rendered and the user opens an unchanged README
- **THEN** the document is shown rendered, without any change marks

#### Scenario: Side by side
- **WHEN** the layout is side by side and the user opens an unchanged file
- **THEN** the file is shown once, in one column

#### Scenario: Symbolic link
- **WHEN** the user opens an unchanged symbolic link
- **THEN** the view shows the link's target, and no file outside the repository is read

#### Scenario: Next file
- **WHEN** an unchanged file between two changed files is open and the user chooses next file
- **THEN** the diff of the next changed file opens

#### Scenario: Large file
- **WHEN** the user opens an unchanged file larger than the diff limit
- **THEN** the view states its size and offers to show it

### Requirement: Zoom into image previews
The first raster image preview of a run SHALL open fitted to its frame, and the user SHALL be able to zoom in, to zoom out, to show the picture at its actual size and to return to the fit. The preview SHALL show the current zoom as a percentage of the actual size. Zooming SHALL keep the point under the pointer, or the middle of the frame when the keys or the controls are used, in place. A picture that is zoomed far in SHALL show its pixels sharp, not blurred.

#### Scenario: Actual size of a large screenshot
- **GIVEN** the preview of a screenshot that is wider than its frame
- **WHEN** the user chooses the actual size
- **THEN** one pixel of the picture takes one pixel of the screen, the preview says 100%, and the text in the screenshot can be read

#### Scenario: Zoom at the pointer
- **GIVEN** a fitted preview
- **WHEN** the user turns the wheel forward with Ctrl held (Cmd on a Mac) over a detail of the picture
- **THEN** the picture grows and that detail stays under the pointer

#### Scenario: Back to the fit
- **GIVEN** a zoomed preview
- **WHEN** the user chooses the fit
- **THEN** the whole picture is in view again

#### Scenario: Limits
- **WHEN** the user zooms in or out as far as the app allows
- **THEN** the zoom stops at the largest and the smallest value, and the control for that direction is shown as unavailable

#### Scenario: A small picture
- **GIVEN** the preview of an icon that is smaller than its frame, and the fit is in use
- **WHEN** the preview opens
- **THEN** the picture is shown at its actual size, not enlarged, and the user can still zoom in

### Requirement: Move inside a zoomed preview
When a zoomed picture is larger than its frame, the user SHALL be able to move it by dragging, by the wheel and by the arrow keys, and the picture SHALL NOT move beyond its own edges. The wheel without Ctrl or Cmd over a picture that fits its frame SHALL scroll the diff view as it does today.

#### Scenario: Drag
- **GIVEN** a preview at the actual size that is larger than its frame
- **WHEN** the user drags the picture to the left
- **THEN** the part to the right comes into view, and the drag stops at the picture's right edge

#### Scenario: The wheel over a fitted picture
- **GIVEN** a fitted preview in a diff view that can scroll
- **WHEN** the user turns the wheel over the picture without a modifier
- **THEN** the diff view scrolls, and the picture's zoom does not change

### Requirement: Before and After zoom together
When the preview shows a Before and an After picture, both SHALL have the same zoom and SHALL show the same part of the picture, whichever side the user acts on. When the two pictures differ in size, the same part SHALL mean the same share of each picture's width and height.

#### Scenario: Compare a detail
- **GIVEN** a modified screenshot with Before and After side by side
- **WHEN** the user zooms into the upper right corner of the After picture
- **THEN** the Before picture shows its upper right corner at the same zoom

### Requirement: Zoom by keyboard and for a screen reader
Zooming in, zooming out, the actual size and the fit SHALL each be a command with a default key in the key map, for the diff, and their controls SHALL show the keys and SHALL be reachable by Tab. The arrow keys SHALL move a picture that is larger than its frame; in a picture that fits, they SHALL do what they do in every diff. The controls SHALL have names for a screen reader, and a change of the zoom SHALL be announced as its percentage.

#### Scenario: Keys
- **GIVEN** the focus is in a preview
- **WHEN** the user presses the key for zooming in, then an arrow key
- **THEN** the picture grows around the middle of the frame and then moves

#### Scenario: Left in a fitted and in a zoomed picture
- **GIVEN** the focus is in the preview of a changed picture, opened from the changed files
- **WHEN** the user zooms in until the picture is larger than its frame and presses Left, then returns to the fit and presses Left
- **THEN** the first press moves the picture and the diff stays open, and the second goes back to the changed files

#### Scenario: The other keys of the diff
- **GIVEN** a zoomed preview of an unstaged picture
- **WHEN** the user presses the key for stage, and then the key for the next file
- **THEN** the picture is staged and the next file is shown, as from every diff

### Requirement: Buttons for the changes of a diff
A diff that is shown as code SHALL offer buttons for the previous and the next change, with their key hints, and SHALL say which change the last step landed on and how many there are. A button SHALL move as the key of its command does inside the file, and SHALL be unavailable where the file has no change in its direction. A file without changes SHALL NOT offer them.

#### Scenario: Step by the button
- **GIVEN** the diff of a code file with seven changes, on the first change
- **WHEN** the user chooses "Next change"
- **THEN** the second change is shown in the middle of the view, and the counter says 2 of 7

#### Scenario: The key and the button agree
- **GIVEN** the user went to the third change by the key
- **WHEN** the user looks at the counter and chooses "Previous change"
- **THEN** the counter said 3 of 7, and the second change is shown

#### Scenario: At the last change
- **GIVEN** the last change of the file is the current one
- **WHEN** the user looks at the buttons
- **THEN** "Next change" is unavailable, and the key still goes on to the next file

#### Scenario: An unchanged file
- **WHEN** the user opens an unchanged file
- **THEN** the view shows no buttons for changes

### Requirement: The zoom stays between pictures
The way of the zoom SHALL stay when another picture opens: the fit, the fit to the width, or the scale. The picture SHALL start at its top. A new version of the picture in view SHALL keep the zoom and the place. The zoom SHALL last until the app closes and SHALL NOT be saved.

#### Scenario: Next page at the same scale
- **GIVEN** a screenshot is shown at 100% and moved down to its end
- **WHEN** the user goes to the next file, which is also a picture
- **THEN** that picture is shown at 100% from its top

#### Scenario: The fit stays the fit
- **GIVEN** a fitted picture
- **WHEN** the user goes to a picture of another size
- **THEN** that picture is fitted, at its own percentage

#### Scenario: A text file between two pictures
- **GIVEN** a picture is shown at 150%
- **WHEN** the user opens a text file and then another picture
- **THEN** that picture is shown at 150%

#### Scenario: The picture is taken again
- **GIVEN** a zoomed picture of the working tree, moved to a detail
- **WHEN** another program writes a new version of the same size
- **THEN** the new version shows the same detail at the same zoom

### Requirement: The fit uses the room of the view
A fitted picture SHALL be as large as the room of the diff view allows, up to its actual size, and SHALL follow a change of that room.

#### Scenario: A tall screenshot
- **GIVEN** a screenshot that is taller than the view
- **WHEN** it is fitted
- **THEN** it is in view as a whole and takes the height that the view has left for it

#### Scenario: More room
- **GIVEN** a fitted screenshot that is limited by the width
- **WHEN** the user collapses a side panel
- **THEN** the screenshot grows with the view

### Requirement: Fit to the width
A command with a default key and a button SHALL fit a picture to the width of its frame, up to its actual size, so that a tall picture is read from top to bottom.

#### Scenario: Read a tall page
- **GIVEN** a screenshot that is wider and much taller than its frame
- **WHEN** the user chooses the fit to the width
- **THEN** the whole width is in view from the top of the picture, and the arrows and the wheel move it down
