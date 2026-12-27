## Context

Found by a read of the interface on 2026-12-27:

- **Global keys** are handled at the document in `layout/tab-bar/tab-bar.ts` (the command panel, open, close tab, next and previous tab, move a tab), and in three other places (`graph-view.ts`: find; `diff-view.ts`: Escape; `context-menus.ts`: the menu key). There is no table of keys.
- **Commands** are entries of `layout/overlays/actions.ts`. An entry has an optional `shortcut`, which is only a text; five commands set it. The command panel prints it. Menus are built from the same entries and do not print it. Toolbar buttons have hints of their own, without shortcuts. The text of a shortcut is written again in `tab-bar.ts`, `platform.ts`, `commit-box.ts`, `graph-view.html` and `diff-view.html`.
- **The modifier:** the commit box, the diff's lines and the file list's marks accept Ctrl or Cmd on any system; the tab bar and the graph only the system's own.
- **Panels:** Tab walks the window in the order of the page: every tab, the sidebar, every toolbar button, the main view, the details panel, the status bar. No key goes to a panel. The tab bar and the toolbar have no arrow keys. The diff can take the focus only when its lines can be chosen; closing it puts the focus in the graph, not in the file list.
- **The changed files list** (`layout/file-list/file-list.ts`): Up and Down move a cursor; Enter, Space or a click open the diff. The function that opens also opens and closes a folder and clears the marks, so the arrows cannot simply call it.
- **Not commands today:** the next and previous file, close the diff, the whole file, Continue and Abort of an operation, commit, and a move to a panel.

## Goals / Non-Goals

**Goals:**

- Every daily action by a key, and every panel in one or two key presses.
- One place for all shortcuts, so that a text and a key cannot differ and the list of shortcuts is complete by construction.
- Reading a commit file by file with the arrows alone.

**Non-Goals:**

- Editing shortcuts in the app, or a file of the user's own shortcuts (see decision 2).
- Shortcuts of two steps (press one key, then another), and single-letter keys for git actions (see decision 4).
- New keys inside the lists, trees and menus that already work by arrows.
- The screen reader's experience beyond focus, names and announcements that the touched parts already have.

## Decisions

Open for the user at gate A are decisions 2, 3, 5 and 6. Each has a recommendation.

