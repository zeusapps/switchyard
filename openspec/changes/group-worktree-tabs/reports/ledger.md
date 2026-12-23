Ledger format: 1

# Ledger: group-worktree-tabs

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-23T12:35Z
- Stage: 2. Build of group 3 (Build 3 running)
- Target: base `be0992e`; group 1 is in the commit "Worktree tabs are grouped by the server"; group 2 is in the commit "The tab bar shows worktrees in groups"; group 3 in work
- Waiting for the user: nothing
- Next: check the handoff of Build 3, commit it, then the final reviews (QA and code analysis)

## Current orchestrator

- Client / version: Claude Code
- Session identity: Claude Code main session of 2026-12-23 (PM)
- Since (UTC): 2026-12-23T11:30Z
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-23T11:30Z | Agreed to the split of step 9 and its order, and to writing it into the roadmap | Planning of this change |
| 2026-12-23T11:32Z | Gate A: approved the plan with the four choices listed under "Planned" in the History | Build may start; push and merge wait for gate B |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code / role default | none | Tasks 1.1-1.5 | the commit "Step 9: gate A approved" | 2026-12-23T11:32Z | 2026-12-23T12:03Z | handed off | inline handoff; target `head=93b8a83 files=16 diff=295ad1f64f89 untracked=3/f78cbf99b569` (PM re-ran it, matches) | none |
| Build 2 | Developer | Claude Code / role default | none | Tasks 2.1-2.5 | the commit "Worktree tabs are grouped by the server" | 2026-12-23T12:03Z | 2026-12-23T12:35Z | handed off | inline handoff; target `head=52e6007 files=50 diff=057b5003d4c9 untracked=8/6207c3821abb` (PM re-ran it, matches) | none |
| Build 3 | Developer | Claude Code / role default | none | Tasks 3.1, 3.2, 4.1 | the commit "The tab bar shows worktrees in groups" | 2026-12-23T12:35Z | | running | inline handoff | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

No review has run yet.

## History

### 2026-12-23T11:30Z · Planned

- The change has its own worktree in the user's folder pattern, `D:\Code\ZeusApps.Git-worktrees\group-worktree-tabs`.
- For the user at gate A: only open tabs stand in a group; Main always comes first; a lone worktree is shown in a group too; a removed worktree's tab stays until the user closes it.

### 2026-12-23T12:03Z · Server part built

- Build 1, on Windows: Release build without warnings, 1028 .NET tests, format. Not run: interface and browser tests (no change in `ui/`), macOS.
- Accepted deviations: a `.git` file that names a missing git folder also counts as removed; the removed check also runs before every tab endpoint, so that a write cannot reach a repository around a leftover folder; the tab list is saved at the end of a restore. One new request, `open-main`, opens the main worktree and closes the removed tab.
- Known limitations: a leftover folder that this version has not remembered yet, or that the user opens by hand, can open the repository around it, as before; a linked worktree of a submodule or of a separate git folder gets no Open main worktree. The limit of four reads at a time has no test; the PM read it in the code.
- A stuck shell of Build 1, which would have started a build, was stopped by the PM. The identity was the same after it.

### 2026-12-23T12:35Z · Tab bar built

- Build 2, on Windows: Release build, 939 interface tests, format; `repository-tabs`, `overlays`, `repository-refresh` and `mascot` 97 passed in Edge, 93 passed and 4 skipped in WebKit; `sidebar` and `drag-and-drop` 28 passed and 4 skipped in each. Not run: .NET tests (no change in `src/`), the full browser suite, a real window, macOS, a look in a VS Code theme.
- The PM looked at the pictures of a group in light and dark and of the removed message in light.
- For QA to judge: a pushed tab list now starts a read only when the active tab or its state changed (`app.store.ts`). Check that nothing stays empty or old after a lost connection and after a failed first read.
- For the user at gate B: tabs keep their width and the bar scrolls, where they shrank before; the mark is a dot in the warning color; Main cannot be dragged; questions say "ABC-101 of Project".

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

Not complete: building.
