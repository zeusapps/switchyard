## Why

Each tab of a repository reads the whole history and keeps its own copy in memory, although the worktrees of one repository share the same commits, branches, tags and stashes. On git/git, three worktree tabs used about 2.7 GB in the backend, and a commit took about 3.1 s to show in all three (measured 2026-12-10). The user works with many worktrees that agents create, so the cost grows with every open tab. At the start, each linked worktree's tab also lists the worktrees on its own, about 1.2 s with 15 tabs.

## What Changes

- The tabs of one repository share one history in memory: the rows, the graph layout and the lookup by hash exist once, as long as the tabs would read the same commits.
- After a change, the history is read once for the repository and every tab of it shows the result. Today each tab reads it again.
- A tab whose own state adds commits that the others do not have (a detached HEAD on a commit that no branch, tag or stash reaches) keeps its own history, as today.
- What belongs to one worktree stays with its tab: the checked-out branch or commit, the uncommitted changes, the selection and the scroll position.
- At the start, the tabs of one repository share one reading of the worktree list.
- The memory and the times are measured before and after on a large generated repository and recorded.
- Nothing changes in what the user sees but speed and memory. Roadmap step 9d.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `worktree-tabs`: a new requirement that the tabs of one repository show the same history, read once, and that a tab with commits of its own still shows them.

## Impact

- `src/ZeusApps.Git.Core/Repositories/` (`OpenRepository`, `RepositorySnapshot`, the history read) and `src/ZeusApps.Git.Server/Repositories/` (`RepositoryTab`, `RepositoryManager`), with their tests in `tests/`.
- The interface only if a test needs it; the messages to the interface keep their shape.
- `docs/architecture.md` for the shared history, `docs/development.md` or the roadmap for the measurement.
- Windows and macOS: the code is outside the window host and the platform adapters, so it runs on both.
