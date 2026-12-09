> Saved by the orchestrator (PM). Reviewer: code-analyzer subagent, assignment A3. Client: Claude Code 2.1.340, subagent in auto permission mode. Model: claude-opus-5-5. The client refused the reviewer's own write of this file; the reviewer reported the refusal without quoting its message. The text below is the reviewer's returned report, saved verbatim.

# Analysis report: browse-repository-graph / milestone review of group 2 (A3)

## Review target

- Reviewer / role: code-analyzer subagent of the PM session / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.340 (subagent, auto mode) / claude-opus-5-5
- Date: 2026-12-09T15:10Z
- Change root / assignment: `openspec/changes/browse-repository-graph` / A3
- Task and requirement references: tasks 2.1-2.4; design decisions 1, 3, 6, 7, 8, 11, 12, 13 ([design](../design.md)); specs [repository-tabs](../specs/repository-tabs/spec.md), [repository-refresh](../specs/repository-refresh/spec.md), [commit-graph](../specs/commit-graph/spec.md)
- Scope and relevant neighboring paths: `src/ZeusApps.Git.Core/Preferences.cs`, `PreferencesStore.cs`; `src/ZeusApps.Git.Server/LocalServer.cs`, `AppHub.cs`; `src/ZeusApps.Git.Server/Repositories/` (`RepositoryManager.cs`, `RepositoryTab.cs`, `ChangeSources.cs`, `RepositoryEndpoints.cs`); tests `TestServer.cs`, `GitTestRepo.cs`, `RepositoryTestSupport.cs`, `RepositoryTabsTests.cs`, `RepositoryGraphEndpointTests.cs`, `RepositoryRefreshTests.cs`. Neighbors read: `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs`, `ReferenceReader.cs`, `HistoryReader.cs`, `GitClient.cs`, `RepositorySnapshot.cs`, `RepositoryOpener.cs`, `src/ZeusApps.Git.Core/GitVersionCheck.cs`, `GitLocator.cs`, `src/ZeusApps.Git.Desktop/Program.cs`, `IWindowHost.cs`, `PhotinoWindowHost.cs`, `docs/architecture.md`.
- Baseline commit: 31f2179
- Implementation identity (before): `pwsh -NoProfile -File scripts/review-identity.ps1 -Baseline 31f2179 -Paths src tests` gave HEAD 31f2179b5d70, 14 files (6 modified, 8 untracked), tracked diff SHA-256 5432065a4972f4360b1872e932c517ff452e6dc8152dfe77d1f27dce571d59c7, summary `head=31f2179 baseline=31f2179 files=14 diff=5432065a4972 untracked=8/840744fa8f82`. This matches the assignment.
- Before/after identity: the same command after the analysis gave the same summary line. There were no unexpected changes. `reports/qa-003.md` appeared during the review. It is outside `src tests` and belongs to the parallel QA assignment.
- Prior reports / rechecked findings: [analysis-001](analysis-001.md), [analysis-002](analysis-002.md). Nothing was assigned for recheck. ANALYSIS-005 (parallel reads) is referenced where it applies.

