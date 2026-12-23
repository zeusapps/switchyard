# Design

## Context

The backend owns the tab list and its order (`RepositoryManager`); the interface mirrors it. Each ready tab knows its `CommonFolder`, one per repository whatever the worktree. A tab's watcher runs checks, but the first check of a tab that was never shown only sets a baseline, so its number of changes is unknown. A missing tab has no repository information.

## Goals / Non-Goals

**Goals:** one owner for grouping and order; correct marks without a new watcher; no change to how a repository is read.

**Non-Goals:** sharing snapshots or watchers between worktrees; showing worktrees without a tab in the tab bar (the sidebar lists them).

## Decisions

1. **The backend groups and names.** Each tab in the list gets `group` (an opaque key, null for a plain tab), `groupName`, `shortName`, `isMain` and `changedFiles` (null while unknown). One pure function takes the tabs and gives the order: a group stands where its first member stood, Main first, the others in their order. It runs after every open, close, restore and reorder, so no caller can break a group. Alternative: group in the interface. Rejected, because the remembered order and the keyboard order would then need the same rule twice.
2. **Main worktree.** The first entry of `git worktree list` is the main worktree. For a bare main repository the project name is the folder name without `.git`, no tab is Main, and Open main worktree is not offered.
3. **Remembered group.** Preferences get an optional map from an open tab's path to its common folder and main worktree path, so a worktree removed while the app was closed keeps its group and its message. Entries of closed tabs are dropped. Without an entry the old message is shown.
4. **Removed or missing.** For a linked worktree the check looks for the folder and its `.git` file. Either one missing means removed. This also covers a removal that stopped halfway, and it keeps git from finding another repository above the folder. The tab becomes ready again only when the `.git` file is back. A main worktree keeps today's rule.
5. **Marks for tabs.** Every check stores the number of changed files, also the first one. After the start and after an open, each ready tab gets one check, one tab at a time and after the active tab is loaded. The tab list is pushed only when a tab's number changes.
6. **Marks in the sidebar.** A new read gives the number of changed files for the worktrees of the repository, at most four at a time, without git's optional locks. A worktree with a tab uses the tab's number. The interface asks after it reads the sidebar and when the window returns to the foreground. No watcher is added for worktrees without a tab.
7. **Checkout.** The sidebar data already names each worktree's branch, so the interface asks the question before any request. All routes go through one checkout action: double-click, menu, command panel, commit dot. If the data is out of date, git's refusal is shown as today. Opening reuses the action of the drop menu.
8. **Tab bar.** The bar is a list of groups and plain tabs; each group holds its own list. The project name is the handle that moves the group and is not a tab. The keyboard order is the visible order. The bar scrolls horizontally with the wheel and has no visible scrollbar.

## Risks / Trade-offs

- [One status read per tab after the start] → one at a time, after the active tab; the same command that a refresh runs today.
- [A worktree without a tab can show an old mark while the window stays in front] → known limitation; opening it as a tab makes the mark live.
- [Drag and drop with nested lists behaves differently in WebKit] → the tab specs run in WebKit for Windows and on the hosted Mac.
- [A project folder such as `App` and a worktree `App2`] → the name is cut only when a separator (`-`, `_` or `.`) follows it.
