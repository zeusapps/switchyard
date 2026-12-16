# markdown-diff-view Specification

## Purpose
Lets a reader review Markdown in context, find each edit and inspect its source without losing the selected file or comparison.

## Requirements

### Requirement: Remember the Markdown view
For an eligible Markdown text diff the viewer SHALL offer Rendered and Source. It SHALL open in Rendered on first use and remember the last explicit choice across files, repositories and restarts. Choosing a Markdown view SHALL leave the saved source layout and whitespace preference intact.

#### Scenario: First document
- **WHEN** a user without a saved Markdown choice opens a changed README.MD or guide.markdown
- **THEN** the document opens rendered in the main view with its header, changed files, close action and file navigation available

#### Scenario: Source survives a restart
- **WHEN** the user chooses Source, opens a TypeScript file, restarts the app and opens a different Markdown diff
- **THEN** both files use the existing source viewer with its saved layout and the Markdown file offers Rendered

#### Scenario: Rendered survives a restart
- **WHEN** the user switches back to Rendered and restarts
- **THEN** the next eligible Markdown file opens rendered

#### Scenario: Significant whitespace
- **WHEN** Ignore whitespace is enabled in Source and indentation changes a paragraph into a code block
- **THEN** Rendered shows the structural change using the original indentation
- **AND** returning to Source restores Ignore whitespace and its usual result

### Requirement: Passages in document order
Rendered SHALL show unchanged context once and distinguish Added, Changed and Removed passages in both themes with the code view's added and removed colors and compact signs, so that they differ without color. Each sign SHALL be vertically centered on the first text line of its passage, clear of the text and of any list marker. In a list item that opens with a heading, the sign and the marker MAY instead share the line where the marker sits. Each change SHALL carry its status for assistive technology, and the status of the current change SHALL be shown beside the change count. Removed passages SHALL be rendered in place and expanded. Matched paragraphs SHALL show the old and new words at their point of change. Edits separated only by a few unchanged words SHALL read as one removed run followed by one added run, not as alternating fragments. A paragraph that is mostly rewritten SHALL be shown as the whole old paragraph marked removed followed by the whole new paragraph marked added, as one change. If matching is ambiguous the reader SHALL see both versions in order. In a numbered list, with or without blank lines between its items, an item whose only difference is its number SHALL stay unmarked while another change is marked in the same list. A passage marked Changed whose rendering looks the same in both versions SHALL carry a concise note with its old and new source.

#### Scenario: Edit inside a paragraph
- **WHEN** the sentence “Ship on Monday morning.” becomes “Ship on Friday morning.”
- **THEN** the reader sees one paragraph with Monday marked removed and Friday marked added, and the shared words appear once

#### Scenario: Heavily rewritten paragraph
- **WHEN** most words of a long paragraph are replaced and only short common words such as "the" and "of" survive in place
- **THEN** the reader sees the complete old paragraph marked removed followed by the complete new paragraph marked added, each readable as a sentence, at a single change stop
- **AND** a paragraph with a few separate word edits still shows them inline with the shared words appearing once

#### Scenario: Inline styling and punctuation
- **WHEN** a word inside emphasis changes alongside punctuation and an unchanged inline code span
- **THEN** the edited words and punctuation are marked and the unchanged code remains intact

#### Scenario: Deletion between surviving blocks
- **WHEN** a heading and a quoted paragraph between two surviving paragraphs are deleted
- **THEN** both deleted blocks remain readable in their original positions with their structure and removal marks, without opening a disclosure

#### Scenario: Added or deleted document
- **WHEN** a whole Markdown file is added or deleted
- **THEN** all its passages are rendered from the available side and marked Added or Removed respectively, including the final passage

#### Scenario: Repeated text
- **WHEN** two sections have identical wording and only the second changes
- **THEN** the first stays unmarked and the edit is shown under the second heading

#### Scenario: Formatting or destination only
- **WHEN** a link destination changes without changing its label, or only Markdown punctuation or invisible whitespace changes
- **THEN** the affected location is marked, with the old and new destinations or a concise source excerpt where the rendering would otherwise hide the difference

#### Scenario: Renumbered list
- **WHEN** an item is inserted at the top of a numbered list, with or without blank lines between its items, and the later items only take the next number
- **THEN** the inserted item is the only change in the list and the later items show their new numbers unmarked
- **AND** when the source numbers are the only difference in the whole list, the list is still marked and explained

#### Scenario: Item removed from a spaced list
- **WHEN** the second item is removed from a numbered list with blank lines between its items and the later items take the previous number
- **THEN** the removed item is shown in its old place as the only change, and the later items show their new numbers unmarked

#### Scenario: Edit beside an insertion in a spaced list
- **WHEN** an item is inserted at the top of a numbered list with blank lines between its items and one later item also has a word edited
- **THEN** there are two changes, the inserted item and the edited word inside its own item, and no item is shown as a replacement of a different one

#### Scenario: Item moved in a spaced list
- **WHEN** two neighboring items of a numbered list with blank lines between its items change places
- **THEN** the move is marked as one removal and one addition, and the other items stay unmarked

#### Scenario: Spacing only
- **WHEN** a table is re-aligned, a blank line is added inside a quote, or the blank lines between list items are removed, without changing any text
- **THEN** the affected passage is marked Changed with a short note that shows its old and new source line by line, in which the changed spacing can be told apart

