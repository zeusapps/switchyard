Ledger format: 1

# Ledger: group-worktree-tabs

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-23T12:03Z
- Stage: 2. Build of group 2 (Build 2 running)
- Target: base `be0992e`; group 1 is in the commit "Worktree tabs are grouped by the server"; group 2 in work
- Waiting for the user: nothing
- Next: check the handoff of Build 2, commit it, then group 3 (sidebar and checkout)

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
| Build 2 | Developer | Claude Code / role default | none | Tasks 2.1-2.5 | the commit "Worktree tabs are grouped by the server" | 2026-12-23T12:03Z | | running | inline handoff | none |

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

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

Not complete: building.
