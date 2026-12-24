# Design

## Context

The server owns the tab list and makes every label (`TabGroups.Label`). The interface shows `shortName` and `groupName`, and `tabName()` names a tab in questions and commands. Colors of projects are kept in the preferences by git's common folder, with a converter that ignores damaged entries.

## Goals / Non-Goals

**Goals:** one place decides a label; the names survive a restart and a closed tab; typing is not disturbed by pushes of the tab list.

**Non-Goals:** cleaning up the names of folders that no longer exist.

## Decisions

1. **Two lists in the preferences.** `TabNames` by worktree folder, and `ProjectNames` by git's common folder. Both ignore damaged entries and keep the others, as the colors do. Alternative: one list by folder. Rejected: a group whose Main is closed would have no place for its name.
2. **A single tab carries the project's name.** A plain tab is always the main worktree of its repository, or a folder with no known repository. Renaming it names the project, as its color belongs to the project. So a name stays right when a group forms or shrinks. Main in a group can get its own name, which only the group shows.
3. **The server makes the labels.** `TabGroups.Label` gets the names. Shortening a folder name uses the folder name of the project, not the given one. Names that the user gave take no part in the comparison of equal names. The DTO says whether a label was given by the user, so that the interface leaves out the parent folder and adds the folder name to the command panel's entry.
4. **One request.** `PUT /api/repositories/{id}/name` with `scope` (`tab` or `project`) and `name`, null for the ordinary one. The server trims, refuses control characters and more than 100 characters, drops a name that equals the ordinary one, and pushes the list. An unknown repository is a 409.
5. **Typing in place.** The store holds which label is being edited. The field keeps its own text; a push of the tab list changes only the other labels. The label's button is replaced by the field while editing, dragging is off for it, and its keys do not reach the app's shortcuts. The field takes the focus after the menu has closed and given it back.
6. **Leaving the field saves,** as in a file manager. When the window loses the focus, the field stays open.

## Risks / Trade-offs

- [The menu returns the focus after the field took it] → the field opens after the menu has closed; a browser test in both engines covers it.
- [A new worktree in a folder with an old name shows that name] → intended: the name belongs to the folder, and an empty name removes it.
- [Long names push other tabs out] → a label is cut with an ellipsis at a width limit, and the hover shows the path.
- [Two tabs with the same given name] → allowed; the hover tells them apart.
