# Spec Delta

## MODIFIED Requirements

### Requirement: Working tree changes
When the uncommitted changes row is selected, the details panel SHALL list the working tree's changes in two groups: unstaged changes (the working tree against the index) and staged changes (the index against `HEAD`). Untracked files SHALL appear in the unstaged group, marked as untracked. During a merge, rebase or cherry-pick, conflicted files SHALL be listed in their own group, marked as conflicted. A file with both staged and unstaged changes SHALL appear in both groups. An empty group SHALL be left out. The entries SHALL offer the staging actions that the staging capability describes; conflicted entries SHALL offer none.

#### Scenario: Staged and unstaged changes
- **WHEN** one file is staged, another is modified but not staged, and a new file is untracked
- **THEN** the staged group lists the first file, and the unstaged group lists the second and the untracked file, marked as untracked

#### Scenario: Partly staged file
- **WHEN** a file has staged changes and further unstaged changes
- **THEN** it is listed in both groups, and each entry opens its own diff

#### Scenario: Conflicted files
- **WHEN** a merge stopped with conflicts in a file
- **THEN** that file is listed in a conflicted group, marked as conflicted, and offers no staging action

#### Scenario: Ignored files
- **WHEN** files that git ignores are present in the working tree
- **THEN** they are not listed
