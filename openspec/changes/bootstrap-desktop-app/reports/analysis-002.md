> Saved by the orchestrator. The reviewer's write was refused by its client, so its returned text is stored here verbatim.
> Reviewer: A2 / code-analyzer. Client: Claude Code 2.1.340, subagent, auto mode. Model: claude-opus-5-5.
> Refusal as reported by the reviewer: "The client refused my write of the report file". The exact client message was not quoted in the return.

# Analysis report: bootstrap-desktop-app / 002

## Review target

- Reviewer / role: A2 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.340 / subagent, auto mode / claude-opus-5-5
- Date: 2026-12-09T09:55Z
- Change root / assignment: `openspec/changes/bootstrap-desktop-app` / A2, milestone review of developer round D4
- Task and requirement references: [tasks](../tasks.md) 2.1, 3.1-3.4, 4.1, 4.2, 4.4, 6.2; [design](../design.md) decisions 2, 5 and 6; specs [app-shell](../specs/app-shell/spec.md) and [local-server-access](../specs/local-server-access/spec.md)
- Scope and relevant neighboring paths: `src/`, `tests/`, `ui/src/`, `scripts/`, `.github/`, `docs/architecture.md`, `docs/development.md`; the restored Photino.NET 4.0.16 and Photino.Native 4.0.22 packages
- Baseline commit: bc53993, dirty tree
- Implementation identity: `./scripts/review-identity.ps1 -Baseline bc53993 -Paths src tests ui/src scripts .github docs/architecture.md docs/development.md`, run before the analysis:
  - HEAD bc53993bd864acbbfe26474dc183d7624b78f675
  - 23 manifest entries, 2 of them untracked: `scripts/macos-window-check.ps1` and `src/ZeusApps.Git.Desktop/PhotinoWindowHost.cs`
  - tracked diff SHA-256 7ea636e3b3bb7c67511e29f5a8c172a065211457eab53ebf0db5ff019eb75b94
  - `Summary: head=bc53993 baseline=bc53993 files=23 diff=7ea636e3b3bb untracked=2/e9e10ed09854`
- Before/after identity: the same command after the analysis printed the same summary line, which is also the expected one.
- Prior reports / rechecked findings: [analysis-001](analysis-001.md): ANALYSIS-001, 002, 003, 004, 009, 011, 017

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Security structure | Read `LocalServer.cs`. Ran the built `switchyard.exe --no-window` with a disposable data folder and requested 11 path spellings with GET and POST, without a cookie | 401 for `/API/info`, `/%41pi/git`, `/api/%69nfo`, `/api/info/`, `/api//info`, `/x/../api/info` and `/%2e%2e/api/info`. 403 for `/aPi/LiVe` and `/api/live/negotiate` without an Origin. `/api%2Finfo` and `/` returned the 477-byte interface page (200) with no data. Exit code 0 | ANALYSIS-001 verified |
| Tests | `dotnet test -c Release --no-build --no-restore`, using binaries newer than every changed source file; `npm test` in `ui/` | 87 of 87 .NET tests and 79 of 79 interface tests passed | Windows only |
| Window library | Package metadata and lock file; selector and symbol names in the shipped `osx-arm64` `Photino.Native.dylib`; UTF-16 strings in `Photino.NET.dll` | The native library has `run`, `setActivationPolicy:`, `applicationShouldTerminate:` and `setMinSize:`, and no `WKWebsiteDataStore` or data-store selector. The managed messages include `.Load(`, `.SetLogVerbosity(` and "Close cannot be called until after the Photino window is initialized" | ANALYSIS-003 code verified; ANALYSIS-024. The client refused to install a decompiler, so no managed method bodies were read |
| macOS check | Read `scripts/macos-window-check.ps1`, the macOS job, `AppHub.InputSeen` and `LiveConnection.reportFirstInput` | See ANALYSIS-020 to 023 | **Not run on macOS** |
| Placement | Read the `WindowPlacement.cs` diff, its tests and `PhotinoWindowHost.Place` | The minimum is scaled on Windows and logical on macOS. A smaller size is raised to the minimum before it is fitted to the screen, and a screen smaller than the minimum wins | No defect; screens with different scales are in the assessment |
| Duplication / simplification | Searched for leftovers of InfiniFrame and of the removed options | Only test data and history remain | ANALYSIS-026 |
| Performance | Inspection | Routing now runs before the credential check, which costs nothing noticeable for one local user. Nothing was measured | No finding |

## Findings

### ANALYSIS-020: The macOS check reads "the window is not there yet" as "access refused", and passes

