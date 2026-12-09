> Saved verbatim by the orchestrator. Reviewer: code-analyzer subagent, Claude Code 2.1.339, model claude-opus-5-5. The client refused the reviewer's own write of this report file, so the text was returned in its final response.

# Analysis report: bootstrap-desktop-app / 001

## Review target

- Reviewer / role: A1 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.339 / subagent / claude-opus-5-5
- Date: 2026-12-08T21:17Z
- Change root / assignment: `openspec/changes/bootstrap-desktop-app` / A1, milestone review
- Task and requirement references: [tasks](../tasks.md) 1.2-4.4; [design](../design.md); specs [app-shell](../specs/app-shell/spec.md) and [local-server-access](../specs/local-server-access/spec.md); shared decisions in `docs/roadmaps/v1.md`
- Scope and relevant neighboring paths: `src/`, `tests/`, `ui/`, `scripts/`, root configuration. Tasks 5-7 are out of scope.
- Baseline commit: 1e79aee
- Implementation identity: commit 58dc2e54aa12aec2bc046095bcc9ad04b6d87a86, reviewed in a separate worktree. `head=58dc2e5 baseline=1e79aee files=72 diff=21bc8e8c396d untracked=0/e3b0c44298fc`
- Before/after identity: the summary line and HEAD are the same before and after
- Prior reports / rechecked findings: none

## Analysis performed

Probes ran in a disposable copy of the commit, outside the worktree and the main checkout, with disposable data folders and a placeholder interface page. No window was opened.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Server access | Requests without a cookie to differently written paths | `/api/info` gives 401; `/API/info`, `/Api/git` and `/%41pi/preferences` give 200 with data | ANALYSIS-001 |
| Server start | `--no-window` started from folders that hold an `appsettings.json` | Start failed, or request logging was switched on | ANALYSIS-002 |
| Process runner, background child | A program that ends at once and leaves a child holding its output for 8 s | `RunAsync` returned after 8.2 s; cancelled at 2 s, it returned a normal result | ANALYSIS-008 |
| Process runner, real git | `git status` that starts git's own fsmonitor daemon in a temporary repository | Returned in about 0.1 s while the daemon ran | No problem, git 2.51.0 on Windows |
| Process runner, many at once | 40 idle processes on 24 cores | A new thread-pool item waited 0 ms | No sign of thread starvation |
| Executable search | Runner started with the bare name `git` and a planted `git.exe` in the current folder | The planted program ran | ANALYSIS-007; the app itself passes a full path today |
| Shutdown | Standard input closed while `/api/git` waited for a hanging git | Exit code 0 after 3.2 s; the git process was gone | Works as designed |
| Window library | Source at the commit named in the 0.62.1 package; selector names in the shipped `osx-arm64` library | See ANALYSIS-003, 005, 016, 017 | Not run on macOS |
| Candidate fixes for 001 and 002 | Applied in the disposable copy, then `dotnet test` | All probes behaved; 75 of 75 tests passed | Shows that the fixes are small; not a review of a correction |

## Findings

### ANALYSIS-001: Writing the path as `/API/` skips the credential check

- Severity: critical
- Related task / requirement: 3.1, 3.3; `local-server-access`, "Per-launch credentials" and "Request without a credential"
- Locations: `src/ZeusApps.Git.Server/LocalServer.cs:104` and `:122`
- Observation: the check compares the path with `StartsWith("/api/", StringComparison.Ordinal)`, but ASP.NET routing ignores case. Without a cookie, `GET /API/info`, `/Api/git` and `/%41pi/preferences` returned 200 with data, `PUT /API/preferences` changed the stored theme, and a WebSocket to `/API/live` opened without a cookie or an `Origin`. Host, Origin and fetch-metadata checks still apply, so an ordinary web page in a current browser is still refused. Any local program is not, and later steps put git operations behind the same check.
- Proposed improvement and benefit: use `request.Path.StartsWithSegments("/api")` and `StartsWithSegments(LivePath)`, which ignore case as routing does. Two lines change.
- Behavior-preservation risks: none found; a bare `/api` then also needs the cookie.
- Evidence type: measured result
- Verification / measurement plan: add `/API/info` as one more case of the existing 401 test, and one `/API/live` attempt without a cookie to the live connection test.
- Relationship: new

