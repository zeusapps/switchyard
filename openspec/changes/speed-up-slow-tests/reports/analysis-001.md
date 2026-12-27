# Analysis report: speed-up-slow-tests / Analysis 1

## Review target

- Reviewer / role: Analysis 1 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.358, subagent, claude-opus-5-6
- Date: 2026-12-27, 05:30 to 05:40 UTC
- Change root / assignment: `openspec/changes/speed-up-slow-tests`, final review
- Task and requirement references: tasks 1.1 to 4.3 in [tasks.md](../tasks.md); decisions 1 to 8 in [design.md](../design.md). The change has no spec.
- Scope and relevant neighboring paths: the diff in `tests/ZeusApps.Git.Tests/`, `ui/e2e/app.ts`, `ui/e2e/repository.ts`, `ui/e2e/sync-mascot.spec.ts`, `ui/playwright.config.ts`, `docs/development.md`. Neighbors read: `TempFolder.cs`, `BrokenReferenceTests.cs`, `ui/e2e/branches.ts`, `ui/e2e/removal.ts`, `ui/e2e/integrate.spec.ts`, `src/ZeusApps.Git.Core/GitLocator.cs`.
- Baseline commit: `2c7c280`
- Implementation identity: `head=f485569 baseline=2c7c280 files=15 diff=63f2061b9e4d untracked=4/fb12c9730cbb`
- Before/after identity: the same summary line before and after. No unexpected difference.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Moved tests | Sorted line comparison of each old class with its two new classes | Only class headers, `using` lines, summaries and `private` to `internal` differ | The tests moved unchanged. `using static` of another test class is acceptable coupling. No finding |
| Commit hash reader | Read `GitTestRepo.Head` and `Repo.head()` | Packed refs, a linked worktree, an unborn branch, a damaged ref and the reftable format all fall back to `git rev-parse`; a loose ref wins over a packed one, as in git | Sound. The copy in two languages is needed. No finding |
| Date of test commits | Read `Repo.git`, `identity`, `tick` | Every `repo.git(...)` call moves the test clock one hour. Without the `rev-parse`, later commits get other dates than before | The order of commits stays the same and the suites passed. No finding |
| Copied template | Read `CreateTemplates`, `Copy`, `InitBare` | The copy has no index, no remote and no absolute path. File system probes of `git init` stay valid, because the template is in the same temporary folder | Sound. No finding |
| Maintenance off | Searched `src`, `tests`, `ui/e2e`, `openspec/specs` for maintenance and gc | No test and no product code depends on it | No check is lost. See ANALYSIS-008 |
| `StagingEdgeCaseTests` | Read old and new bodies | The random files are made in the same order; each action now has its own repository; the assertions are the same | Equal checks. No finding |
| Small git calls | Disposable script with 15 interleaved rounds, same environment as `repository.ts`, in the session's temporary folder, deleted afterwards | Table under ANALYSIS-001 | QA's suites ran at the same time, so medians are times under load and minimums are near idle |
| Test suites, build | Not run | The assignment forbids it | Effects on a whole suite are estimates |

## Findings

### ANALYSIS-001: Test git calls can go through a wrapper that starts git a second time

- Severity: warning (the browser suite misses its target, and this cause is not in the record)
- Related task / requirement: 1.2, 3.1; design decision 5
- Locations: `ui/e2e/repository.ts:17`; `tests/ZeusApps.Git.Tests/GitTestRepo.cs:20`; `docs/development.md:64`
- Observation: On this computer the system `PATH` holds only `Git\cmd`. The `git.exe` there is the wrapper of Git for Windows, which starts the real `mingw64\bin\git.exe` as a second process. The helper `git()` starts whatever `PATH` finds. From Git Bash that is the real git; from PowerShell it is the wrapper. So the time of the same suite depends on the shell that starts it, and the record does not name the shell.

  | Call | Wrapper, median / minimum | Real git, median / minimum |
  | --- | --- | --- |
  | `add --all` | 93 / 35 ms | 56 / 22 ms |
  | `commit` | 84 / 45 ms | 73 / 30 ms |
  | `rev-parse` | 79 / 29 ms | 60 / 18 ms |
  | `init` | 110 / 43 ms | 75 / 32 ms |

- Proposed improvement and benefit: In the test helpers only, find the real program once per process (on Windows, `git --exec-path` leads to it) and start that. The minimums show 11 to 15 ms less for each call. The number of git calls in the full browser suite is not recorded, so the total is not known. It is worth nothing if the recorded runs started from Git Bash.
- Behavior-preservation risks: The backend must keep finding git as it does now, because that is the product's behavior. A hook with `sleep` or `uname` needs git's own tools on its path: a pre-push hook that calls both ran under the real git in the probe. macOS has no wrapper and needs no change.
- Evidence type: measured for one call; hypothesis for the suite
- Verification / measurement plan: Print the path of `git` in the shell that was used for the record. Then run the full browser suite in turn, old and new helper, two runs each, from PowerShell.
- Relationship: none. Note for the product, outside this change: `GitLocator` also chooses `Git\cmd\git.exe`, so each git call of the app pays the same extra start.

