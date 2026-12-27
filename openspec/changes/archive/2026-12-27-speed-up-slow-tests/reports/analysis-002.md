# Analysis report: speed-up-slow-tests / Analysis 2

## Review target

- Reviewer / role: Analysis 2 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.358, subagent, claude-opus-5-6
- Date: 2026-12-27, 11:05 to 11:10 UTC
- Change root / assignment: `openspec/changes/speed-up-slow-tests`, final review, recheck after Analysis 1
- Task and requirement references: tasks 2.1, 3.1, 3.2 and the record of 1.1 to 1.3 in [tasks.md](../tasks.md); [design.md](../design.md). The change has no spec.
- Scope and relevant neighboring paths: `GitTestRepo.cs`, `ForcePushTests.cs`, `SyncTests.cs`, `ui/e2e/app.ts`, `repository.ts`, `integrate.spec.ts`, `sync-mascot.spec.ts`, `ui/playwright.config.ts`, `docs/development.md`. Neighbors read: `TempFolder.cs`, `RemoteTestSupport.cs`, `ui/e2e/branches.ts`, the file enumerations in `src`.
- Baseline commit: `2c7c280`
- Implementation identity: `head=f485569 baseline=2c7c280 files=16 diff=a8fcfadb2a94 untracked=4/a2b65b81ac35`
- Before/after identity: the same summary line before and after. No unexpected difference.
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md); ANALYSIS-001, 002, 003, 006 (the test only), 008

The 16th file of the diff is `ui/e2e/integrate.spec.ts`.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Copy of an empty repository, browser suite | Disposable script that imports the real `repository.ts` and compares its copies with `git init`, normal and bare | The only difference is the 14 sample hooks. The empty `hooks` and `info` folders are kept. `config` is the same | Correct. One defect with some folder names: ANALYSIS-021 |
| Leaks between tests | Same script: a commit, a configuration entry and a hook in one repository, then a second repository and both remotes | Nothing of the first repository is in the second one or in its remote. A second `create` with the same name keeps the commit and the configuration, as `git init` did | No leak. No code writes to the template after it is made |
| Copy of an empty repository, .NET suite | Read `CreateTemplates`, `Copy`, `InitBare` | The template is made once under `Lazy`, then only read. Only the deletion of the sample hooks is new | Sound |
| Real git program | Read `FindSetupGit` and `gitProgram` | Both fall back to the git on `PATH` when the derived file does not exist. The usual macOS layouts (`<prefix>/libexec/git-core` and `<prefix>/bin/git`) fit the rule | Sound as code. macOS not run |
| Removal of the templates | Read the `exit` handler, `TempFolder.Dispose` and Playwright's worker handling; looked for leftover folders | No `switchyard-e2e-template-*` folder is left after the developer's measured runs. Playwright ignores an error at the exit of a worker that it stopped itself | A worker that is killed leaves a small folder. It does no harm |
| Copy of `.git` that is not hidden | Searched `src` for file attributes and `EnumerationOptions` | All three option sets in the product use `AttributesToSkip = 0`. No code reads the hidden attribute. The .NET suite still hides the folder | I see no risk in the decision |
| Moved tests | Sorted line comparison of the three old classes with their six new ones | Only class headers, `using` lines, summaries and `private` to `internal` differ. The comment of `RejectedSetupAsync` is now with its method | No test or assertion changed |
| Document against code | Read "Test times"; compared the fixed waits with a search of both suites; recalculated the medians and percentages | The list of changes, the 10 browser specs and the .NET sleeps match the code. 26% and 18% follow from the runs in the table | Matches. The times are the developer's measurements; I did not repeat them |
| Copy variants | 30 copies of each, in turn, while QA's suites could run | Table under ANALYSIS-021 | Times under load |
| Test suites | Not run | The assignment gives the full suites to QA. No targeted spec was needed after the script | Pass or fail of the suites is QA's evidence |

Coverage carried forward from Analysis 1, because these files did not change in the two later rounds: `LinkGuardTests.cs`, `LinkGuardIntegrationTests.cs`, `SyncBranchTests.cs`, `UpdateAllAndPushBranchTests.cs` (moved tests, compared again above), `StagingEdgeCaseTests.cs` (equal checks), `RemoteTestSupport.cs` (hash reader and bare copy) and `LargestCollectionsFirst.cs` (ANALYSIS-007, deferred). Limit of this mapping: the file list comes from the assignment. The present file times cannot confirm it, because all test files got the same time when the old and new files were swapped for the measurement.

