# Spec Delta

## MODIFIED Requirements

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
