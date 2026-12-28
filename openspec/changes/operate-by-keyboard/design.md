## Context

Found by a read of the interface on 2026-12-27:

- **Global keys** are handled at the document in `layout/tab-bar/tab-bar.ts` (the command panel, open, close tab, next and previous tab, move a tab), and in three other places (`graph-view.ts`: find; `diff-view.ts`: Escape; `context-menus.ts`: the menu key). There is no table of keys.
- **Commands** are entries of `layout/overlays/actions.ts`. An entry has an optional `shortcut`, which is only a text; five commands set it. The command panel prints it. Menus are built from the same entries and do not print it. Buttons have hints of their own, without shortcuts.
- **The modifier:** the commit box, the diff's lines and the file list's marks accept Ctrl or Cmd on any system; the tab bar and the graph only the system's own.
- **Panels:** Tab walks every control of the window. No key goes to a panel. The diff can take the focus only when its lines can be chosen; closing it puts the focus in the graph, not in the file list.
- **The changed files list:** Up and Down move a cursor; Enter, Space or a click open the diff. Staging by keyboard goes through the context menu (Shift+F10).
- **Not commands today:** the next and previous file, close the diff, the whole file, Continue and Abort of an operation, commit, and a move to a panel.

The user's words of 2026-12-27, in short: the keyboard is a main way to use the app; the scenarios decide, not a list of keys; the user will test the keys and does not know yet which are right; the foundation must be right and the mapping is secondary.

## Goals / Non-Goals

**Goals:**

- The main scenario by keys alone: review the uncommitted changes, stage, commit, push.
- A foundation in which a key is data: commands, one key map, the user's key file.
- Keys that the user sees where the buttons are, so that they are learned by use.

**Non-Goals:**

- A window for editing keys. The key file is the way in this step.
- The macOS menu bar of the window host.
- Remapping the movement inside a list, a tree or a text field (Up, Down, Home, End, typing): these stay the control's own.
- The screen reader's experience beyond focus, names and announcements that the touched parts already have.

## Decisions

The user settled on 2026-12-27: the foundation (1 to 3), badges always visible (4), no editing window, and that the default keys (20) are a first draft that the user judges by use. Everything else the PM decides in the user's place for the night and lists at gate B.

