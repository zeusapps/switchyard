Ledger format: 1

# Ledger: reliable-browser-tests

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-23T09:46Z
- Stage: 6. Close; done, merged into `main` and archived
- Target: base `62906c7`; the commit "Quiet builds keep their nodes at low priority"
- Waiting for the user: nothing
- Next: nothing

## Current orchestrator

- Client / version: Claude Code
- Session identity: Claude Code main session of 2026-12-23 (PM)
- Since (UTC): 2026-12-23T08:37Z
- Previous owner: Claude Code main session of 2026-12-22 (PM)

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-22T20:15Z | Approved the draft plan for step 8d with quiet mode: quiet mode uses at most half of the processor; the PM may push `change/reliable-browser-tests` as often as the GitHub runs need, without asking each time; merge still waits for gate B | Planning of the OpenSpec change |
| 2026-12-22T20:18Z | Gate A: approved the plan (`/opsx:apply`), including pushes of `change/reliable-browser-tests` when a GitHub run needs one | Build may start; merge waits for gate B |
| 2026-12-22T22:09Z | Accepted that Edge may run some of its own processes at normal or higher priority during quiet browser tests, as long as they stay within half of the processor | BUILD-001 dismissed; the requirement "Quiet runs" says so |
| 2026-12-22T22:11Z | Full speed is allowed for the night of 2026-12-22 to 2026-12-23, until the morning | Runs may use `scripts/quiet.ps1 -Full`, still one heavy command at a time and at most 4 browser workers; quiet mode again from the morning |
| 2026-12-22T22:12Z | Continue overnight without the user; if the work is done during the night, shut down the PC | Only before 08:00 local time on 2026-12-23, with all work committed, the branch pushed, the morning summary written and no run active. A normal shutdown that does not force programs to close (`shutdown /s /t 0`; a delay above 0 would force them). Merge still waits for gate B |
| 2026-12-23T08:37Z | Gate B: the trial passed; merge step 8d into `main`, push and archive | The change closes |
| 2026-12-23T08:37Z | Merge the branch `change/crew-visible-checks` (agent instructions only) in the same push, although its macOS job never got a machine | Merged with this change |
| 2026-12-23T08:37Z | Paraphrase the quotes of the user in the records of steps 8a1 and 8b | Done in this change |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code / role default | none | Tasks 1.1-1.2 | `62906c7`, `head=3235b92 files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc` | 2026-12-22T20:18Z | 2026-12-22T20:40Z | handed off | inline handoff; target `head=7fb356f files=2 diff=38ad6c4e60df untracked=1/00cd4c610014` (PM re-ran it, matches) | none |
| Build 2 | Developer | Claude Code / role default | none | Tasks 2.5-2.7 | the commit "Quiet mode for local builds and tests" | 2026-12-22T20:40Z | 2026-12-22T21:10Z | handed off | inline handoff; target `head=9ea776a files=8 diff=6054b277bb79 untracked=0/e3b0c44298fc` (PM re-ran it, matches) | none |
| Build 3 | Developer | Claude Code / role default | none | Tasks 2.1-2.4, BUILD-002, BUILD-003 | the commit "Keep a collapse made right before a reload" | 2026-12-22T21:10Z | 2026-12-22T23:00Z | handed off | inline handoff; target `head=fafa304 files=37 diff=e366aeb2106d untracked=0/e3b0c44298fc` (PM re-ran it, matches) | none |
| Build 4 | Developer | Claude Code / role default | none | Task 3.1, BUILD-004 | the commit "Browser tests that wait for the app instead of the clock" | 2026-12-22T23:00Z | 2026-12-22T23:05Z | handed off | inline handoff; target `head=7cc25ea files=43 diff=2a620d4f89c8 untracked=0/e3b0c44298fc` (PM re-ran it, matches) | none |
| qa-001 | QA | Claude Code / role default | none | Final review of the whole change, task 4.1; full suites | the commit "Browser specs run once in Validate" | 2026-12-22T23:05Z | 2026-12-23T00:21Z | completed: changes needed | `reports/qa-001.md`, `evidence/qa-001/` | QA-001 to QA-030 |
| analysis-001 | Code analyzer | Claude Code / role default | none | Final review of the whole change | the commit "Browser specs run once in Validate" | 2026-12-22T23:05Z | 2026-12-22T23:10Z | completed | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-030 |
| Build 5 | Developer | Claude Code / role default | none | Fix round 1: QA-001, QA-004, ANALYSIS-001 | the commit "Step 8d: final reviews triaged" | 2026-12-23T00:21Z | 2026-12-23T00:55Z | handed off | inline handoff; target `head=79517cb files=43 diff=25d9bbbb91ab untracked=0/e3b0c44298fc` (PM re-ran it, matches) | none |
| qa-002 | QA | Claude Code / role default | none | Recheck of QA-001 to QA-004, ANALYSIS-001 | the commit "Quiet builds keep their nodes at low priority" | 2026-12-23T00:55Z | 2026-12-23T01:06Z | completed: pass | `reports/qa-002.md`, `evidence/qa-002/` | QA-031 to QA-040 |

