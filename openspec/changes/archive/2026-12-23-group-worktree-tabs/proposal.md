# Proposal

## Why

Agents do most of the user's work in worktrees, several for one project. Today their tabs look like unrelated repositories, nothing shows which worktree has uncommitted changes, and an open tab whose worktree was removed shows a general error. This change delivers step 9 of the [roadmap](../../../../docs/roadmaps/v1.md).

## What Changes

- Tabs of one repository form a visual group: the project name, then Main, then each worktree by its short name, such as a ticket ID.
- A group stays together, moves as a whole, and is remembered.
- Each project's group has its own color, which the user can change and the app remembers.
- A tab outside a group shows its project's color when the project has one. Any other such tab gets a color only when the user chooses it.
- The project name has a menu for the whole group: color, open all worktrees, fetch, copy the path, and close several tabs at once.
- A mark on a tab and on a worktree in the sidebar shows uncommitted changes.
- A tab whose worktree was removed says so and offers to open the main worktree or to close the tab.
- Checking out a branch that another worktree holds offers to open that worktree in place of git's error.
- The active tab always stays in view when there are more tabs than fit.

## Non-goals

- Removing worktrees, cleanup, and marks for merged or gone branches (step 9a)
- Marks for agents that work in a worktree (step 9b)
- Creating worktrees (step 9c)
- One shared history for the tabs of a repository (step 9d)
- New shortcuts or a key map (step 10a)

## Capabilities

### New Capabilities
- `worktree-tabs`: how the tabs of one repository's worktrees are grouped, named, marked and shown after their folder is removed

### Modified Capabilities
- `repository-tabs`: moving a tab with the mouse or the keyboard respects its group
- `branch-management`: checking out a branch that another worktree holds offers to open that worktree
- `repository-sidebar`: a worktree with uncommitted changes is marked

## Impact

- Server: the tab list and its order, the tab state, one new read for the worktrees' changes
- Server: requests to set or remove a project's color, to open a repository's worktrees and to close several tabs
- Preferences: two new optional entries; older preferences stay valid, and an older build ignores them
- Interface: tab bar, main view, sidebar, checkout actions, context menu, close question, command panel
- No new dependency