1. **Commands first.** Every action that a key can run is an entry of `actions.ts`, with an id, a name, where it can run and why it cannot run now. New entries: go in, go back, the next and previous change, the next and previous file, stage or unstage what the cursor is on, stage the file from the diff, discard what the cursor is on, whole file or changes, side by side or one column, tree or flat list, go to the uncommitted changes, commit, the moves to a panel, the next and previous panel, close the diff, Continue and Abort of an operation, reload the key map, open the key file, the shortcuts screen, and show or hide the key hints.
2. **One key map.** A table of entries: the command's id, the key for Windows, the key for macOS, the place where it runs (the whole window, or one panel: graph, file list, diff, sidebar, commit message), and the kind of key: a chord, a single key, or a series of a leader and a second key. One handler at the document looks a stroke up in the table and runs the command; the handlers of the views go. A check of the table: no key twice in one place, no single key in a place where the user types, every id is a command. The texts everywhere come from the table.
3. **The user's key file.** `keymap.json` in the data folder, read by the backend at the start and by the command "Reload key map". Each entry names a command and its key; it replaces that command's default, and an empty key removes it. An entry with an unknown command, a key that cannot be read, or a clash with another key of the same place is ignored and named in one notice; the other entries apply. The command "Open key file" makes the file when there is none, with every command and its current key as a commented line, and opens it in the user's editor; the user takes the comment sign away from a line to change that key. So a file holds only the keys that the user changed, and a later change of a default still reaches every other command. The file is the user's: the app never rewrites an existing one. Other option: keep the user's keys in the preferences; refused, because a file can be edited, compared and shared, and an editing window can later write the same file.
4. **Key hints.** A button whose command has a key shows it as a small dim badge, always visible: the toolbar, Stage all and Unstage all, the commit button, the view switches. Buttons of a row or of a change show theirs only on the row or change where the cursor is. Menus and the command panel show the key at the right of the entry. A preference hides the badges; they are on by default. The text names the keys as the user's system names them, and a series is shown as its two strokes.
5. **Key series.** A leader chord, then one single key. After the leader a strip at the bottom of the window lists the second keys with their commands, and the next stroke goes to the series only: a listed key runs its command, Escape or any other key ends the series and runs nothing. No time limit: the strip shows that the app waits.
6. **Which keys may do what.** In the default map nothing that can lose work runs without a question, and nothing that sends to a remote runs on one stroke. Single keys run only while the focus is in their panel and not in a text field. While a dialog, a menu, the command panel or a series is open, only its own keys run. The user's key file may bind otherwise; the check of decision 2 still holds.
7. **Go in and go back.** Go in: from a commit to its changed files, from a file into its diff. Go back: from the diff to the file, from the files to the commit. Each place remembers the entry that led in, and going back lands on it. In the tree the left and right arrows keep folding and unfolding a folder; on a file they are go back and go in, and inside a folder go back first reaches the folder. If the side-by-side diff needs the left and right arrows for its two sides, only Escape goes back there.
8. **Go to the uncommitted changes.** Selects the uncommitted changes and puts the focus into the file list on the first unstaged file, or the first staged one when nothing is unstaged; its diff shows. With a clean working tree the app says so and the focus goes to the graph.
9. **Arrows show the file.** In the changed files list an arrow that reaches a file opens its diff after a short pause without another arrow (about 100 ms), so that a held arrow does not load every file on its way; a read that is no longer wanted is dropped. A folder is not toggled and a Shift+arrow only marks.
10. **Step through the changes.** The next and previous change act on the shown diff, with the focus in the list or in the diff. After the last change of a file the next change is the first one of the next file, and the list's cursor follows; before the first it goes to the last change of the file before. A file with nothing to step through (binary, image) is one stop. At the very end the app says that there are no more changes.
11. **View switches keep the place.** Whole file or changes, side by side or one column: the change that the user was reading stays in view, and the choice stays for the next files until the user switches back. Tree or flat list keeps the cursor on the same file.
12. **Stage and unstage by one command.** With the focus in the list it acts on the file under the cursor, or on the marked files; in the staged group it unstages. With the focus in the diff it acts on the change under the cursor, or on the chosen lines. A second command stages or unstages the whole file from inside the diff. After a file leaves its group because the user ran the command that writes it (by key, command panel, menu or the list's button), the cursor moves to the entry that followed it in that group, or the one before, and shows it; when the group is empty it moves to the first entry of the other group. When the file leaves for another reason (another program changed the repository, or a button inside the diff took its last lines), the cursor does not go to another entry: the open diff stays and says that the file has no changes, as the requirement "Refreshing working tree changes" of `repository-refresh` asks, the list shows no cursor, and the next Down or Up continues from the place where the file was. No key stages, unstages or discards a file that is not under the shown cursor: between a write and the next read of the lists, and while the cursor has no row, these keys do nothing. A known limit, accepted by the user: this holds for a cursor that the user or the chosen file has put. A cursor that nobody put (the focus came by Tab or by the key for the next panel with no file chosen, or the list lost its chosen file while another tab showed) is drawn on the first entry and can go to another entry when its file leaves; a key then writes the file that is drawn as the cursor. Where staging is unavailable today, the key says the same reason.
13. **Discard by key.** The discard command opens the question that exists today for the file, the marked files, the change or the chosen lines. It never discards without it.
14. **Commit by one command.** With the focus outside the message it goes to the message, selecting the uncommitted changes when needed. In the message it commits, as today. After a commit the focus goes to the file list when changes are left, otherwise to the graph on the new commit.
15. **Git actions and their results.** Fetch, pull, push, new branch, stash and unstash are the second keys of one series. A notice that an action leaves, also a refusal with its offered actions, is a panel of the walk of decision 16 while it is shown, so its actions are reachable by keys. The focus never jumps onto an offered action by itself.
16. **Moving between the panels.** One key goes to the next panel and one to the previous, in the order: a shown notice, tabs, sidebar, toolbar, main view, changed files, commit message. Direct keys for the sidebar, the main view, the changed files and the commit message. Each panel remembers its last entry while the tab is open. The tab bar and the toolbar are one Tab stop each, with the arrows, Home and End inside; the color row of a menu gets Left and Right.
17. **The diff takes the focus.** Its viewport is always reachable; PageUp, PageDown, Home, End and the arrows scroll when no line can be chosen.
18. **One modifier.** One function answers "is the main modifier held" for the system: Ctrl on Windows, Cmd on a Mac, and every key uses it. A letter is matched by its physical key, so the map works with any keyboard layout.
19. **The shortcuts screen.** A window from the app's own overlay, opened by the command "Keyboard shortcuts" in the command panel and by its keys. On top the main scenario as its steps with their current keys; below every entry of the key map by group, and a short fixed part for the keys inside lists, trees and text fields. A filter field. Built from the key map, so the user's own keys show.
20. **The default keys, a first draft.** "Mod" is Ctrl on Windows and Cmd on a Mac. Chosen by where the hands are: the right hand on the arrows and Enter, the left on Space, Escape and the modifiers; one key for stage and unstage; bigger steps by a modifier on the same arrows; push alone on its key.
    - Go to the uncommitted changes: Mod with the key left of 1.
    - Go in: Right or Enter. Go back: Left or Escape.
    - Next and previous change: Mod+Down, Mod+Up. Next and previous file: Alt+Down, Alt+Up.
    - Stage or unstage: Space. The whole file from the diff: Shift+Space. Discard: Delete.
    - Whole file or changes: F. Side by side or one column: V. Tree or flat list: T. Rendered or source: M. Single keys in the file list and the diff.
    - Commit: Mod+Enter. Draft a message: Mod+Shift+Enter, as today.
    - The git series: Mod+G, then F fetch, D pull, P push, B new branch, H stash, U unstash.
    - Panels: sidebar, main view, changed files, commit message by Alt+1 to Alt+4 on Windows and Cmd+1 to Cmd+4 on a Mac; F6 and Shift+F6 next and previous. The user's trial at gate B: a tool on the user's Windows takes Ctrl+1 to Ctrl+4 for the whole system, so the app never gets them; the user tried Alt+1 to Alt+4 by the key file and chose them. A Mac keeps Cmd, because Option with a digit types a sign there.
    - Stage all and unstage all: Mod+Shift+S, Mod+Shift+U.
    - The shortcuts screen: Mod+/ and F1.
    - Kept: command panel Mod+P, open Mod+O, close tab Mod+W, next and previous tab Ctrl+Tab and Ctrl+Shift+Tab, move a tab Ctrl+Shift+PageUp and PageDown, find commits Mod+F.
    The developer checks each against the window host and both browsers of the tests before building on it, and reports any that is taken with the nearest free key.
21. **Order of the work.** Group A, the foundation: commands, the key map with its handler and check, series, the key file, hints, the shortcuts screen. Group B, the main scenario around the file list: the uncommitted changes, in and back, panels, arrows that show the file, stage and discard keys, commit, results. Group C, the diff: focus, stepping, view switches, staging a part. QA reviews group A before B starts, because B and C build on its handler. QA and the code analyzer review the finished change.
22. **Tests and pictures.** Unit tests for the table's check, the lookup on both systems, the series, the key file's faults, each handler that moved, the panel order, the cursor after staging, and the stepping across files. Backend tests for reading the key file. Browser specs in Edge and WebKit: the main scenario by keys alone, a commit read file by file, each default key once, the texts in the three places, typing in the message, a key changed in the key file and read again. The full browser suite runs in QA's review of group A and in the final review. Screenshots in light and dark of the toolbar with badges, a menu with keys, the strip of the series and the shortcuts screen.

## Risks / Trade-offs

- [The window host or the system takes a key: F6, Mod+G, Mod with the key left of 1, Cmd+H on a Mac] → the developer tries each default first and reports; the key file lets the user move any key at once. A real Mac stays unverified.
- [Single letters F, V, T and M in the file list collide with finding an entry by typed letters, if a list does that today] → the developer checks first; if it does, the view switches get chords and the PM lists it at gate B.
- [Space in the file list changes its meaning from open to stage] → the arrows already show the file; the proposal names it as a change of habit, and the shortcuts screen shows it.
- [The handler of all keys moves at once, so a missed key is a regression anywhere] → group A moves the keys that exist with a unit test for each, and QA runs the full browser suite before B starts.
- [A faulty key file leaves the user without a key] → a faulty entry is ignored and named, the defaults stay for it, and the command panel always works.
- [The change is wide and may not fit one night] → the groups are ordered so that each is useful alone; an unfinished group is reported and waits for the user.

## Migration Plan

No stored data changes. The preference that hides the badges is new and optional. A key file exists only when the user makes one.

## Open Questions

None for the build. For the user at gate B: the choices of the PM in decisions 5 to 17 and 19, and the default keys after the user's trial.
