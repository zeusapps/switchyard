# Proposal

## Why

Screenshots come in series, and most of the user's are in the folders of OpenSpec changes. There the app offers no next file, every picture opens fitted again, and a tall one is small although the view has room. In the OpenSpec view the change of the current branch is not marked, and some names do not match (reported on 2026-12-31). Roadmap step 10i, [docs/roadmaps/v1.md](../../../docs/roadmaps/v1.md).

## What Changes

- The next and the previous file work for a file opened from the OpenSpec view: they go through the files of its folder.
- The zoom stays when the user goes from picture to picture; each picture starts at its top. This replaces the rule of step 10c that every picture opens fitted.
- The fit uses the whole height of the view instead of at most 420 pixels, and there is a fit to the width.
- The change of the worktree is marked as the current one, and is also found by a ticket that its name shares with the branch or the folder.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `code-diff-view`: the zoom between pictures, the room of the fit, the fit to the width.
- `openspec-changes`: stepping through the files of a folder, the mark of the current change, one more rule that finds it.

## Non-goals

- All screenshots of a change on one sheet.
- Choosing the current change by hand.
- Steps 10j (comparison with the uncommitted changes) and 10k (actions for the uncommitted changes).

## Impact

- `ui/src/app/layout/diff-view/` (`raster-view`, `zoom.ts`, `diff-view`), `ui/src/app/layout/openspec-list/`, `ui/src/app/layout/overlays/` (one command and its key), `src/ZeusApps.Git.Core/Repositories/OpenSpecRules.cs`, their tests and browser specs, `docs/architecture.md`, `README.md`.