Source references below are to the reviewed working tree on top of 31f2179 (identity above).

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Build, tests, format | `dotnet build -c Release --no-restore`; `dotnet test -c Release --no-build --no-restore`; `dotnet format ZeusApps.Git.slnx --no-restore --verify-no-changes --include <the 14 scoped files>` | 0 warnings and 0 errors; 179 tests passed in 25 s; the format check exited 0 | Passed on Windows. macOS not run. |
| Architecture: access and server fit | Read `LocalServer.cs` and `RepositoryEndpoints.cs` | All repository routes are mapped without `PublicEndpoint`, after the endpoint check, so the cookie is needed. `RepositoryTabsTests.Repository_endpoints_refuse_a_request_without_the_credential` covers this. The empty builder is unchanged. Log lines contain the repository path and git's message, but no secret. Reads take the request token (architecture rule "Reads are requests"). | Fits. Background checks are a new kind of work, not a request. Each tab's queue is cancelled when the tab closes. `docs/architecture.md` (task 5.3) should mention this. |
| Architecture: groups 3 and 4 | Compared the API with tasks 3.1-3.3 and 4.1-4.6, design 10-12 and `Program.cs` | Tab list over the live connection plus `OnConnectedAsync` means a folder that arrives before the interface connects needs no waiting code. `PickFolder` can be filled if Desktop creates the window host before `LocalServer.StartAsync`, which today runs first. | Gaps: ANALYSIS-030 (refusal message for the command line), ANALYSIS-031 (label joining), ANALYSIS-032 (status in the notice). Simplification: ANALYSIS-036. |
| Complexity and duplication | Read `RepositoryManager`, `RepositoryTab`, `ChangeSources` | Three serializers guard one repository: the tab's `loading` semaphore, the check queue `tail`, and `OpenRepository.refreshing`. The first load is outside the queue. Check and refresh run the same commands. | ANALYSIS-033, ANALYSIS-034, ANALYSIS-037 |
| Concurrency | Traced first load vs queued check, close during check, `MarkReady` under the manager lock, shutdown | Close: `Dispose` cancels `stopped`, and git processes end through the token. A check finishing after close can push one notice or tab list for a closed ID, which is harmless if the interface ignores unknown IDs. Shutdown: `RepositoryManager` is a container-created singleton, so `app.DisposeAsync` disposes it and its tabs. Debouncer: `Fire` and `Dispose` check `disposed` under the lock, and a late callback finds the token cancelled. `ChangedAsync` computes paths and then calls `Preferences.Update` outside the manager lock, so two changes at the same moment could save in the wrong order. The window is microseconds, so no finding: if touched, compute the paths inside the `Update` lambda. | First-load race: ANALYSIS-034. No deadlock or leak found. |
| Leaks | Real app, `--no-window` with a data folder in the system temp folder: 30 cycles of open, first page and close on an 80,000-commit history, then 15 refreshes of one tab | Handles 412 to 425 and threads 25 to 24 over 30 cycles, so no watcher or timer leak. Working set over 15 refreshes was 752-904 MB with no upward trend. | No leak. The steady working set of about 0.7-0.9 GB for 80,000 rows belongs to Core memory (ANALYSIS-009, deferred) and to task 5.1. It is not retained-heap evidence, because GC counters were not read. |
| Performance: first rows and refresh | Same app, generated history (80,000 commits, 2 graph columns, bodies of 100-900 characters, 400 tags, packed refs), 3 runs | Open 103-134 ms. First page 1,262-1,356 ms: lazy load, which is a full `CheckAsync` and then `RefreshAsync`. A foreground check with no change took 227-256 ms. A check after an outside commit took 1,185-1,209 ms. | About 1.4-1.5 s server-side to first rows on this history, under the 2 s target. The baseline check adds about 230 ms to the first rows, and 4 of its processes are repeated by the refresh (ANALYSIS-033). This is not git/git (task 5.1). |
| Performance: pages and search | Same runs | A 200-row page is 139.7-140.5 KB of JSON (row about 590 characters, layout about 100) and is served in 2-4 ms. A later page takes 2-4 ms. A message search matching all rows takes 675-705 ms, and an author search 469-477 ms (git's `--grep` walk dominates). `references` is 34 KB in 44 ms. | Fine for loopback and within the 2 s search target. Trimming the row DTO is not worth it. |
| Performance: restore at start | Time until the connect address is printed, `--no-window`, 4 runs each | 0 remembered tabs: 199-207 ms. 8 small remembered repositories: 788-846 ms, about 78 ms per tab. | ANALYSIS-035 |
| Watcher behavior on Windows | Probe with `FileSystemWatcher` and the same settings, real git 2.51.0.windows.2, disposable repository in the system temp folder | The app's reads (for-each-ref, symbolic-ref, rev-parse, stash list, worktree list, status, log, remote, three rounds, `GIT_OPTIONAL_LOCKS=0`) raised no event. Status with a stale index did not rewrite the index, while the control without the variable did. Deleting the watched tree succeeded and raised 1 `Error`. Renaming the watched root raised no event at once, and a later `Error` was raised. Renaming the parent of a watched folder failed with "Access to the path ... is denied". | No self-trigger loop. A deleted or moved tree reaches the `Error` → check → missing path. The ancestor lock is ANALYSIS-038. |
| Portability to macOS (prediction, not run) | Read `ChangeSources.cs` against .NET's FSEvents-based watcher | Roots come from git's real paths (ANALYSIS-002), so event paths and roots should share one spelling. `InternalBufferSize` has no effect on macOS. The case rule follows `RepositoryPath.Comparer`. FSEvents does not lock folders, so ANALYSIS-038 is Windows-only. If FSEvents gives NFD names where git gives NFC, `ChangeFilter` would miss `objects` and lock events. That costs only extra checks. Whether a moved root raises any event on macOS is unknown, and the foreground check covers it. | Predictions only. The real-watcher test `The_operating_system_watcher_reports_a_new_file_in_the_working_tree` runs in macOS CI (task 5.4). |
| Tests | Read the three new test classes | The rule that lock and object events are ignored is tested twice, in `WatchedFoldersTests` and through the tab. A commit and a new branch test the same reference rule, but task 2.4 asks for both. | Part of ANALYSIS-037. |

## Findings

### ANALYSIS-030: a folder from the command line or a second launch that cannot be opened has no way to reach the interface

- Severity: suggestion (a decision is needed before the group 3 assignment)
- Related task / requirement: 3.2, 4.2; repository-tabs "Opening from the command line / Folder that cannot be opened"; design 10 ("A folder that arrives before the interface has connected waits for it")
- Locations: `src/ZeusApps.Git.Server/LocalServer.cs:63-64` (`OpenFolderAsync` returns an `OpenOutcome`); `src/ZeusApps.Git.Server/Repositories/RepositoryManager.cs:26-28,331-336` (the only live messages are the tab list and the change notice)
- Observation: the folder dialog shows a refusal through the HTTP response, which the interface handles. A command-line or pipe folder goes through `OpenFolderAsync`, which returns the refusal to Desktop. No live message, and nothing in `TabListDto`, can carry "could not open X: reason" to the interface. When the folder arrives before the interface connects, nothing keeps the message for `OnConnectedAsync`. The task 3.2 verification lists the handover, the exit code and the pipe security, but not this scenario.
- Proposed improvement and benefit: decide the channel now, so that groups 3 and 4 do not each add a part of it. A small option is that the manager keeps the last unshown refusal (path and message), pushes it as one live message such as `RepositoryOpenFailed`, and repeats it in `OnConnectedAsync` until the interface has seen it. Another option is a native message box from Desktop, which needs no server change but differs from how the dialog path shows refusals.
- Behavior-preservation risks: none for group 2. The decision only adds a message.
- Evidence type: source observation
- Verification / measurement plan: an endpoint-level test in 3.2 that starts with a folder that is not a repository and receives the message on connect, and the Playwright check in 4.2.
- Relationship: new

### ANALYSIS-031: graph labels do not say which remote branch is a local branch's upstream

- Severity: suggestion
- Related task / requirement: 4.1, 4.3; commit-graph "Local and remote branch at the same commit"; design 5 and 12
- Locations: `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs:15,299-319`
- Observation: `LabelDto(Kind, Name, IsHead)` gives `main` and `origin/main` as two unrelated labels. To join them, as the spec requires, `withGraph` must either guess by name or read `withReferences` data (`LocalBranchDto.Upstream`). Decision 12 keeps those features independent. The backend already has the upstream in `GitReference.Upstream` when it builds the labels.
- Proposed improvement and benefit: add `string? Upstream` to `LabelDto` for local labels, a field filled from the reference already in hand. Alternatively, join the labels in `Labels()`, which already orders them, into one label with a remote marker. Either way the graph does not depend on the sidebar feature.
- Behavior-preservation risks: an added field. The ordering of labels stays the same.
- Evidence type: source observation
- Verification / measurement plan: extend `A_graph_page_has_rows_layout_labels_head_and_the_snapshot_version` with an upstream when 4.3 needs it.
- Relationship: new

### ANALYSIS-032: a status notice makes the interface run `git status` a second time

- Severity: suggestion
- Related task / requirement: 2.4, 4.6; design 6 (the working tree check updates the uncommitted changes row)
- Locations: `src/ZeusApps.Git.Server/Repositories/RepositoryTab.cs:217-228`; `RepositoryManager.cs:28,335-336`; `RepositoryEndpoints.cs:179-184`
- Observation: the check has just computed `StatusCounts` and compared them, but the notice carries only `parts: ["status"]`. The interface must then call `GET /status`, which runs `git status --untracked-files=all` again. On a busy working tree, such as an agent editing files, that is one extra request and one extra status run each settled burst. Status is the most expensive of the cheap checks on a large tree.
- Proposed improvement and benefit: add the counts to `RepositoryChangedDto` when `status` is in the parts (for example `StatusDto? Status`). The interface then updates the WIP row from the notice alone. `GET /status` stays for the first load.
- Behavior-preservation risks: none. It is an added field.
- Evidence type: performance hypothesis. Status took 41-44 ms here, but the generated repository has an empty tree, so the saving was not measured on a real working tree.
- Verification / measurement plan: assert the counts in `An_edited_file_changes_only_the_counts_and_leaves_the_snapshot_alone`. Time `git status` on one of the user's larger working trees during the trial in task 5.2 if it matters.
- Relationship: new

### ANALYSIS-033: the check and the refresh run the same four git commands one after the other

- Severity: suggestion
- Related task / requirement: 2.3, 2.4; design 6 and 13 (first rows within 2 s, refresh within 3 s)
- Locations: `src/ZeusApps.Git.Server/Repositories/RepositoryTab.cs:126-128,196-208`; `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs:37-55,67-78`; `ReferenceReader.cs:40-58`
- Observation: the first load runs `CheckAsync`, then `RefreshAsync`, and so does every refresh caused by a reference or stash change. `CheckAsync` runs `for-each-ref` (same arguments), `symbolic-ref`, `rev-parse HEAD`, `stash list` (same arguments), `worktree list` and `status`. `RefreshAsync` then starts `stash list`, `for-each-ref`, `remote`, `symbolic-ref` and `rev-parse HEAD` again before `git log`. Four of those five are repeats. Measured on the generated history: the first page took 1,262-1,356 ms, a no-change check 227-256 ms, and a check plus refresh 1,185-1,209 ms. At 27-41 ms per git start on Windows ([analysis-001](analysis-001.md)), the repeats cost about 110-160 ms on the first rows and on every graph refresh.
- Proposed improvement and benefit: keep the raw outputs in `RepositoryCheck` (references text, head, stash text) and let `RefreshAsync` take that check and parse it instead of reading again. This removes four process starts from both paths. It also makes the snapshot and its baseline come from the same reads, so the ordering comment at `RepositoryTab.cs:126` is no longer needed.
- Behavior-preservation risks: a moving reference between the check and `git log` behaves as today, because the reads are already sequential. `ReferenceReader.ReadAsync` keeps its own reads for callers without a check.
- Evidence type: totals measured. The saving is computed from the measured cost per process start and was not measured separately.
- Verification / measurement plan: the existing refresh and graph endpoint tests. Task 5.1 times the first page and a refresh on git/git. Apply together with, or instead of, ANALYSIS-005 if 5.1 misses a target.
- Relationship: complements ANALYSIS-005 (deferred), which runs the reads in parallel rather than removing the repeats

### ANALYSIS-034: the first snapshot is read outside the check queue

- Severity: suggestion
- Related task / requirement: 2.3, 2.4; repository-refresh "New commit from a terminal"; design 6 (lazy first snapshot)
- Locations: `src/ZeusApps.Git.Server/Repositories/RepositoryTab.cs:39,110-136,168-202`
- Observation: three things follow from `GetSnapshotAsync` running under its own `loading` semaphore while watcher checks run on `tail`:
  1. A change during the first load can be missed. Take a commit that lands after `git log` started, whose settled check finishes before the load ends. That check sees `baseline is null`, stores its newer result and returns nothing. Then the load stores its older `first` as the baseline. The snapshot lacks the commit, and nothing reloads until the next file event or the foreground check. On the generated history the load takes about 1.3 s.
  2. A tab that was never shown runs the full six-process check, about 230 ms, on every settled burst, only to store a baseline that the first load overwrites. Restored inactive tabs pay this for every change made by agents and builds.
  3. There are two ways to set `baseline` and three serializers for one repository.
- Proposed improvement and benefit: queue the first load on `tail` like a check: `GetSnapshotAsync` enqueues the load and waits for it with the request's token. In `CheckAsync`, return straight after the folder-exists test while `baseline` is null, with no git commands. A check queued during the load then compares against the load's baseline (fixes 1). Unshown tabs cost nothing (fixes 2). The `loading` semaphore and the null-baseline assignment go (fixes 3).
- Behavior-preservation risks: a request cancelled during the first load should still stop its git process (architecture "Reads are requests"), so pass the request token into the queued load. If the load is cancelled, a later check finds no baseline and does nothing, and the next request reads fresh. The folder-missing detection stays.
- Evidence type: source observation (interleaving traced). The 230 ms check cost is measured. The race was not reproduced.
- Verification / measurement plan: the existing refresh tests. Optionally, a test with the fake clock and fake source that raises an event and settles while the first graph request is blocked, if the PM wants a test for 1.
- Relationship: new

### ANALYSIS-035: restoring tabs runs a git version check for every remembered tab before the server listens

- Severity: suggestion
- Related task / requirement: 2.1; design 6 ("restoring many remembered tabs stays cheap"); repository-tabs "Restart"
- Locations: `src/ZeusApps.Git.Server/Repositories/RepositoryManager.cs:82-128,136,310-314`; `src/ZeusApps.Git.Server/LocalServer.cs:117-121`; `src/ZeusApps.Git.Core/GitVersionCheck.cs:14-37`
- Observation: `RestoreAsync` calls `CreateClientAsync` inside the loop, which runs the locator search and `git --version`, then identifies each folder, one after another. It does this inside `LocalServer.StartAsync`, before `app.StartAsync`, so the window cannot load until it ends. Measured time to the connect address: 199-207 ms with no remembered tabs, 788-846 ms with 8, about 78 ms per tab. `OpenAsync` also runs the version check on every open, about 35 ms on the first-rows path.
- Proposed improvement and benefit: create the client once per `RestoreAsync`. This roughly halves the per-tab cost and removes a few lines. Optionally identify the remembered folders with `Task.WhenAll`, which brings 8 tabs close to one process time. `OpenAsync` can reuse a client kept by the manager and look for git again only when it is null or starting git fails.
- Behavior-preservation risks: git installed or removed while the app runs is still found at the next open if the client is created again after a start failure. Tab order must follow the saved order when identification runs in parallel.
- Evidence type: measured on Windows (4 runs each). The saving is computed from the measured cost per process.
- Verification / measurement plan: `Remembered_tabs_open_again_at_start_with_a_missing_folder_and_a_git_error_as_states_of_their_own` keeps the behavior. Time the start again with the same 8-tab probe.
- Relationship: new

### ANALYSIS-036: bringing the window to the front makes a round trip through the server

- Severity: suggestion
- Related task / requirement: 2.2, 3.2, 3.3; design 10 and 11
- Locations: `src/ZeusApps.Git.Server/LocalServer.cs:24-28,45,50,60-67`
- Observation: `LocalServerOptions.BringToFront` and `LocalServer.BringToFrontAsync` have no consumer in the server. The pipe listener and the window host both live in Desktop, so the planned call goes from Desktop to the server and back to Desktop. `LocalServer` exposes both `Repositories` and a pass-through `OpenFolderAsync`, so there are two ways to open a folder. The `options` field exists only for the callback.
- Proposed improvement and benefit: drop `BringToFront` from the options, `BringToFrontAsync` and the `options` field. The single-instance code calls `IWindowHost.BringToFront` directly. Keep one way in, either `OpenFolderAsync` or `Repositories`. Design 11's mention of a `BringToFront` callback would then be removed by the PM. That is about 10 lines less, plus one indirection less for group 3.
- Behavior-preservation risks: none today, because nothing calls it.
- Evidence type: source observation
- Verification / measurement plan: build. The 3.2 and 3.3 tests are unchanged.
- Relationship: new

### ANALYSIS-037: small leftovers: an unused parameter, a default written twice and a rule tested twice

- Severity: suggestion
- Related task / requirement: 2.3, 2.4; project facts "Tests" (one test per behavior)
- Locations: `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs:95` (`options` unused); `RepositoryTab.cs:75,77` and `RepositoryManager.cs:303-308` (the `FileSystemChangeSource` and `TimeProvider.System` defaults in both); `tests/ZeusApps.Git.Tests/RepositoryRefreshTests.cs:162-176` and `:374-388` (the same `.lock` and `objects` cases)
- Observation: the endpoint mapper takes `LocalServerOptions` and never reads it. The tab's property defaults are always overwritten by the manager, which holds its own copy of the same default. `Lock_files_and_object_files_do_not_even_start_a_check` repeats the cases of `Events_under_the_object_folders_and_for_lock_files_are_ignored_and_others_are_not` through another layer.
- Proposed improvement and benefit: remove the parameter. Make the factory and the time provider constructor arguments of `RepositoryTab` without defaults. Keep one of the two filter tests: the unit test has more cases, and the tab-level one also proves the wiring. This saves about 20 lines.
- Behavior-preservation risks: none. If the tab-level test is the one dropped, the wiring of the filter is still exercised by `A_file_that_git_ignores_causes_no_notice`, which counts checks.
- Evidence type: source observation
- Verification / measurement plan: build and the test run.
- Relationship: new

### ANALYSIS-038: on Windows the watchers stop the user from renaming folders above an open repository

- Severity: suggestion
- Related task / requirement: 2.4, 5.3; design 6; project facts "Other programs ... using the same repository at the same time"
- Locations: `src/ZeusApps.Git.Server/Repositories/ChangeSources.cs:131-162`
- Observation: measured on Windows with the same `FileSystemWatcher` settings. A watched folder itself can be renamed, moved or deleted, and the watcher then raises `Error`, which leads to the missing state. Renaming any folder above it fails with "Access to the path ... is denied" while the watcher is open. That covers the folder that holds the user's repositories. It also covers the main working tree while a tab of one of its linked worktrees is open, because that tab watches `<main>/.git`. Explorer shows this as a folder in use. It ends when the tab closes. macOS FSEvents does not hold folders open (prediction).
- Proposed improvement and benefit: no code. Record one known-limitation line in `docs/architecture.md` with task 5.3, so that the cause is found quickly when it happens.
- Behavior-preservation risks: none
- Evidence type: measured on Windows with a probe in the system temp folder. macOS is a prediction.
- Verification / measurement plan: none beyond the documentation line.
- Relationship: new

## Re-verification

Not applicable: no finding was assigned for recheck.

## Assessment and limitations

- Group 2 fits the server's architecture. Every repository route needs the cookie, reads stop with their request, background checks stop when their tab closes, and the container disposes the manager at shutdown. Probes found no watcher, timer or handle leak, and the app's own reads do not wake the watcher. Nothing here blocks acceptance of group 2. ANALYSIS-030 needs a PM decision before the group 3 assignment. ANALYSIS-031 and 032 are cheapest to settle before group 4 starts.
- Guidance for the group 3 and 4 assignments, which are not findings:
  - `Program.Run` starts the server before it creates `PhotinoWindowHost`, so 3.1 must create the host first or pass a callback that reads it later.
  - `OpenFolderAsync` does not require an absolute path, so Desktop resolves a relative command-line folder against its starting folder, as the spec says.
  - The interface should ignore `RepositoryChanged` for unknown IDs, because a check can finish just after its tab closes.
  - `POST /check` returns the changed parts and also pushes them as a notice. The interface should act on the notice only, or it reloads twice.
- Not raised:
  - Queued checks are not merged. A check runs about 0.25 s, or about 1.2 s with a refresh, and the debouncer fires at most every 2 s, so the queue does not grow on these histories.
  - Two worktree tabs of one repository each hold and refresh their own snapshot. Design 6 accepted per-tab watchers, but each snapshot also costs memory. Task 5.1 could open two worktree tabs of the git/git clone to see whether it matters.
- Measurements:
  - All timings come from one Windows 11 machine with git 2.51.0.windows.2 and a Release build of the reviewed tree.
  - The history was generated with `git fast-import`, not cloned from git/git, and its graph is narrow. Task 5.1 remains the measurement of record.
  - Working-set figures are not retained heap.
  - macOS statements are predictions. No Mac was available, and CI was not run.
- Disposable data: the generated repository, the data folders and the watcher probes were in the system temp folder and were deleted. The probe scripts were in the session scratchpad. The app was run only with `--no-window` and its own `--data-dir`, and only against disposable repositories. Only the processes it started were stopped.
- Writes: none. The client refused the write of this report, so it is returned inline. No source, test, task or ledger file was changed, and nothing was committed.
