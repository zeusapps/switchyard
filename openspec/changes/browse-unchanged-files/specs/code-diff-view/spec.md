# Spec Delta

## ADDED Requirements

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
