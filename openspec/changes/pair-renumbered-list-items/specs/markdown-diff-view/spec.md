# Spec Delta

## MODIFIED Requirements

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
