# repository-sidebar Specification Delta

## ADDED Requirements

### Requirement: Finished worktrees
The sidebar SHALL mark a linked worktree whose branch is merged into the default branch, whose branch is gone on its remote, or whose folder is gone. The mark SHALL say the reason on hover and for a screen reader, and SHALL NOT depend on color alone. A new branch without commits of its own SHALL NOT count as merged.

#### Scenario: Merged
- **WHEN** the branch of a worktree is merged into `main`
- **THEN** the worktree has a mark that says so

#### Scenario: New branch
- **WHEN** a worktree was just made with a new branch at the last commit of `main`
- **THEN** it has no such mark

#### Scenario: Gone on the remote
- **WHEN** the remote branch was deleted after a pull request and the user fetches
- **THEN** the worktree has a mark that says that its branch is gone on the remote
