## Context

The window's middle is a grid of five columns: the sidebar, a resize handle, the main view, a resize handle, the details panel (`ui/src/app/layout/workspace/`). The sidebar is 180 to 480 pixels wide and the details panel 260 to 640; the main view keeps at least 360. Both widths are saved preferences (`with-preferences.ts`). The details panel holds the commit's details, the changed files list and the commit box. The raccoon's home is a strip at the bottom of the sidebar (main spec `mascot`, "Mascot home"). Global shortcuts are handled in one place at the document (`tab-bar.ts`), and every command is an entry of `actions.ts`.

In a window of 1,280 pixels the two panels at their defaults (280 and 360) leave 640 for a diff; collapsed, the diff gets almost all of it.

## Goals / Non-Goals

**Goals:**

- More room for the content under review, in one step and back.
- Each panel on its own, and both at once.
- By mouse, by command and by key.

**Non-Goals:**

- A narrow rail of icons in place of a collapsed panel (see decision 1).
- A state for each tab or each repository (see decision 4).
- Collapsing the tab bar, the toolbar or the status bar.
- The other keyboard work of step 10a; this change only adds its own three shortcuts.

## Decisions

Open for the user at gate A are decisions 1, 3, 4 and 6. Each has a recommendation.

1. **Collapsed means gone, with a thin edge.** A collapsed panel has no width. Its resize handle stays at the window's side as an edge of a few pixels: a click or a drag inward opens the panel. Why: the request is room, and the sidebar's content has no sensible small form. The alternative is a rail of about 40 pixels with icons for the sidebar's sections; it costs room and needs a second design of the sidebar.
2. **The controls.** Two small buttons at the right end of the tab bar's row, beside the theme controls: one for each panel, each a pressed-or-not button with a picture of the window and its panel. They stay in view in every state. The command panel gets "Collapse sidebar" / "Show sidebar", the same for the details panel, and "Collapse both panels" / "Bring the panels back".
3. **The shortcuts.** Ctrl+B for the sidebar and Ctrl+Alt+B for the details panel (Cmd on a Mac), as in the editors that the user knows; Ctrl+Shift+B for both. They are handled with the other global shortcuts and are off while a dialog is open, as those are. The developer checks that none is taken in the app or by the two window hosts.
4. **One state for all tabs, remembered.** Two saved flags beside the two widths. Why: the user's wish is about how they work, not about one repository; and a layout that changes with every tab switch is restless. The alternative is a state for each tab.
5. **Both at once.** The command remembers, in memory only, which panels it collapsed, and brings those back. When the user opens one panel by hand in between, the command starts fresh: it collapses again what is open.
6. **The raccoon goes with the sidebar.** His home is part of the sidebar, so he is not shown while it is collapsed; the status bar keeps saying what the app does, and his reactions in questions stay. Alternatives: he moves to the status bar in a small form, or his strip stays at the window's corner over the main view. Both put him in the way of the content that the user made room for. The requirement "Mascot home" says that he is at home whenever a repository is open. Its text is already longer than strict validation allows for a changed requirement, so this change does not rewrite it: a new requirement limits it to an open sidebar.
7. **Dragging.** The border collapses the panel when the pointer is more than half of the smallest width past it at the end of the drag; before that, the panel stays at its smallest width while the pointer goes on, and the handle shows that letting go will collapse. With the keyboard on the handle, the key that makes the panel smaller collapses it from its smallest width, and the other key opens it.
8. **Focus and opening by need.** The collapsed panel's content is not drawn with a hidden width; it is taken out of the tab order and of the accessibility tree (`inert`), so that its state and its scroll place survive. When the focus is inside at the moment of collapse, it goes to the main view's list or diff. The commands that focus the sidebar's filter or the commit message open their panel first; a jump to a branch from the command panel selects the commit in the graph and does not open the sidebar.
9. **Widths.** The saved width is kept while a panel is collapsed. The room that the other panel may take is computed from the panels that are open.
10. **Tests and pictures.** Unit tests for the sizes with each panel collapsed, the drag rule, the both-command and the preferences with and without the new values. A browser spec: the buttons, the commands, the shortcuts, the drag, a restart, the focus, the raccoon. Screenshots in light and dark of: both open, each collapsed, both collapsed with a diff.

## Risks / Trade-offs

- Ctrl+B may be taken by a text field for bold in a later feature, or by a window host -> the developer checks both hosts; the shortcut is one entry and can change in step 10a's key map.
- A hidden details panel hides the commit box and the changed files -> the control is always in view and says that the panel is collapsed, and the commands that need the panel open it.
- A drag that collapses by accident -> the half-width threshold, and the edge opens the panel with one click.
- The window host on a Mac may treat the window's left edge as a resize area -> the edge of the collapsed sidebar is inside the page; the developer checks it in WebKit, and the real window on a Mac stays unverified.

## Open Questions

- Decisions 1, 3, 4 and 6, for the user at gate A.