## Findings

Open 0 · deferred 0 · verified 7 · dismissed 5 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | qa-001 | 1.1 / Quiet runs | warning | yes: in a quiet `dotnet test` a build node of MSBuild sets itself to normal priority, and the tests and git under it inherit that; the processor limit holds | verified | PM | qa-002 |
| QA-002 | qa-001 | none / hygiene | critical | yes: a record of the PM quoted the user | verified | PM | qa-002 |
| QA-003 | qa-001 | 2.6 / Sidebar sections | suggestion | no: `design.md` did not name the limitation for states above 30 KiB | verified | PM | qa-002 |
| QA-004 | qa-001 | 2.4 / none | suggestion | no: `iconsLoaded` may return before the rows of All files are drawn; the test still proves its point | verified | PM | qa-002 |
| ANALYSIS-001 | analysis-001 | 2.2 / none | suggestion | no: three `wipRow` helpers are unused now and three more repeat the shared one | verified | PM | qa-002 |
| BUILD-002 | Build 2 handoff | 2.6 / Sidebar sections | warning | yes: a browser refuses a `keepalive` request above 64 KiB, so a sidebar with thousands of collapsed folders, which is saved today, would no longer be saved | verified | PM | qa-001 |
| BUILD-004 | Build 3 handoff | 2.1 / none | warning | no: 6 picture tests, which run only with `SWITCHYARD_SCREENSHOT_DIR`, expect the button text "Commit 1 file", but the button also shows its shortcut | verified | PM | qa-001 |
| BUILD-001 | Build 1 handoff | 1.1 / Quiet runs | warning | yes: the requirement names every process; Edge sets its page processes to normal and its graphics process above normal. All stay within half of the processors | dismissed | PM | user decision |
| BUILD-003 | Build 2 handoff | 1.1 / The command behaves as without the script | warning | yes, if confirmed: `quiet.ps1` failed once on an absolute `.ps1` path ("'C' is not a program"). The PM tried eight forms of call and saw no failure | dismissed | PM | PM, by the evidence of Build 3 |
| ANALYSIS-002 | analysis-001 | 1.1 / The command behaves as without the script | suggestion | no: a refusal of `--` in place of restoring it would save about 25 lines | dismissed | PM | PM |
| ANALYSIS-003 | analysis-001 | 1.1 / Full speed | suggestion | no: `-Full` inside a quiet run is not used by any script | dismissed | PM | PM |
| ANALYSIS-004 | analysis-001 | 2.6 / Sidebar sections | suggestion | no: two fields of the save order protect only rare cases | dismissed | PM | PM |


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

### 2026-12-22T22:09Z · BUILD-001 decided