### Requirement: Structured blocks
The document SHALL keep meaningful table, list, task, quote and code structure. Marks SHALL identify the smallest meaningful changed unit and leave unaffected siblings unmarked. List markers and task boxes SHALL line up in one column at each nesting level, on the first line of their item, whether the item is unchanged, added, removed or changed. A numbered list SHALL count from the first number its source gives. Code and wide tables SHALL be readable without widening the window.

#### Scenario: Table rows
- **WHEN** a table cell changes and a row is deleted
- **THEN** the changed value and the deleted row are identifiable under the correct columns and unchanged rows remain unmarked

#### Scenario: Nested tasks
- **WHEN** a nested task changes from unchecked to checked and a sibling task is removed
- **THEN** the old and new task states are visible, the removed item remains at its nesting level, and the checkboxes cannot edit the document

#### Scenario: List alignment
- **WHEN** a list mixes unchanged, changed, added and removed items, including wrapped and nested items
- **THEN** the markers at each level share one column, each sits on its item's first line, and the item text starts at one consistent indent

#### Scenario: List that continues
- **WHEN** a numbered list starts at 3 because a code block interrupts the steps
- **THEN** its items show 3, 4 and so on

#### Scenario: Code blocks
- **WHEN** an indented or fenced code block containing Markdown delimiters and HTML changes
- **THEN** the old and new code are readable as literal code with indentation intact and long lines reachable

### Requirement: Move between rendered changes
Rendered SHALL provide keyboard-accessible Previous change and Next change controls with the current position and total. Each labeled change SHALL be one stop, including a replacement with multiple word marks. The controls SHALL stay inside the current file, stop at the ends and distinguish the active change without relying on color. Moving to a change SHALL keep that change current after the document has scrolled to it. When the reader scrolls, the current change SHALL stay current while any part of it is in view, and otherwise become a change that is in view.

#### Scenario: Traverse an edit and a removal
- **WHEN** a paragraph has three word edits and a later final paragraph is removed
- **THEN** opening the document reveals change 1 of 2 with Previous change disabled
- **AND** Next change reveals the removed paragraph at 2 of 2 with Next change disabled, and Previous change returns to the edited paragraph

#### Scenario: Several changes in view
- **WHEN** several changes fit in the view and the reader presses Next change repeatedly, then Previous change repeatedly
- **THEN** each press moves the position and the outline by exactly one change, through every change in both directions, and the scrolling it causes does not select another one

#### Scenario: Scroll away from the current change
- **WHEN** the reader scrolls until the current change is out of view and another one is in view
- **THEN** the position and the outline move to a change in view, the document does not jump, and Next change continues from there

#### Scenario: Follow a change to source
- **WHEN** the reader chooses Source at a removal, then returns to Rendered
- **THEN** the corresponding old lines are visible in Source and the removal is revealed again in Rendered, using the nearest available location if filtering hides the lines

#### Scenario: Move to another file
- **WHEN** the reader chooses Next file or picks another path
- **THEN** the new file opens with its own view and position and no prior change marks or count

### Requirement: Respect the selected versions
Rendered SHALL use the same file versions and direction as the source diff and respect refresh, selection and close behavior. A working tree reread SHALL retain the viewed passage when it survives and otherwise use the closest remaining location.

#### Scenario: Swap and compare since split
- **WHEN** the user swaps the comparison sides and then turns on changes since the split
- **THEN** additions and removals reverse on swap and the final document compares the merge base to the selected destination

#### Scenario: Staged, unstaged and stash
- **WHEN** a file has both staged and unstaged edits and a stash has its own version
- **THEN** each selection shows only its own pair of versions, including any saved untracked Markdown file

#### Scenario: Outside edit during review
- **WHEN** another program edits an earlier paragraph while a later change is in view
- **THEN** the document and count update and the surviving later passage stays in view
- **AND** if the selected group becomes clean its usual no-changes message replaces the document

#### Scenario: Outdated preview
- **WHEN** a tab closes, the selection changes or a newer diff arrives while rendering is pending
- **THEN** a late result cannot replace the current content or move the reader

### Requirement: Safe and bounded preview
Rendered SHALL sanitize content from both versions and prevent script execution, navigation, external loads and local file access. It SHALL keep the existing large-file confirmation and offer readable source with an explanation if preview limits are exceeded or rendering fails. Fallback SHALL NOT overwrite the saved Markdown choice.

#### Scenario: Untrusted current and deleted content
- **WHEN** either side contains raw HTML, scripts, event handlers, unsafe links, local paths or embedded images
- **THEN** no code runs, no document-supplied request or navigation occurs, and image descriptions and link labels stay readable as inert text

#### Scenario: Oversized file
- **WHEN** a file exceeds the existing diff size gate
- **THEN** no document preview starts before confirmation, and Show anyway opens the source with the preview limit explained

#### Scenario: Failed or over-budget render
- **WHEN** a permitted diff exceeds the document preview budget or the renderer fails
- **THEN** the reader can inspect Source and navigate away, and the next eligible file still honors the saved view

#### Scenario: No renderable change
- **WHEN** a Markdown path has only a rename, mode or line-ending change, is empty, binary or conflicted, or Git returns an error
- **THEN** the appropriate existing source, summary or error remains available without fabricated paragraphs or change navigation