## Findings

### ANALYSIS-021: The browser helper makes no repository when the folder name has a non-ASCII letter

- Severity: suggestion (a real defect of the helper, but no spec uses such a name today)
- Related task / requirement: 3.1
- Locations: `ui/e2e/repository.ts:69`; related `:63-64`
- Observation: On Windows with Node 24.13, `cpSync(from, to, { recursive: true })` writes to a wrong folder when the destination has a non-ASCII letter, and it reports no error. `sandbox.create("ünïcode-проба")` left that folder empty and made a second folder with a garbled name beside it. The next git call then failed with "not a git repository". `git init` worked with such names before this change. No spec in `ui/e2e` gives a repository or a remote such a name; the ones with `é` or `ü` are files inside a repository. The same fault would hit every test on a computer whose temporary folder has such a letter in its path.
- Proposed improvement and benefit: Pass a `filter` to `cpSync`; Node then uses its own JavaScript copy, which is correct for these names. The filter can also do the work of the loop that deletes the sample hooks: `cpSync(from, to, { recursive: true, filter: (file) => !file.endsWith(".sample") })`. Then lines 63 and 64 and the import of `readdirSync` go, so the helper gets shorter. A short comment must say why the filter may not be removed.

  | Copy | Median / minimum | Non-ASCII name |
  | --- | --- | --- |
  | Now: template without samples, no filter | 12.0 / 8.4 ms | wrong folder |
  | Template with samples, filter skips them | 14.6 / 11.1 ms | not tried with this exact filter |
  | Template without samples, filter that takes all | 14.5 / 11.3 ms | correct |

- Behavior-preservation risks: About 2.5 ms more for each repository, which is about 2 s for 1,000 repositories. The empty `hooks` folder stays; I checked that.
- Evidence type: measured result, Windows only
- Verification / measurement plan: Create a repository and a remote with a non-ASCII name and commit in it, in a disposable script. Then run `sidebar.spec.ts` and `remote-sync.spec.ts`. No new test and no new timing run are needed.
- Relationship: comes from the correction of ANALYSIS-002

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `diff=a8fcfadb2a94` | Read `repository.ts:13-26` and `GitTestRepo.cs:29-33, 97-103`. An error message in my script named `mingw64\bin\git.exe` as the started program. `GitTestRepo.Client` and the backend still use the app's own search. The record now names the shell and the wrapper | verified |
| ANALYSIS-002 | same | The copy equals `git init` but for the sample hooks, for normal and bare. Both suites leave the samples out. The remaining `init` calls are single special cases in tests | verified; ANALYSIS-021 is a new defect of the copy |
| ANALYSIS-003 | same | `repository.ts:166` pushes all branches in one command and pushes nothing without a branch. With three branches, all three have their upstream in the configuration and exist on the remote | verified |
| ANALYSIS-006 (the test) | same | `integrate.spec.ts:199` sets `pull.rebase` through `prepared`, after `withRemote` and before `open`. Its steps and its assertion are unchanged. The other `git config` and `git remote add` writes that I found in the specs also run before the app opens the repository. The ledger has the product fault as F-1 | verified by reading; I did not repeat the test (the developer: 10 of 10) |
| ANALYSIS-008 | same | Both constants hold only `maintenance.auto = false`, and nothing else in `tests` or `ui/e2e` sets `gc.auto` or `receive.autogc` | verified. No record names the git version of the hosted Mac. An older git there can make the tests slower, not fail them |

## Assessment and limitations

The later rounds are correct, small and safe for the names that the tests use. The copies share no state between tests. The document matches the code. No finding blocks the change.

ANALYSIS-021 is the only new finding. It can wait. If any other edit of `repository.ts` follows, take it along, because it makes the helper shorter.

I have no new idea for the missed target of the browser suite beyond the deferred ANALYSIS-005. That one stays a hypothesis: an uneven end of the workers may cost time, and with 2 workers its effect is probably smaller than with 6.

Decision needed from the PM: fix ANALYSIS-021 now or defer it.

Not performed: any full or targeted test suite, any build, any check on macOS. My script ran a few git commands in disposable repositories in the session's temporary folder, with no window and no contact with a remote server. The folder is deleted and no process is left.
