Ledger format: 1

# Ledger: reliable-browser-tests

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-22T21:10Z
- Stage: 2 Build; Build 3 (browser specs) is running
- Target: base `62906c7`; nothing built yet
- Waiting for the user: BUILD-001 (Edge raises the priority of some of its processes)
- Next: check Build 3, then group 3 (task 3.1)

## Current orchestrator

- Client / version: Claude Code
- Session identity: Claude Code main session of 2026-12-22 (PM)
- Since (UTC): 2026-12-22T20:15Z
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-22T20:15Z | Approved the draft plan for step 8d with quiet mode ("Start the plan"): quiet mode uses at most half of the processor; the PM may push `change/reliable-browser-tests` as often as the GitHub runs need, without asking each time; merge still waits for gate B | Planning of the OpenSpec change |
| 2026-12-22T20:18Z | Gate A: approved the plan (`/opsx:apply`), including pushes of `change/reliable-browser-tests` when a GitHub run needs one | Build may start; merge waits for gate B |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| BUILD-001 | Build 1 handoff | 1.1 / Quiet runs | warning | yes: the requirement names every process; Edge sets its page processes to normal and its graphics process above normal. All stay within half of the processors | awaiting-user-decision | PM | pending |
| BUILD-002 | Build 2 handoff | 2.6 / Sidebar sections | warning | yes: a browser refuses a `keepalive` request above 64 KiB, so a sidebar with thousands of collapsed folders, which is saved today, would no longer be saved | assigned | Build 3 | pending |
| BUILD-003 | Build 2 handoff | 1.1 / The command behaves as without the script | warning | yes, if confirmed: `quiet.ps1` failed once on an absolute `.ps1` path ("'C' is not a program"). The PM tried eight forms of call and saw no failure | assigned | Build 3 | pending |
| Build 1 | Developer | Claude Code / role default | none | Tasks 1.1-1.2 | `62906c7`, `head=3235b92 files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc` | 2026-12-22T20:18Z | 2026-12-22T20:40Z | handed off | inline handoff; target `head=7fb356f files=2 diff=38ad6c4e60df untracked=1/00cd4c610014` (PM re-ran it, matches) | none |
| Build 2 | Developer | Claude Code / role default | none | Tasks 2.5-2.7 | the commit "Quiet mode for local builds and tests" | 2026-12-22T20:40Z | 2026-12-22T21:10Z | handed off | inline handoff; target `head=9ea776a files=8 diff=6054b277bb79 untracked=0/e3b0c44298fc` (PM re-ran it, matches) | none |
| Build 3 | Developer | Claude Code / role default | none | Tasks 2.1-2.4, BUILD-002, BUILD-003 | the commit "Keep a collapse made right before a reload" | 2026-12-22T21:10Z | | running | inline handoff | none |

## Findings

Open 3 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

No review has run yet.

## History

### 2026-12-22T20:15Z · Planned

- The change has its own worktree, `D:\Code\ZeusApps.Git-reliable-browser-tests`, because the user's development shortcut starts the build of the main checkout.
- QA-042 (step 8b): by reading, every read of `GitClient` sets `GIT_OPTIONAL_LOCKS=0`, `status` included. Task 2.7 shows it with a test.

### 2026-12-22T20:40Z · Quiet mode built

- Build 1: `scripts/quiet.ps1` and its documentation. Developer, on Windows: every scenario with short commands, restore, `npm ci`, Release build, 1003 .NET tests (4 min 58 s through the script), format. Not run: the macOS branch, a real Ctrl+C.
- PM check on Windows: priority BelowNormal, 12 of 24 processors, two workers, exit code 7 passed on, `-Full` at normal priority on all processors, a second run waited and named the first, the session was unchanged after it.
- BUILD-001: PM recommendation is to accept it, because half of the processors stay free whatever Edge does. Task 1.1 stays open until the user decides.
- Group 2 is split into two assignments: 2.5-2.7 first, so that the browser specs are then judged on the final app.

### 2026-12-22T20:45Z · Validate on `main` (step 8e)

- Validate 51155149601 on `62906c7`: passed on Windows and macOS (each 1003 .NET tests, 924 interface tests, 579 browser tests with none flaky). The roadmap note of step 8e said that no check had run on macOS; corrected here. This run counts nothing for task 4.2, because it has the retry and older code.

### 2026-12-22T21:10Z · App fixes built

- Build 2, on Windows: Release build, 1003 .NET tests, 927 interface tests, `sidebar.spec.ts` in Edge and WebKit (15 passed, 4 picture specs skipped each), format. Each new test failed without the fix. Not run: the full browser suite, a real window close, macOS.
- Task 2.7: no new test. `ReadOnlyReadingTests` already covers it; against a scratch build with optional locks on, both of its tests failed, and with the product code both pass. QA-042 of step 8b is answered: no fault.
- Task 2.5: not reproduced. Two runs of the class under load (314 s), 17 of 17 each. By reading, no real file watcher and no race of the clock; a failed git check or the unasserted activate request is not ruled out. No change. Without a cause it stays an observation.
- PM decision: the order of two saves when the page goes away, and a save first sent during the close, are known limitations in `design.md` (profile, "Scope of robustness": a rare path gets a limitation, not code).

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

Not complete: building.
