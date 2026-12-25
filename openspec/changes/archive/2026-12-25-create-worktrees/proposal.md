# Proposal

## Why

A new worktree takes several git commands today, and two mistakes are easy: a branch that starts from an old `main`, and one that tracks `main`, so that a push can end up there. Links to shared documents are made by hand for each worktree. This is step 9c of the [roadmap](../../../docs/roadmaps/v1.md). The user decided to do it before step 9b.

## What Changes

- New worktree in the project's menus, in the sidebar and in the command panel, and New worktree from here on a branch or commit.
- One window: a name, the starting point, the folder, and the links to make. Only the name has to be typed.
- The start is the default branch as it is on the remote, fetched first.
- The new worktree opens as a tab.
- Links that other worktrees of the project have can be made in the new one too.
- All files shows the links of the working folder with their targets. They expand, and the files behind them open for reading.

## Non-goals

- Copying files such as `.env`, installing packages, or starting an agent in the new worktree
- The badge for agents (step 9b) and one shared history for the tabs of a repository (step 9d)
- A folder pattern that the user can configure
- Moving a worktree, and worktrees with a detached HEAD
- Creating or changing links in a worktree that exists already

## Capabilities

### New Capabilities

- `worktree-creation`: create a worktree with its branch, folder and links

### Modified Capabilities

- `changed-files`: links of the working folder in All files

## Impact

- Server: what the window needs to know, the creation, the links, the remembered choice, opening the target of a link
- Interface: menu entries, one window, link rows in All files
- Preferences: the chosen links of each project
- No new dependency
