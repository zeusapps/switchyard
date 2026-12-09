> Saved by the orchestrator (PM). Reviewer: code-analyzer subagent, assignment A6. Client: Claude Code 2.1.340, subagent in auto permission mode. Model: claude-opus-5-5. The client refused the reviewer's own write of this file; the reviewer reported the refusal without quoting its message. The text below is the reviewer's returned report, saved verbatim.

# Analysis report: browse-repository-graph / A6 (fix recheck of ANALYSIS-050 and ANALYSIS-052)

## Review target

- Reviewer / role: A6 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.340 / subagent, auto mode / claude-opus-5-5
- Date: 2026-12-09T15:50Z
- Change root / assignment: `openspec/changes/browse-repository-graph` / A6 (recheck of the D6 corrections)
- Task and requirement references: 3.2, 3.3, 5.4; [design](../design.md) decision 10; [app-shell delta](../specs/app-shell/spec.md): "Second launch", "Second launch with a folder", "Close"
- Scope and relevant neighboring paths:
  - Changed by D6: `src/ZeusApps.Git.Desktop/SingleInstance.cs`, `PhotinoWindowHost.cs`, `tests/ZeusApps.Git.Tests/SingleInstanceTests.cs`.
  - Regression only: `Program.cs`, unchanged since A5 (`ConnectToOwner`, `Run`, `Main`).
  - External sources: the pinned Photino.NET 4.0.16 and Photino.Native 4.0.22, and .NET 10 `System.IO.Pipes`.
- Baseline commit: c97f9a6
- Implementation identity (before): `pwsh -NoProfile -File scripts/review-identity.ps1 -Baseline c97f9a6 -Paths src tests scripts .github` gave `head=c97f9a6 baseline=c97f9a6 files=10 diff=2c6d45f47c30 untracked=4/e538eba9121d`, which matches the assignment. The build outputs were newer than the changed sources.
- Before/after identity: after the analysis it gave `head=c97f9a6 baseline=c97f9a6 files=10 diff=2c6d45f47c30 untracked=4/e538eba9121d`. Identical.
- Prior reports / rechecked findings: [analysis-005](analysis-005.md): ANALYSIS-050, ANALYSIS-052.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Required checks | `dotnet build -c Release --no-restore`; `dotnet test -c Release --no-build --no-restore`; `./scripts/format.ps1 -Verify` (Windows) | 0 warnings; 191 tests passed; format exit 0 | Passed on Windows. macOS not run. |
| Windows regression of the hand-over | The A5 probes again on the D6 build, `--no-window`, disposable data: near-simultaneous pairs (delays 0-250 ms), 12 simultaneous launches, `scripts/second-launch-check.ps1`, startup timing | 7 of 7 pairs: the second copy exited 0 and the first logged the hand-over. 12 of 12 launches exited 0. The script passed. First start: 196-211 ms without a folder, 293-313 ms with one. Second launch: 60-103 ms. | No regression. One earlier sample of 754 ms with a folder did not repeat in 4 later runs. |
| `FirstPipeInstance` and the owner's re-creation on Windows | In-process probe: a server with and without the flag, a client connected, the server disposed while the client handle stays open, then a new server | The new server was created in both cases, before and after the client closed. | The flag does not block the owner's re-creation on Windows when a sender is slow to close. |
| Remaining `BringToFront` race at close | Source: `PhotinoWindowHost` lines 42-63, `SingleInstance.DisposeAsync` lines 107-117, the `finally` in `Program.Main`, Photino.Native `Photino::Invoke` | See ANALYSIS-052 in Re-verification | Harmless: the process exits and the pipe is freed. |
| Dispose with a message in flight | In-process probe on Windows: an owner created through reflection, a handler of 300 ms or 3,000 ms, `DisposeAsync` while the handler runs, then `TryOwn` on the same name | Control without a message: `DisposeAsync` took 2 ms and a new owner was possible. 300 ms handler: `DisposeAsync` took 305 ms and a new owner was **not** possible, because the listener re-created the pipe after disposal. 3,000 ms handler: `DisposeAsync` took 1,002 ms (the bound works), and no new owner was possible after the handler ended. | ANALYSIS-070. |
| Unix stale-socket path (by reading; prediction) | `Program.ConnectToOwner` lines 65-96, `SingleInstance.RemoveStaleEndpoint`, .NET 10 Unix `SharedServer`, `NamedPipeClientStream.ConnectInternal` and `TryConnect` | See ANALYSIS-050 in Re-verification | Works as designed for a killed owner. |

## Findings

### ANALYSIS-070: A message in flight at exit lets the listener re-create the pipe after `DisposeAsync` disposed it