### ANALYSIS-002: The server reads `appsettings.json` from the folder the app is started in

- Severity: warning
- Related task / requirement: 3.1, 3.2, 3.4; "Loopback only"; roadmap decision 8 (repository content is untrusted)
- Locations: `src/ZeusApps.Git.Server/LocalServer.cs:53`, `:46`, `:63`
- Observation: `CreateSlimBuilder` uses the current folder as content root and loads its `appsettings.json`. Started from a terminal in a .NET web repository, the app takes over that project's settings.
  - With a `Kestrel:Endpoints` section the server also bound that address. The app then ended with "Sequence contains more than one element", because `Address` expects one. The configured address could be a network one, open until the process ends.
  - With the usual `Logging` section (`Microsoft.AspNetCore: Information`), the more specific rule beat the app's filter and full request addresses were logged. Only the redaction kept the token out of the log.
- Proposed improvement and benefit: use `WebApplication.CreateEmptyBuilder` with `UseKestrelCore()` and `AddRoutingCore()`, so no outside configuration applies. Three lines replace one. This also removes the file watch on the current folder.
- Behavior-preservation risks: `appsettings.json` and `ASPNETCORE_*` variables no longer have an effect; nothing in the app uses them.
- Evidence type: measured result for both cases and for the fix with the endpoint section; a network address was not tried
- Verification / measurement plan: start `--no-window` in a temporary folder with a `Kestrel:Endpoints` section and expect a normal start with one address. The existing `--no-window` test can do this by setting its working folder.
- Relationship: new; ANALYSIS-012 depends on it

### ANALYSIS-003: The macOS window may show the page but ignore mouse and keyboard, and the smoke test would still pass

- Severity: warning
- Related task / requirement: 4.1, 4.4, and the host decision in 7.3; design decisions 2 and 6; "Desktop window"
- Locations: `src/ZeusApps.Git.Desktop/InfiniFrameWindowHost.cs:45`; InfiniFrame 0.62.1, `Platform/Mac/Core/WindowLifecycle.Cocoa.mm`, `WaitForExit`
- Observation: on macOS, `WaitForClose` runs only `NSRunLoop runMode:beforeDate:` in a loop and deliberately does not call `[NSApp run]`. AppKit delivers mouse and keyboard events through `nextEventMatchingMask:` and `sendEvent:`. Neither is in the library's source or among the selector names in the shipped `osx-arm64` binary, and the library's current main branch has the same loop. Page loading and WebSockets do not need those events, so `--smoke-test` can return 0 for a window nobody can click.
- Proposed improvement and benefit: do not record InfiniFrame as the macOS choice on the smoke test alone. Before 7.3, check one real click or key press in the window on a Mac. If input does not arrive, either run the AppKit event loop from the macOS part of the window host or use the Photino fallback. Deciding now is cheap; finding out at milestone C is not.
- Behavior-preservation risks: none for the check.
- Evidence type: source observation; that input is lost is a hypothesis, **not run on macOS**
- Verification / measurement plan: on the CI Mac, try to send a click or key to the window with the system's automation tool and have the page report it. If CI does not allow that, ask the user about trying the friend's Mac earlier, as the design's risk list already foresees. Give the CI smoke step a job timeout: if the window thread does not respond, the app's own timeout cannot close the window.
- Relationship: new

### ANALYSIS-004: The working folder test will fail on macOS

- Severity: warning
- Related task / requirement: 2.1; blocks 6.3
- Locations: `tests/ZeusApps.Git.Tests/ProcessRunnerTests.cs`, `The_working_folder_is_used`
- Observation: the macOS temporary folder is under `/var`, a link to `/private/var`. The helper reports its current folder with links resolved, and `Path.GetFullPath` does not resolve links, so the two sides differ. The product code is fine.
- Proposed improvement and benefit: have the test put a uniquely named file in the folder and let the helper report whether it exists there, or compare only the last path segment, which is a new GUID. CI then does not fail for a reason unrelated to the product.
- Behavior-preservation risks: none
- Evidence type: source observation; not run on macOS
- Verification / measurement plan: the macOS CI run in 6.3
- Relationship: new

