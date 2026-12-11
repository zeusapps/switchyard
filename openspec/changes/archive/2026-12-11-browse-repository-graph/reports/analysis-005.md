> Saved by the orchestrator (PM). Reviewer: code-analyzer subagent, assignment A5. Client: Claude Code 2.1.340, subagent in auto permission mode. Model: claude-opus-5-5. The client refused the reviewer's own write of this file with the message "Subagents should return findings as text". The text below is the reviewer's returned report, saved verbatim. Report number 004 was never reserved for the analyzer, so this report follows analysis-003.

# Analysis report: browse-repository-graph / A5 (milestone review of group 3)

## Review target

- Reviewer / role: A5 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.340 / subagent, auto mode / claude-opus-5-5
- Date: 2026-12-09T15:41Z
- Change root / assignment: `openspec/changes/browse-repository-graph` / A5
- Task and requirement references: tasks 3.1-3.3; [design](../design.md) decisions 10 and 11; [app-shell delta](../specs/app-shell/spec.md) "Desktop window" (scenarios Second launch, Second launch with a folder, Different data folder, Another user)
- Scope and relevant neighboring paths:
  - in scope: `src/ZeusApps.Git.Desktop/Program.cs`, `StartupOptions.cs`, `IWindowHost.cs`, `PhotinoWindowHost.cs`, `SingleInstance.cs`, `WindowActivation.cs`; `src/ZeusApps.Git.Server/LocalServer.cs`; `scripts/second-launch-check.ps1`; `tests/ZeusApps.Git.Tests/SingleInstanceTests.cs`; `.github/workflows/validate.yml`;
  - neighbors read: `RepositoryManager.cs` (restore and open), `FileLogging.cs`, `docs/architecture.md` "Things that are easy to get wrong";
  - external sources read: Photino.NET 4.0.16 and Photino.Native 4.0.22 (the pinned versions), and the .NET 10 `System.IO.Pipes` Unix sources.
- Baseline commit: c97f9a6
- Implementation identity (before): `pwsh -NoProfile -File scripts/review-identity.ps1 -Baseline c97f9a6 -Paths src tests scripts .github`
  - HEAD: c97f9a6
  - Modified (M): `.github/workflows/validate.yml`; `src/ZeusApps.Git.Desktop/IWindowHost.cs`, `PhotinoWindowHost.cs`, `Program.cs`, `StartupOptions.cs`; `src/ZeusApps.Git.Server/LocalServer.cs`
  - Untracked (?): `scripts/second-launch-check.ps1`; `src/ZeusApps.Git.Desktop/SingleInstance.cs`, `WindowActivation.cs`; `tests/ZeusApps.Git.Tests/SingleInstanceTests.cs`
  - Tracked diff SHA-256: e4980bda4222...
  - Summary: `head=c97f9a6 baseline=c97f9a6 files=10 diff=e4980bda4222 untracked=4/40c5c6e0bf11` (matches the assignment)
