## Why

In a long list of working tree changes, the Staged and Unstaged headers scroll away with their counts and their Stage all and Unstage all buttons. The user asked on 2026-12-19 for them to stay in reach, before the first beta.

## What Changes

- In the working tree's changed files, each group's header (Conflicted, Unstaged, Staged), with its count and its Stage all or Unstage all, stays at the top of the list while that group's entries scroll under it, in the path list and in the folder tree, in both themes.
- When the next group's header reaches the top, it takes the place of the previous one.
- Nothing else changes: the lists of a commit, a stash and All files have no group headers.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `changed-files`: Working tree changes gains sticky group headers.

## Impact

- The working tree file list's markup and styles in the interface, and its browser tests.
- Step 7a of `docs/roadmaps/v1.md`, before the first beta.