### ANALYSIS-005: A window can be restored with its title bar off the screen, or at the wrong size

- Severity: suggestion
- Related task / requirement: 4.2; "Screen no longer available"
- Locations: `src/ZeusApps.Git.Desktop/WindowPlacement.cs:55-61`, `:79-85`, `:100-101`, `:132`; `src/ZeusApps.Git.Desktop/InfiniFrameWindowHost.cs:62-63`
- Observation:
  - Any visible part of 160 by 80 counts as on screen. A window saved at y = -600 with height 700 on an upper monitor that is now gone keeps its position. Only its bottom 100 pixels show, and the title bar cannot be reached.
  - `Place` sets the size first and the position second. If the move crosses to a monitor with another scale, the library applies the size that Windows suggests for the new scale, so the already scaled size is scaled again. This needs two monitors with different scales and a saved position that is no longer usable.
  - Overlap is calculated twice (`OverlapArea` and `Overlap`), and `NormalBoundsTracker.MonitorOf` only forwards to another method.
- Proposed improvement and benefit: test the overlap of the top 80 pixels of the window instead of the whole window; set the position before the size; keep one overlap function. The result is less code than now.
- Behavior-preservation risks: a window deliberately placed with its top edge above the screen is brought back.
- Evidence type: source observation, including the library's `WM_DPICHANGED` handler
- Verification / measurement plan: add the upper-monitor case to the existing "hardly visible" test data; restart by hand for the order of calls.
- Relationship: new

### ANALYSIS-006: A preferences file that cannot be opened for a moment is replaced by defaults

- Severity: suggestion
- Related task / requirement: 2.3; "Unreadable preferences", "Remembered preferences"
- Locations: `src/ZeusApps.Git.Core/PreferencesStore.cs:63-77`
- Observation: `IOException` and `UnauthorizedAccessException` are treated like broken JSON. If another program holds the file at start, the copy usually fails for the same reason. The app runs with defaults, and closing the window always saves, which overwrites the intact file without a copy. From step 2 on, such a file would also hold the open tabs.
- Proposed improvement and benefit: catch only `JsonException`, and let failures to read or copy the file stop the start with the existing message. The specification asks for defaults only when the file cannot be parsed. This removes code.
- Behavior-preservation risks: the app does not start while the file is locked; starting again works.
- Evidence type: source observation
- Verification / measurement plan: inspection; the existing test for broken JSON still applies.
- Relationship: new

### ANALYSIS-007: The process runner accepts a program name without a path

- Severity: suggestion; do it before step 6 adds `claude` and `codex`
- Related task / requirement: 2.1; roadmap decisions 4 and 8
- Locations: `src/ZeusApps.Git.Core/ProcessRunner.cs:36`
- Observation: git is safe today, because `GitLocator` returns only full paths and skips relative `PATH` entries. The runner itself accepts a bare name, and Windows then looks in the app's current folder before `PATH`. With the name `git` and a planted `git.exe` in the current folder, the planted program ran. The current folder is a repository when the app is started from a terminal there.
- Proposed improvement and benefit: refuse a `FileName` that is not fully qualified, in one line. Every later caller then has to search first.
- Behavior-preservation risks: none; both callers pass full paths.
- Evidence type: measured result on Windows; macOS not tried. The environment variable `NoDefaultCurrentDirectoryInExePath` hides the problem, and agent shells may set it.
- Verification / measurement plan: inspection
- Relationship: new

### ANALYSIS-008: A run lasts as long as any background program that git or a hook leaves behind