- Before/after identity: after the analysis the same command printed `head=c97f9a6 baseline=c97f9a6 files=10 diff=e4980bda4222 untracked=4/40c5c6e0bf11`. Identical; no unexpected mutation.
- Prior reports / rechecked findings: [analysis-003](analysis-003.md). QA rechecks ANALYSIS-036, not this report. No rechecks here.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Required checks | `dotnet build -c Release --no-restore`; `dotnet test -c Release --no-build --no-restore`; `./scripts/format.ps1 -Verify` (Windows) | Build: 0 warnings, 0 errors. 191 tests passed. Format verify exit 0. | Passed on Windows. macOS not run. |
| CI script, locally | `scripts/second-launch-check.ps1 -Executable <build output>/switchyard.exe` (Windows, `--no-window`, disposable data) | "The second launch exited with 0 and the first copy opened the folder as a tab." | Passed on Windows. It duplicates an xUnit test that CI already runs on both systems: ANALYSIS-053. |
| Pipe: macOS ownership | Read the .NET 10 `NamedPipeServerStream.Unix.cs` (`SharedServer` constructor) against `SingleInstance.TryCreate` | Without `PipeOptions.FirstPipeInstance`, the Unix server unlinks any file at the socket path and binds its own socket. | A second launch never hands over on macOS: ANALYSIS-050. Prediction from source, not run on a Mac. |
| Pipe: near-simultaneous starts (Windows) | Probe: first copy, then a second copy with a folder after 0, 0, 20, 50, 100, 150 and 250 ms; each pair has its own data folder | In all 7 runs the second copy exited 0, the first kept running and logged the hand-over. The client connects to the created instance before the owner listens and waits for the greeting (30 s budget). | No defect on Windows. On macOS the same race ends with two owners until ANALYSIS-050 is fixed. |
| Pipe: re-creation gap and busy owner | Probe: 12 simultaneous second launches against one owner, then two runs of 40 | 12: all exited 0. 40: 5 and 7 exited 2 with "could not be handed over: The operation has timed out". No launch became a second owner. | One user never starts 40 copies. The realistic form is a launch while the owner is still inside the handler: ANALYSIS-051. |
| Pipe: Unix stale-socket deletion | Read the .NET Unix client `TryConnect` and the server's `Listen(int.MaxValue)` | A live Unix listener accepts into the backlog at once, even when the owner is slow. The client's 3 s connect timeout is reached only when nothing listens (refused or missing file). A slow but live owner makes the client wait for the greeting (30 s) and exit 2; it never deletes the socket. | After ANALYSIS-050 a live owner cannot lose its socket through this path, except in the re-creation gap, which ANALYSIS-051 removes. Two launches that both find a stale socket at the same moment can both delete and bind. That is rare enough for a known-limitation line; no finding. |
| Timeouts | Read `Program` (connect 3 s, exchange 30 s) and `SingleInstance` (owner 5 s per message) | 30 s covers the owner's startup before `Listen`; restore took 78 ms per remembered tab in analysis-003. On Windows a timeout falls into the generic catch and is printed to standard error, which a GUI-subsystem process does not show. | Proportionate. The silent exit 2 on Windows is the existing startup-failure behavior; no finding. |
| Threading: `BringToFront` vs the native window | Read `PhotinoWindowHost.Run`, Photino.NET `Invoke`/`WaitForClose`, Photino.Native `Photino_Invoke` on Windows and macOS | `window` is set before `WaitForClose` creates the native window and stays set after the message loop ends. `Invoke` from another thread is unguarded in both cases. | ANALYSIS-052. Not probed with a window (the desktop is in use). |
| Threading: command-line folder vs restore | Read `LocalServer.StartAsync` and `RepositoryManager.RestoreAsync`/`OpenAsync` | `RestoreAsync` is awaited inside `StartAsync` before the server starts. `OpenAsync` is serialized by the `opening` semaphore. `Listen` starts after the command-line open. | No race. |
| Threading: disposal on exit | Read the `Main`/`Run` finally blocks and `SingleInstance.DisposeAsync` | Order on exit: the window closes, the server stops and is disposed, the logger factory is disposed, then the listener is cancelled and awaited. A handler that runs against the stopped server throws and is logged; the provider still writes after dispose. | Fine, except the unbounded await of a handler that is blocked in `Invoke`: part of ANALYSIS-052. |
| Platform: Windows P/Invoke | Read `WindowActivation.WindowsForeground` | Both signatures match: `AllowSetForegroundWindow(DWORD)` as `int`, `SetForegroundWindow(HWND)`. The sender grants the right after reading the PID and before sending the message. The owner calls `SetForegroundWindow` on the window thread. | Correct. Hint for the 3.3 hand trial: Windows grants the foreground right to a process started by the foreground process. A launch from a terminal is a child of the shell while the terminal host owns the foreground, so it may only flash the taskbar button. Try both a shortcut and `switchyard <folder>` from a terminal. Hypothesis, not measured. |
| Platform: macOS Objective-C calls (prediction) | Read `WindowActivation.MacActivation` | Separate fixed-argument `DllImport` overloads of `objc_msgSend` are the correct way to call it on arm64 and x64: it is not variadic in practice, and each call site must use the method's real prototype. `BOOL` as `I1` matches arm64 (`bool`) and x64 (`signed char`), and the runtime widens small arguments as the Apple arm64 ABI requires. The `IntPtr` return on a `void` method is harmless. The call runs on the main thread through `Invoke`. | No signature defect found. To check at milestone C: `activateIgnoringOtherApps:` is deprecated from macOS 14, where activation is cooperative, so a launch from a terminal may not bring the window forward. A bundle started from Finder or the Dock starts no second process: LaunchServices activates the running one. |
| Startup cost | Probe, `--no-window`, time until the connect address is printed, own data folder each run | No folder: 208-228 ms (6 runs). With a one-commit folder: 292-418 ms (6 runs). Second launch, whole process: 59-121 ms (12 runs), exit 0. | The pipe check takes microseconds when no owner exists, consistent with 199-207 ms in analysis-003. Creating the window host before the server costs nothing: its constructor only stores three references. The command-line open adds about 80-130 ms before the window starts; opening an 80,000-commit history took 103-134 ms in analysis-003. Moving it after the window would first show the previously active tab and then switch, so no finding. |
| Shutdown time | Probe, `--no-window`, from closing standard input to exit, one open tab | 20-23 ms (4 runs) | Without a window, the shutdown window for ANALYSIS-052 is tens of ms. With a window it also includes the WebView teardown; not measured. |
| Duplication and complexity in `Program.cs` | Inspection | Three nested try blocks in `Main`. An `int?` result plus an `out` instance with two `instance!`. The platform check is repeated in `Program` (`when (!OperatingSystem.IsWindows())`) and in `RemoveStaleEndpoint`. Two near-identical "open folder and log the outcome" sites. | Readable and correct; style only, no finding. The removable safeguards are in ANALYSIS-054. |
| Tests | Inspection of `SingleInstanceTests` against the CI script | The in-process `TryOwn` assertion passes on Unix even with ANALYSIS-050, because .NET refuses a second server for the same path inside one process. The process-level test and the CI script would both catch the defect on macOS. | ANALYSIS-050 needs no new test. The duplicate is ANALYSIS-053. |
| Architecture drift | Against `docs/development.md`, `docs/architecture.md`, design 10 and 11 | The single-instance and activation code stays in Desktop. Server lost the unused callback. No window dependency leaked. | No drift. `docs/architecture.md` will need the startup order (window host before server, pipe before log) and the two Photino lifetime rules from ANALYSIS-052; the PM owns that with task 5.3. |