- Severity: warning
- Related task / requirement: 6.2; design decision 6; ANALYSIS-003
- Locations: `scripts/macos-window-check.ps1:58`
- Observation: the pattern that marks the check as blocked includes the bare code `-1719`. That is Apple's `errAEIllegalIndex`. System Events returns it for two different situations:
  - "osascript is not allowed assistive access. (-1719)", the real refusal;
  - "Can't get window 1 of process ... Invalid index. (-1719)", when the window does not exist yet.

  With access granted, the first query normally runs before the window exists. The script then prints "System Events refused access" as a CI warning and exits with 0. It does the same if the window never appears at all, which was InfiniFrame's failure on Apple Silicon. In both cases the check gives no evidence and names the wrong reason.
- Proposed improvement and benefit: match only the refusal: `assistive access|-25211|-1743`. An "Invalid index" answer then keeps the loop waiting, and a window that never appears fails after the time limit. One line changes.
- Behavior-preservation risks: if another macOS version words the refusal differently, the step fails instead of warning. That failure is visible, and its text names the cause.
- Evidence type: source observation. The error texts come from Apple's Apple Event error codes and common System Events output. **Not run on macOS.**
- Verification / measurement plan: the first macOS CI run. Its log shows either the window's numbers or a warning that quotes "assistive access".
- Relationship: new

### ANALYSIS-021: Reading the screen size through Finder needs a second permission, and a refusal fails the job

- Severity: suggestion
- Related task / requirement: 6.2; design decision 6
- Locations: `scripts/macos-window-check.ps1:71-72`
- Observation: `tell application "Finder"` needs automation permission for Finder, which is separate from the System Events permission. Without it, osascript returns -1743. The script then fails with "The screen size could not be read" (exit code 1), although the same refusal from System Events only gives a warning.
- Proposed improvement and benefit: read the screen without Apple Events, for example with `osascript -l JavaScript` and `ObjC.import("AppKit")` to read `NSScreen`. Alternatively, treat -1743 here the same way as at line 58. Either way, one permission decides whether the check runs, and the script stays about the same size.
- Behavior-preservation risks: `NSScreen` counts from the bottom left, while System Events gives the window position from the top left. Use only the width and height, or convert the coordinates.
- Evidence type: source observation; not run on macOS
- Verification / measurement plan: the first macOS CI run
- Relationship: new; same script as ANALYSIS-020

### ANALYSIS-022: The click may reach the page without going through the window's event loop

- Severity: suggestion
- Related task / requirement: 6.2; design decision 6; ANALYSIS-003
- Locations: `scripts/macos-window-check.ps1:88`; `ui/src/app/core/live-connection.ts:77-83`
- Observation:
  - System Events `click at {x, y}` finds the accessibility element at that point and performs its press action, and returns that element. It does not send a mouse event through the window server.
  - Accessibility requests are served by the run loop even without `[NSApp run]`, which is exactly the loop InfiniFrame lacked. WebKit may answer the press with simulated mouse events.
  - The page reports the first `pointerdown` or `keydown` and does not say which one it was. So the click could make the check pass while real input is lost.
  - `keystroke` does send a real key event to the frontmost app. On its own it shows that the event loop delivers input.
- Proposed improvement and benefit: send only the key press and listen only for `keydown`. Remove the click and the `pointerdown` listener. The check then shows what it claims, with less code.
- Behavior-preservation risks: mouse input is no longer checked separately on macOS. It goes through the same event loop as the keyboard, and the milestone C trial still clicks by hand.
- Evidence type: hypothesis about how System Events and WebKit behave; **not run on macOS**
- Verification / measurement plan: on the first macOS CI run, log which kind of event arrived before deciding.
- Relationship: new

### ANALYSIS-023: Input that arrives before the live connection is up is lost for good

- Severity: suggestion
- Related task / requirement: 6.2
- Locations: `ui/src/app/core/live-connection.ts:79-81`; `scripts/macos-window-check.ps1:79-82`
- Observation:
  - `report` removes both listeners before it calls `hub.invoke("InputSeen")`, and it ignores a failed call. SignalR refuses `invoke` while the connection is still starting.
  - The script waits for "A connect token was accepted", which is logged before the page has loaded and connected, and then sleeps a fixed 3 seconds.
  - On a slow hosted Mac the key press can therefore arrive before the connection. The check then fails with "the page did not report any input" although input worked.