- Severity: suggestion; needed by step 5, when hooks start to run
- Related task / requirement: 2.1; roadmap decision 6
- Locations: `src/ZeusApps.Git.Core/ProcessRunner.cs:70-80`, `:107-117`
- Observation: after the program ends, `RunAsync` waits for the end of its output without a limit. A background child that inherited the output keeps it open: the probe's run took 8.2 s for a program that ended at once. With one writer per repository, a commit hook that starts a long-lived program would block every later write. Two smaller points in the same lines:
  - Cancelling during that wait gave a normal result instead of the documented `OperationCanceledException`.
  - `Kill(entireProcessTree: true)` can throw `AggregateException` when a child cannot be ended, and `Kill` does not catch it.
- Proposed improvement and benefit: when step 5 adds writes, stop reading a short time after the program has ended and return what was read. Catch `AggregateException` now.
- Behavior-preservation risks: output must not be cut off while the program itself is still running.
- Evidence type: measured result for the wait and the cancellation; source observation for the exception
- Verification / measurement plan: one runner test with a helper that leaves a child behind, added with the fix.
- Relationship: new

### ANALYSIS-009: Decide now that long and writing commands do not live inside a request

- Severity: suggestion; a rule to write down, no code
- Related task / requirement: 7.1; roadmap decisions 6 and 7
- Locations: `src/ZeusApps.Git.Server/LocalServer.cs:155-159`
- Observation: `/api/git` passes the request's cancellation token to the runner, which is right for a read. Copied to a write, a page reload would end git in the middle. The runner ends processes forcibly, so git cannot clean up, and a leftover `index.lock` blocks the next command, also for agents and terminals. In addition, browsers allow only about six HTTP/1.1 connections to one address, so a few long requests would hold up all others. This is the one part of the foundation that would be expensive to change after several steps have copied it.
- Proposed improvement and benefit: record in `docs/architecture.md`:
  - Reads are requests and stop with them.
  - Writes and network commands are started by a request that returns at once. They belong to the repository's queue, keyed by git's common folder so that all worktrees share it, and report progress and results over the live connection.
  - Cancelling a write is an explicit action.
- Behavior-preservation risks: none
- Evidence type: source observation; git's behavior when ended was not tried
- Verification / measurement plan: review of step 5 and 7 designs against the rule
- Relationship: new

### ANALYSIS-010: The interface's connection code has no place for a lost connection

- Severity: suggestion; for the developer working on 5.0 and 5.3 now
- Related task / requirement: 5.0, 5.3; "Lost connection"
- Locations: `ui/src/app/core/backend.ts`, `connectLive`; `ui/src/app/state/app.store.ts`, `start`; `ui/src/app/state/with-connection.ts`
- Observation:
  - `connectLive` returns one promise, so the store cannot learn about a later interruption or recovery.
  - `withAutomaticReconnect()` without arguments gives up after four attempts, about 42 seconds. The specification asks for recovery without user action.
  - `start` connects only after the info and git requests succeed. If the git check fails, the status stays at "Connecting" and no connection is tried.
- Proposed improvement and benefit: let the service report connection changes to the store, use a retry policy that does not end, and start the connection independently of the git check. From step 2 on, a reconnect must also reload data, because change notices sent in between are lost.
- Behavior-preservation risks: the smoke test then reports ready without waiting for the git check, which matches its purpose.
- Evidence type: source observation
- Verification / measurement plan: the tests already planned in 5.0 and 5.3
- Relationship: new; may already be solved in the running work

### ANALYSIS-011: Remove `--smoke-test-bad-token` and `--smoke-timeout`

- Severity: suggestion
- Related task / requirement: 4.4; design decision 6 names only `--no-window` and `--smoke-test`
- Locations: `src/ZeusApps.Git.Desktop/StartupOptions.cs:6`, `:16-19`, `:37-39`, `:43-46`; `src/ZeusApps.Git.Desktop/Program.cs:65`; `src/ZeusApps.Git.Desktop/SmokeTest.cs`; `StartupTests.cs`
- Observation: both options exist only to check the smoke test itself. The bad-token option also works without `--smoke-test` and then opens a normal window on a refused page. The failure result is already covered by a unit test with a fake clock.
- Proposed improvement and benefit: remove both options and use a fixed 30 seconds, about 20 lines with their test data. `SmokeTest.WaitAsync` can become `interfaceReady.WaitAsync(timeout, timeProvider)` with a catch for `TimeoutException`.
- Behavior-preservation risks: the real window can no longer be made to fail on request. Let QA finish its check of 4.4 first and keep that result as the evidence.
- Evidence type: source observation
- Verification / measurement plan: existing smoke unit tests and one normal smoke run
- Relationship: new