## Findings

### ANALYSIS-050: On macOS every launch takes the socket over, so a second launch never reaches the running copy

- Severity: critical
- Related task / requirement: 3.2, 3.3, 5.4; app-shell "Second launch", "Second launch with a folder"
- Locations: `src/ZeusApps.Git.Desktop/SingleInstance.cs` lines 24 and 147 (at c97f9a6 plus the working tree identified above)
- Observation:
  - The server is created with `PipeOptions.Asynchronous | PipeOptions.CurrentUserOnly`.
  - In .NET 10 on Unix, a `NamedPipeServerStream` without `PipeOptions.FirstPipeInstance` first unlinks whatever exists at the socket path ("Binding to an existing path fails, so we need to remove anything left over at this location"), then binds its own socket.
  - So on macOS the second copy's `TryOwn` always succeeds. It deletes the running copy's socket file, becomes an owner itself and opens a second window.
  - The running copy still listens, but on a socket that no path points to, so no later launch reaches it either.
  - The stale-socket logic in `Program.ConnectToOwner` is never reached on macOS.
  - Windows is not affected: the instance count of 1 already makes the second `CreateNamedPipe` fail.
- Proposed improvement and benefit:
  - Create the server with `Options | PipeOptions.FirstPipeInstance`, in `TryCreate` only.
  - The client must keep `Options` without the flag, because `NamedPipeClientStream` rejects any option other than `WriteThrough`, `Asynchronous` and `CurrentUserOnly`.
  - On Unix, a bind on an existing path then throws `UnauthorizedAccessException`, which `TryCreate` already catches, and the stale-socket path in `Program` works as designed.
  - On Windows the flag does not change the behavior.