- Proposed improvement and benefit: remove the listeners only after `invoke` succeeds, about two lines. Optionally, log the `Ready` call and let the script wait for that line instead of sleeping. Timing then cannot fail the CI run.
- Behavior-preservation risks: until the connection is up, each input makes one failed call, and the listeners stay until a call succeeds.
- Evidence type: source observation; the timing on a hosted Mac is a hypothesis and was not measured
- Verification / measurement plan: if the fix is made, a unit test with a hub that is not connected yet: the first key press fails and the second is reported.
- Relationship: new

### ANALYSIS-024: `docs/architecture.md` no longer matches the code on two points

- Severity: suggestion
- Related task / requirement: 7.1; 3.1; design decision 5
- Locations: `docs/architecture.md:33` and `:37`; design decision 5; `src/ZeusApps.Git.Server/LocalServer.cs:139-163`, `:186`, `:204`, `:208`
- Observation:
  - Line 33 says "Every `/api` request needs that cookie". The code's rule is broader, and it is the one later steps must follow: every endpoint needs the cookie unless it is marked `PublicEndpoint`. Only `/connect` and the interface files are marked, and a guard test enforces this.
  - Line 37 and design decision 5 say the webview's files are in the data folder. On macOS, Photino has no setting for WebKit's data store: the native library references no data-store selector, and `SetTemporaryFilesPath` only affects WebView2 on Windows. WKWebView therefore keeps its data under the user's `~/Library` on every run, including CI and test runs with `--data-dir`.
- Proposed improvement and benefit: state the `PublicEndpoint` rule in one sentence. Add one line saying that on macOS the webview data is in the user's Library folder, not in the data folder. This is a known limitation and needs no code.
- Behavior-preservation risks: none
- Evidence type: source observation; the macOS storage location is inferred from the library's symbols and was not tried
- Verification / measurement plan: review the edited lines. At milestone C, look for a `switchyard` folder under `~/Library/WebKit` on the tester's Mac.
- Relationship: new

### ANALYSIS-025: The window may first open at the system's default position and then move

- Severity: suggestion
- Related task / requirement: 4.2
- Locations: `src/ZeusApps.Git.Desktop/PhotinoWindowHost.cs:22-40`
- Observation: the builder gets only the estimated size. The saved position and the maximized state are applied in the window-created handler. If the library shows the window before that handler runs, the user would see it appear in one place, move, and then maximize, at every start. The InfiniFrame host passed the saved position to its builder for this reason. Whether Photino shows the window first could not be determined, because the managed code could not be decompiled.
- Proposed improvement and benefit: when a placement was saved, also pass the estimate's X and Y with `SetLocation`, and `SetMaximized(estimate.Maximized)`, to the builder, about three lines. The handler still corrects both once the screens are known.
- Behavior-preservation risks: a saved position on a screen that no longer exists is used for a moment before the correction, as the InfiniFrame host also did.
- Evidence type: hypothesis; not observed
- Verification / measurement plan: on Windows, start twice by hand with a saved, maximized placement and watch the first frame. Skip the change if the window does not move.
- Relationship: related to ANALYSIS-005 (deferred)

### ANALYSIS-026: Test data for the removed options

- Severity: suggestion
- Related task / requirement: 4.4; ANALYSIS-011
- Locations: `tests/ZeusApps.Git.Tests/StartupTests.cs:22-23`
- Observation: `--smoke-timeout 5` and `--smoke-test-bad-token` were added as cases of "unknown option". `--unknown` already covers that behavior, so these two cases repeat it and keep the names of the removed options alive.
- Proposed improvement and benefit: remove the two lines.
- Behavior-preservation risks: none; the parser has no special case for them.
- Evidence type: source observation
- Verification / measurement plan: the remaining startup tests pass
- Relationship: leftover of ANALYSIS-011

## Re-verification

