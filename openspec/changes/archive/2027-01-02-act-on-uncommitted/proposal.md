# Proposal

## Why

The actions for all uncommitted changes stand only in the group headers of the file list, where the user did not find them, and nothing in the app can ignore a file (reported on 2026-12-31). Roadmap step 10k, [docs/roadmaps/v1.md](../../../../docs/roadmaps/v1.md).

## What Changes

- The row of the uncommitted changes in the graph gets a menu: stage all, unstage all, stash, ignore the untracked files, discard all.
- Untracked files get "Ignore" in their menu: the file, its folder, or every file with its ending. The app adds a line to `.gitignore` at the top of the checkout.
- In every dialog, a click on the text leaves Enter with its button, and a button has no free room for a key hint that it does not show (from the user's trial).

## Capabilities

### New Capabilities

- `ignoring-files`: adding untracked files to `.gitignore`.

### Modified Capabilities

- `context-menus`: a menu for the row of the uncommitted changes.
- `keyboard-operation`: the key hints of dialogs: the width of the buttons, and a click on the text.

## Non-goals

- Ignoring a file that git already tracks, showing ignored files, and taking a line out of `.gitignore`.
- `.git/info/exclude` and the global ignore file.
- A key for "Discard all".

## Impact

- `src/ZeusApps.Git.Core/Repositories/` (a writer for `.gitignore`), `src/ZeusApps.Git.Server/Repositories/`, `ui/src/app/layout/overlays/`, `ui/src/app/layout/graph/`, their tests and browser specs, `docs/architecture.md`.