- Behavior-preservation risks: none on Windows. On macOS the stale-socket recovery becomes reachable for the first time; only a killed owner exercises it.
- Evidence type: source observation of the .NET 10 Unix implementation (`SharedServer` constructor and `Get`). Prediction for macOS; not run on a Mac or in CI.
- Verification / measurement plan: the existing process-level test `A_second_start_with_the_same_data_folder_...` and the macOS CI run (task 5.4). Before the fix, both are expected to fail on macOS, because the second copy keeps running and never exits. The in-process `Assert.Null(SingleInstance.TryOwn(name))` does not detect it, because .NET refuses a second server for one path inside one process.
- Relationship: none.

### ANALYSIS-051: The owner re-creates the pipe after each message and holds it while the handler runs

- Severity: suggestion
- Related task / requirement: 3.2; design 10
- Locations: `src/ZeusApps.Git.Desktop/SingleInstance.cs`:
  - lines 15-16: the known limitation;
  - lines 155-185: `ListenAsync`, with `await onMessage` at 166 and `current.Dispose()` / `pipe = TryCreate(pipeName)` at 178-179.
- Observation: after every message the owner disposes the stream and creates a new one. This causes three problems:
  - **The documented gap.** A new launch in that instant becomes a second owner. The original copy then logs "could not be created again" and stays unreachable for good.
  - **Dropped launches on Unix.** Disposing the only server stream closes the listening socket, so a launch already queued in the backlog is dropped and exits 2.
  - **A busy pipe while the handler runs.** The connection stays open during `onMessage`: `BringToFront` waits for the window thread and `OpenFolderAsync` runs git. On Windows any launch in that time waits for the busy instance. If it waits more than 3 s, it exits 2 without a visible message.
  - Measured on Windows: 12 simultaneous launches all succeeded; 2 runs of 40 had 5 and 7 timeouts. One user never makes such a burst; the realistic case is a launch while a handler is slow.
- Proposed improvement and benefit:
  - Keep one server stream for the owner's life.
  - After a message, or after a broken exchange once a connection was accepted, call `current.Disconnect()` and wait again. On both systems .NET supports `Disconnect` followed by `WaitForConnectionAsync`.
  - Read the message, disconnect, then run `onMessage`.
  - This removes the known limitation, the "could not be created again" branch, the `pipe` reassignment and the dropped backlog on Unix. The loop gets shorter.
- Behavior-preservation risks: `Disconnect` throws when the stream never connected, for example when `WaitForConnectionAsync` itself failed on Unix for a peer of another user. Disconnect only after a successful wait. The broken-message test keeps covering "the next sender is served".
- Evidence type: measured result (Windows burst probe) and source observation: .NET's Unix `SharedServer.Dispose` unlinks the path and closes the listening socket; `Disconnect` keeps it.
- Verification / measurement plan: the existing tests `A_second_copy_hands_its_folder_to_the_owner_which_keeps_serving` and `A_broken_or_partial_message_is_ignored_and_the_next_one_is_served`. Optionally, repeat the 40-launch probe and expect fewer timeouts. No new test needed.
- Relationship: after this change, the stale-socket path of ANALYSIS-050 is reached only for a killed owner.

### ANALYSIS-052: `BringToFront` calls Photino `Invoke` before the native window exists and after its message loop ended

- Severity: warning
- Related task / requirement: 3.3; app-shell "Second launch", "Close"
- Locations:
  - `src/ZeusApps.Git.Desktop/PhotinoWindowHost.cs` lines 38-42 and 48-56;
  - `src/ZeusApps.Git.Desktop/Program.cs` lines 54 and 127;
  - `src/ZeusApps.Git.Desktop/SingleInstance.cs` line 106.
