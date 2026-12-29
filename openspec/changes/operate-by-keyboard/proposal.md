## Why

The user asked on 2026-12-19 to operate the whole app by keyboard, and said on 2026-12-27 that this is a main way to use the app, not an addition: checking commits, reviewing changes, staging and unstaging, committing and pushing by series of key strokes that are easy to remember. Today the app has eight global shortcuts, staging by keyboard goes through a context menu, and no key moves from one panel to the next but Tab through every control. A shortcut's text and its key are written in separate places, so only five commands show a shortcut and buttons show none.

The user does not yet know which keys are right and will find out by using them. So the foundation comes first: every action is a command, one key map binds keys to commands, and the user changes the map in a file without a new build. The keys of this change are a first draft for that trial.

## What Changes

- Every action that a key can run is a command: also go in, go back, next change, stage or unstage, whole file, and the moves to a panel.
- One key map: which key runs which command and where. It holds single keys, chords and series of two strokes. The key handling of the views moves into one handler that reads it.
- The user's own key file in the data folder overrides the defaults; a command reads it again; a faulty entry is reported and ignored.
- Key hints: every button with a key shows it as a small dim badge, always visible, with a setting to hide them. Menus and the command panel show the key beside each entry.
- A shortcuts screen, reached from the command panel and by a key, with the main scenario on top and every shortcut below.
- The main scenario works by keys alone: go to the uncommitted changes, walk the files with the diff following the cursor, step change by change across files, switch between whole file and changes and between side by side and one column without losing the place, stage a file or a part and land on the next file, commit, push.
- Go in and go back with the same keys everywhere: commit, its files, the diff.
- Git actions (fetch, pull, push, new branch, stash, unstash) as a series of two strokes with a strip that shows the choices.
- Moving between the panels by keys, and arrows inside the tab bar and the toolbar.
- One rule for the modifier: Ctrl on Windows, Cmd on a Mac, everywhere.
- **BREAKING** for habits only: Space in the changed files list stages instead of opening the file, and keys that accepted the other system's modifier no longer do.
- No window for editing keys in this step. Roadmap step 10a.

## Capabilities

### New Capabilities

- `keyboard-operation`: commands and the key map, the user's key file, key hints, the shortcuts screen, key series, and the main scenario by keys.

### Modified Capabilities

- `changed-files`: "Choosing a file": moving with the arrows shows the file's diff at once.

## Impact

- `ui/src/app/`: a key map beside `layout/overlays/actions.ts`; the document-level key handling of `layout/tab-bar/tab-bar.ts` and the handlers in the graph, the diff, the file list, the commit box and the context menus; the command panel, the menus and the toolbar for texts and badges; `layout/file-list/`, `layout/diff-view/`, `layout/details-panel/`, `layout/sidebar/`, `layout/graph/` for focus and keys; `shared/platform.ts`.
- `src/ZeusApps.Git.Core` and `src/ZeusApps.Git.Server`: reading the user's key file from the data folder, and the preference that hides the badges, with tests in `tests/`.
- `docs/architecture.md`: a section for commands, the key map and the key file. The list of shortcuts for a reader of the repository, by the PM.
- The macOS menu bar of the window host is not touched in this step.
- Step 10b (collapse the side panels) adds three shortcuts of its own to the key map.
