## MODIFIED Requirements

### Requirement: Working tree changes
When the uncommitted changes row is selected, the details panel SHALL list the working tree's changes in two groups: unstaged changes (the working tree against the index) and staged changes (the index against `HEAD`). Untracked files SHALL appear in the unstaged group, marked as untracked. During a merge, rebase or cherry-pick, conflicted files SHALL be listed in their own group, marked as conflicted. A file with both staged and unstaged changes SHALL appear in both groups. An empty group SHALL be left out. The entries SHALL offer the staging actions that the staging capability describes; conflicted entries SHALL offer Open in editor and Mark resolved, as the merge progress capability describes, and no other staging action. Each group's header, with its count and its Stage all or Unstage all, SHALL stay at the top of the list while the group's entries scroll under it, in the path list and in the folder tree; when the next group's header reaches the top, it SHALL take the previous one's place.

#### Scenario: Staged and unstaged changes
- **WHEN** one file is staged, another is modified but not staged, and a new file is untracked
- **THEN** the staged group lists the first file, and the unstaged group lists the second and the untracked file, marked as untracked

#### Scenario: Partly staged file
- **WHEN** a file has staged changes and further unstaged changes
- **THEN** it is listed in both groups, and each entry opens its own diff

#### Scenario: Conflicted files
- **WHEN** a merge stopped with conflicts in a file
- **THEN** that file is listed in a conflicted group, marked as conflicted, and offers Open in editor and Mark resolved but no other staging action

#### Scenario: Ignored files
- **WHEN** files that git ignores are present in the working tree
- **THEN** they are not listed

#### Scenario: Long unstaged group
- **WHEN** 200 files are modified, 60 are staged, and the user scrolls halfway down the unstaged group
- **THEN** the Unstaged header with its count and Stage all stays at the top of the list, and Stage all works from there

#### Scenario: Next group arrives
- **WHEN** the user scrolls on until the Staged header reaches the top
- **THEN** the Staged header with Unstage all stays at the top and the Unstaged header has scrolled away