- Observation:
  - `window` is assigned before `WaitForClose()` and is never cleared.
  - `instance.Listen` starts before `RunWithWindow`, and the listener runs until `Main`'s final `finally`.
  - Photino.NET 4.0.16 `Invoke` calls `Photino_Invoke(_nativeInstance, ...)` from any non-UI thread without checks. As `docs/architecture.md` notes, the native window exists only once `WaitForClose` runs.
  - **Case 1, startup** (from `window = created` until `Photino_ctor` returns):
    - Windows: `Photino::Invoke` reads `_hWnd` through a null instance. That is an access violation, and the process ends with no log line.
    - macOS (prediction): `dispatch_sync` waits until the run loop starts, which is harmless.
  - **Case 2, shutdown** (after `WaitForClose` returns and before the listener is cancelled, which is after the server has stopped):
    - Windows: `Photino::Invoke` posts to the destroyed window, ignores the failed `PostMessage` and waits forever on its condition variable.
    - macOS (prediction): `dispatch_sync` to the main queue waits for the main thread, which is blocked in `instance.DisposeAsync()`.
    - Either way, `DisposeAsync` awaits the blocked listener without limit, so the process never exits.
    - Its pipe instance stays connected, so every later launch on Windows waits 3 s and exits 2 with no visible message. The user cannot start the app until they end the leftover process in Task Manager.
  - **Trigger:** a second launch that arrives a few tens of ms into window creation, or while the app is closing (for example "close and start again", or a double-click repeated after a pause). Both windows are narrow, but the outcome is a crash or a stuck process.
  - A double-click with no pause is not affected: the probe showed the hand-over finishing a few ms after `Listen`, while `window` is still null.
- Proposed improvement and benefit, three small changes:
  1. Assign `window` in the window-created handler instead of before `WaitForClose`.
  2. Set it to null when `WaitForClose` returns.
  3. Stop waiting for a handler that cannot be cancelled: `DisposeAsync` cancels and disposes the pipe without awaiting the listener, or awaits it with a short bound. The process ends anyway; thread-pool threads do not keep it alive.

  Changes 1 and 2 remove the crash and almost all of the time in which the hang can start. Change 3 removes the remaining check-then-invoke race at close. The existing `Close()` uses the same pattern, but only the smoke test calls it, after the interface is ready, so it needs no change beyond the shared field.
- Behavior-preservation risks: `Observe`, `Save` and `PickFolderAsync` already handle a null `window`. The window-created handler runs on the window thread before the message loop starts, so an `Invoke` posted right after it waits for the loop, as today.
- Evidence type: source observation of the pinned Photino.NET 4.0.16 (`Invoke`, `WaitForClose`) and Photino.Native 4.0.22 (`Photino_Invoke`; `Photino::Invoke` on Windows and macOS; `WM_DESTROY` handling). Not reproduced, because a probe would need a real window on the user's desktop.
- Verification / measurement plan: the smoke test and the 3.3 hand trial on Windows. Optionally, on a machine that is not in use: start with a window, send hand-overs in a loop during start and during close, and check that the process exits and that the next launch owns the pipe. No automated test needed (project facts: start the real window only for the smoke test).
- Relationship: none. ANALYSIS-051's "disconnect before `onMessage`" shortens the time the pipe stays busy but does not remove the hang.

### ANALYSIS-053: The second-launch CI script repeats an xUnit test that CI already runs on both systems

- Severity: suggestion
- Related task / requirement: 3.3, 5.4; project facts "Tests: one test per behavior"
- Locations:
  - `scripts/second-launch-check.ps1` (the whole file, 71 lines);
  - `.github/workflows/validate.yml` (the two "Second launch hands its folder over" steps, 12 lines);
  - `tests/ZeusApps.Git.Tests/SingleInstanceTests.cs` (`A_second_start_with_the_same_data_folder_hands_over_the_folder_and_exits_0_and_another_data_folder_runs_separately`).
- Observation:
  - The xUnit test starts the real built executable twice with `--no-window` and its own data folder. It checks exit 0 and the tab opened in the first copy, and it also checks the separate data folder.
  - `dotnet test` runs in both the Windows and the macOS CI jobs, and the macOS script step runs the same build output as the test. The script adds no behavior.
  - On Windows the script also runs the self-contained published build. The pipe code is the same there, and the smoke test already covers starting that build.
  - As written, the script also leaves two empty temporary files per run (`GetTempFileName` for `GIT_CONFIG_GLOBAL`), and it deletes its folder right after `Kill` without waiting for the process to exit.