All rows were checked against `head=bc53993 baseline=bc53993 files=23 diff=7ea636e3b3bb untracked=2/e9e10ed09854`.

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | the identity above | The server uses `CreateEmptyBuilder` and `UseRouting`. `CheckSenderAsync` (Host, Origin, fetch metadata) runs before routing. `CheckEndpointAsync` runs after it: it lets through only `PublicEndpoint` endpoints and requires the Origin for `RequiresOrigin`. `/connect` and the fallback are the only public routes, and the test `Only_the_connect_exchange_and_the_interface_files_...` guards that. In my probe of the built program, every differently written `/api` path gave 401, and the live path without an Origin gave 403. `/api%2Finfo` reaches only the public fallback and returns the interface page without data. The rule "a request that matched nothing needs the cookie" never applies in practice, because the fallback matches every path. The protection comes from route precedence, which is correct | verified |
| ANALYSIS-002 | the identity above | `CreateEmptyBuilder`, `UseKestrelCore` and `AddRoutingCore` are in place. The new test `Settings_files_in_the_current_folder_and_ASP_NET_variables_do_not_change_the_server` uses a `Kestrel:Endpoints` settings file, `ASPNETCORE_URLS`, `DOTNET_URLS` and logging variables, and it passed in my run | verified |
| ANALYSIS-003 | the identity above | `PhotinoWindowHost.cs` replaces the InfiniFrame host. The lock file pins `Photino.NET` to `[4.0.16, 4.0.16]`; `Photino.Native` resolves to 4.0.22 under locked restore. The macOS native library references `run` and `setActivationPolicy:`, which fits `[NSApp run]`. `SetLogVerbosity(0)` comes before `Load(startUrl)`, and the library logs `.Load(`, so the token is no longer printed. Placement runs in the window-created handler, position before size, which also settles the order point of ANALYSIS-005. Real input on a Mac is still unverified, and the CI check meant to show it has ANALYSIS-020 and 022 | verified for the code; macOS input **not run** |
| ANALYSIS-004 | the identity above | `The_working_folder_is_used` now compares only the last path segment, a new GUID, which is the same whether reached through `/var` or `/private/var`. It passes on Windows | verified by reading; macOS not run |
| ANALYSIS-009 | the identity above | `docs/architecture.md:57-60`, "Rules for later steps", holds all three points: reads stop with their request; writes and network commands return at once and go to a per-repository queue keyed by git's common folder; cancelling a write is an explicit action. That is the rule the finding asked for, so keeping it unchanged is enough | verified |
| ANALYSIS-011 | the identity above | Both options are gone from `StartupOptions`, `Program` and `smoke-test.ps1`. The timeout is a fixed 30-second `SmokeTest.Timeout`, and `WaitAsync` is `interfaceReady.WaitAsync(timeout, timeProvider)` with a catch, as proposed. Two lines of test data remain (ANALYSIS-026) | verified |
| ANALYSIS-017 | the identity above | `.SetIgnoreCertificateErrorsEnabled(false)` and `.SetGrantBrowserPermissions(false)` are in the builder | verified by reading; the clipboard check is QA's |

## Assessment and limitations

**Overall.** D4 is a clear improvement in structure:
- The credential check is now protected by default and depends on the matched endpoint, not on how the path is written. That is the right shape for steps 2-11, which add endpoints, and the guard test makes any new public endpoint a deliberate choice.
- The window host swap stayed inside `Desktop`, as design decision 1 intended.
- The cleanup of the smoke test and its options removed code.

No architectural drift against `docs/development.md` was found.

**`InputSeen`.** A hub method and a log line that exist only for the CI check are acceptable. They are small, need the session cookie, and are sent once per page load. The script depends on the exact wording of the log line, so that text should stay defined in one place, as the comments already say. ANALYSIS-022 and 023 make the signal trustworthy.

**The macOS job as a whole.** ANALYSIS-020 to 023 are all in one flow and together need about 15 lines. Without the fix for 020, the first macOS CI run would most likely report "access refused" whatever the window does. That is why it is a warning: it decides whether the check in task 6.2 gives any evidence for design decision 6.

**Minimum size.** On Windows the minimum is taken from the screen the window opens on:
- moved to a screen with a higher scale, the window can become smaller than 800 by 500 logical units;
- moved to a screen with a lower scale, it is held above that size.

The layout copes with smaller windows (`docs/architecture.md:54`), so this needs at most a one-line known limitation and no code.

**macOS, read only.** Two points could not be settled by reading:
- Whether Photino reports the window's `Location` and the `Monitors` work areas from the same corner of the screen on macOS. If it does not, the rule that enough of the window must be on a screen could misjudge a saved position when several screens are attached. Add a restart with a saved position to the milestone C trial.
- ANALYSIS-016 (Command+Q) is unchanged in kind. The native library has `applicationShouldTerminate:` and binds Quit to `terminate:`. It stays deferred to milestone C.

**Not performed.**
- Nothing was run on macOS, and the real window was not opened.
- Photino's managed method bodies were not read, because the client refused to install a decompiler. Conclusions about Photino rely on strings and symbols in the shipped binaries.
- Nothing was measured for performance.

**Unexpected writes.** None in the reviewed paths; the identity matched before and after. The probe used a disposable data folder in the session's temporary area and removed it. The tests ran against existing binaries without a build. QA's concurrent files (`reports/qa-002.md` and `screenshots/qa-002-*.png`) appeared during the review; they are outside the identity paths.

**Decisions needed.** None. ANALYSIS-020 should be fixed before the first macOS CI run in task 6.3.
