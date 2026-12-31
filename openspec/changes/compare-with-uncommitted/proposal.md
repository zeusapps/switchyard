# Proposal

## Why

The user can compare two commits, but cannot see everything that changed since a commit when part of the work is not committed yet, which is the usual state while an agent works (reported on 2026-12-31). Roadmap step 10j, [docs/roadmaps/v1.md](../../../docs/roadmaps/v1.md).

## What Changes

- The row of the uncommitted changes can be one side of a comparison. The other side is a commit, a branch, a tag or a stash.
- The comparison shows the files as they are on the disk now, untracked files included, and follows them.
- "Since the split" works with it: everything that the branch did, uncommitted work included.
- The menus of commits and references offer the comparison.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `commit-comparison`: the uncommitted changes as a side.
- `context-menus`: one more entry.

## Non-goals

- Staging or discarding from the comparison.
- Comparing with the index alone, or with the files of another worktree.
- Step 10k (actions for the uncommitted changes).

## Impact

- `src/ZeusApps.Git.Core/Repositories/` (`ChangeTarget`, `ChangePlan`, `ChangeReader`, `FileDiffReader`), `src/ZeusApps.Git.Server/Repositories/ChangeEndpoints.cs`, `ui/src/app/state/` (`with-graph.ts`, `app.store.ts`), the graph, the details panel, the menus, their tests and browser specs, `docs/architecture.md`.
