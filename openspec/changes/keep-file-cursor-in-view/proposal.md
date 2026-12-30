## Why

In version 0.1.4 the user moves through the unstaged files by keys, and the cursor sometimes goes under the bottom edge of the list. At the end of the list the scrollbar does not reach its end, so the cursor stays out of view. The keyboard is a main way to use the app since step 10a, so a cursor that cannot be seen stops the review. The user reported it on 2026-12-30.

The likely cause was found by reading the code and is not reproduced yet. The file list measures its height at the start and when the window resizes. In the working tree it gives way to the commit message box when that box grows, so it gets shorter without a window resize. Its check of what is in view then uses the old height.

## What Changes

- The changed files list measures its height again whenever its own size changes.
- After a move by keys, the row of the cursor is fully inside the list, below the pinned group header. At the last row the list is scrolled to its end.
- When the list gets shorter while the keyboard is on it, the row of the cursor stays in view when it was in view before. A list that the user scrolled away from the cursor stays where it is.
- A key at the first or the last row that cannot move the cursor still brings its row into view.
- When the list gets taller, its rows fill it at once.
- Nothing looks different. No command, key or setting is added.
- Roadmap step 10e in [the roadmap](../../../docs/roadmaps/v1.md).

## Non-goals

- Horizontal scrolling of the list, and long paths in it.
- The diff view, the graph, the sidebar and the command panel. The graph already measures again when its size changes.
- A change of how the commit message box and the list share the height of the panel.
- Step 10f `browse-openspec-changes`, which adds a mode to the same list, and the later steps 9g `show-sibling-worktrees`, 11 `resolve-conflicts`, 12 `comment-on-changes` and 13 `package-and-update`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `changed-files`: two new requirements. The row of the keyboard cursor stays in view after a move by keys, also after the list's height changed without a window resize. And the list follows a change of its size: a cursor row that was in view stays in view, and a taller list is filled with rows. The existing requirements keep their text.

## Impact

- `ui/src/app/layout/file-list/file-list.ts`, and a browser spec in `ui/e2e`.
- No change in the backend, in the styles or in the key map.
- No new screenshots: no view changes its look.
