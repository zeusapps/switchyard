# Spec Delta

## MODIFIED Requirements

### Requirement: Finding an entry
The panel SHALL list actions, open tabs, and the active repository's branches, tags, stashes and worktrees, grouped and labeled by kind. Typing SHALL keep the entries that contain every typed word, ignoring case, with entries whose name starts with the text first. The first entry SHALL be marked until the user moves the mark; while it is not moved, entries that arrive later, such as the branches of a repository that is still loading, SHALL be ranked in and the mark SHALL stay on the first entry. A mark the user moved SHALL stay on its entry when the list changes, as long as that entry is still listed. Actions that cannot run now SHALL NOT be listed. An action SHALL show its keyboard shortcut when it has one.

#### Scenario: Find a branch
- **WHEN** the user types part of a branch name and presses Enter on its entry
- **THEN** the panel closes and the branch's commit is selected and scrolled into view, as if chosen in the sidebar

#### Scenario: Branches arrive after typing
- **WHEN** the user opens the panel right after opening a repository, types part of a branch name before the branches have loaded, and presses Enter once the branch is listed first
- **THEN** the panel closes and the branch's commit is selected, and no commit search starts

#### Scenario: Moved mark during a refresh
- **WHEN** the user has moved the mark to an entry and a repository refresh adds or removes other entries
- **THEN** the mark stays on the entry the user chose

#### Scenario: Run an action
- **WHEN** the user types "dark" and presses Enter on the entry for the dark mode
- **THEN** the panel closes and the app uses the dark mode

#### Scenario: Keyboard
- **WHEN** the user presses the up and down arrows
- **THEN** the marked entry moves and stays in view, and the text box keeps the cursor

#### Scenario: Many entries
- **WHEN** the repository has more than 1,000 tags and the user types
- **THEN** the panel shows the best matches and how many more there are, and typing stays responsive

#### Scenario: Nothing found
- **WHEN** no entry matches
- **THEN** the panel still offers to find commits with the typed text