### ANALYSIS-012: One redaction pattern is enough

- Severity: suggestion
- Related task / requirement: 3.4
- Locations: `src/ZeusApps.Git.Server/FileLogging.cs:20-26`, `:60-68`; `tests/ZeusApps.Git.Tests/LoggingTests.cs`
- Observation: every secret is 64 hexadecimal characters, so the third pattern already removes tokens and cookie values. The first two only repeat it. The rest of the logger is about 50 lines with a size limit; a logging package would not be simpler.
- Proposed improvement and benefit: keep the logger and the 64-character pattern, and remove the other two patterns and their two test cases, about 10 lines. Do it after ANALYSIS-002, because today the redaction is what keeps the token out of the log in that case.
- Behavior-preservation risks: a secret with another shape would need its own pattern. SHA-256 commit IDs are redacted too, as they are now.
- Evidence type: source observation
- Verification / measurement plan: the existing log test. Its check that `token=` is absent still holds, because request addresses are not logged.
- Relationship: after ANALYSIS-002

### ANALYSIS-013: Small parts that nothing needs

- Severity: suggestion
- Related task / requirement: 1.2, 2.2, 2.3, 3.1, 4.1
- Locations and proposals, about 40 lines together:
  - `src/ZeusApps.Git.Core/DataFolder.cs:5-10` and its test: since .NET 8, `LocalApplicationData` already is `Library/Application Support` on macOS, according to the .NET 8 compatibility notes. Use it directly.
  - `src/ZeusApps.Git.Core/GitLocator.cs:9` and `:129-132`: `HostPlatform.Other` and its Linux locations. Linux is not in version 1.
  - `src/ZeusApps.Git.Server/LocalAccess.cs:13-40`, `:50-70`: a list of up to 100 waiting tokens. The app issues one token per run, so one token and its expiry are enough. Two tests that take a second token need a small change.
  - `src/ZeusApps.Git.Desktop/Program.cs:48`: the `stop` token source is never cancelled.
  - `src/ZeusApps.Git.Desktop/WebViewRuntime.cs:5`: the runtime version is never used; a `bool` is enough.
  - `src/ZeusApps.Git.Core/ZeusApps.Git.Core.csproj:3`: the project has no internal members to show to the tests.
- Observation: see each item.
- Behavior-preservation risks: the data folder path on macOS must stay the same; confirm it in the macOS CI run.
- Evidence type: source observation and .NET documentation
- Verification / measurement plan: build and existing tests
- Relationship: new

### ANALYSIS-014: Tests that check the same behavior twice

- Severity: suggestion
- Related task / requirement: 2.2, 2.3, 3.3; "One test per behavior" in project facts
- Locations and proposals:
  - Missing git is tested in the locator (`Missing_git_gives_null`), in the version check (`Missing_git_is_reported_as_not_found`) and at the endpoint (`The_git_check_reports_missing_git`). Keep the endpoint test. `Git_installed_after_the_first_search_is_found_by_the_same_locator` already starts with the null case.
  - `Two_data_folders_are_independent` shows only that two different paths are two files. Remove it.
  - The last assertion of the `--no-window` test in `StartupTests.cs` repeats `Tokens_and_cookies_do_not_appear_in_the_log`. Remove the assertion.
- Observation: see each item; about 35 lines.
- Behavior-preservation risks: none; each behavior keeps one test.
- Evidence type: source observation
- Verification / measurement plan: the remaining tests pass
- Relationship: new

### ANALYSIS-015: A changed lock file does not update the installed interface packages

