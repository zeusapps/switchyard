Ledger format: 1

# Ledger: group-worktree-tabs

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-23T12:53Z
- Stage: 3. Review of the finished change (qa-001 and analysis-001 running)
- Target: base `be0992e`; the commit "The sidebar marks worktrees and checkout offers the one that holds a branch"
- Waiting for the user: nothing
- Next: triage both reports; then fix round 1, or the trial package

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
| Build 3 | Developer | Claude Code / role default | none | Tasks 3.1, 3.2, 4.1 | the commit "The tab bar shows worktrees in groups" | 2026-12-23T12:35Z | 2026-12-23T12:53Z | handed off | inline handoff; target `head=cf2d4ae files=60 diff=241d3c398249 untracked=3/1547c38efd88` (PM re-ran it, matches) | none |
| qa-001 | QA | Claude Code / role default | none | Final review of the whole change, task 4.2; full suites | the commit "The sidebar marks worktrees and checkout offers the one that holds a branch" | 2026-12-23T12:53Z | | running | `reports/qa-001.md`, `reports/evidence/qa-001/`, `screenshots/qa-001-*` | QA-001 to QA-030 |
| analysis-001 | Code analyzer | Claude Code / role default | none | Final review of the whole change | the commit "The sidebar marks worktrees and checkout offers the one that holds a branch" | 2026-12-23T12:53Z | | running | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-030 |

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

### 2026-12-23T12:53Z · Sidebar and checkout built

- Build 3, on Windows: Release build, 947 interface tests, format; `sidebar`, `branches`, `branch-trial-fixes`, `drag-and-drop` and `repository-tabs` 97 passed and 14 picture specs skipped, in Edge and in WebKit; the 4 new picture specs passed in Edge. Not run: .NET tests (no change in `src/`), the full browser suite, macOS.
- The PM read the code and looked at the pictures of the question in dark and of the sidebar mark in light.
- Known limitation: a tab that closes leaves its last number on the sidebar row until the next read.
- No visible check applies: the window host, the program's start and the packaging did not change. The user's trial covers the real window.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

Not complete: building.
