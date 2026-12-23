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
9. **Color of a group.** The server owns it: preferences get an optional map from a repository's common folder to a number from 0 to 7, as the draft instructions are kept, and each tab of a group reports `groupColor`. The number is chosen and saved when a repository first forms a group. It points at the theme's eight lane colors (`--lane-0` to `--lane-7`), so every color theme has them. They also color the graph's lines; the user knows and accepts this. The project name is text, so its color is made darker or lighter as far as readable contrast needs, by the rule of the other theme colors, which keeps the hue and the strength; the line at the top of the frame has the plain color. Alternative: a free color picker. Rejected, because one fixed color cannot suit light, dark and every theme.
10. **Group menu.** It is the existing context menu with a new target, the group. The color entry is a row of eight choices inside the menu, with the current one marked and a text for a screen reader; the command panel lists the eight as it lists color themes. The project name takes no keyboard focus, so the command panel is the keyboard route.
11. **Several tabs at once.** One request closes a list of tabs, and one opens the worktrees without a tab. Each changes the list and saves it once, so the bar does not flicker and no closed tab becomes active for a moment. Open all worktrees uses git's own worktree list and skips folders that are gone and a bare entry. Fetch runs the existing fetch on one ready tab of the group, the active one first.
12. **Color of a single tab.** It is the same remembered color of the repository, so there is one map and one request; the request also accepts "none", which drops the entry. Every tab whose repository has an entry reports `groupColor`, in a group or not. The automatic choice stays with groups: opening a single tab never writes an entry. It counts the colors of single tabs as used, so a new group does not take one of them while another is free. A tab whose repository is not known (a missing folder without a remembered group) has no color choice. The tab shows the color as a line at the top, and as its whole border while it is selected. Alternative: a color for every tab by itself. Rejected by the user: eight colors would soon repeat, so a color outside a group is an explicit choice.

## Risks / Trade-offs

- [One status read per tab after the start] → one at a time, after the active tab; the same command that a refresh runs today.
- [A worktree without a tab can show an old mark while the window stays in front] → known limitation; opening it as a tab makes the mark live.
- [Drag and drop with nested lists behaves differently in WebKit] → the tab specs run in WebKit for Windows and on the hosted Mac.
- [Remembered colors can meet, so two open groups can have the same one] → the user's or the earlier choice is kept; the menu changes it.
- [Open all worktrees with many worktrees reads each one] → the marks are read one tab at a time, as after a start.
- [A project folder such as `App` and a worktree `App2`] → the name is cut only when a separator (`-`, `_` or `.`) follows it.
