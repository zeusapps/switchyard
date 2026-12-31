# Proposal

## Why

The user works with the app by keys every day. The layout for the left hand exists only as a file in this repository, so it cannot be tried on a computer to which no file can be copied. Several keys and hints are also hard to find, or work only in one panel (reported on 2026-12-31). Roadmap step 10h, [docs/roadmaps/v1.md](../../../docs/roadmaps/v1.md).

## What Changes

- "Choose the key layout" in the command panel switches between the default layout and the one for the left hand. The choice is remembered, and the user's key file still applies over it.
- The shortcuts screen gets two controls: the key layout, and whether buttons show their keys.
- While Ctrl, Alt or Cmd is held, the key hints that use it light up.
- The buttons of dialogs show Escape and Enter where those keys press them.
- `T`, `O` and `L` switch the file list from anywhere in the window but a text field.
- A code diff gets the buttons for the previous and the next change with a counter, as rendered Markdown has them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `keyboard-operation`: key layouts, the controls of the shortcuts screen, hints that light up, hints in dialogs; the key file applies over the chosen layout.
- `changed-files`: the keys of the list's modes work in the whole window.
- `code-diff-view`: buttons for the previous and the next change.

## Non-goals

- Making the layout for the left hand the default. That is the user's open decision.
- An editor for single keys, or more than two layouts. The key file stays for that.
- Steps 10i (screenshots and the current OpenSpec change), 10j (comparison with the uncommitted changes) and 10k (actions for the uncommitted changes).

## Impact

- `ui/src/app/layout/overlays/` (`keymap.ts`, `actions.ts`, `shortcuts.ts`, the dialogs), `ui/src/app/layout/keyboard/`, `ui/src/app/layout/command-panel/`, `ui/src/app/layout/diff-view/`, `ui/src/app/state/with-preferences.ts`, `ui/src/app/core/api-client.ts`, their tests and browser specs.
- One saved preference more: `src/ZeusApps.Git.Core/Preferences.cs`, the preference records of `src/ZeusApps.Git.Server/LocalServer.cs`, `tests/ZeusApps.Git.Tests/PreferencesTests.cs`. An older file means the default layout.
- `docs/architecture.md`, "The keyboard"; `README.md`, "Keyboard".
