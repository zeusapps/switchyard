## Why

When the user reviews a diff, the sidebar on the left and the details panel on the right take up to half of the window, and neither can be made narrower than its minimum. A Mac user of the app asked for a way to collapse the sidebar, which is mostly empty when its sections are closed; the user wants the same for the right panel (2026-12-26).

## What Changes

- The sidebar and the details panel can each be collapsed and opened again: by a button, by a command of the command panel with a shortcut, and by dragging the panel's border past its smallest width.
- One more command collapses both panels at once and brings back what was open before, for reading a diff.
- A collapsed panel leaves a thin edge to open it again. The main view takes the room.
- The state is remembered between runs, one state for all tabs.
- A command that puts the focus into a collapsed panel opens it first.
- The raccoon lives in the sidebar and goes away with it.
- Roadmap step 10b.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `app-shell`: new requirements for collapsing the two side panels.
- `mascot`: "Mascot home" says that the mascot is at home while the sidebar is open; a new requirement for the mascot while the sidebar is collapsed.

## Impact

- `ui/src/app/layout/workspace/` (the grid and its sizes), `ui/src/app/shared/resize-handle/`, `ui/src/app/state/with-preferences.ts` (two saved flags), `ui/src/app/layout/overlays/actions.ts` (three commands), the document-level key handler in `ui/src/app/layout/tab-bar/tab-bar.ts`, the mascot's place, their tests and a browser spec.
- The saved preferences get two new values; an older file without them means both panels open.
- `docs/architecture.md`: the layout's section.
