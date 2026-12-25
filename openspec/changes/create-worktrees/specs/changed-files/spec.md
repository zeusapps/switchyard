# changed-files Specification Delta

## ADDED Requirements

### Requirement: Links in All files
For the unstaged group, All files SHALL show the links of the working folder, also those that git ignores, as the one exception to its rule about ignored files. A link SHALL have its own icon and SHALL show its target. Its menu SHALL offer to open the target folder and to copy the target. A link to a folder SHALL start collapsed and SHALL expand like a folder. A link whose target is gone SHALL say so and SHALL NOT expand. Links inside ignored folders SHALL NOT be shown.

#### Scenario: Ignored link
- **WHEN** the working folder has an ignored link `openspec` to a folder of the main worktree and the user switches to All files
- **THEN** one row `openspec` shows the link icon and its target, collapsed

#### Scenario: Open the target
- **WHEN** the user chooses to open the target folder
- **THEN** the system's file manager shows that folder

#### Scenario: Target is gone
- **WHEN** the target of the link was deleted
- **THEN** the row says that the target is missing, and the menu does not offer to open it

### Requirement: Files behind a link
Expanding a link to a folder in All files SHALL list the files and folders of its target, read one level at a time. Opening such a file SHALL show it read-only, like an unchanged file, and the header SHALL say that it is behind a link. Only links that the app shows for the working folder SHALL be followed. A link inside the target SHALL be shown as a link and SHALL NOT be followed, and a `.git` entry SHALL NOT be listed.

#### Scenario: Read a shared document
- **WHEN** the working folder has an ignored link `docs`, and the user expands it and opens `doc-1.md`
- **THEN** the main view shows the document as it is in the target, rendered or as source like other Markdown files

#### Scenario: Link inside the target
- **WHEN** the target has a link to its own parent folder
- **THEN** that link is one row that does not expand

### Requirement: Nothing is changed through a link
The app SHALL NOT delete or change a file behind a link of the working folder on Discard. When a discard names such a file, the app SHALL discard nothing and SHALL say that the file is behind a link and where it is.

#### Scenario: Discard all with a link that is not ignored
- **WHEN** git lists the files behind the link `plans` as untracked and the user confirms Discard all
- **THEN** no file is discarded, the files in the target are unchanged, and the message names `plans` as a link