- Severity: suggestion
- Related task / requirement: 1.3
- Locations: `src/ZeusApps.Git.Server/ZeusApps.Git.Server.csproj:13-17`
- Observation: `npm ci` runs only when `node_modules` is missing. After a pull that changes `package-lock.json`, `dotnet build` rebuilds the interface with the old packages and embeds the result without a warning.
- Proposed improvement and benefit: move `npm ci` to its own target with `package-lock.json` as input and `node_modules/.package-lock.json` as output. The size stays about the same.
- Behavior-preservation risks: one extra `npm ci` after a lock file change
- Evidence type: source observation
- Verification / measurement plan: touch the lock file and build twice; `npm ci` runs once.
- Relationship: new

### ANALYSIS-016: Quitting with Command+Q on macOS skips saving and shutdown

- Severity: suggestion
- Related task / requirement: 4.1, 4.2; "Remembered preferences", "Desktop window"
- Locations: `src/ZeusApps.Git.Desktop/InfiniFrameWindowHost.cs:31`, `:45`; `src/ZeusApps.Git.Desktop/Program.cs:54-59`
- Observation: the library's menu binds Quit to AppKit's `terminate:`, which ends the process without asking the window to close and without returning from `WaitForClose`. The placement is then not saved and the server is not stopped in order. From step 7 on, a running git command could also be left behind.
- Proposed improvement and benefit: no code now. Handle it together with ANALYSIS-003, because both depend on who runs the macOS event loop. Otherwise list it as a known limitation until milestone C.
- Behavior-preservation risks: none
- Evidence type: source observation; not run on macOS
- Verification / measurement plan: quit with Command+Q on a Mac, start again and compare the window position.
- Relationship: related to ANALYSIS-003

### ANALYSIS-017: The window library ignores certificate errors and grants browser permissions by default

- Severity: suggestion; needed by step 4, when Markdown links appear
- Related task / requirement: 4.1; roadmap decision 8
- Locations: `src/ZeusApps.Git.Desktop/InfiniFrameWindowHost.cs:23-31`
- Observation: the builder's defaults are `IsIgnoreCertificateErrorsEnabled = true` and `GrantBrowserPermissions = true`, and the app does not change them. The app's own page is not affected. The content security policy does not stop the window from following a link, so a page opened from repository content would get both.
- Proposed improvement and benefit: add `.EnableIgnoreCertificateErrors(false)` and `.EnableBrowserPermissions(false)`. Step 4 should also open links in the system browser.
- Behavior-preservation risks: copying to the clipboard from the page should be checked once after the change.
- Evidence type: source observation
- Verification / measurement plan: one smoke run
- Relationship: new

## Re-verification

Not applicable; this is the first round.

## Assessment and limitations

**Foundation.** The split into three projects, the argument-list runner with byte output, and the single preferences store suit the next steps. Nothing needs to be rebuilt:

- Streaming for log and diff can be a second method on the runner that shares its start and cancel code. Until then each result is held in memory, which is fine for `--version`.
- Many concurrent reads showed no thread problem in the probe. Step 2 can add a limit when it has a measured need.
- One writer per repository and change notices fit into Core and the existing hub. Only the rule in ANALYSIS-009 should be fixed early.
- The folder dialog is in `Desktop`, and the server cannot reference that project. Step 2 can pass it to the server as a function.

**Order.** Fix 001 before anything else uses the server, and 002 with it, since both are in one file. 004 must be fixed before the macOS CI run. 003 needs a decision before 7.3. Findings 007, 008, 009 and 017 name the step that needs them.

**For the interface work.** On Windows the library's source has no handler that enforces a minimum size while the user drags the border. The layout should not rely on the 800 by 500 minimum. This was read in the source, not tried.

**Not performed.** Nothing was run on macOS. The real window was not opened; QA covers it. Memory use with large git output was not measured.

**Unexpected writes.** None. The probes used only disposable folders, and the worktree is unchanged.

**Decision needed.** How to check real input in the macOS window before InfiniFrame is recorded as the final choice (ANALYSIS-003).
