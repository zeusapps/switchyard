## Why

The user asked on 2026-12-19 to operate the whole app by keyboard: a key map, shortcuts shown in menus and in the command panel, and moving between the panels by keys. Today the app has eight global shortcuts and no way to move from one panel to the next but Tab through every control. The shortcut's text and its key are written in separate places, so only five commands show a shortcut, and menus show none. Some keys accept Ctrl and Cmd on any system and others only the system's own. In the changed files list, reading a commit file by file takes two actions for each file; the user asked on 2026-12-26 that Up and Down show the file at once.

## What Changes

- One key map: every shortcut of the app stands in one table, and the key, its text in the command panel, in menus and in the hints of buttons all come from it.
- Shortcuts for the actions that the user does all day: fetch, pull, push, stage all, unstage all, commit, the commit message, a new branch, stash and pop, the next and the previous file, and the views of the diff.
- Moving between the panels by keys: one key to go to the next panel and one to go back, and a direct key for each panel.
- Arrow keys inside the tab bar and the toolbar, as inside the lists.
- In the changed files list, Up and Down show the file at once; the focus stays in the list.
- The diff can always take the focus, and Escape from it goes back to where the user came from.
- A window that lists every shortcut, opened by a command and a key.
- One rule for the modifier: Ctrl on Windows, Cmd on a Mac, everywhere.
- **BREAKING** for habits only: keys that accepted the other system's modifier no longer do.
- The shortcuts are not editable in the app in this step. Roadmap step 10a.

## Capabilities

### New Capabilities

- `keyboard-operation`: the key map, where shortcuts are shown, moving between the panels, and the window of shortcuts.

### Modified Capabilities

- `changed-files`: "Choosing a file": moving with the arrows shows the file's diff at once.

## Impact

- `ui/src/app/`: a new key map beside `layout/overlays/actions.ts`; the document-level key handling of `layout/tab-bar/tab-bar.ts`; the command panel, the menus and the toolbar for the texts; `layout/file-list/`, `layout/diff-view/`, `layout/details-panel/`, `layout/sidebar/`, `layout/graph/` for focus and keys; `shared/platform.ts`.
- The macOS menu bar of the window host, if its entries show shortcuts: `src/ZeusApps.Git.Desktop/`. If it is touched, the window check and the smoke test apply.
- `docs/architecture.md`: a section for the key map; the user-facing list of shortcuts in `README.md` or `docs/`, by the PM.
- Step 10b (collapse the side panels) adds three shortcuts of its own; whichever of the two steps comes second puts them into the key map.
