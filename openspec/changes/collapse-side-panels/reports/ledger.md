Ledger format: 1

# Ledger: collapse-side-panels

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-29 09:41
- Stage: 2. Build, group 1
- Target: the developer's handoff of group 1, not there yet
- Waiting for the user: nothing
- Next: when the developer hands off, the final review by QA and the code analyzer; QA runs the full browser suite once, in Edge with two workers, and the changed views' specs in WebKit

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of 2026-12-29, after the release of 0.1.4
- Since (UTC): 2026-12-29 09:33
- Previous owner: Claude Code, PM session of 2026-12-26, continued in the night of 2026-12-27

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-26 | The user asked for a way to collapse or minimize the panels on the left and on the right, to make room for the content under review | Roadmap step 10b |
| 2026-12-27 | While the user is away for the night: explore steps 10a, 10b and 10c and write their plans; no build | This plan; it waits for the user at gate A and is not approved by the PM |
| 2026-12-29 | The user asked to remove the leftover planning worktree first and then to revise the plans of steps 10b and 10c | The branch moved onto `main` with step 10a; the plan revised; gate A still open |
| 2026-12-29 | Gate A: the user approved the plan with every recommended choice (design decisions 1, 3, 4 and 6), and the build of steps 10b and 10c at the same time | The build starts; the build runs in the main checkout on `change/collapse-side-panels` |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | developer | Claude Code / sonnet (role default) | none | Group 1: 1.1-1.3, 2.1-2.5, 3.1-3.4 | `3b080c9` | 2026-12-29 09:39 | 2026-12-29 09:41 | blocked: the saved flags need the backend, which the plan left out; no file changed | none | none |
| 2 | developer | Claude Code / sonnet (role default) | none | Group 1: 1.1-1.3, 2.1-2.5, 3.1-3.4, with the backend's preferences | BASE2 | 2026-12-29 09:41 | | running | implementation in the permitted paths; `screenshots/` | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

## History

### 2026-12-27 01:22 · Plan written

- The PM read the workspace's grid, the saved widths, the global key handling and the main specs `app-shell` and `mascot`. The requirement "Mascot home" says that the mascot is at home whenever a repository is open; the plan limits it to an open sidebar by a new requirement.
- The plan adds five requirements to `app-shell` and one to `mascot`. `openspec validate --strict` passes.
- A visible check does not apply by the profile's rule, as long as the window host is not touched.
- Four choices are the user's: gone with a thin edge or a rail of icons; the shortcuts; one state for all tabs or one for each; where the raccoon is while the sidebar is collapsed.

### 2026-12-29 09:33 · Plan revised after step 10a

- The PM took the change over from the planning session of 2026-12-27, whose temporary worktree was clean and is removed. The branch was moved onto `main` at `47f322d` (version 0.1.4); the one conflict was the roadmap's table, where `main` had the finished row of step 10a.
- Step 10a changed what the plan stood on: every key is an entry of one key map and runs a command, one handler reads the keys, buttons show key hints, the user's key file changes keys, and the panels have keys of their own. The plan named the old key handling in the tab bar.
- Revised: the three collapse actions are commands with default keys in the key map (decision 3, still the user's choice); the buttons show their keys; the panel keys of a collapsed panel open it, the next and previous panel keys skip it, and a focus that the app itself would put into a collapsed panel goes to the main view (decision 8); the impact paths; a task for the README's key list; the brief's base commit. `app-shell` gets three scenarios more: the user's own key, the key of a collapsed panel, and the next panel.
- `openspec validate --strict` passes. The four choices for the user are unchanged.

### 2026-12-29 09:39 · Gate A passed, build assigned

- The user approved the plan with the recommended choices. The build runs in the main checkout on `change/collapse-side-panels`.
- Step 10c is built at the same time in its own worktree. Both changes add entries to `actions.ts`, `keymap.ts` and "The keyboard" of `docs/architecture.md`: the change that merges second is moved onto the result, and its affected checks run again.
- One developer run for the whole change, as the brief's one group says. Reviews come at the end, by the profile's setting.

### 2026-12-29 09:41 · The plan left out the backend's preferences

- Run 1 stopped before any edit: the backend holds the saved preferences as fixed fields, so two new values from the interface alone would be lost at a restart. The PM checked it in `LocalServer.cs` and `Preferences.cs`.
- The plan now names the three backend paths for the two flags, in the proposal, design decision 4, task 1.1 and the brief. No behavior changes, so the user's approval stands. The developer also runs the preferences tests of the .NET suite.
- Run 2 continues the same developer with the wider paths.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none
- Acceptance: not started
- Findings: none
- Gaps not verified: everything
- Commit: plan only, not pushed, and its CI run: not run
- OpenSpec tasks: none done