- Proposed improvement and benefit: remove the script and both workflow steps (about 85 lines), and point task 3.3's "verify in CI on macOS" at the xUnit test. If the PM keeps the script, put the git configuration file under `$root` and call `WaitForExit` after `Kill`.
- Behavior-preservation risks: on macOS the failure output would then come from the test log (`.trx`, already uploaded on failure) instead of the app log the script prints. Adding the app log to the test's failure message would replace that if wanted.
- Evidence type: source observation.
- Verification / measurement plan: CI on both systems still runs the xUnit test (task 5.4).
- Relationship: none.

### ANALYSIS-054: Checks against senders that are not Switchyard

- Severity: suggestion
- Related task / requirement: 3.2; project facts "Scope of robustness" (attackers who already run as the same user are out of scope)
- Locations:
  - `src/ZeusApps.Git.Desktop/SingleInstance.cs` lines 21 and 128-131 (the length bound and `InvalidDataException`);
  - `src/ZeusApps.Git.Desktop/Program.cs` lines 148-152 (the `IsPathFullyQualified` check);
  - `tests/ZeusApps.Git.Tests/SingleInstanceTests.cs`: the first two raw messages in `A_broken_or_partial_message_is_ignored_and_the_next_one_is_served`.
- Observation:
  - Only the same user can reach the pipe (`CurrentUserOnly`), and its name is hashed from the data folder.
  - Switchyard always sends `Path.GetFullPath` output with a matching length. A negative or oversized length, or a relative path, can only come from another program of the same user.
  - A killed or timed-out Switchyard sender produces a short read, which the catch-all in `ListenAsync` already handles.
  - So about 10 lines of product code and two test cases exist for a case the user does not hit.
- Proposed improvement and benefit: keep the catch-all and the "ends in the middle of the text" test case, which stands for a killed sender. Drop the length bound, the relative-path check and the two other raw cases. The protocol then reads as "length, bytes" with nothing extra.
- Behavior-preservation risks: a garbage length from a foreign program would allocate up to 2 GB or fail, and a relative path would resolve against the owner's folder. Project facts put both out of scope. If the PM prefers to keep the 4-line length bound as cheap insurance against a protocol change between development builds, drop only the path check.
- Evidence type: source observation.
- Verification / measurement plan: the remaining hand-over and partial-message tests.
- Relationship: none.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| none | - | QA rechecks ANALYSIS-036 (Q5), per the assignment. | not performed |

## Assessment and limitations

- **Scope covered:** tasks 3.1-3.3 on the identified target: the pipe protocol, races, timeouts, threading against Photino's window lifetime, disposal, the Windows and macOS platform calls, startup cost, the CI script and `Program.cs` complexity.
- **Overall:**
  - On Windows the single-instance design is sound: the race probes, the 191 tests and the CI script all passed there.
  - The blocker is ANALYSIS-050: on macOS the second launch does not work at all. The macOS CI run is expected to show this.
  - ANALYSIS-052 is a narrow crash and hang around window creation and close, with a small fix.
  - ANALYSIS-051, 053 and 054 are simplifications: they remove a documented limitation, a duplicate test path and out-of-scope checks.
- **Predictions, not measured:** everything stated for macOS (ANALYSIS-050, the macOS half of ANALYSIS-052, the Objective-C signatures and the deprecated activation call), and the Windows terminal-launch foreground hint.
- **Probe safety:** no probe minimized, focused or moved a window. All probes used `--no-window`, disposable data and repository folders in the system temp folder, and isolated git configuration. Every process I started was stopped, and my folders were removed.
- **Not performed:** a probe of ANALYSIS-052 with a real window (the desktop is in use); browser tests and interface unit tests (no interface change in this target).
- **Writes:** no unexpected writes. The client refused the write of this report. The probe scripts are in the session scratch folder outside the repository.
- **Decisions for the orchestrator:**
  - whether ANALYSIS-050 and ANALYSIS-052 are fixed before the 3.3 hand trial;
  - whether to keep the CI script (ANALYSIS-053);
  - how much of ANALYSIS-054 to drop.
