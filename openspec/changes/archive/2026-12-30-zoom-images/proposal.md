## Why

Screenshots that agents produce are often hard to read in the image preview: the preview fits the picture into the diff view, so a screenshot of a whole window becomes small, and its text cannot be read. The user asked on 2026-12-26 for a way to zoom in.

## What Changes

- An image preview in the diff view can be zoomed: in steps, to the picture's actual size, and back to the fit that it has today.
- A zoomed picture can be moved inside its frame by dragging, by the wheel and by the arrow keys.
- With Before and After side by side, both sides keep the same zoom and the same place, so that the same part of both pictures is in view.
- The zoom is operated by a small row of controls in the preview, by the wheel with Ctrl (Cmd on a Mac), by a double click, and by keys. The four zoom actions are commands with keys in the one key map of step 10a: the controls and the command panel show the keys, the shortcuts screen lists them, and the user's key file can change them.
- The preview opens fitted, as today. Nothing is remembered between files.
- Roadmap step 10c.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `code-diff-view`: a new requirement for zooming and moving inside a raster image preview. The existing requirement "Raster image previews" keeps its text: the preview still opens fitted.

## Impact

- `ui/src/app/layout/diff-view/` (the template, the styles, a small piece of state for the zoom), its unit tests, and a browser spec in `ui/e2e`; `ui/src/app/layout/overlays/actions.ts` (four commands) and `keymap.ts` (their default keys).
- No change in the backend: the app already has both pictures in full.
- `docs/architecture.md`: the preview's section and the keyboard's. `README.md`: the new keys in "Keyboard".
