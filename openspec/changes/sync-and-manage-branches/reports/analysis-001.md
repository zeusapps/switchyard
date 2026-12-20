# Analysis report: sync-and-manage-branches / Analysis 1 (milestone, groups 1 and 2)

## Review target

- Reviewer / role: Analysis 1 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, subagent spawned by the PM session, auto mode; model `claude-opus-5-5` (role default)
- Date: 2026-12-19T23:57Z (the night of 2026-12-20 in the ledger's local dating)
- Change root / assignment: `openspec/changes/sync-and-manage-branches`, assignment "Analysis 1" in [findings.md](findings.md)
- Task and requirement references: tasks 1.1–1.5 and 2.1–2.5 in [tasks.md](../tasks.md); design decisions 1–5 in [design.md](../design.md); [remote-sync](../specs/remote-sync/spec.md) ("Progress and cancel", "Credentials and failures"), [branch-management](../specs/branch-management/spec.md), [stashing](../specs/stashing/spec.md), [tag-management](../specs/tag-management/spec.md)
- Scope and relevant neighboring paths: the 23 files of the target under `src` and `tests`; read as neighbors at `b9ec5c6`: `src/ZeusApps.Git.Server/Repositories/DraftManager.cs`, `RepositoryTab.cs`, `RepositoryManager.cs`, `RepositoryEndpoints.cs`, `ChangeSources.cs`, `src/ZeusApps.Git.Core/Repositories/WriteQueue.cs`, `src/ZeusApps.Git.Server/LocalServer.cs`, `src/ZeusApps.Git.Desktop/Program.cs`, `docs/architecture.md` (step 6 write queue, own-write notice, "Rules for later steps"), and, read only for the caller of `/check`, `ui/src/app/state/app.store.ts` and `ui/src/app/core/repository-service.ts`
- Baseline commit: `b9ec5c6`
- Implementation identity (before): `pwsh -File scripts/review-identity.ps1 -Baseline b9ec5c6 -Paths src tests` → HEAD `b9ec5c6699861663c1ab04338b9146c87a0991c5`; 23 files (6 modified, 17 untracked); tracked diff SHA-256 `cb573a448a2a4436a723d3f39cd37f1a4122e430d17e4e16b65c0f7f68a89a63`; `Summary: head=b9ec5c6 baseline=b9ec5c6 files=23 diff=cb573a448a2a untracked=17/b03d59005360` (matches the assignment)
- Before/after identity: after the analysis the same command printed the same summary line, `Summary: head=b9ec5c6 baseline=b9ec5c6 files=23 diff=cb573a448a2a untracked=17/b03d59005360`. No unexpected mutation.
- Prior reports / rechecked findings: none. PM-001 to PM-003 and the deviations accepted under "Build 1" are known and are not reported again.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Concurrency: lock order | Followed every taker of `WriteQueue`, the tab lock (`OpenRepository.tabLock`), `refreshing` and `RepositoryTab.loading` | `OpenRepository.WriteAsync` takes queue → tab lock → write → `AfterWrite` (which may take `refreshing`); the watcher takes only the tab lock; `GetSnapshotAsync` takes `loading` → `refreshing`; nothing takes the queue or the tab lock after `refreshing` | No lock cycle, so no deadlock between network work, watcher checks, quick writes in any worktree tab, tab close or shutdown. Holding the tab lock for the whole network operation has a responsiveness cost: ANALYSIS-001 |
| Concurrency: tab close and shutdown | Traced `RepositoryManager.CloseAsync` → `RepositoryTab.Dispose` → `TabClosed` → `SyncManager.CancelFor`, and `Program.cs` → `LocalServer.StopAsync` → `DisposeAsync` → `SyncManager.Dispose` | Tab close stops the tab first, so a waiting watcher check ends and the cancelled sync's `AfterWrite` returns at once; `CancellationTokenSource.Cancel` runs the runner's `Kill` registration synchronously | Ends correctly. At app close, Kestrel's graceful stop waits up to `ShutdownTimeout` (3 s) for requests held behind the network operation before the container disposes `SyncManager`: part of ANALYSIS-001 |
| Concurrency: exactly one `SyncFinished` | Read `SyncManager.RunAsync` and `StartAsync` | Every path out of `repository.SyncAsync` is caught (cancel, the five expected exception types, then any exception); the final message goes through the same channel after the progress messages; progress written after `Complete()` is dropped by `TryWrite`; a refusal in `StartAsync` removes the entry and starts nothing | Exactly once holds, and progress never follows the end. The final message can arrive before the 202 body, and it names only the starting tab: ANALYSIS-002 |
| Cancel and races | Read `GitClient.RunNetworkAsync`, `ProcessRunner.RunStreamingAsync`, `SyncManager.CancelAsync` | `ThrowIfCancellationRequested` after the run turns a cancel that arrives just after git ended into `cancelled`, even if the push went through; the tab's own check that follows still shows the true state | Accepted as is: a window of milliseconds, and the lists are right. No finding |
| ProcessRunner changes and existing callers | Diff of `ProcessRunner.cs`; read every caller of `RunStreamingAsync` (`HistoryReader`, `FileDiffReader` ×2, `DraftInput`, `ProcessRunner.RunAsync`) | The segment reader runs only when `OnErrorSegment` is set (network work only). The only change for other callers is that the wait for the readers after a cancel is now bounded at 2 s. When it runs out, a consumer may still run against the disposed process; every consumer writes only to locals of a call that has already thrown, and the leftover task ends with `ObjectDisposedException`, which is not observed | Sound. The unbounded wait was worse (a hook's orphan could hold a read forever). No finding |
| Reuse: SyncManager and DraftManager | Side-by-side reading | `ActiveSync`/`ActiveDraft`, `CancelAsync` with a 5 s wait, `CancelFor`, `Dispose`, the `TabClosed` wiring: about 45 lines are the same | ANALYSIS-004 (optional) |
| Reuse: RefWriter, SyncRunner and RepositoryWriter | Reading, `grep` for `GitCommands.Remotes` and the upstream reads | `RepositoryWriter.Checked` and `Message` are reused (made `internal`), which is right. The remote list is read and split in two places, the upstream of a branch in two places (`for-each-ref` with different fields), and `DeleteBranchAsync` checks its hash twice | ANALYSIS-005, ANALYSIS-006 |
| Hash guard pattern | Read `RefWriter.ExpectAsync` and its callers; compared with step 6's `PatchGuard` | Consistent: one `rev-parse` inside the queue, one sentence ("The … changed; look again."), a full hash required. It is check-then-act: the app's own writes cannot come between, but another program can in the time of one git start | ANALYSIS-003 (documentation only) |
| URL redaction coverage | Traced every text that leaves network work: outcome messages, progress DTOs, the rejected outcome's fields, the log lines in `SyncManager`, the 409 refusals before 202, `RepositoryTab`'s refresh log; probe of git's own behaviour | Every outcome message passes `UrlRedactor` at `SyncManager.RunAsync` (line 201) and the log line uses that text; progress carries only a phase matched by `[A-Z][A-Za-z ]*`; `remoteBranch` is `remote/branch`. The synchronous 409 path (`PlanAsync` before 202) is not redacted, but it runs only local commands (`git remote`, `for-each-ref`, `rev-parse`) whose messages carry no URL. Measured: git 2.51 removes the user info itself in "unable to access" and "Authentication failed" ([probe](analysis-001-git-url-probe.txt)) | Coverage is complete for every text that can carry a URL. The redaction runs up to three times on one message (ANALYSIS-005), and one test cannot fail (ANALYSIS-007) |
| macOS portability: code | Reading | `Kill(entireProcessTree: true)` is supported on macOS; hooks get their mode bits; paths go through `RepositoryPath`; no Windows-only API in Core or Server. Decision 5's "standard input is closed, so nothing waits for a terminal" does not cover `ssh`, which opens `/dev/tty` itself | ANALYSIS-008 (hypothesis, not run on a Mac) |
| macOS portability: test scripts | Read `RemoteTestSupport`, `SyncSafetyTests`, `SyncEndpointTests`, the hook tests in `BranchWriteTests` | `#!/bin/sh` with `touch`, `sleep`, `echo >&2` and `exit`; `UnixFileMode` set off Windows; forward-slash paths; `git-upload-pack` is found through git's own exec path; the 127.0.0.1 servers bind to port 0 | Portable as written. Not run on a Mac |
| Locale | `grep` for `LANG`/`LC_ALL` in `src`, `tests`, `docs`; probe of git's language on this machine | No locale is set anywhere. `ProgressParser` and `ProgressParser.Clean` recognise English phases only; the porcelain words `[rejected]`, `non-fast-forward`, `fetch first` and `stale info` are not translated by git. git here speaks English | A translated git would only lose the progress percentage. The user does not hit this; no finding |
| Performance | Counted git processes per write from source | A branch delete starts 7 git processes (guard, two for HEAD, guard again, `rev-list --count`, `log`, `branch -D`); a sync's `PlanAsync` runs twice (accepted) and reads the remote list even where it does not use it | Hypothesis: each git start costs about 20–40 ms on Windows. Not measured. Part of ANALYSIS-005 and ANALYSIS-006 |
| Tests: same behavior twice | Listed every test of the 10 new test files and compared the endpoint tests with the Core tests | Two endpoint tests repeat Core behavior; one Core assertion cannot fail | ANALYSIS-007 |
| Build, tests, format | Not run | QA 1 is running the suites on the same `bin`/`obj` folders at the same time, and a parallel Release build could break its run. Build 1 reported a Release build with 0 warnings and 627/627 tests; every finding below rests on source reading or on the probe | Not performed, for that reason |

## Findings

### ANALYSIS-001: Network work blocks the tab's checks, so `/check` requests hang and can stall Cancel

- Severity: warning
- Related task / requirement: 2.2; remote-sync "Progress and cancel" ("while the interface stays responsive", "SHALL be cancellable", "Closing the tab or the app SHALL cancel the network work"); design decision 1
- Locations (at the reviewed identity):
  - `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs:128-157` (`WriteAsync` holds the tab lock for the whole write) and `:268-269` (`SyncAsync` is a `WriteAsync`)
  - `src/ZeusApps.Git.Server/Repositories/RepositoryTab.cs:177-204` (`EnqueueAsync` chains every check behind the previous one; `CheckAsync` waits for the tab lock)
  - `src/ZeusApps.Git.Server/Repositories/RepositoryManager.cs:326-345` (`CheckNowAsync` awaits `tab.EnqueueAsync()`)
  - `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs:124-125` (`POST /api/repositories/{id}/check`)
  - `ui/src/app/state/app.store.ts:294-301, 463-470` at `b9ec5c6` (every `focus` and every `visibilitychange` to visible sends one `/check`; the answer is not used)
  - `src/ZeusApps.Git.Server/LocalServer.cs:101` (`ShutdownTimeout` 3 s)
- Observation: in step 6 the tab lock was held for a quick write, so a watcher check of the same tab waited milliseconds, or a few seconds for a slow hook. Network work now holds it for the whole operation, which can last minutes, or for as long as a sign-in window waits for the user. Meanwhile:
  1. Every `POST /check` of that tab is held open on the server until the operation ends. The interface sends one or two on each return to the window. The design itself expects the user to switch windows during a push ("A credential helper's window can open behind the app's window").
  2. The window reaches the server over plain HTTP/1.1 on 127.0.0.1, and Chromium-based WebView2 (and WebKit) open at most six connections per host. Held `/check` requests, plus quick writes that wait in the queue by design ("Waiting for push…"), can fill all six. After that every request of the interface queues in the browser, including `DELETE …/sync/{operationId}`. Cancel then cannot reach the server until git ends by itself, and git does not end while a sign-in window is open.
  3. Watcher checks pile up in the `tail` chain, one per debouncer firing (at most every 2 s while the working tree keeps changing). After the operation they all run one after another, each with five or six git processes, although after the first one finds nothing new.
  4. At app close, `server.StopAsync()` waits up to 3 s for the held requests. The network work is cancelled only afterwards, by `SyncManager.Dispose`, so the push goes on for those seconds after the window closed.
  No deadlock follows, because no lock cycle exists (see "Analysis performed").
- Proposed improvement and benefit (in order of value, each small):
  - (a) In `RepositoryManager.CheckNowAsync`, do not wait when a write of that tab is running: answer `[]` at once, because the write's own check publishes the changes when it ends. For example, `OpenRepository` exposes `IsWriting` (the tab lock is taken) and `CheckNowAsync` returns `[]` when it is set. This changes about 5 lines and keeps the existing `/check` tests, which call it while idle (`RepositoryGraphEndpointTests.cs:73,119`, `RepositoryRefreshTests.cs:367,387`). Benefit: no request hangs because of network work, and Cancel always gets a connection.
  - (b) Optional: let `RepositoryTab.EnqueueAsync` keep at most one check waiting (return the pending one instead of chaining another). This is about 10 lines and removes the pile-up after long operations.
  - (c) Optional: cancel running network work when the host starts stopping (`IHostApplicationLifetime.ApplicationStopping`), not only in `Dispose`, so closing the app ends git first. About 3 lines.
  - The interface side (Build 2) should send at most one waiting quick write per repository. That is outside this target and is noted for the PM.
- Behavior-preservation risks: (a) A `/check` during a write no longer reports parts. The interface ignores them (`repository-service.ts` `check` returns `void`). (b) A check that was asked for while another one waits is folded into it; it still runs after the latest event. (c) None beyond the order of shutdown.
- Evidence type: source observation for 1, 3 and 4; performance/interaction hypothesis for 2 (the six-connection limit is the browser's documented HTTP/1.1 behavior; the pool was not measured in the app).
- Verification / measurement plan: a server test with the slow fetch of `SyncEndpointTests.SlowFetch`: start a fetch, wait for the marker, send `POST /check` and assert that it answers while the fetch still runs (fails today, passes after (a)). For 2, a browser check in the trial: start a slow fetch, focus and unfocus the window six times, then press Cancel. Today Cancel should hang; after (a) it should not.
- Relationship: new. It extends the step 6 rule in `docs/architecture.md` ("a long hook in another tab does not freeze it") to the same tab. Task 5.2 should state the chosen behavior.

### ANALYSIS-002: `SyncFinished` can come before the 202 answer, and it names only the starting tab

- Severity: suggestion
- Related task / requirement: 2.2, 4.1; remote-sync "Progress and cancel" ("the repository's other writes SHALL wait for it and SHALL say what they wait for")
- Locations: `src/ZeusApps.Git.Server/Repositories/SyncManager.cs:107-109` (`Task.Run` before the ID is returned), `:182`, `:212` (`Id` is `tab.Id`); `:77-80` (`StateOf` is keyed by the repository, so it already answers for every worktree tab)
- Observation: (1) The operation runs on the pool before `StartAsync` returns its ID, and the hub and the HTTP answer use different connections. A fast operation (a refusal found again in the queue, or a fetch from a local remote) can therefore deliver `SyncProgress` or `SyncFinished` before the interface knows the `operationId`. `DraftManager` has the same order. (2) Progress and the outcome carry the ID of the tab that started the operation. Another worktree tab of the same repository, whose writes wait in the same queue, cannot tell from the hub that it waits for a push.
- Proposed improvement and benefit: no server code is needed. Build 2 should (1) match sync messages by tab `id` and accept an `operationId` it has not seen yet, and (2) for a tab whose write waits, ask `GET /api/repositories/{id}/sync`, which already answers by repository. One line in the architecture text (task 5.2) should state both rules.
- Behavior-preservation risks: none on the server.
- Evidence type: source observation.
- Verification / measurement plan: a store unit test (interface) that delivers `SyncFinished` before the start promise resolves.
- Relationship: new; contract note for Build 2.

### ANALYSIS-003: The hash guard is check-then-act against other programs

- Severity: suggestion
- Related task / requirement: 1.1, 1.2, 1.4; design decision 3; project facts "No loss of commits, uncommitted work or stashes" and "other programs … using the same repository at the same time"
- Locations: `src/ZeusApps.Git.Core/Repositories/RefWriter.cs:134-142` (`ExpectAsync`), `:266-284` (`DeleteBranchAsync`: guard, then `branch -D`), `:305-309` (tag delete), `:329-339` (stash pop/apply/drop by index)
- Observation: the guard reads the ref with `rev-parse`, then a second git process acts by name or index. The app's own writes cannot come between, because both run in one queue slot. A terminal or an agent can, in the time of one git start (tens of ms). Then `branch -D` may delete a branch that just moved (and git deletes its reflog with it), or `stash drop stash@{n}` may drop a stash that a `git stash` in a terminal pushed down to that index. Git has an atomic form only for refs (`git update-ref -d <ref> <old>`). It would fit tag delete, but for branches it would skip `branch -D`'s refusal for a branch checked out in another worktree and leave the `branch.<name>.*` settings behind. Stash commands have no expected-value form at all.
- Proposed improvement and benefit: no code. Add one known-limitation line to `docs/architecture.md` in task 5.2: the guard protects against a stale view and against changes before the request, not against another program writing in the same instant. This follows "a rare path gets a one-line known limitation".
- Behavior-preservation risks: none.
- Evidence type: source observation; the size of the window is a hypothesis (one git start).
- Verification / measurement plan: none needed for a documentation line.
- Relationship: new. PM-002 is the same question for delete on a remote, where git's lease closes the window.

### ANALYSIS-004: SyncManager repeats DraftManager's operation bookkeeping

- Severity: suggestion
- Related task / requirement: 2.2; design decision 1 ("modelled on `DraftManager`")
- Locations: `src/ZeusApps.Git.Server/Repositories/SyncManager.cs:113-148, 217-252` and `DraftManager.cs:115-144, 229-260`
- Observation: about 45 lines are the same in both: the private `ActiveSync`/`ActiveDraft` class (ID, cancellation source, `Task`, `Cancel` that ignores `ObjectDisposedException`, `Dispose`), the cancel-and-wait-5-s method, the cancel of a closed tab's work, and `Dispose`. They differ in the key (repository against tab), the final messages and the message channel.
- Proposed improvement and benefit: optional. Extract one Server-internal `LongOperation` class (ID, tab ID, token, task, `Cancel`, `CancelAndWaitAsync(TimeSpan)`, `Dispose`) and use it in both managers. This removes about 35 lines and gives one place for a rule such as ANALYSIS-001 (c). Two users is the minimum where this pays off. Do it only if the fix round touches both managers anyway, or when a third kind of long work arrives.
- Behavior-preservation risks: the draft's per-tab key and the sync's per-repository key must stay; the draft and sync end events stay as they are.
- Evidence type: source observation.
- Verification / measurement plan: the existing draft and sync endpoint tests unchanged.
- Relationship: new.

### ANALYSIS-005: SyncRunner has dead code, an argument sentinel and repeated redaction

- Severity: suggestion
- Related task / requirement: 2.3, 2.4, 2.5; design decisions 2 and 5
- Locations: `src/ZeusApps.Git.Core/Repositories/SyncRunner.cs:162, 176-178` (`UpstreamInfo.Gone`), `:296-302` (`PushRefAsync` takes one list and splits it at `"--"`), `:184-193, 328-332` and `src/ZeusApps.Git.Server/Repositories/SyncManager.cs:201` (redaction), `SyncRunner.cs:88` (remote list read for every kind)
- Observation:
  1. `UpstreamInfo.Gone` is filled from `%(upstream:track,nobracket) == "gone"` and read nowhere. Pull detects a gone upstream with `rev-parse @{upstream}`. The word is also translated by git.
  2. `PushRefAsync` receives options and refspecs in one list with `"--"` as a marker, looks for it and builds the command around it. The delete call has no marker and goes down the other branch of the code. Two parameters (`options`, `refspecs`) would build one command shape for all three callers.
  3. A push failure is redacted in `MessageOf`, again in `PushMessage` (around the already-redacted text and the porcelain lines, which hold only ref names), and again in `SyncManager.RunAsync`. One call at the server boundary (line 201) covers every outcome and log line. The Core calls are needed only if Core's `SyncOutcome` keeps its documented promise ("never holds the user info of a URL"), and one Core call (in `MessageOf`) is enough for that.
  4. `PlanAsync` runs `git remote` for pull, and for a push with an upstream, where the list is not used. That is one git start per plan, and the plan runs twice per operation.
- Proposed improvement and benefit: delete `Gone` and the field it reads (about 3 lines); give `PushRefAsync` two lists (about 6 lines fewer, one code path); drop the redaction inside `PushMessage` (1 line); read the remote list only in the branches that use it (one git start fewer per pull or push, twice per operation).
- Behavior-preservation risks: none for 1 and 3. For 2, the argument order must stay `push --progress --porcelain [options] -- <remote> <refspecs>`; for delete, `--delete` must stay an option. For 4, fetch and pick-remote still need the list.
- Evidence type: source observation; the cost of a git start is a performance hypothesis.
- Verification / measurement plan: `SyncTests` and `SyncSafetyTests` unchanged.
- Relationship: new.

### ANALYSIS-006: RefWriter repeats its guard on delete and has its own copies of two readers

- Severity: suggestion
- Related task / requirement: 1.2; design decisions 2 and 3
- Locations: `src/ZeusApps.Git.Core/Repositories/RefWriter.cs:266-284` and `:244-248` (`DeleteBranchAsync` calls `ExpectBranchAsync`, then `ReadLostAsync`, which calls `ExpectBranchAsync` and `RequireHash` again), `:190-191` and `SyncRunner.cs:67-68` (the remote list read and split twice), `RefWriter.cs:198-201` and `SyncRunner.cs:165-179` (a branch's upstream read with `for-each-ref` twice, with different fields and parsing)
- Observation: a delete starts the same `rev-parse` twice. Two small readers exist twice in the two new Core classes.
- Proposed improvement and benefit: split `ReadLostAsync` into the guarded public read and an unguarded inner count that `DeleteBranchAsync` calls after its own guard (one git start fewer per delete). Move `ReadRemotesAsync` and one `ReadUpstreamAsync(branch)` (full name, remote name, remote ref) into a shared Core helper used by both classes (about 15 lines fewer, one parser each).
- Behavior-preservation risks: the `branches/lost` endpoint must keep refusing a moved hash; checkout of a remote branch must keep comparing the upstream's full name.
- Evidence type: source observation; time per git start is a performance hypothesis.
- Verification / measurement plan: `BranchWriteTests`, `RefNameTests` and `SyncTests` unchanged.
- Relationship: new.

### ANALYSIS-007: Endpoint tests repeat Core behavior, and one redaction assertion cannot fail

- Severity: suggestion
- Related task / requirement: 1.2, 2.3, 2.5; project facts "One test per behavior. Do not test the same policy again through another layer."
- Locations:
  - `tests/ZeusApps.Git.Tests/SyncEndpointTests.cs:148-170` repeats `SyncTests.cs:248-277` (rejected push with its remote branch and last fetched hash, then force push with that lease)
  - `tests/ZeusApps.Git.Tests/RefEndpointTests.cs:23-54` repeats the lost count and subjects of `BranchWriteTests.cs:166-190` and the moved-hash refusal of `RefNameTests.cs:82-103`
  - `tests/ZeusApps.Git.Tests/SyncSafetyTests.cs:110-125`, the `anonymous` half (lines 116, 120-122)
- Observation: the endpoint tests run the same git scenario again through the server. The server's own part is the mapping: 202 and 409 statuses, the DTO field names, and passing `lease` through. Measured: git 2.51 already removes `user:token@` from its own "unable to access" and "Authentication failed" messages ([probe](analysis-001-git-url-probe.txt)). The `anonymous` fetch in `SyncSafetyTests` therefore passes whether or not `UrlRedactor` runs. The redactor is really tested by the `UrlRedactor` theory and by `SyncEndpointTests.A_URL_with_user_info_in_a_failure_is_shown_and_logged_without_it`, whose hook prints the URL itself.
- Proposed improvement and benefit: keep the endpoint tests for the mapping only. For example, the rejected endpoint test asserts the DTO fields of one rejected push and drops the force-push round trip, which `SyncTests` covers. The ref endpoint read test asserts statuses and field names, not counts and subjects again. In the sign-in test, drop the `anonymous` fetch and its three assertions, and keep the "terminal prompts disabled" half. This saves two slow-remote round trips and about 25 lines.
- Behavior-preservation risks: none for the product. The DTO mapping of `remoteBranch` and `remoteHash` must stay asserted somewhere.
- Evidence type: measured result (the probe); source observation (the duplication).
- Verification / measurement plan: run the suites after trimming; coverage of the redactor stays with the two tests named above.
- Relationship: new. This is a removal, not a request for tests.

### ANALYSIS-008: On macOS, `ssh` asks in the terminal the app was started from

- Severity: suggestion
- Related task / requirement: 2.5, 5.2; design decision 5 ("standard input is closed, so nothing waits for a terminal"); remote-sync "Credentials and failures" ("git SHALL NEVER wait for an answer typed in a terminal")
- Locations: `src/ZeusApps.Git.Core/Repositories/GitClient.cs:86-93`, `src/ZeusApps.Git.Core/ProcessRunner.cs:84` (`GIT_TERMINAL_PROMPT=0` covers git's own prompts only)
- Observation: OpenSSH reads host-key confirmations and key passphrases from `/dev/tty`, not from standard input. An app started from Finder has no controlling terminal, so `ssh` fails with its message, as designed. An app started from a Terminal window (a development build, or the tester running the executable directly) passes that terminal on to `git` and `ssh`. A push over SSH with an unknown host or a locked key then waits for an answer typed in that terminal until the user cancels. On Windows the process has no console (`CreateNoWindow`), so this does not happen.
- Proposed improvement and benefit: no code, because the design rejects overriding `GIT_SSH_COMMAND`. Add one line to `docs/roadmaps/macos-checklist.md` in task 5.2: start the trial build from Finder; started from a terminal, `ssh` may ask there, and Cancel ends it.
- Behavior-preservation risks: none.
- Evidence type: performance/behavior hypothesis from OpenSSH's documented use of `/dev/tty`; not run on a Mac.
- Verification / measurement plan: on the Mac trial, start the app from Terminal, push to an SSH remote whose host key is not yet known, and observe the prompt in Terminal; repeat from Finder and observe git's failure message.
- Relationship: new.

## Re-verification

None: this is the first analysis of the change.

## Assessment and limitations

Groups 1 and 2 fit the step 6 architecture. Every write goes through `OpenRepository.WriteAsync` and refreshes with `ownWrite`. Network work follows the queue rule with no lock cycle. `SyncFinished` is sent exactly once, after the tab's own check. The `ProcessRunner` changes are confined to callers that ask for streaming, apart from a 2 s bound after a cancel that improves every caller. Every text from network work that can carry a URL passes the redactor. The code and the test scripts use nothing that is specific to Windows.

The one finding that affects the user directly is ANALYSIS-001. It is not a deadlock: it is the cost of holding the tab lock for minutes. Fix (a) is about five lines in Server, and I recommend it for the fix round together with PM-001 to PM-003. ANALYSIS-002, -003 and -008 need no server code, only a contract note for Build 2 and lines for task 5.2. ANALYSIS-004 to -007 are optional simplifications of about 80 lines in total.

Not performed: build, test and format runs. QA 1 is using the same output folders at the same time. Build 1's results are recorded in the ledger, and none of these findings depends on a run. Not run on a Mac: ANALYSIS-008 and the macOS rows above are reasoning only. The six-connection consequence in ANALYSIS-001 is a hypothesis with a measurement plan.

Writes: only this report and [analysis-001-git-url-probe.txt](analysis-001-git-url-probe.txt). The git probe ran in a disposable scratch folder outside the repository with isolated git configuration and only 127.0.0.1. Its local 401 server was a process I started with a 30-second limit, and it ended by itself. The target identity was unchanged before and after.