- BUILD-001: dismissed. The user accepted it. The requirement "Quiet runs" now holds the processor limit for every process and the priority for every process that does not set its own, with a scenario. `docs/development.md` already names the limitation.
- Task 1.1 stays open only for BUILD-003.
- The three BUILD findings stood in the Runs table by mistake; moved to Findings.

### 2026-12-22T23:00Z · Browser specs built

- Build 3, on Windows. Failures reproduced at slowdown 6, two workers, no retry, quiet mode: `markdown-diff-view` "keeps a change taller than the view" (4 of 5; `settle()` polled at the default intervals and used up the test's time) and `mascot-merge` "plays nothing when the merge is aborted" (1 of 2; a slow confirm records one more pose). Both pass 4 of 4 after the fix.
- Not reproduced: `changed-files.spec.ts:333` (5 of 5), the mascot burst (QA-121, 5 of 5), the other two Markdown scroll tests (5 of 5). `all-files.spec.ts:175` was not run before the change; its test passes after it. QA-121 is fixed by reading: the test waits for the notice of the other tab.
- Checks: Release build; 928 interface tests; changed specs in Edge at normal speed 533 passed, 6 failed (BUILD-004, unchanged specs); repeats at slowdown 6 with 4 workers 291 and 494 passed; changed specs in WebKit 429 passed. Not run: the full suite, .NET tests (no .NET change), macOS.
- Pauses: 10 replaced, the others keep a reason in a comment.
- BUILD-003: dismissed. About 20 forms of call work; the message comes only when the caller splats or indexes a path string.
- PM reading of the diff: no assertion removed, no skip, no longer timeout. For QA to judge: the longer pose list in `mascot-merge.spec.ts`, and `iconsLoaded` in `file-icons.spec.ts`, which may be satisfied by the icons of the view before.

### 2026-12-22T23:05Z · Retry removed

- Build 4, on Windows: both workflow files parse; Release build; Playwright loads 676 tests in 55 files; a temporary failing spec ran once with `SWITCHYARD_E2E_RETRIES=1` set; both picture specs 10 of 10 (BUILD-004); format. Not run: the full suite, WebKit, macOS.
- `README.md` still lists step 8d as planned; the PM changes it when the step closes.

### 2026-12-22T23:10Z · Code analysis triaged

- analysis-001 found nothing blocking. ANALYSIS-001 goes with the next fix, so that it does not cost a round of its own.
- ANALYSIS-002: dismissed. The code works, and the refusal would weaken the requirement that arguments pass unchanged.
- ANALYSIS-003: dismissed. It is about 8 lines, documented and tried by Build 1.
- ANALYSIS-004: dismissed. It would add a known limitation to save about 10 lines.

### 2026-12-22T23:49Z · Validate without a retry, first run

- Validate 51193564521, attempt 1, on `4c08bd7`: passed on Windows and macOS, each 1003 .NET tests, 928 interface tests, 580 browser tests (96 skipped). Attempt 2 was started on the same commit after this pass, for more evidence; it counts for task 4.2 only if the code does not change any more.

### 2026-12-23T00:21Z · Final reviews triaged

- qa-001, on Windows, no retry: 1003 .NET tests in quiet mode; 928 interface tests; format; the full browser suite in Edge at normal speed (10.8 min), in Edge at slowdown 6 (21.9 min) and in WebKit (13.5 min), each 580 passed and 96 skipped; the 19 changed specs with their pictures 277 passed. Not verified: a real window close, macOS, Ctrl+C.
- QA-001: fix with `-low:true`, which QA tried once.
- QA-002: fixed by the PM in the User decisions table, redacted in place. The text stays in an earlier commit of this branch on GitHub. It holds no private data, so the PM recommends no rewrite of the history; the user hears of it at gate B.
- QA-003: fixed by the PM in `design.md`.

### 2026-12-23T00:55Z · Fix round 1 built

- Validate 51193564521, attempt 2, on `4c08bd7`: passed on both systems with the same counts. It is evidence only, because the code changed after it.
- Build 5, on Windows: with `-low:true` every process of two complete quiet `dotnet test` runs was below normal on 12 of 24 processors, one of them with a worker node forced; with the caller's `-low:false` the fault came back. An earlier, less exact sampler had shown one node at both priorities, cause unknown. The 7 changed specs passed in Edge at both speeds and in WebKit (117 passed, 3 skipped each). Format.
- PM decision: `-low:true` cannot reach a `dotnet` command inside a script or an `npm` command, so those builds can still run at normal priority within the processor limit. Same kind of limitation as BUILD-001; the requirement and `docs/development.md` name it, and the user hears of it at gate B.

### 2026-12-23T01:06Z · Fix round 1 verified

- qa-002, on Windows: QA-001 to QA-004 and ANALYSIS-001 verified, nothing new. 1003 .NET tests in quiet mode with every sampled process below normal on 12 of 24 processors (except the script's own start and one first sample of a build node); the 7 changed specs 117 passed, 3 skipped.
- Tasks 4.1 done. For the user at gate B: two archived changes on `main` also hold short quotes of the user (named in the hand-back of qa-002); not part of this change.

### 2026-12-23T01:30Z · Validate on the final code, attempt 1

- Validate 51213128300, attempt 1, on `ea5ca62`: Windows passed (1003 .NET, 928 interface, 580 browser tests). The macOS job never started: GitHub reported that no hosted machine took it (0 steps, capacity). That is no test result, so this is Windows pass 1 of 3; attempts 2 and 3 follow on the same commit.

### 2026-12-23T02:41Z · Three Validate runs in a row

- Validate 51213128300 on `ea5ca62`, attempts 1, 2 and 3: the Windows job passed in each. The macOS job had no hosted machine in attempts 1 and 2 (0 steps) and passed in attempt 3. Attempt 3 on both systems: 1003 .NET, 928 interface and 580 browser tests. Attempts 1 and 2 show red on GitHub only for the missing Mac. Task 4.2 is done.
- With the two earlier passes on `4c08bd7`: five Windows runs and three macOS runs without a retry, none with a failed test.
- The trial is prepared in `artifacts/trial-8d` of the worktree (own data folder, throwaway repository). Started once without a window: exit code 0. A real window is part of the user's trial.

### 2026-12-23T08:37Z · Gate B and closing

- The user ran the prepared trial on Windows and passed it. No results per step were reported.
- Validate 51230508193 on `6f19c75`, the last commit before this one: passed on Windows and macOS. Later commits hold records, specs, the roadmap and `README.md` only.
- Redaction: quotes of the user were paraphrased in `2026-12-21-fix-history-read-error/reports/findings.md` (3 lines) and `2026-12-22-fix-macos-browser-tests/reports/ledger.md` (4 lines). The old text stays in the Git history.

### 2026-12-23T09:46Z · Merged and closed

- Merged into `main` as `b718e06`, and `change/crew-visible-checks` as `2b53fa1`; pushed. Validate 51288473456 on `2b53fa1`: Windows passed; the macOS job got no hosted machine in attempt 1 and passed in attempt 2 (1003 .NET, 928 interface and 580 browser tests).
- Both worktrees and their branches, here and on GitHub, were deleted with the approval of the user.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: [qa-001](qa-001.md), [qa-002](qa-002.md) and [analysis-001](analysis-001.md)
- Acceptance: every scenario has evidence on Windows; the macOS limits of quiet mode are documented and not tried
- Findings: 7 verified, 5 dismissed, none open or deferred
- Gaps not verified: a real Mac, quiet mode on macOS, Ctrl+C on the quiet script by an agent
- Commit: `6f19c75` on `change/reliable-browser-tests`; Validate 51230508193 passed on both systems. Merge `b718e06`; Validate 51288473456 on `main` passed on both systems
- OpenSpec tasks: all done
