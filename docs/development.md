# Development

How to set up, build and test Switchyard. For how it is put together, see [architecture.md](architecture.md); for the agent workflow, see [AGENTS.md](../AGENTS.md).

## Setup

Needed: the .NET 10 SDK, 10.0.115 or a later 10.0.1xx patch (`global.json`), Node.js 24, git, and PowerShell 7 for the scripts. On Windows the app also needs the WebView2 runtime, which comes with Windows 11. Browser tests use the installed Microsoft Edge on Windows. On macOS run `npx playwright install webkit` in `ui/` once.

## Commands

Run from the repository root unless it says `ui/`.

| What | Command |
|---|---|
| Restore | `dotnet restore --locked-mode`, and `npm ci` in `ui/` (`ui/package.json` lists `@emnapi/core` and `@emnapi/runtime` only so that npm on Windows keeps them in the lock file; without them a Mac's `npm ci` fails with "Missing: @emnapi/... from lock file") |
| Build (also builds the interface) | `dotnet build -c Release --no-restore` |
| .NET tests | `dotnet test -c Release --no-build --no-restore` |
| Interface unit tests | `npm test` in `ui/` |
| Browser tests | `npm run test:e2e` in `ui/` (needs the build above; they start the real backend without a window) |
| Format | `./scripts/format.ps1`, and `./scripts/format.ps1 -Verify` to only check |
| Self-contained Windows build | `./scripts/build.ps1`: a folder and a zip under `artifacts/` |
| macOS app | `./scripts/build-macos-app.sh [--install]`: `Switchyard.app` under `artifacts/`, copied to `/Applications` with `--install` (a shell script, so no PowerShell is needed on the Mac) |
| Release package | `./scripts/package.ps1 [-Version x.y.z] [-OutputDirectory <folder>] [-AllowDirty]`: the installable ZIP (only without `-AllowDirty` and `-TrialFeed` is it a release, see "Kinds of build"), its `.sha256` and its description under `artifacts/releases/`; it refuses a dirty tree (`-AllowDirty` is for trial packages) and a version that differs from `Directory.Build.props`; see [releases.md](releases.md) |
| Smoke test | `./scripts/smoke-test.ps1 -Executable <path to switchyard>`: opens the real window and returns 0 when the interface connects. It sets `SWITCHYARD_BELL_TOWER` to a path that does not exist, so that the app never runs the user's Bell Tower |
| Smoke test of a package | `./scripts/smoke-package.ps1 -Package <the ZIP> [-ExpectedKind development]`: extracts it into a temporary folder, starts it through its launcher and checks that it ran as the expected kind (`release` by default) |
| Release signing key | `./scripts/new-release-key.ps1 -PrivateKeyPath <outside the repository>`, see [releases.md](releases.md#publisher-signature) |
| Measure the graph | `./scripts/measure-graph.ps1 -Repository <disposable clone>`, and the interface probe `ui/e2e/measure-graph.spec.ts`, see [Measuring the graph](#measuring-the-graph) |
| Measure worktree tabs | `node scripts/measure-worktrees.mjs`, see [Measuring worktree tabs](#measuring-worktree-tabs) |
| README pictures | `./scripts/readme-screenshots.ps1`: builds the Release app and takes the eight pictures of the README into `docs/images/readme/`, see [README pictures](#readme-pictures) |
| Run for development | `dotnet run -c Release --project src/ZeusApps.Git.Desktop -- --data-dir <a disposable folder>` |

Always pass `--data-dir` with a disposable folder when you run the app by hand or in a test. Without it a release uses your real preferences, and a development build uses the data folder that all your development builds share (see "Kinds of build"). `--no-window` runs only the server, prints its connect address when standard output is redirected, and ends when standard input closes. The app is a GUI program on Windows: start it with `Start-Process -Wait -PassThru` to get its exit code.

`dotnet restore --locked-mode` together with `-r` fails (NU1004), which is why `build.ps1` restores first and then publishes with `--no-restore`.

## Quiet runs

Put `./scripts/quiet.ps1` before a build or test command to keep the computer usable while it runs, from the repository root or any other folder:

```
./scripts/quiet.ps1 dotnet test -c Release --no-build --no-restore
../scripts/quiet.ps1 npm run test:e2e          # in ui/
```

GitHub does not use it. The command's arguments, output and exit code stay as without the script, except for `-low:true` and `-m:2` below.

What a quiet run limits, for the command and every process that it starts:

- **Priority** below normal. `dotnet build`, `test`, `publish`, `pack`, `msbuild` and `restore` also get `-low:true`, unless you give `-low` or `-lowPriority` yourself: without it an MSBuild worker process raises itself to normal priority, and the test processes and their `git` inherit that. A `dotnet` command inside a script or an `npm` command does not get the switch, so its build and test processes can run at normal priority. Known limitation: Edge sets the priority of some of its own processes. In a browser test run its page processes are at normal and its graphics process above normal, within the processor limit.
- **Processors** (Windows only): half of the logical processors, rounded down, at least one (the highest numbered ones).
- **Browser tests**: two workers (`SWITCHYARD_E2E_WORKERS=2`, unless you set it).
- **Build processes**: `-m:2` for `dotnet build`, `test`, `publish`, `pack`, `msbuild` and `restore`, unless you give `-m` yourself. `dotnet run` would pass these switches to the app, so it gets neither `-m:2` nor `-low:true`. A `dotnet` command inside a script or an `npm` command does not get `-m:2` either; the processor limit still holds for it.
- **No build server stays behind**: `MSBUILDDISABLENODEREUSE=1`, `DOTNET_CLI_USE_MSBUILD_SERVER=0`, `UseSharedCompilation=false` and `UseRazorBuildServer=false`. A build is slower for it. Servers that are already running are left alone.

On **macOS** a process has no processor limit, so a quiet run there only lowers the priority (`nice -n 10`) and sets the worker and process limits.

**One quiet run at a time** works for a user, across all checkouts and worktrees. A second one names the command, folder and start time of the running one, waits, and starts when it ends. The lock is a file in the temporary folder (`switchyard-quiet.lock`) that the running script holds open; the system releases it however the script ends, so a file left behind does not block. A quiet run started from inside a quiet run starts at once, under the same limits. Known limitation: if only the script's process is ended from outside, the processes that it started may still work while the next run starts.

**Full speed**, for an idle computer: `./scripts/quiet.ps1 -Full <command>` runs at normal priority on all processors, without the other limits and without waiting. `-Full` goes before the command. Inside a quiet run it also takes the limits off for its command, except that on macOS the priority stays low (a process cannot raise its own again).

## Test times

Measured on 2026-12-27 for roadmap step 9f, before and after its changes. macOS was not measured.

**Time on the clock** is the whole command, from its start to its end.

No test was removed, skipped or joined with another: the .NET suite has 1,241 tests before and after, and the browser suite runs 667 before and after and skips the same 124 picture and measurement specs.

### The result: quiet runs

"Before" is the test code of commit `2c7c280`. "After" has all the changes of step 9f. The two ran in turn, one run after the other.

| Suite | Before, each run | After, each run | Median before and after | Change |
|---|---|---|---|---|
| .NET | 292.5 and 273.9 s | 229.9, 208.9 and 200.9 s | 283.2 and 208.9 s | 26% less |
| Browser (Edge) | 1,312 and 1,353 s | 1,056, 1,119 and 1,096 s | 1,333 and 1,096 s | 18% less |

The browser suite in WebKit for Windows passed all 667 tests in 1,251 s with the changes. The goal of a quarter less time is met for the .NET suite and not for the browser suite.

Every run passed, except the third "after" run in Edge: 666 passed and 1 failed. The test was "works from the keyboard" in `all-files.spec.ts`, where a folder stayed open after the left arrow key. It fails now and then with the old test files too: repeated 60 times on its own, 5 runs failed with the old files and 2 with the new ones.

**Machine and settings.** One Windows 11 computer with 12 processor cores (24 logical processors), 32 GB of memory and real-time virus scanning on. Every run used `./scripts/quiet.ps1` without `-Full` (priority below normal, 12 of the 24 logical processors, 2 browser workers), started from PowerShell 7 with a Release build that was already made. In that shell the `git` on `PATH` is a wrapper, which the old test files started and the new ones pass by. The computer was on mains power. Its battery fell from 64% to 52% during the .NET runs and charged again from the first Edge run on, to 100%. The user's own programs stayed open. A number holds only for this computer and these settings.

### Earlier record: full speed

These runs are from the night before the result above. Three later changes of the same step are not in them: the test helpers start the real git program, the browser tests copy their empty repositories, and `withRemote` pushes its branches in one push (see "What changed"). Every run used `./scripts/quiet.ps1 -Full` (normal priority, all processors) and the default worker counts: 24 threads for xUnit, 6 workers for Playwright in Microsoft Edge. The same settings and computer as above otherwise. One run could differ from the next by about a tenth.

The computer became slower during the night of the measurement: the same browser code took 562 s early and 627 to 697 s two hours later. So a run from before the changes is compared only with a run of the same hour. The first table below has the fair comparison of that night: the old and the new test files ran in turn, one run after the other.

| Suite, old and new in turn | Before | After | Change |
|---|---|---|---|
| .NET | 222, 212 and 209 s | 151, 151 and 157 s | 29% less |
| Browser (Edge) | 818 and 823 s | 714 and 722 s | 12% less |

| Other runs | .NET | Browser (Edge) |
|---|---|---|
| Before any change, one run on the rested computer | 166 s | 599 s, one test failed |
| After, three runs in a row, all passing | 139, 131 and 128 s | 627, 659 and 697 s |
| After, one quiet run, all passing | 211 s | 1,254 s |

The browser suite in WebKit for Windows passed all 667 tests in 952 s after the changes; it was not timed before. The goal of a quarter less time is met for the .NET suite in the comparison in turn (20% against the single early run), and it is not met for the browser suite.

The hosted runs of 2026-12-27, before the changes, are a second reference: browser tests 29 minutes on Windows and 31 on macOS, .NET tests 545 s on Windows and 845 s on macOS. A hosted machine has 4 cores or fewer.

### What a test pays before its own checks

Measured with temporary timers in the test helpers, during a run at the settings above. The timers are not in the code. A median is the middle call under load. "Alone" is the same git command 30 times in a row on the idle computer.

**Browser tests**, on six specs with 180 tests (`sidebar`, `remote-sync`, `commit-graph`, `repository-tabs`, `stage-and-commit-lines`, `markdown-diff-view`; test time 919 s):

| Part | How often | Median | Sum | Share of the test time |
|---|---|---|---|---|
| Git calls of the test that build its repository | 2,690 | 67 ms | 318 s | 35% |
| New page | each test | 259 ms | 48 s | 5% |
| Load of the interface | each test | 256 ms | 46 s | 5% |
| Close of the browser context | each test | 94 ms | 18 s | 2% |
| Wait for the toolbar after the load | each test | 88 ms | 16 s | 2% |
| New browser context | each test | 45 ms | 8 s | 1% |
| Preferences back to default, tabs closed | each test | 16 ms | 3 s | under 1% |
| Start of the backend | each worker | 1.0 s | 6 s | 1% |

The rest, about half, is the test's own steps: waits for the app and its git processes, animations, and waits that prove that nothing happens.

**.NET tests**, on the whole suite (test time 3,145 s):

| Part | How often | Median | Sum | Share of the test time |
|---|---|---|---|---|
| Git calls of the tests that build repositories | 7,950 | 151 ms | 1,427 s | 45% |
| Of these: `commit` | 1,438 | 244 ms | 352 s | 11% |
| Of these: `rev-parse`, mostly to read the new commit | 1,842 | 123 ms | 224 s | 7% |
| Of these: `add` | 1,564 | 138 ms | 222 s | 7% |
| Of these: `push` | 239 | 649 ms | 155 s | 5% |
| Of these: `init` | 920 | 165 ms | 152 s | 5% |
| Start of the local server | 267 | 275 ms | 78 s | 2% |
| Delete of a temporary folder | 1,267 | 11 ms | 18 s | 1% |

The solution build makes the test helper once; no test builds it.

**Alone**, without load: `git init` 25 to 30 ms, `add` 18 ms, `rev-parse` 15 ms, `commit` 57 to 61 ms, and 25 to 27 ms with git's maintenance off.

**What the numbers showed.**

- Each `commit`, `merge` and `fetch` started a second git process for automatic maintenance. About half of the time of a `commit` was that process.
- Each commit of a test was followed by a git process that only read the new commit.
- A test class of the .NET suite runs its tests one after the other, and only 24 classes run at a time. A large class that started late ran alone at the end. One test took 131 s.
- The trace of a browser test recorded a film of the page for every test and kept it only for a failed one. Without the film the six specs took 189 s in place of 211 and 217 s; without any trace, 181 s.
- A browser run keeps the processor 80 to 95% busy, so more workers cannot help. The virus scanner was the program that used the most processor time: about 170 of about 630 busy processor seconds in a sample of 45 s.

### What changed

- The global git configuration of every test turns git's automatic maintenance off (`GitTestRepo.cs`, `repository.ts`, and the backend's configuration in `app.ts`).
- The test helpers read the hash of a new commit from the repository's files and start no git process for it.
- A new test repository, bare or not, is a copy of an empty one that git made once, without the sample hooks: once for the run in the .NET suite, once for each worker in the browser suite. In the browser suite the copy of `.git` is not hidden on Windows, as `git init` would make it; the app does not read that attribute.
- The test helpers start the real git program, which they find with `git --exec-path`. On Windows the `git` on `PATH` can be a wrapper that starts the real program as a second process, and then the time of a suite depends on the shell that starts it. The app under test still finds git by itself.
- `withRemote` of the browser tests pushes all its branches in one push.
- The .NET test classes with the most cases start first (`LargestCollectionsFirst.cs`), the three longest classes are two classes each, and the parts of the one very long test run side by side.
- The trace of a browser test records no film of the page. A failed test keeps its snapshots, actions, network, console and picture.

### What still takes the time

- **Browser suite.** The processor is the limit. Before the three later changes, the git calls that build a test's repository were still 836 s of about 3,200 s of test time (`push` 195 s, `commit` 159 s, `add` 128 s, `init` 81 s). To build each kind of finished repository once and copy it would remove a part of that. It was not done: a copy holds absolute paths of remotes and worktrees that must be rewritten, and git sees copied files as possibly changed.
- **Both suites.** Real-time virus scanning was the largest user of the processor in the sample. An exclusion for the temporary test folders is a setting of the computer, not of the project.

### Fixed waits

The waits that are sleeps: in the browser specs, `waitForTimeout` in `commit-message-drafts`, `file-icons`, `mascot-merge`, `overlays`, `remote-sync`, `repository-refresh`, `repository-tabs`, `stage-and-commit-files`, `sync-mascot` and `working-tree-follow-ups`. Nearly all of them prove that nothing happens, which no state can show, and they stay. The pre-push hooks that `sleep` hold a network operation open. The `*-screenshots` specs wait for animations to end and are skipped in a normal run. In the .NET tests the sleeps are 10 to 100 ms steps of a loop that waits for a state, and a few longer ones that order steps, let a process end or prove that nothing happens (`ChangeEndpointTests` 1,500 and 1,000 ms, `DraftEndpointTests` 1,500 ms, `SingleInstanceTests` 500 ms, `TabListOrderTests` 500 ms, `SyncEndpointTests` 300 ms, `VersionLauncherTests` 200 ms, `WriteQueueTests` 200 to 300 ms).

No test shared its setup: each .NET test makes its own repository, and each browser test makes its own inside its spec's sandbox. A worker's backend and browser are shared.

### Lists, before the changes

**.NET suite: the 30 dearest tests**

| s | Class | Test |
|---|---|---|
| 131.1 | `StagingEdgeCaseTests` | Every_accepted_choice_on_a_file_without_a_final_newline_gives_exactly_the_expected_lines_and_every_refusal_... |
| 28.8 | `ReadOnlyReadingTests` | Listing_and_diffing_every_target_leaves_the_working_tree_the_index_and_the_git_folder_unchanged |
| 20.1 | `RemovalEndpointTests` | Finished_worktrees_are_marked_and_listed_with_what_each_would_lose |
| 18.5 | `RefEndpointTests` | Every_write_returns_after_the_sidebar_the_graph_and_the_status_are_current_and_is_announced_as_the_app_s_own |
| 18.4 | `CreationEndpointTests` | A_new_worktree_is_the_active_tab_and_its_links_are_chosen_again_after_a_restart |
| 15.2 | `IntegrationEndpointTests` | A_refusal_before_any_change_is_a_409_with_git_s_message_and_abort_answers_204 |
| 14.4 | `SyncEndpointTests` | Prepare_force_push_ends_with_done_and_reports_the_remote_branch_its_hash_and_the_commits_a_force_push_would... |
| 14.3 | `LinkGuardTests` | A_branch_that_another_worktree_holds_is_checked_in_that_worktree |
| 13.8 | `CreationEndpointTests` | A_folder_below_a_link_gets_the_worktree_its_tab_and_its_links_and_can_be_removed |
| 13.3 | `SyncBranchTests` | Update_all_moves_every_branch_that_is_only_behind_and_then_all_are_up_to_date |
| 13.1 | `IntegrationEndpointTests` | A_merge_with_conflicts_is_a_200_and_the_operation_is_read_resolved_and_continued_through_the_endpoints |
| 12.6 | `SyncEndpointTests` | A_rejected_push_reports_the_remote_branch_and_its_last_fetched_hash_and_a_force_push_with_that_lease_succeeds |
| 12.6 | `SyncTests` | Fetch_updates_every_remote_prunes_deleted_branches_and_marks_the_upstream_gone |
| 12.4 | `OperationStateTests` | A_merge_a_rebase_and_their_end_from_outside_each_send_an_operation_notice |
| 12.0 | `WorktreeRemovalTests` | A_merged_branch_can_be_deleted_too_and_the_remote_branch_stays (one case) |
| 12.0 | `SyncEndpointTests` | Start_answers_202_with_an_ID_a_second_operation_is_a_409_and_a_quick_write_waits_until_cancel_ends_the_oper... |
| 11.7 | `RemovalEndpointTests` | Of_several_the_free_ones_are_removed_and_the_one_in_use_says_why |
| 11.6 | `OperationFinishTests` | Continue_replays_a_rebase_through_two_conflicts_and_ends_on_the_rebased_branch |
| 11.3 | `SyncEndpointTests` | A_named_pull_and_update_all_report_the_branch_and_each_branch_s_result |
| 11.2 | `DraftInputTests` | About_1100_staged_files_with_long_paths_are_read_without_a_path_list_and_the_file_list_stays_within_its_share |
| 11.0 | `SyncTests` | Prepare_force_push_lists_at_most_five_subjects_newest_first_and_counts_them_all |
| 10.9 | `SyncBranchTests` | Pull_of_a_branch_that_is_not_checked_out_moves_only_that_branch_whatever_the_fetch_settings_say |
| 10.9 | `WorktreeTabsTests` | One_color_stays_with_a_project_as_its_group_forms_and_shrinks_and_a_group_cannot_lose_it |
| 10.4 | `SyncSafetyTests` | An_unreachable_remote_fails_with_git_s_message_and_does_not_hang |
| 10.3 | `IntegrationOptionsTests` | A_branch_on_top_of_a_pushed_branch_needs_no_force_push |
| 10.2 | `IntegrationOptionsTests` | A_force_push_is_announced_only_when_a_normal_push_would_fail (one case) |
| 10.1 | `WriteQueueTests` | A_change_in_another_worktree_reaches_its_tab_while_a_hook_holds_the_commit_of_the_first |
| 10.0 | `IntegrationOptionsTests` | A_branch_that_tracks_another_name_is_judged_by_the_branch_of_its_own_name (one case) |
| 9.9 | `WorktreeTabsTests` | Each_project_gets_a_color_of_its_own_and_keeps_the_chosen_one_after_its_tabs_were_closed |
| 9.9 | `WorktreeRemovalTests` | A_merged_branch_can_be_deleted_too_and_the_remote_branch_stays (one case) |

**.NET suite: the 15 dearest classes** (the sum of their tests)

| s | Tests | s a test | Class |
|---|---|---|---|
| 163 | 41 | 4.0 | `SyncTests` |
| 157 | 28 | 5.6 | `SyncBranchTests` |
| 147 | 13 | 11.3 | `StagingEdgeCaseTests` |
| 139 | 23 | 6.1 | `IntegrationOptionsTests` |
| 128 | 28 | 4.6 | `LinkGuardTests` |
| 119 | 22 | 5.4 | `WorktreeTabsTests` |
| 113 | 19 | 5.9 | `WorktreeRemovalTests` |
| 101 | 17 | 6.0 | `IntegrationWriteTests` |
| 95 | 36 | 2.6 | `FileDiffReaderTests` |
| 91 | 10 | 9.1 | `SyncEndpointTests` |
| 90 | 14 | 6.4 | `OperationFinishTests` |
| 83 | 26 | 3.2 | `BrokenReferenceTests` |
| 80 | 30 | 2.7 | `DraftInputTests` |
| 72 | 17 | 4.2 | `RepositoryRefreshTests` |
| 67 | 22 | 3.1 | `RemovalQuestionTests` |

**Browser suite: the 30 dearest tests**

| s | File | Test |
|---|---|---|
| 51.7 | `file-icons` | nothing loads at startup, the rules load once, and a folder of 20,000 files loads each icon at most once wh... |
| 27.1 | `all-files` | keeps the list usable with a folder of 20,000 files |
| 20.6 | `markdown-diff-view` | moves through every change in both directions, however many fit in one view, and keeps the selection when s... |
| 20.2 | `author-pictures` | a long run of commits by one person makes one lookup |
| 18.9 | `sync-mascot` | swings only the lantern for a slow fetch |
| 18.8 | `worktree-removal` | finished worktrees are marked, and the cleanup removes the ones without anything to lose |
| 17.2 | `markdown-diff-view` | marks and explains passages that look the same when rendered, with the spacing visible in a note that is ne... |
| 16.1 | `markdown-diff-view` | keeps every change that a list number does not explain, and explains it |
| 15.7 | `sidebar` | a collapsed section and a collapsed folder stay collapsed after a reload, for that repository only |
| 15.7 | `markdown-diff-view` | keeps a change taller than the view, a changed item with changed children and changed table cells as single... |
| 15.0 | `sidebar` | is on each worktree with changes, follows its tab, and is read again when the window comes back |
| 13.9 | `explain-integration` | runs Pull and rebase with the question for pushed commits first |
| 13.5 | `branch-trial-fixes` | after a rejected push to a new branch, Force push names that branch, offers no Pull and moves only it (QA-171) |
| 13.4 | `remote-sync` | the status bar never widens the window, with progress, the sign-in hint and the outside-change notice |
| 13.3 | `worktree-creation` | the menus of a commit, a remote branch, a tab and the command panel open the window |
| 13.3 | `update-branches` | a rejected push of another branch offers Check out and a force push of that branch |
| 13.2 | `mascot-merge` | holds the conflict pose while files are conflicted, turns the signal green once at the last resolution, and... |
| 13.1 | `markdown-diff-view` | measures a generated review document and a near-byte-limit preview while the interface stays responsive |
| 12.5 | `code-diff-view` | Show more opens the adjacent 20 lines from either edge in both layouts |
| 12.4 | `update-branches` | a diverged branch offers Check out, and after it Pull and merge and Pull and rebase |
| 12.3 | `sync-mascot` | calm mode keeps the push pose still and plays no crate |
| 12.0 | `sidebar` | choosing a worktree opens it in its own tab, or makes its tab active, and a missing one does nothing |
| 11.9 | `merge-progress` | stops at the first commit, goes on to the second after Continue, and ends after the second |
| 11.9 | `sidebar` | a worktree whose tab was closed opens again in a new tab |
| 11.8 | `markdown-diff-view` | keeps a renumbered list to its real changes, and marks and explains a list whose numbers are the only change |
| 11.7 | `markdown-diff-view` | counts and explains a trimmed separator and a whitespace-only code change, and draws code appended to a fil... |
| 11.7 | `remote-sync` | a write that waits for the push says so and runs when the push ends |
| 11.2 | `explain-integration` | is offered by the command panel for a diverged checked-out branch, and stacks in a narrow window |
| 10.9 | `branches` | is offered in its worktree from every way to check out, and nothing changes here |
| 10.7 | `update-branches` | Check out and pull checks the branch out at its upstream's commit |

**Browser suite: the 15 dearest files** (the sum of their tests)

| s | Tests | s a test | File |
|---|---|---|---|
| 247 | 39 | 6.3 | `markdown-diff-view` |
| 191 | 38 | 5.0 | `commit-graph` |
| 156 | 21 | 7.4 | `remote-sync` |
| 154 | 44 | 3.5 | `repository-tabs` |
| 135 | 16 | 8.4 | `sidebar` |
| 131 | 18 | 7.3 | `integrate` |
| 129 | 31 | 4.2 | `commit-message-drafts` |
| 129 | 26 | 5.0 | `code-diff-view` |
| 125 | 25 | 5.0 | `branches` |
| 119 | 18 | 6.6 | `repository-refresh` |
| 112 | 27 | 4.2 | `all-files` |
| 112 | 32 | 3.5 | `mascot` |
| 108 | 19 | 5.7 | `drag-and-drop` |
| 107 | 12 | 8.9 | `update-branches` |
| 103 | 14 | 7.3 | `merge-progress` |

## Measuring the graph

`scripts/measure-graph.ps1` measures the speed targets of the commit graph (see "Speed of the graph" in [architecture.md](architecture.md)). It needs the Release build (`dotnet build -c Release --no-restore`) and runs on Windows and macOS.

```
git clone https://github.com/git/git <a new folder in the system's temporary folder>
./scripts/measure-graph.ps1 -Repository <that folder> -Runs 5
```

The script **makes commits** in the repository (one empty commit per run), so give it a disposable clone, never one of your own repositories. It refuses a folder outside the system's temporary folder unless `-AllowOutsideTemp` is given. Delete the clone afterwards. Other parameters: `-Executable` (default: the Release build of `src/ZeusApps.Git.Desktop`), `-SearchTerms` (default `fix`, `rebase`), `-TimeoutSeconds` (default 120).

Each run starts the backend with `--no-window` and a new disposable data folder, opens the repository through the server API, and stops only the process it started. Git runs with an empty configuration. Nothing in your user profile or the default data folder is used. A run takes about 6 seconds on the git/git clone. At the end the script prints a table with the median, minimum and maximum of every measurement:

- the open request, the first page of the graph (which includes the full history read), a page from the snapshot, and the references request;
- the same `git log` and `git for-each-ref` on their own, as the floor for the numbers above;
- the time and the number of matches of a message search for each term;
- the time from an outside `git commit --allow-empty` to the change notice on the live connection, and to the refreshed first page (the clock starts when git is launched);
- the backend's memory (working set, and private bytes where the system offers them; where the system has no peak value, the largest value seen while polling), at the start, after the first read and at the end.

Times are in milliseconds and memory in megabytes. The interface is not involved, so this script does not measure rendering, scrolling or the interface's memory; the interface probe below does. The numbers are in architecture.md. No test has a time limit.

### The interface probe

`ui/e2e/measure-graph.spec.ts` measures the interface on the same kind of clone. It is a Playwright spec that is skipped in the normal suite and runs only when `SWITCHYARD_MEASURE_REPOSITORY` names the clone. It needs the Release build and Chromium (the installed Edge on Windows); on macOS it is skipped, because the heap is read through the DevTools protocol.

```
cd ui
$env:SWITCHYARD_MEASURE_REPOSITORY = "<the clone>"   # PowerShell. SWITCHYARD_MEASURE_RUNS sets the runs, 3 by default.
npx playwright test e2e/measure-graph.spec.ts
```

The probe makes one empty commit per run, so it refuses a folder outside the system's temporary folder (`SWITCHYARD_MEASURE_ALLOW_OUTSIDE_TEMP` overrides). Every run starts its own backend (`--no-window`, a disposable data folder) and a headless browser, and prints its numbers and, at the end, the median, minimum and maximum. It asserts nothing about time. It reports: first rows (from sending the open request to the first row that has a subject), the outside commit (from launching git to the new subject in the rows), the search (from the text entered to a result that is not "Searching"), the longest wait for filled rows and the number of empty rows after scrolling through the whole history in steps, and the JavaScript heap after reading every page and a garbage collection through the DevTools protocol. `SWITCHYARD_EXECUTABLE` selects another build, for example a copy of an older one to compare.

## Measuring changed files and diffs

`scripts/measure-diffs.ps1` generates a disposable repository and runs `ui/e2e/measure-diffs.spec.ts` against the Release build. It measures the first visible file entry for 5,000 added files and then 5,000 modified files, the first visible line and completed highlighting for a 10,000-line C# diff, scrolling a 100,000-line diff from top to bottom, and the response to a changed 6 MiB file. It does not assert a time budget; the numbers and the empty-row counts are printed for the architecture record.

On Windows, build and run:

```
dotnet build -c Release --no-restore
./scripts/measure-diffs.ps1 -Runs 3
```

The script creates all commits inside its own repository under the system temporary folder, uses an empty global Git configuration, gives the backend a disposable data directory, and removes the generated repository when it finishes. Playwright keeps its usual test results in `ui/test-results/measure-diffs`. The script does not clone or contact a remote. The `-Executable` parameter can select another Release build, for example a separate output directory when another test is using the default build. The Playwright probe uses a dedicated `SWITCHYARD_MEASURE_DIFFS_REPOSITORY` variable, so it cannot be activated by the graph probe's repository setting. The default is three runs; `-Runs` accepts 1 through 10.

## Measuring worktree tabs

`scripts/measure-worktrees.mjs` measures what the tabs of one repository cost (roadmap step 9d). It needs the Release build and Node, and it runs on Windows and macOS. It uses no network.

```
dotnet build -c Release --no-restore
./scripts/quiet.ps1 node scripts/measure-worktrees.mjs
```

The script generates its repository with `git fast-import`: 60,012 commits, 4,403 of them merges, 234 branches, 138 tags, and three worktrees on different branches. The repository is only for comparing before and after; it has 200 small files and is not like a real one. Everything is in one new folder in the temporary folder, which the script removes at the end (`--folder` names another empty one, `--keep` keeps it, `--generate-only` only makes the repository). The backend runs with `--no-window`, a disposable data folder and an empty git configuration.

How each number is measured:

- Memory: the backend's working set and private bytes, read from the system after no git command has started or ended for two seconds. It is read with no tab, with the first worktree's tab and its history loaded, with all three, and again after the commit. It includes what the garbage collector has not freed yet.
- Time until all three tabs have a commit: the clock starts when `git commit --allow-empty` is launched in the first worktree. The script then asks each tab for its first row until all three show the commit.
- `git log` runs: the history reads (`git log --date-order`) that started after the commit, counted in the backend's `GIT_TRACE2_EVENT` file.
- Start with 15 tabs: the script adds 12 worktrees, opens the 15 tabs, and starts the backend again. "Restored" is the time until the backend prints its address; "marks" is the time until every tab has its number of changed files. The `worktree list` runs of the restore are all the runs less one for each `status` run, because every check and first read runs one of each. The time of one run is the mean of git's own run times in the trace.

### Before and after the shared history

Measured on 2026-12-27 on Windows 11 with git 2.51.0 and .NET 10, 24 logical processors, through `quiet.ps1` (half of the processors, priority below normal), with the same script and the same generated repository. "Before" is commit 9f3be4c. "After" is the change of roadmap step 9d on top of it. The numbers are medians of 3 runs. macOS was not measured.

| Three worktree tabs, then one commit | Before | After |
| --- | ---: | ---: |
| Working set / private bytes with no tab | 68 MB / 25 MB | 68 MB / 26 MB |
| Working set / private bytes with one tab loaded | 131 MB / 85 MB | 131 MB / 86 MB |
| Working set / private bytes with three tabs loaded | 217 MB / 167 MB | 135 MB / 87 MB |
| Working set / private bytes after the commit | 363 MB / 312 MB | 178 MB / 128 MB |
| From the commit until all three tabs have it | 1.8 s | 1.6 s |
| `git log` runs of the history for the commit | 3 | 1 |

| A start with 15 tabs of the repository | Before | After |
| --- | ---: | ---: |
| Start until the tabs are restored | 5.1 s | 3.7 s |
| Start until every tab has its mark | 10.1 s | 8.8 s |
| `worktree list` runs of the restore | 14 | 1 |
| `worktree list` runs until the marks are done | 30 | 17 |
| Time of one `worktree list` run | 78 ms | 84 ms |

A first series of 3 runs of the "before" build gave 1.6 s for the commit, 5.6 s and 10.9 s for the start, and the same counts. So the difference in the time of the commit is within the spread of the runs. In the "after" series, one run of the start had 23 `worktree list` runs until the marks were done, and two had 17.

## Versions

`Version` in `Directory.Build.props` is the version number. The app and the build folder add the commit, and "modified" when the working tree is not clean. This works in any `dotnet build`, and falls back to the plain number outside a git checkout. A release is published from a tag `vVERSION` that equals it ([releases.md](releases.md)).

## Kinds of build

A build is a development build unless `scripts/package.ps1` marked it as a release (the MSBuild property `SwitchyardRelease`, set only without `-AllowDirty`, `-TrialFeed` and `-TrialKey`). A marked build is a release only when it runs from an installation. A development build has its own data folder (`ZeusApps.Git.Development`), the title "Switchyard (development build)" and the badged icon (`switchyard-dev.ico` and `.png`). A package made with `-AllowDirty` or for a trial feed is a development build: smoke-test it with `./scripts/smoke-package.ps1 -Package <the ZIP> -ExpectedKind development`. Windows caches program-file icons, so Explorer may keep showing the old icon of a rebuilt program; the window and the taskbar take theirs from the running app.

## Trying updates

Automated tests use a feed that answers from memory (`FakeFeed` in the .NET tests); none of them reaches a network. To see an update happen in real windows, build a **trial package**: the app is built to look for updates at a feed on this computer and to trust a throwaway key. A release build has no setting for this; only `scripts/package.ps1 -TrialFeed <http://127.0.0.1:PORT> -TrialKey <public key PEM>` (the MSBuild properties `SwitchyardTrialFeed` and `SwitchyardTrialKey`) compiles it in, and it accepts only a plain `http` loopback address (`127.0.0.1`, `localhost`, `[::1]`) with a port. Such a build says "trial feed" next to its version in the status bar, its description says `trialFeed`, and neither `Validate` nor `Release` will publish it (`scripts/assert-release-description.ps1` reads the description, not the switches). A trial package needs `-OutputDirectory`, so it never lands among the real ones.

A trial package may take `-Version` other than the one in `Directory.Build.props` (the script passes `-p:Version=...` to the build); this is allowed only together with a trial feed, so that one tree builds 0.1.0, 0.1.1 and 0.1.2 without editing any file. Every step below uses temporary folders, never the default data folder, `%LOCALAPPDATA%\Programs` or the real Start menu, and never touches a Switchyard that you are using. A trial package is a development build, so without `--data-dir` it would use the development data folder, not the installed app's.

~~~powershell
$t = Join-Path ([IO.Path]::GetTempPath()) "switchyard-trial-$([guid]::NewGuid().ToString('N'))"; New-Item -ItemType Directory $t | Out-Null
# 1. A throwaway key pair; the private half never leaves this folder.
$k = [Security.Cryptography.ECDsa]::Create([Security.Cryptography.ECCurve]::CreateFromFriendlyName('nistP256'))
[IO.File]::WriteAllText("$t/priv.pem", $k.ExportPkcs8PrivateKeyPem()); [IO.File]::WriteAllText("$t/pub.pem", $k.ExportSubjectPublicKeyInfoPem())
# 2. Two packages from this tree (0.1.2 is made later, for the fallback). -AllowDirty because the tree is usually not committed.
$feed = 'http://127.0.0.1:5871'
foreach ($v in '0.1.0', '0.1.1') { ./scripts/package.ps1 -Version $v -AllowDirty -OutputDirectory "$t/pkg" -TrialFeed $feed -TrialKey "$t/pub.pem" }
# 3. The feed folder holds 0.1.1, signed with the trial key. Install 0.1.0, not 0.1.1.
./scripts/sign-trial-release.ps1 -Package "$t/pkg/switchyard-0.1.1-win-x64.zip" -PrivateKey "$t/priv.pem" -FeedFolder "$t/feed"
# 4. Serve it (loopback only; Ctrl+C or -ForSeconds stops it). Run this in a second terminal.
./scripts/serve-trial-feed.ps1 -Folder "$t/feed" -Port 5871
# 5. Install 0.1.0 and start it, with a disposable data folder and Start menu.
Expand-Archive "$t/pkg/switchyard-0.1.0-win-x64.zip" "$t/install"
& "$t/install/switchyard.exe" --data-dir "$t/data" --start-menu "$t/menu"
~~~

In the window (it opens without a repository; to open one, start `$t/install/switchyard.exe` a second time with the folder and the same `--data-dir`, which hands the folder to the running window, or use Open repository): the status bar says `Version 0.1.0 (trial feed)` and "development build", and within a moment the update panel offers 0.1.1 (the first check runs at once). Then:

1. **Offer and install.** Click "Update 0.1.1 available" in the status bar, then "Install update". The download is too fast to see on loopback (about a second); the panel goes to "ready" at once; `$t/install/versions/0.1.1/` exists and `current.json` names 0.1.1 as `version` and 0.1.0 as `previous`, with `pending` set.
2. **At next start (Later).** Choose "At next start" and keep working; nothing restarts. Close the window and start `$t/install/switchyard.exe` again with the same arguments: it starts 0.1.1, because the selection was already written.
3. **Restart now.** To see the other path, repeat from step 5 with a fresh `$t/install` and `$t/data`, and choose Restart now instead: the window closes, the launcher starts 0.1.1 in a new window, and `pending` clears once its page has loaded.
4. **Fallback.** With 0.1.1 running, package 0.1.2 the same way and sign it into the feed folder (the feed always offers the highest version in it). 0.1.1 does not offer it by itself, because its daily check has already run; choose Check for updates (command panel, Ctrl+P) and the panel offers it. Install it, which stages `$t/install/versions/0.1.2/`. Before choosing Restart now, empty `$t/install/versions/0.1.2/switchyard.exe` by hand, so that it cannot start. Restart now: the launcher cannot run 0.1.2, selects 0.1.1 again and starts it, and 0.1.1 says "Update to 0.1.2 failed and was undone" once in the status bar. A later check for updates says that 0.1.2 failed to start and was undone instead of offering it again; only a newer version is offered. To try a missing program instead of an empty one, delete `switchyard.exe` or `release.json` of 0.1.2: it is undone the same way.

Stop the feed, close your windows by their own close button (or by process id for the ones you started), and delete `$t` by its exact path.

## Code conventions

- Style comes from `.editorconfig` (LF line endings, warnings as errors). Run the formatter before you hand over.
- Projects keep to the dependencies in [architecture.md](architecture.md). Platform-specific code stays in the window host and small adapters.
- Git is run through the process runner with an argument list, never a shell string.

### Interface

- Angular standalone components with signals and SCSS. No component library and no web fonts. Icons are inline SVG, only where they help.
- Every component has its own folder with `.ts`, `.html` and `.scss` files, and its unit spec next to it when it has logic of its own.
- Container components inject `AppStore` and call its methods. Presentational components (`shared/`, and parts of `layout/`) use only `input()` and `output()`. The root component only arranges areas.
- State that one component needs alone (an open menu, a drag in progress) stays in that component.
- Shared state is NgRx SignalStore: one `with-*` feature per concern in `state/`, composed in `AppStore`. State is protected; derived values are `computed`. HTTP and the live connection live in `core/` services that features call, never in components.
- A failing part shows its own state and does not block the others.
- Sizes and control styles come from `ui/src/styles/_controls.scss` (size properties and button, switch group and heading mixins); do not set a new font size, height or corner radius in a component when one of them fits.
- Colors come from the tokens in `ui/src/styles/_tokens.scss`. Text must keep a contrast of 4.5:1 in Switchyard's two themes and in every color theme (unit tests check it). A text color that is drawn on a new kind of background goes into the table in `ui/src/app/core/themes/color-pairs.ts` first, and no text color has an opacity of its own. Keyboard focus must stay visible.
- Color themes come from the highlighter's package. The package supplies the list directly. The interface build also maps each theme to its startup page color. Choose a theme in the command panel (the palette button) to look at it; `ui/e2e/theme-screenshots.spec.ts` takes pictures of eight themes when `SWITCHYARD_SCREENSHOT_DIR` names a folder.
- Empty states say what is true. Do not add buttons for features that do not exist yet, and no placeholder data.

## Tests

- One test per behavior, at the lowest layer that shows it. Test git with real git in a temporary repository that sets its own identity and ignores global and system configuration.
- Store features have unit tests with fake services. Browser tests cover what a user sees; they may intercept requests for states that are hard to produce (git missing), but use the real backend where practical.
- No wall-clock budgets: inject a clock. Only the smoke test starts the real window.
- Never run tests against your own repositories, and never against the default data folder.
- A browser test that writes (stage, discard, commit) uses `Sandbox` from `ui/e2e/repository.ts` for its repositories, and `ui/e2e/app.ts` gives the backend its own git configuration (identity, `core.autocrlf=false`, no system file). Do not point either at a repository the test did not create. Picture specs (`*-screenshots.spec.ts`) write only when `SWITCHYARD_SCREENSHOT_DIR` names a folder.

The browser tests run on a quarter of the logical processors (`os.availableParallelism() / 4`, at least one worker; that is about half of the cores with hyper-threading, 6 workers on a 12-core, 24-thread machine, where 12 workers were slower and made timing-sensitive tests fail). Each worker has its own backend, data folder, fake AI clients and temporary repositories, so workers share nothing. Set `SWITCHYARD_E2E_WORKERS=1` to run one test at a time, for example to debug a failure: in PowerShell, `$env:SWITCHYARD_E2E_WORKERS = 1; npx playwright test file-icons`. The heavy tests (20,000-file lists, large Markdown diffs) are marked `test.slow()` or have their own timeout, because they take longer when workers share the processor.

Set `SWITCHYARD_E2E_CPU_THROTTLE` to a number above 1 to run the browser tests under load: it slows every Chromium page down by that factor (`Emulation.setCPUThrottlingRate`), so a test that only passes on a fast machine fails. A value of 6 is about the speed of the slower GitHub Windows runner. It is off by default and has no effect in WebKit. For example, in PowerShell: `$env:SWITCHYARD_E2E_CPU_THROTTLE = 6; npm run test:e2e`.

Set `SWITCHYARD_BROWSER=webkit` to run the browser tests in WebKit instead of Edge on any system (on macOS it is the default). On Windows that is WebKit for Windows, a check of the engine only and not of macOS; install it once with `npx playwright install webkit` in `ui/`. For example, in PowerShell: `$env:SWITCHYARD_BROWSER = "webkit"; npx playwright test file-icons`. `SWITCHYARD_BROWSER_CHANNEL` names another installed Chromium channel in place of `msedge`.

On Windows, headless Edge starts with its tab registration switched off (the Edge feature `msWindowTabManagerPublic`, set up in `ui/e2e/edge-tab-registration.ts`). Without this, Explorer keeps 6 GDI and 3 USER objects for each page that Edge registered, until desktop icons break and Explorer restarts. The global setup first starts Edge once with no page, which takes about 0.6 seconds, to read Playwright's own `--disable-features` list, and the switch that Edge gets holds that list and the feature. WebKit, macOS, another channel and a run with a visible browser start as before. Two known limitations: a browser that UI mode shows ("Show browser") after the run started headless keeps the registration switched off, which is harmless; and with `PWDEBUG` set to `0`, `false` or `console` the run stays headless but the setting is off, so such a run leaks. A spec that sets its own launch options must keep the project's: give `test.use` a function for `launchOptions` that spreads the value it receives and appends to its `args`, as `sticky-group-headers.spec.ts` does. If Explorer's "GDI objects" column in Task Manager grows during a browser run again, check that a new Edge has not renamed the feature.

## README pictures

`docs/images/readme/` holds the eight pictures of the README: the graph, a side-by-side code diff, a rendered Markdown diff and the working tree with a drafted message, each in light and dark (`<view>-<light|dark>.png`). `./scripts/readme-screenshots.ps1` builds the Release app and runs `ui/e2e/readme-screenshots.spec.ts`, which writes them only when `SWITCHYARD_SCREENSHOT_DIR` names a folder (the script sets it). They show the interface of the browser-test harness without a window frame, 1280 x 800 at device scale 2 (the script takes them again at scale 1 when the eight files total more than 4 MB), with the default themes. The spec builds the demo repository of `createReadmeDemoRepository` in `ui/e2e/repository.ts` in a temporary folder: made-up authors at `example.test`, and one commit with a `Claude <noreply@anthropic.com>` co-author, which shows the built-in mark. It uses a disposable data folder and the fake AI client, and never a real repository or the default data folder.

Nothing leaves the machine during the capture. The browser may reach only the backend (any other request is refused and fails the spec). The backend fetches an author picture only when the page asks it at `/api/avatars/lookup`, so the spec answers that request itself with no picture for every email but Claude's, which the backend answers with its built-in mark and no outside request. Take the pictures again when the look of the app changes, on Windows, and read each one for paths, names and addresses before committing them.

## Continuous integration

`.github/workflows/validate.yml` runs on every push to any branch except a `mac-probe/**` branch (see "Mac probe" below), on Windows and macOS: locked restore, build, .NET and interface tests, browser tests and the smoke test. Only Windows checks the formatting. The first runs passed on both systems, and the macOS window check ran without being refused. Windows also runs `build.ps1` and smoke-tests the built folder (the folder directly under `artifacts/`, not `artifacts/releases/`, whose top is the launcher), then runs `package.ps1` without `-AllowDirty` (for a tag `vX.Y.Z`, for version X.Y.Z; otherwise for `Directory.Build.props`), smoke-tests the package through its launcher with `smoke-package.ps1`, and uploads it as the `windows-release` artifact. The workflow also runs when `release.yml` calls it (`workflow_call`); for that call, the run of a version tag, only the Windows job runs. `release.yml` publishes that package for a tag `v*` ([releases.md](releases.md)). macOS also runs `scripts/macos-window-check.ps1` (window on the screen, and one key press that the page must report). Logs and Playwright output are uploaded when a job fails. Each browser spec runs once, so a spec that fails fails its job.

### Mac probe

A Mac probe runs a few browser specs in WebKit on the hosted Mac in about a quarter of the time of a full Validate. Use it to check a fix for a Mac failure before the merge. `workflow_dispatch` cannot do this, because it starts only workflows that exist on the default branch.

To start one:

1. List the specs in `ui/e2e/mac-probe.txt`, one path relative to `ui/` per line (for example `e2e/overlays.spec.ts`). Blank lines and lines that start with `#` are ignored.
2. Push a branch named `mac-probe/<change>` that has the list. Validate does not run for such a branch; `.github/workflows/mac-probe.yml` does.

The workflow fails with a message when the list is missing, has no spec, or names a file that does not exist. Its build and WebKit install are the same as in Validate's macOS job, with 2 workers. It uploads the Playwright report and `ui/test-results` as `mac-probe-logs`, also when the specs pass. A green probe proves the hosted Mac only, not a real Mac. Delete a probe branch on GitHub when its change closes.
