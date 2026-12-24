# changed-files Specification Delta

## ADDED Requirements

### Requirement: Links in All files
For the unstaged group, All files SHALL show the links of the working folder, also those that git ignores, as the one exception to its rule about ignored files. A link SHALL have its own icon and SHALL show its target. Its menu SHALL offer to open the target folder and to copy the target. It SHALL NOT expand, and unchanged files behind it SHALL NOT be listed. A link whose target is gone SHALL say so. Links inside ignored folders SHALL NOT be shown.

#### Scenario: Ignored link
- **WHEN** the working folder has an ignored link `openspec` to a folder of the main worktree and the user switches to All files
- **THEN** one row `openspec` shows the link icon and its target, and no file behind it is listed

#### Scenario: Open the target
- **WHEN** the user chooses to open the target folder
- **THEN** the system's file manager shows that folder

#### Scenario: Target is gone
- **WHEN** the target of the link was deleted
- **THEN** the row says that the target is missing, and the menu does not offer to open it
