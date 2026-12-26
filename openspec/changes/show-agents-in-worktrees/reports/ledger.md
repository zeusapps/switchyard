Ledger format: 1

# Ledger: show-agents-in-worktrees

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-26 18:25
- Stage: 3. Review of the finished change (QA 1 and Analysis 1 running)
- Target: baseline `31e5b52`, identity `files=42 diff=e3c7a76abea3 untracked=17/4b87480bd506`
- Waiting for the user: whether the PM reruns once the macOS job of Validate run 51983550059 on `main` (the close of step 9e), which no hosted runner took. This change does not wait for it
- Next: triage QA 1 and Analysis 1. A fix round also gets the smoke test: it must name a missing Bell Tower program, so that a run with the real window cannot run the user's `bell-tower list`

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of 2026-12-26
- Since (UTC): 2026-12-26 17:56
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-26 | The user asked to start step 9b after the explore of Bell Tower's list | This change is planned |
| 2026-12-26 17:56 | Nothing that interrupts the user: no sound, no notification. Only a visual mark of an agent that works | The plan has no question before any action; the badge and one line in two existing questions remain |
| 2026-12-26 18:03 | Gate A: plan approved as written, with the one line in the two existing questions. Bell Tower on a Mac is possible at some point and not planned now | Groups 1 and 2 may start |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code / claude-sonnet-5-6 | none | Groups 1 and 2: tasks 1.1-1.5, 2.1-2.4, 3.1 | `31e5b52` | 2026-12-26 18:03 | 2026-12-26 18:25 | handed off | handoff in History | none |
| QA 1 | qa | Claude Code / claude-sonnet-5-6 | none | The finished change: all tasks and scenarios; the full .NET suite, the full browser suite, WebKit | `31e5b52` + identity | 2026-12-26 18:25 | | running | `qa-001.md` | QA-001-020 |
| Analysis 1 | code-analyzer | Claude Code / claude-opus-5-6, effort high | none | The finished change | `31e5b52` + identity | 2026-12-26 18:25 | | running | `analysis-001.md` | ANALYSIS-001-020 |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

No review has run yet.

## History

### 2026-12-26 17:56 · Plan written

- The PM read Bell Tower's repository, read-only: `bell-tower list` gives the live sessions as JSON, so no change in Bell Tower comes first. The roadmap note is corrected.
- The PM wrote the proposal, the spec of `agent-sessions`, the design, the tasks and the brief on `change/show-agents-in-worktrees`, from `31e5b52`.
- No visible check applies: the change touches neither the window host, the startup nor the packaging.

### 2026-12-26 18:00 · The search for Bell Tower's program

- The user said that `bell-tower` is not on `PATH`. The PM saw, read-only, that its launcher stands in the usual program folder under the local application data and that its tray runs. Design decision 2 now names three places for the search, and task 1.3 tests them.

### 2026-12-26 18:03 · Gate A and Build 1 assigned

- The user approved the plan. `openspec validate --strict` passes.
- Build 1: one developer run for groups 1 and 2, one after the other, in the main checkout.

### 2026-12-26 18:25 · Build 1 handed off, reviews assigned

- Tasks 1.1-1.5, 2.1-2.4 and 3.1 are implemented: a reader in `src/ZeusApps.Git.Core/Agents`, an endpoint, the badge on the worktree row and the tab, the line in two questions. 42 changed files and 17 new ones. Eight screenshots.
- From Bell Tower's source: the launcher stands at the top of `Programs\ZeusApps.BellTower` under the local application data; the fields are `key`, `checkout`, `activity`, `reason` and three names in `identity`, in camel case; `reason` is `Done`, `Question`, `Permission` or `Error`.
- One read with the stand-in takes about 100 ms; the pace is 30 s. The real Bell Tower was not run, so its time is not measured.
- The two looks: a filled disc with a bolt for an agent that works, an outlined square with a terminal prompt for an open session.
- Added beyond the design: the variable `SWITCHYARD_BELL_TOWER` names the program and replaces the search. Every backend of the browser tests sets it. The code analyzer judges it.
- The smoke test does not set that variable, so a run of it with the real window could run the user's `bell-tower list`. The script is outside the developer's paths. The PM adds it to the fix round. No visible check runs for this change before that.
- A tab grows by the badge's width when the badge appears. A session without a name shows as "Session". The cleanup window has no agent line, as the spec names only two questions.
- The developer's checks on Windows: 57 .NET tests of five classes, 1025 interface unit tests, 134 browser tests in Edge (24 picture tests skipped) and 2 picture tests, the format check. All passed.
- The PM ran the identity command: it gives the developer's summary line.
- A separate matter of step 9e: Validate run 51983550059 on `main` (commit `1f50479`, records only on top of the merge) failed, because no hosted runner took its macOS job; the Windows job passed. The user is asked whether to rerun it once.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none
- Acceptance: not started
- Findings: none
- Gaps not verified: everything
- Commit: not yet committed and its CI run: not run
- OpenSpec tasks: none done