1. **One key map.** A table of entries: the command's id, the key for Windows, the key for macOS, the place where it runs (the whole window, or one panel). The document's key handler looks a key up in the table and runs the command through `actions.ts`; the command panel, the menus, the hints and the list of shortcuts ask the table for the text. The separate texts and handlers go. A test checks the table: no key twice in one place, no key that a text field needs, every id is a command.
2. **Not editable in this step.** The roadmap left open whether the user changes shortcuts in the app or gives a mapping that becomes the default. Recommended: the user reads the table of decision 3 at gate A and changes what they want; that becomes the default. Why: an editor needs a window, a check for double use, a store and a reset, about as much work again as the rest. Because of decision 1, an editor or a file of overrides can come later as its own small step.
3. **The default keys.** "Mod" is Ctrl on Windows and Cmd on a Mac. Kept as today: command panel Mod+P; open Mod+O; close tab Mod+W; next and previous tab Ctrl+Tab and Ctrl+Shift+Tab; move a tab Ctrl+Shift+PageUp and PageDown; find commits Mod+F; commit Mod+Enter in the message; draft Mod+Shift+Enter. New, close to the client that the user came from where it has a key: fetch Mod+L; pull Mod+Shift+L; push Mod+Shift+K; stage all Mod+Shift+S; unstage all Mod+Shift+U; the commit message Mod+Shift+M; create a branch Mod+Shift+N; stash Mod+Shift+H; pop Mod+Shift+J; show the uncommitted changes Mod+Shift+W is rejected (too near close tab), so Mod+0; next and previous file Alt+Down and Alt+Up; close the diff Escape; unified or split Mod+Shift+D; rendered or source Mod+Shift+R; the list of shortcuts Mod+/ and F1. The developer checks each against the two window hosts and reports any that a host takes.
4. **No bare letters for git actions.** Every shortcut that changes something has a modifier, so that typing into the wrong place cannot push or stash. Keys without a modifier exist only inside a focused list, tree or diff, as today.
5. **Moving between the panels.** F6 and Shift+F6 go to the next and the previous panel, in the order: tabs, sidebar, toolbar, main view, changed files, commit message. Direct keys: Mod+1 the sidebar, Mod+2 the main view, Mod+3 the changed files, Mod+4 (and Mod+Shift+M) the commit message. Each panel remembers its last entry while the tab is open. The alternative, Alt with a letter for each panel, collides with the menu bar's habits on Windows.
6. **Arrows show the file.** In the changed files list an arrow that reaches a file opens its diff after a short pause without another arrow (about 100 ms), so that a held arrow does not load every file on its way; a read that is no longer wanted is dropped. A folder is not toggled, a Shift+arrow only marks, and a row that opens nothing is passed. Enter puts the focus into the diff; Space keeps its meaning. This makes one row always chosen while the list has the focus, which is the cost: the user cannot walk the list without changing the diff. The alternative is a switch in the settings; recommended is no switch.
7. **The diff takes the focus.** Its viewport is always reachable. Opening by Enter or by the main view's key puts the focus there; PageUp, PageDown, Home, End and the arrows scroll when no line can be chosen. The diff remembers which entry opened it, and Escape or the close command gives the focus back to that entry, in the file list or the graph.
8. **Rows of controls.** The tab bar and the toolbar become one Tab stop each, with the arrows, Home and End inside (a moving `tabindex`). The color row of a menu gets Left and Right.
9. **Missing commands.** The next and previous file, close the diff, the whole file, Continue and Abort of an operation, commit, and the four panel moves become entries of `actions.ts`, so that they are in the command panel and can have keys.
10. **One modifier.** One function answers "is the main modifier held" for the system, and every handler uses it. A letter is matched by its physical key, as the open shortcut already is.
11. **The list of shortcuts.** A window from the app's own overlay, with a filter field, built from the key map and a short fixed part for the keys inside lists, trees and the diff.
12. **The macOS menu bar.** If its entries can show shortcuts, they take them from the same table through what the interface sends to the window host; if that needs more than a small change in the host, it is left out and named in the handoff. A change in the host brings the window check and the smoke test.
13. **Order of the work.** Group A: the key map, the modifier, the texts in the command panel, menus and hints, the new shortcuts, the list. Group B: the panels, the rows of controls, the diff's focus. Group C: the file list's arrows. Each group is built and reviewed before the next, because A changes the handler that B and C build on.
14. **Tests and pictures.** Unit tests for the table's check, the lookup on both systems, each handler that moved, the panel order, the file list's rule and the diff's focus. Browser specs: each new shortcut once, the texts in the panel, a menu and a hint, around the window by F6, the four direct keys, a commit made by keys alone, a commit read file by file with the arrows, typing in the message. WebKit for all of them. Screenshots in light and dark: the command panel and a menu with shortcuts, the list of shortcuts.

## Risks / Trade-offs

- A window host or the system takes a key (F6, Ctrl+L, Cmd+H on a Mac hides the app) -> the developer tries each key in both browsers of the tests and names the Mac's reserved keys; stash on a Mac gets another key if Cmd+Shift+H is taken. A real Mac stays unverified.
- The arrows that open files make the list slower to walk on a huge commit -> the pause and the dropped reads; a measurement with 2,000 files.
- One Tab stop for the toolbar changes what Tab does for a user who is used to it -> the standard behavior of a toolbar, and the list of shortcuts says so.
- The change is wide: it touches the key handling of most views -> three groups, each reviewed, and the full browser suite on each.

## Open Questions

- Decisions 2, 3, 5 and 6, for the user at gate A.
