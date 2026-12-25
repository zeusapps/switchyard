# changed-files Specification Delta

## ADDED Requirements

### Requirement: Links in All files
For the unstaged group, All files SHALL show the links of the working folder, also those that git ignores, as the one exception to its rule about ignored files. A link SHALL have its own icon and SHALL show its target. Its menu SHALL offer to open the target folder and to copy the target. Links inside ignored folders SHALL NOT be shown.

#### Scenario: Ignored link
- **WHEN** the working folder has an ignored link `openspec` to a folder of the main worktree and the user switches to All files
- **THEN** one row `openspec` shows the link icon and its target, collapsed

#### Scenario: Open the target
- **WHEN** the user chooses to open the target folder
- **THEN** the system's file manager shows that folder

#### Scenario: Target is gone
- **WHEN** the target of the link was deleted
- **THEN** the row says that the target is missing, and the menu does not offer to open it

### Requirement: Links without changes
When the working folder has no changes, All files of the checked-out commit SHALL show the links of the working folder in the same way, because there is no uncommitted changes row. All files of any other commit SHALL NOT show them.

#### Scenario: New worktree with an ignored link
- **WHEN** a worktree has no changes and an ignored link `docs`, and the user selects its checked-out commit and All files
- **THEN** `docs` is listed with its target, and the files behind it can be opened

### Requirement: Expanding a link
A link to a folder SHALL expand like a folder, and SHALL start expanded only when it has changes behind it, in at most ten folders. A link whose target is gone SHALL say so and SHALL NOT expand.

#### Scenario: Link with changes behind it
- **WHEN** git lists changes behind the link `plans`, and `docs` is an ignored link
- **THEN** `plans` starts expanded with those changes, and `docs` starts collapsed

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

### Requirement: Discard never clears a taken place
When a committed file is to be restored and a folder, a junction or another file now takes its place or the place of one of its folders, the app SHALL discard nothing and SHALL name what is in the way. A folder that holds nothing but empty folders SHALL NOT be in the way. A symbolic link at the path itself and a submodule SHALL stay possible to discard as before.

#### Scenario: Junction where a committed file was
- **WHEN** git has the committed file `docs`, a junction `docs` stands there now, and the user discards the row `docs`
- **THEN** nothing is discarded, every file in the junction's target is unchanged, and the message says that a folder is in the way

#### Scenario: New file where a folder was
- **WHEN** `d/f.txt` was deleted with its folder, a new file `d` stands there, and the user discards `d/f.txt`
- **THEN** nothing is discarded and the new file stays