### ANALYSIS-002: The browser suite still runs `git init` for each repository, and the .NET template copies 14 sample hooks each time

- Severity: suggestion
- Related task / requirement: 2.1, 3.1; design decision 3
- Locations: `ui/e2e/repository.ts:65`, `ui/e2e/repository.ts:124`; `tests/ZeusApps.Git.Tests/GitTestRepo.cs:91-123`; `docs/development.md:141`
- Observation: The .NET suite copies an empty repository. The browser suite does not, and `init` is 81 s of its test time. The record gives the reason that a copy holds absolute paths of remotes and worktrees and that git sees copied files as changed. That is true for a finished repository. It is not true for an empty one, which has no remote, no worktree and no index. Also, a new repository has 18 files, and 14 of them are `*.sample` hooks that no test uses. Each is copied, scanned and deleted for each repository.
- Proposed improvement and benefit: Make one empty normal and one empty bare template per worker and copy them in `create` and `withRemote`. Delete the `*.sample` files from the templates of both suites. In the probe a copy with the samples took 27 ms at the median (13 ms minimum), and `init` took 75 to 110 ms (32 to 43 ms). By that ratio about 50 to 60 s of the 81 s would go.
- Behavior-preservation risks: Keep the empty `hooks` and `info` folders: `ui/e2e/branches.ts:83` and `stage-and-commit-commit.spec.ts` write into `hooks` without making it. Keep the hidden attribute of `.git` on Windows, as the .NET helper does.
- Evidence type: measured for one call; hypothesis for the suite
- Verification / measurement plan: Run the `sidebar`, `remote-sync` and `stage-and-commit-commit` specs, then the comparison of ANALYSIS-001.

### ANALYSIS-003: `withRemote` pushes each branch in its own push

- Severity: suggestion
- Related task / requirement: 3.1
- Locations: `ui/e2e/repository.ts:126`
- Observation: The loop runs one `git push --set-upstream` for each branch. `push` is the dearest git command of the browser suite (195 s). In the probe three separate pushes took 836 ms at the minimum and 1,788 ms at the median; one push of the same three branches took 296 ms and 597 ms. The configuration file and the list of refs were identical afterwards.
- Proposed improvement and benefit: Push all branches in one command, which also removes the loop. About 40 call sites outside the picture specs save one or two pushes each, so expect 10 to 40 s of test time.
- Behavior-preservation risks: The test clock moves less, so later commits and stashes get earlier dates in the same order. `withRemote` must still work with no branch: then it must not push.
- Evidence type: measured for one call; the total is an estimate from the source
- Verification / measurement plan: Run the specs that use `createDemoRepository`, `createSidebarRepository` or `withRemote` with several branches.

### ANALYSIS-004: The record puts one-time evidence into the development guide

- Severity: suggestion
- Related task / requirement: 1.1, 4.2; design decision 8
- Locations: `docs/development.md:60-261`, mainly `:150-261`; `docs/development.md:373`
- Observation: The section adds 202 lines and doubles the guide from 198 to 400 lines. Of these, 112 lines are lists of the dearest tests before the changes. They are already out of date: the first entry (131 s) is a test that this change split. The section stands between "Quiet runs" and "Measuring the graph", and the "Tests" section, where a developer looks for rules, says nothing new. Its line about the backend's git configuration no longer names everything that the configuration holds.
- Proposed improvement and benefit: Move the lists, the tables of parts and the fixed waits to a file in this change's `reports/`, which the archive keeps. Leave about 25 lines in the guide: the machine and settings, the table of old and new in turn, what still takes the time, and a link. Add the lasting rules to "Tests": maintenance is off in every test configuration, helpers return the new commit's hash, new repositories are copies.
- Behavior-preservation risks: None for code. Task 1.1 names `docs/development.md` as the place of the lists, so the PM must change that task first.
- Evidence type: source observation
- Verification / measurement plan: Read the guide after the move and check the links.

### ANALYSIS-005: The record does not explain the time on the clock outside the tests