- Severity: suggestion
- Related task / requirement: 3.2; a regression of the ANALYSIS-052 correction (D6)
- Locations: `src/ZeusApps.Git.Desktop/SingleInstance.cs` lines 107-117 (`DisposeAsync`) and 184-185 (`current.Dispose(); pipe = TryCreate(pipeName);`)
- Observation:
  - D6 moved `pipe?.Dispose()` before the wait for the listener.
  - When a handler is running at exit and finishes within the 1 s bound, the listener goes on: it disposes `current` again and creates a new server pipe. Only then does it see the cancellation and leave the loop. Nothing disposes that new pipe.
  - Before D6, `DisposeAsync` disposed `pipe` after the listener ended, so it also disposed the re-created one.
  - Measured in-process on Windows: after `DisposeAsync` returned (305 ms), a new owner could not be created on the same name. With no message in flight, it could.
  - Effect on Windows: none. The process exits right after, and its handles close with it.
  - Effect on macOS (prediction): the re-created Unix socket is never disposed, so its file is never unlinked and stays after exit. The next launch finds it, waits the 3 s connect timeout, deletes it and takes over through the stale path. The cost is one start that is 3 s slower, and only after an exit that coincided with a hand-over.
- Proposed improvement and benefit: a one-line change in either place: dispose `pipe` again after the bounded wait in `DisposeAsync`, or leave the loop before `TryCreate` when `stop` is cancelled. Either restores the pre-D6 behavior for a handler that finishes. A blocked handler never reaches `TryCreate`.
- Behavior-preservation risks: none for the blocked case. The existing hand-over tests cover the loop.
- Evidence type: measured result (Windows, in-process probe). The macOS effect is a prediction from the .NET Unix source, where `SharedServer.Dispose` is the only place that unlinks the socket file.
- Verification / measurement plan: repeat the in-process probe: after `DisposeAsync` with a 300 ms handler, `TryOwn` on the same name must succeed.
- Relationship: introduced by the correction of ANALYSIS-052.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-050 | diff=2c6d45f47c30 untracked=4/e538eba9121d | (1) The fix: `ServerOptions = Options \| FirstPipeInstance` is used only in `TryCreate` (line 153). `HandOverAsync` keeps `Options` for the client, as .NET requires (the client rejects `FirstPipeInstance`). The options test asserts both. In .NET 10 on Unix, `FirstPipeInstance` skips the unlink and turns a failed bind into `UnauthorizedAccessException`, which `TryCreate` catches. A second copy therefore no longer takes the socket over. (2) The stale path, read end to end: a killed owner leaves its socket file, and `TryOwn` fails as above. The client's `ConnectAsync` gets "connection refused", which `TryConnect` treats as retryable, until `ConnectInternal` throws `TimeoutException` after 3 s. `RemoveStaleEndpoint` deletes `Path.Combine(GetTempPath(), "CoreFxPipe_" + name)`, the same path as .NET's `s_pipePrefix + name`, and `TryOwn` then binds. (3) A live owner keeps its socket: its listening socket accepts into the backlog at once, so the 3 s timeout is never reached while it lives. Only two moments leave no listener: the owner's own re-creation gap (already a documented limitation) and ANALYSIS-070 at exit. (4) Windows: the race, burst and script probes are unchanged, and re-creation with the flag works. | Verified on Windows (no regression). macOS by source only (prediction), to be confirmed by the macOS CI run (5.4). |
| ANALYSIS-052 | same | (1) Startup: `window` is set in the window-created handler. Photino.NET calls that handler after `_nativeInstance` is assigned and before the message loop starts. An `Invoke` from the listener therefore either sees null and is skipped, or posts to an existing window and runs when the loop starts. (2) Shutdown: `window = null` after `WaitForClose`, and `Close` and `BringToFront` work on a local copy. (3) The remaining race, a call that passed the null check while the window closes: on Windows `Photino::Invoke` waits forever on a thread-pool thread; on macOS (prediction) `dispatch_sync` waits for the main thread. (4) Why it is harmless: `DisposeAsync` now cancels, disposes `pipe` and waits at most 1 s, and then `Main` returns. `pipe` is the connected instance that the blocked handler came from, so on Windows the instance closes and on Unix the path is unlinked. No foreground managed thread exists, so the runtime exits and the blocked thread ends with the process. The blocked handler never reaches `TryCreate`, so no new pipe appears, and the next launch finds no owner and starts normally. (5) The 3,000 ms in-process probe confirmed the 1 s bound (1,002 ms). | Verified on Windows from the source and the bounded-dispose probe. The real-window case was not run (desktop in use); macOS is a prediction. The same correction caused ANALYSIS-070. |

## Assessment and limitations

- ANALYSIS-050 and ANALYSIS-052 are corrected. The close race the developer noted is harmless: the process exits within about 1 s, and the pipe is freed for the next launch.
- The reordered dispose caused one regression, ANALYSIS-070. It is harmless on Windows and, on macOS, makes one later start about 3 s slower (prediction). The fix is one line.
- Not performed: any probe with a real window (desktop in use), the smoke test (assignment: `--no-window` only), and anything on macOS.
- As assigned, the report raises no suggestions beyond defects in the corrections.
- The probe scripts stayed in the session scratch folder. Every process I started was stopped and my temporary folders were removed; a `sy-trial` folder in the temp folder is not mine and was left alone. No unexpected writes.
