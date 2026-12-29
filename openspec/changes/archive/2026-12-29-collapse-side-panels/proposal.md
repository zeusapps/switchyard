## Why

When the user reviews a diff, the sidebar on the left and the details panel on the right take up to half of the window, and neither can be made narrower than its minimum. A Mac user of the app asked for a way to collapse the sidebar, which is mostly empty when its sections are closed; the user wants the same for the right panel (2026-12-26).

## What Changes

- The sidebar and the details panel can each be collapsed and opened again: by a button, by a command with a key of its own, and by dragging the panel's border past its smallest width. The commands and their keys follow step 10a: they are in the one key map, the buttons and the command panel show the keys, the shortcuts screen lists them, and the user's key file can change them.
- One more command collapses both panels at once and brings back what was open before, for reading a diff.
- A collapsed panel leaves a thin edge to open it again. The main view takes the room.
- The state is remembered between runs, one state for all tabs.
- A command or a panel key that puts the focus into a collapsed panel opens it first. The keys for the next and the previous panel skip a collapsed panel.
- The raccoon lives in the sidebar and goes away with it.
- Roadmap step 10b.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `app-shell`: new requirements for collapsing the two side panels.
- `mascot`: a new requirement for the mascot while the sidebar is collapsed; it limits "Mascot home" to an open sidebar.

## Impact

- `ui/src/app/layout/workspace/` (the grid and its sizes), `ui/src/app/shared/resize-handle/`, `ui/src/app/state/with-preferences.ts` (two saved flags), `ui/src/app/layout/overlays/actions.ts` (three commands) and `keymap.ts` (their default keys), `ui/src/app/layout/keyboard/panels.ts` (a collapsed panel), the mascot's place, their tests and a browser spec.
- The saved preferences get two new values; an older file without them means both panels open. The backend owns the saved preferences as fixed fields, so the two values are added there too: `src/ZeusApps.Git.Core/Preferences.cs`, the two preference records in `src/ZeusApps.Git.Server/LocalServer.cs`, and `tests/ZeusApps.Git.Tests/PreferencesTests.cs`.
- `docs/architecture.md`: the layout's section and the keyboard's. `README.md`: the new keys in "Keyboard".