- Severity: suggestion
- Related task / requirement: 1.2, 3.1
- Locations: `docs/development.md:87-105`, `docs/development.md:139-142`; `ui/playwright.config.ts:19-20`
- Observation: About 3,200 s of test time on 6 workers is about 533 s. The runs after the change took 627 to 722 s, so roughly 95 to 190 s of the clock is not test time. The record does not name the run that gave 3,200 s and does not say where this part goes. Two causes are possible. First, setup and cleanup outside the tests, such as deleting each spec's sandbox. Second, an uneven end: a file runs on one worker (`fullyParallel: false`), and files such as `update-branches` (107 s) come late in the alphabet. The .NET suite got an answer to the same problem; the browser suite did not.
- Proposed improvement and benefit: Read it from a report before any change. If workers stand idle at the end, split the long late files or let their independent tests run in parallel.
- Behavior-preservation risks: Tests of one file share a `Sandbox`. In parallel mode each worker makes its own, so a file whose tests depend on each other must stay serial.
- Evidence type: arithmetic on recorded numbers; the causes are a hypothesis
- Verification / measurement plan: No extra run is needed. QA's full browser run writes `ui/playwright-report`. It holds the start, the duration and the worker of each test; add up the seconds in which fewer than 6 tests run.

### ANALYSIS-006: A known failure of the app during a configuration write has no follow-up, and a second test still meets it

- Severity: warning
- Related task / requirement: 3.2
- Locations: `ui/e2e/sync-mascot.spec.ts:61-64`; `ui/e2e/integrate.spec.ts:199`; the follow-up table in [ledger.md](ledger.md)
- Observation: The changed test moves its `git config` before the app opens the repository, because a read by the app fails on Windows while git replaces the file, and the app then shows its red signal. The cause is in the product, and the profile names it as important: other programs use the same repository at the same time. The ledger's history lists it as an observation, but the follow-up table is empty. `integrate.spec.ts:199` still writes the configuration with the app open and can fail in the same way.
- Proposed improvement and benefit: Record the product failure as a follow-up with its trigger. In `integrate.spec.ts`, let `prepared` write `pull.rebase` before it opens the repository.
- Behavior-preservation risks: Low. That test proves that the chosen pull ignores the setting. It does not check that the app notices a later change of it.
- Evidence type: source observation. The failure itself was seen by the developer; I did not reproduce it.
- Verification / measurement plan: Repeat the changed `integrate` test about 10 times when no other heavy run works.

### ANALYSIS-007: The order of the .NET classes follows the number of cases, which is a weak sign of their time

- Severity: suggestion
- Related task / requirement: 2.1
- Locations: `tests/ZeusApps.Git.Tests/LargestCollectionsFirst.cs:12-25`
- Observation: By my count of the attributes, `SyncEndpointTests` (91 s, 10 cases) is about 56th of 89 classes and `OperationFinishTests` (90 s) about 39th, while quick classes such as `ProgressParserTests` and `RefNameTests` are among the first 11. A theory with `MemberData` counts as one case, so `BrokenReferenceTests` counts 11 in place of 26, although the comment says "the number of cases". The record gives no time for this step alone. The longest test and the longest classes are split now, so its remaining effect may be small.
- Proposed improvement and benefit: Compare the suite with and without the orderer. If the difference is within the noise, delete the file (26 lines) and its line in the record. If it helps, keep it and correct the comment.
- Behavior-preservation risks: None for the checks; only the order of independent classes changes.
- Evidence type: source observation; the effect is a hypothesis
- Verification / measurement plan: Two full .NET runs each way, in turn, at the settings of the record.

### ANALYSIS-008: Two of the three maintenance settings do nothing with the installed git

- Severity: suggestion
- Related task / requirement: 2.1, 3.1
- Locations: `tests/ZeusApps.Git.Tests/GitTestRepo.cs:27`; `ui/e2e/repository.ts:11`
- Observation: With only `maintenance.auto=false`, a trace of git 2.51 showed no maintenance or gc process for a commit, a push to a local bare repository and a fetch. `gc.auto` and `receive.autogc` change nothing there.
- Proposed improvement and benefit: Keep `maintenance.auto` alone in both constants. This removes four settings.
- Behavior-preservation risks: An older git on the hosted Mac may still use the other two. Then the tests get slower but do not fail.
- Evidence type: measured on Windows with git 2.51 only
- Verification / measurement plan: Read the git version in the log of the macOS job before the removal.

## Re-verification

Not applicable: first round.

## Assessment and limitations

The changes are sound. The moved tests are unchanged, the hash reader falls back to git in every unusual case, and the copied empty repository assumes nothing that can differ between tests. Nothing here blocks the change for correctness.

For the browser suite, ANALYSIS-001 to ANALYSIS-003 are three small edits in one helper file. They need no copy of a finished repository, so the risks that the ledger names for a further round do not apply to them. They may bring the suite nearer to the target; I cannot say that they reach it.

Decisions needed from the PM:

- Whether to allow one small round for ANALYSIS-001 to ANALYSIS-003 before gate B.
- Whether to change task 1.1, so that the lists can move out of the guide (ANALYSIS-004).

Not performed: any build, any test suite, any check on macOS. The probe ran small git commands in disposable repositories in the session's temporary folder, with no window and no contact with a remote server. The folders are deleted.
