# Proposal

## Why

Tabs are named by their folders. Folder names can be long, or be ticket numbers that say little about the work. The user wants to name a tab. This is step 8i of the [roadmap](../../../../docs/roadmaps/v1.md). It goes out in one release with steps 8h and 9.

## What Changes

- Rename in a tab's menu and in the command panel. The name is typed in the tab itself.
- Rename for the project name of a group of worktree tabs, in the group's menu and the command panel.
- An empty name brings the ordinary name back.
- The app remembers the names, also after the tabs were closed.

Only labels in Switchyard change. Folders, branches and worktrees keep their names, and the full path still shows on hover.

## Non-goals

- Renaming a folder, a branch or a worktree
- Names in the sidebar's list of worktrees, which stays a list of folders
- A shortcut or a double click for Rename (step 10a decides shortcuts)
- Pictures for merge and rebase (step 8j), removing worktrees (step 9a)

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `worktree-tabs`: names given by the user for tabs and projects
- `repository-tabs`: a tab shows the name that the user gave

## Impact

- Server: two new lists of names in the preferences, one new request, the labels of the tab list
- Interface: tab bar, tab and group menus, command panel, questions that name a tab
- No new dependency
