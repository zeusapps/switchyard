> Saved by the orchestrator (PM). Reviewer: code-analyzer subagent, assignment A12. Client: Claude Code 2.1.341, Agent SDK subagent in auto permission mode. Model: claude-opus-5-5. The client refused the reviewer's own write with the message "Subagents should return findings as text, not write report files. Include this content in your final response instead." The text below is the reviewer's returned report, saved verbatim.

# Analysis report: browse-repository-graph / A12 (milestone review of task 5.6, recheck of ANALYSIS-150 to 153)

> Returned inline: the client refused the reviewer's own write with "Subagents should return findings as text, not write report files. Include this content in your final response instead."

## Review target

- Reviewer / role: code-analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.341 / Agent SDK subagent, auto permission mode / claude-opus-5-5
- Date: 2026-12-10T11:35Z
- Change root / assignment: `openspec/changes/browse-repository-graph` / A12
- Task and requirement references: [tasks.md](../tasks.md) 5.6 and 5.1; [design.md](../design.md) decision 13 with its two notes of 2026-12-10, and decisions 3, 4, 6, 7, 12
- Scope and relevant neighboring paths:
  - `src/ZeusApps.Git.Core/ProcessRunner.cs`
  - `src/ZeusApps.Git.Core/Repositories/{ReadGroup,CommitStreamParser,HistoryReader,OpenRepository,ReferenceReader,GraphLayout,GitClient,RepositorySnapshot,GraphRow}.cs`
  - `src/ZeusApps.Git.Server/Repositories/{RepositoryTab,RepositoryEndpoints}.cs`
  - `ui/src/app/core/repository-types.ts`, `ui/src/app/layout/graph/{graph-geometry,graph-row,graph-view}.ts`, `ui/src/app/state/fake-repository-service.ts`, `ui/src/app/layout/details-panel/details-panel.html`
  - `tests/ZeusApps.Git.Tests/{GraphLayoutTests,RepositoryGraphEndpointTests,RepositoryParallelReadTests,CommitStreamParserTests}.cs`
  - `scripts/measure-graph.ps1`, `ui/e2e/measure-graph.spec.ts`, `docs/architecture.md`, `docs/development.md`
- Baseline commit: `b121611`
- Implementation identity before the analysis (`pwsh -NoProfile -File scripts/review-identity.ps1 -Baseline b121611 -Paths scripts docs/architecture.md docs/development.md ui src tests`): `head=b121611 baseline=b121611 files=25 diff=88843b846fe3 untracked=6/0420f4388720`. This matches the expected summary.
- Before/after identity: the same command after the analysis printed `head=b121611 baseline=b121611 files=25 diff=88843b846fe3 untracked=6/0420f4388720`. Identical; no unexpected edit. QA's new `qa-010` report and screenshots appeared under `openspec/` during the review; they are outside the scoped paths.
- Prior reports / rechecked findings: [analysis-011.md](analysis-011.md): ANALYSIS-150, 151, 152, 153.

## Analysis performed

All checks ran on **Windows only** (Windows 11, 24 logical processors, git 2.51.0.windows.2, .NET SDK 10.0.115). macOS was not tried. QA was running its tests and measurements on the same machine at the same time (`dotnet test` and MSBuild nodes were active), so every time below is under contention and is only comparable within one table.

To avoid locking or replacing QA's Release binaries, the required checks ran on a copy of the reviewed working tree in temp, not in the repository.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Required checks | In a temp copy of the reviewed tree: `dotnet restore --locked-mode`, `npm ci`, `dotnet build -c Release --no-restore`, `dotnet test -c Release --no-build --no-restore`, `npm test` (ui), `./scripts/format.ps1 -Verify` | Build 0 warnings and 0 errors; .NET 209 passed of 209; interface 141 passed of 141 (16 files); format verify exit 0 | Passed. Browser tests (`npm run test:e2e`) not run: QA owns the functional run and was using the machine. |
| `ReadGroup`, `CheckAsync`, `ReadAsync` concurrency | Source inspection; console harness in temp against the reviewed Core build | Appendix §2 | Correct. Failure, cancellation and process cleanup measured. |
| Orphaned git processes | Harness counts `git.exe` processes that descend from the harness (on Windows, `cmd\git.exe` starts `mingw64\bin\git.exe`) | Appendix §2 | None after cancellation at 50, 150, 300 and 600 ms, after a consumer failure, or after a status failure beside the log. |
| Race in the first read | Probe script in temp (helpers copied from `scripts/measure-graph.ps1`) against the reviewed backend and a baseline `b121611` backend, both `--no-window` with a disposable `--data-dir` | Appendix §3 | Pre-existing defect found, now confirmed by measurement: ANALYSIS-170. Reading status beside the log adds no new race. |
| Streaming parser | Source inspection; harness reads of repositories with 1, 16 and 64 MB commit messages; a slow consumer; pipe read sizes | Appendix §1 and §4 | Correct at chunk and UTF-8 boundaries. Superlinear time on a huge single record (ANALYSIS-173). git writes one record per pipe write (ANALYSIS-171). |
| Packing | Inspection of C# and TypeScript bit layouts | — | Correct; see the ANALYSIS-150 recheck. |
| Interning | Inspection of the parser's lifetime | — | The sets are released after the read; see the ANALYSIS-153 recheck. |
| Duplication / simplification | Inspection; `grep` for callers | — | Leftovers found: ANALYSIS-172. |
| Architecture drift | `docs/architecture.md`, `docs/development.md` and design decision 13 against the code | — | Matches, with one inaccurate phrase ("64 KB chunks", folded into ANALYSIS-171). No boundary drift: Core reads, Server DTOs, interface helpers in `graph-geometry.ts`. |
| Memory headroom | D12's figures in `docs/architecture.md`; harness on a synthetic 250,000-commit repository | Appendix §1 | See the assessment. Not re-measured on git/git, because QA is doing that now. |

## Findings

### ANALYSIS-170: A change during the first read is never reported; the tab stays stale until the next file event

- Severity: warning (the same repository used by other programs at the same time always matters)
- Related task / requirement: 5.6 (the first read was restructured); decisions 6 and 7
- Locations:
  - `src/ZeusApps.Git.Server/Repositories/RepositoryTab.cs:126-128`: `baseline = first` after the read
  - `src/ZeusApps.Git.Server/Repositories/RepositoryTab.cs:195-201`: a check with `baseline is null` adopts its own result and returns no parts
  - `src/ZeusApps.Git.Server/Repositories/RepositoryTab.cs:79-89`: the watcher starts at `MarkReady`, before the first read
- Observation (measured, Appendix §3):
  - The watcher is already running while `GetSnapshotAsync` reads. An outside commit during the read wakes it. 300 ms later its check runs and finds `baseline` still null. It stores its own (newer) result and returns `[]`, so nothing is sent.
  - When the read ends, `baseline = first` overwrites that with the older references and status the read started from. No further event comes, so the difference is never noticed.
  - Probe on a 250,000-commit synthetic repository (first read about 1.6–1.7 s), commit 150 ms or 700 ms after the graph request:
    - Reviewed build: 4 of 4 runs showed no notice and no new version after 6 s. The first page still lacks the commit.
    - Control, commit after the read: notice `graph+sidebar`, version 2, commit shown.
    - Baseline `b121611`: the same miss at 700 ms (2 of 2). At 150 ms its slower read still picked the commit up.
  - **So this is not a regression of D12's round; the window has only moved.** It covers roughly the first read minus the 300 ms quiet time and one check: about 1 s on git/git. The same applies to a working-tree change: the status row stays stale.
  - It recovers on the next file event, or when the window comes back to the foreground.
- Proposed improvement and benefit: after `baseline = first` in `GetSnapshotAsync`, call `EnqueueAsync()` once. This is about one line, and it costs one cheap check (about 135 ms of git, off the request path) per tab's first read. The queued check compares against the read's own baseline, so any change during the read becomes a normal notice.
  - Alternative: enqueue only when `ChecksRun` changed during the read. This saves the check when nothing happened but adds a branch. The unconditional form is simpler.
- Behavior-preservation risks:
  - One extra check per first read.
  - If nothing changed, it finds no difference and sends nothing.
  - It must not run inside the `loading` lock, which holds for a fire-and-forget `EnqueueAsync`.
- Evidence type: measured result (reviewed and baseline builds)
- Verification / measurement plan:
  - A `RepositoryTab` test with the injected change source and time provider: raise an event while the first read is held, then expect a notice.
  - The probe in Appendix §3 shows the commit within about 1 s after the read.
- Relationship: new. It is pre-existing, and it is in code the round touched (`GetSnapshotAsync`).

### ANALYSIS-171: git flushes `git log` once per record into the pipe; `GIT_FLUSH=0` cuts the log by about 16 percent

- Severity: suggestion
- Related task / requirement: 5.6; decision 13 (first rows and refresh headroom)
- Locations:
  - `src/ZeusApps.Git.Core/Repositories/HistoryReader.cs:45-62`
  - `src/ZeusApps.Git.Core/Repositories/GitClient.cs:42-55` (the environment of the streaming call)
  - `docs/architecture.md`, Repositories, "Snapshot": "in 64 KB chunks"
- Observation (measured, Appendix §4):
  - When stdout is not a regular file, git chooses record-oriented flushing for `log` (documented under `GIT_FLUSH` in `git(1)`). Through the app's pipe, each commit is a separate write: 195,000–208,000 reads for 250,000 commits, a median of 265 bytes and at most 4,240 bytes. So the 64 KB buffer is rarely filled, and the architecture text's "in 64 KB chunks" does not describe what happens.
  - With `GIT_FLUSH=0`, git buffers fully: about 15,800 reads of about 4 KB.
  - Measured on the 250,000-commit synthetic repository, under contention:

    | Measurement | Without `GIT_FLUSH` | With `GIT_FLUSH=0` |
    | --- | --- | --- |
    | `git log` read through `RunStreamingAsync` | 1,164–1,231 ms | 970–1,020 ms |
    | Full `RefreshAsync` | 1,533–1,772 ms | 1,329–1,385 ms |
- Proposed improvement and benefit:
  - Set `GIT_FLUSH=0` in the request environment of the history log. Simplest is in `GitClient` for every read, since no read consumes records interactively.
  - Expected on git/git: roughly −100 ms on the first read and on each refresh. This is an estimate scaled from the synthetic result, not measured on git/git.
  - Change "in 64 KB chunks" in `docs/architecture.md` to "as it arrives".
- Behavior-preservation risks:
  - Output content is unchanged; only write sizes change.
  - Cancellation still kills the process.
  - The message search (`--format=%H`) also benefits.
  - Nothing in the app needs per-record latency: `--date-order` emits nothing until the walk is done. The first chunk arrived at 681 ms on the synthetic repository.
- Evidence type: measured result (synthetic repository); estimate for git/git
- Verification / measurement plan: `measure-graph.ps1` "First page" and "From the commit to the change notice" before and after, on the git/git clone.
- Relationship: new

### ANALYSIS-172: Leftovers of the old read path and a second copy of the check's command set

- Severity: suggestion
- Related task / requirement: 5.6 (ANALYSIS-151 follow-up); project facts, "two mechanisms for one job"
- Locations:
  1. `src/ZeusApps.Git.Core/Repositories/ReferenceReader.cs:40-47`: `ReferenceReader.ReadAsync`. No production caller remains (only `RepositoryReadersTests` lines 39, 58 and 73), yet the round rewrote it with a `ReadGroup`.
  2. `src/ZeusApps.Git.Core/Repositories/HistoryReader.cs:108-112`: `ReadStashesAsync`. Only test callers (`RepositoryReadersTests:91`); production uses `ParseStashes`.
  3. `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs:51` and `:57-58`: two `RefreshAsync` overloads wrapping `ReadAsync`. Production uses `ReadAsync(null)` and `RefreshAsync(check)` once each; the parameterless overload has only test callers.
  4. `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs:20-23`: the custom `Equals`/`GetHashCode` of `RepositoryCheck`. `CheckedOutput` is a record of two strings and a `HeadState` record, and every part of it is determined by the compared fields. So the synthesized record equality gives the same answers. `RepositoryTab` compares the fields one by one and never uses record equality; only `RepositoryParallelReadTests:62-66` does.
  5. `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs:75-82` and `:121-131`: the four commands references, HEAD, stashes and worktrees, and the `CheckedOutput` built from them, are listed twice, in `ReadAsync` and in `CheckAsync`.
- Observation: about 35 lines of production code exist only for tests, or repeat each other. Item 4 answers the assignment's question: ignoring `Output` cannot hide a change, because `Output` carries nothing the compared fields do not. `References` is `ReferencesText + "\n" + Branch + "\n" + Hash`, and neither a branch name nor a hash contains a newline. The override is simply redundant.
- Proposed improvement and benefit:
  - Delete 1 and 2, and point their tests at `OpenRepository.ReadAsync(null)` (its snapshot's `References` and `Stashes`) or at the internal `Build`/`ParseStashes`.
  - Keep one entry point, `ReadAsync(check, ct)`. Have `RepositoryTab` call it, and remove both `RefreshAsync` overloads (update the 6 test callers).
  - Drop the `Equals`/`GetHashCode` override.
  - Let `ReadAsync` start its first group through the same private helper as `CheckAsync`, for example `StartChecks(ReadGroup) -> (references, head, stashes, worktrees)`, with status added only by `CheckAsync`.
  - Benefit: one read path and one list of check commands, and no production code that only tests use.
- Behavior-preservation risks: none at runtime. Test updates only. `RepositoryReadersTests` keeps covering the reference parsing through `Build` or the snapshot.
- Evidence type: source observation
- Verification / measurement plan: build, the existing .NET tests, and `RepositoryParallelReadTests`, which already covers ordering, failure and equality.
- Relationship: follow-up to ANALYSIS-151

### ANALYSIS-173: A single huge commit message makes the parser rescan its carry buffer for every chunk

- Severity: suggestion (a rare path)
- Related task / requirement: 5.6 (ANALYSIS-152)
- Locations: `src/ZeusApps.Git.Core/Repositories/CommitStreamParser.cs:38-64` (`Feed` searches for NUL from the start of `pending` on every call), `:177-187` (the whole body is decoded to find a 200-character preview)
- Observation (measured, Appendix §1):
  - When one record spans many reads, each `Feed` appends the chunk and searches the whole carry buffer again, so the time grows with the square of the record's size. The whole body is also decoded to UTF-16 before `Preview` keeps 200 characters.

    | Message size | Full read | `git log` alone | Allocated | Peak working set |
    | --- | --- | --- | --- | --- |
    | 1 MB | 136–154 ms | — | 7–8 MB | — |
    | 16 MB | 630–688 ms | 380 ms | 98 MB | — |
    | 64 MB | 4.8–6.6 s | 1.0 s | 387 MB | 337–499 MB |
  - The carry buffer grows by doubling to the record size, and the decode buffer resets after the record. Both are released with the parser after the read, so nothing stays alive.
  - Real repositories do not carry commit messages of tens of megabytes, so this does not affect git/git or the user's repositories.
- Proposed improvement and benefit, either of:
  - A one-line known limitation in `docs/architecture.md`.
  - A fix of about 2 lines in `Feed`: start the NUL search at the old `pendingLength`, since the carried bytes are known to hold no NUL. That makes huge records linear. Capping the body bytes that are decoded is optional and not needed.
  - Either is acceptable under "Scope of robustness". The fix is about as small as the limitation line.
- Behavior-preservation risks: the search start must account for the records already consumed in the same call. Only the first search in a call may skip the carried bytes.
- Evidence type: measured result (synthetic repositories)
- Verification / measurement plan: the existing `CommitStreamParserTests` chunk-boundary tests; the 64 MB probe drops to about git's own time.
- Relationship: new

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-150 | `files=25 diff=88843b846fe3 untracked=6/0420f4388720` | See the notes below the table. | verified |
| ANALYSIS-151 | same | See the notes below the table. | verified (cleanup in ANALYSIS-172; pre-existing race in ANALYSIS-170) |
| ANALYSIS-152 | same | See the notes below the table. | verified (rare-path cost in ANALYSIS-173; flush behavior in ANALYSIS-171) |
| ANALYSIS-153 | same | See the notes below the table. | verified |

**ANALYSIS-150** (packed lines):
- `LayoutLine` is a `readonly record struct` over one `int`: from in bits 0–12, to in bits 13–25, color in bits 26–28, dashed in bit 29. The largest value is 2^30−1, so the sign bit is never set. It is exact as a JSON number and safe with `>>` and `&` in TypeScript.
- `graph-geometry.ts` uses the same masks and shifts. The tests pin both sides: `GraphLayoutTests` packs and clamps, `RepositoryGraphEndpointTests` checks the wire values and the stash dash, and `graph-geometry.spec.ts` unpacks.
- `GraphLayout` reuses one scratch list and stores exact arrays (`[]` when empty). The wire sends `int[]` for `lines` and `linesAbove`.
- The clamp is invisible: the graph column is clipped at 40 percent of the view, far below 8,191 lanes.
  - Only the node column (`LayoutRow.Column`) is not clamped. That inconsistency exists only beyond 8,191 lanes, so it needs no code.
  - `color & 7` relies on `GraphLayout.ColorCount = 8`. The two are adjacent in one file.

**ANALYSIS-151** (parallel reads):
- `ReadGroup.Watch` cancels the group on the first failure. Siblings end as cancelled, not faulted, because:
  - the kill comes from the token;
  - `WaitForExitAsync(token)` throws;
  - `GitClient` calls `ThrowIfCancellationRequested`.
- So `WaitAsync` rethrows the real failure with git's message. An outer cancellation is reported as cancellation.
- Every task is awaited through `Task.WhenAll` before `WaitAsync` returns or throws, so nothing is left running.
- Measured (Appendix §2):
  - A corrupt index made only `git status` fail, beside the log. The read failed in 154 ms with `GitException 'fatal: .git/index: index file smaller than expected'`; the log alone takes about 1.2 s. No git process was left.
  - Cancellation at 50, 150, 300 and 600 ms ended with `OperationCanceledException` 35–60 ms later. No git process was left.
- References, HEAD, stashes and worktrees finish before the log starts: `first.WaitAsync()` comes before `second`. The trace2 test pins this.
- Reading `status` beside the log adds no race:
  - The status baseline is only compared with the next check's status. Reading it later narrows the window instead of widening it.
  - The remaining miss is pre-existing and independent of status (ANALYSIS-170).
- A refresh now builds its snapshot from the check's own references, so the snapshot's labels and the baseline agree. Before, references were read again after the check.

**ANALYSIS-152** (streaming parse):
- The log is never held whole: `RunStreamingAsync` with a reader loop and `CommitStreamParser`.
- Records are cut at NUL and fields at 0x1f and space before decoding, which is safe because neither byte occurs inside a multi-byte UTF-8 sequence. Invalid UTF-8 decodes to at most one character per byte, so the decode buffer size holds.
- The unborn-HEAD retry uses a fresh parser. `ParseCommits(string)` is gone.
- stderr is read by its own task and stdin is closed at once, so a slow consumer cannot deadlock. It only backpressures git: a consumer pausing every MB finished 66 MB normally (Appendix §4).
- A consumer exception kills the process tree and surfaces 37 ms later. No git process was left (Appendix §2).
- `RunAsync` is now a wrapper over the streaming call. That is one mechanism, not two.

**ANALYSIS-153** (interning and lean rows):
- Hashes, names and emails go through `HashSet<string>` alternate lookups on `ReadOnlySpan<char>`. Parent hashes are the same instances as the parents' own `Hash` strings, because a parent is first seen as a parent and then hits the set as a row.
- The sets are fields of a parser local to `ReadLogAsync`. Neither the rows nor the snapshot reference them, so they are collectable when the read returns.
- `RowDto` and `GraphRow` (TS) no longer carry `parents`, `authorEmail` or `committerTime`. The only `parents` left in the interface is the details panel's `CommitSummary`.
- Stash base hashes are not interned. That is negligible.

## Assessment and limitations

- **Overall:** the round does what D12 claims, and the four rechecked findings are verified. Concurrency, cancellation, failure propagation and process cleanup are sound, and I found no orphaned git process in any probe.
- **New findings:**
  - One warning: ANALYSIS-170, pre-existing and confirmed on both builds, worth fixing before the trial because other programs commit while tabs open.
  - Three suggestions: ANALYSIS-171 (a cheap speed gain plus a doc phrase), ANALYSIS-172 (leftover and duplicated read code) and ANALYSIS-173 (a rare path).
- **Memory headroom:** this is D12's measurement, not mine.
  - 297 MB at the end of a refresh against a 500 MB budget leaves about 200 MB, or 40 percent, on git/git. That is comfortable for git/git.
  - It shrinks with history size, because the old and new snapshot coexist by design (the decision 13 note). As an estimate from D12's 184 MB and 297 MB with a runtime baseline of about 55 MB, the end-of-refresh peak grows by roughly 120 MB per 86,000 commits of git/git-like width. So a repository of about 2 to 2.5 times git/git's history would reach 500 MB.
  - In my harness the 250,000-commit synthetic history, with narrow lanes, peaked at 412–443 MB with two snapshots. That is not comparable with the backend figure.
  - The remaining large parts of a snapshot are the body previews (about 29 MB on git/git, a PM decision kept at 200 characters) and the packed lines (about 31 MB).
  - No other large allocation remains worth acting on:
    - the parser's row-list growth and the `LayoutNode` array are short-lived and about 1–2 MB;
    - `RepositorySnapshot` keeps `layoutArray` and the result list (about 0.7 MB each);
    - the baseline check keeps the references text twice (well under 1 MB).
  - Worktree tabs still multiply the snapshot (step 8).
- **Not performed:**
  - A git/git clone and the full budget re-measurement (QA is doing it).
  - Browser tests and the interface heap probe.
  - Anything on macOS.
- **Timings:** all figures are under contention from QA's concurrent runs. The synthetic repositories are linear histories with uniform messages, so absolute times differ from git/git, while the comparisons within each table hold.
- **Cleanup and safety:**
  - Everything I created in temp has been deleted: `switchyard-a12-src`, `switchyard-a12-base`, `switchyard-a12-harness`, `switchyard-a12-work` and its synthetic repositories, the probe data folders and the check logs.
  - No tools were installed.
  - I stopped one process I had started: a harness whose deliberately slow consumer ran too long. Its git child ended with it.
  - No process of mine is left running.
  - `sy-trial`, the user's repositories and the default data folder were not touched. No window was started.
- **Write:** the client refused my write of this report. It is returned inline for the orchestrator to save. The evidence is in the appendix instead of separate files.

## Appendix: probe evidence

Setup: Release build of the reviewed tree, copied to temp. Git ran with an empty global configuration and `GIT_CONFIG_NOSYSTEM=1`. The synthetic repository was a linear history of 250,000 commits with 500 distinct authors, made with `git fast-import`. The huge-message repositories had one commit with a 1, 16 or 64 MB UTF-8 message, followed by one small commit.

**§1 Reads** (harness `OpenRepository.RefreshAsync`; allocations from `GC.GetTotalAllocatedBytes`):

| Repository | Runs (ms) | Allocated (MB) | Harness peak working set (MB) |
| --- | --- | --- | --- |
| 250,000 commits | 1,573 / 1,483 / 1,536 | 221–237 | 240 after one read, 408–443 with two snapshots |
| 1 MB message | 154 / 136 | 7–8 | 39–41 |
| 16 MB message | 630 / 688 | 98 | 114–149 |
| 64 MB message | 6,604 / 4,812 | 387 | 337–499 |

`git log` alone, redirected to NUL: 380 ms for the 16 MB message and 1,036 ms for the 64 MB message.

**§2 Failure and cancellation** (250,000 commits; git processes counted as descendants of the harness):
- Cancel after 50, 150, 300 and 600 ms: `OperationCanceledException` after 85, 191, 347 and 649 ms. Git processes alive: 0 at once and 0 after 1.5 s.
- The consumer throws after its first chunk: the chunk arrived at 681 ms (`--date-order` walks everything first), and the `InvalidDataException` surfaced at 718 ms. Git processes: 0 and 0. On the 1 MB repository: thrown at 47 ms, surfaced at 86 ms.
- Corrupt `.git/index`: `ReadAsync(null)` threw `GitException 'fatal: .git/index: index file smaller than expected'` after 154 ms. Git processes: 0 and 0. The index was restored afterwards.

**§3 First-read race** (backend `--no-window`, disposable `--data-dir`, live connection open; `GET graph` started, then `git commit --allow-empty` after the delay; notices collected for 6 s, then page 0 read):

| Build | Delay | Commit done | Read done | First page has it | Notices in 6 s | Has it after 6 s | Version |
| --- | --- | --- | --- | --- | --- | --- | --- |
| reviewed | 150 ms | 237 ms | 1,716 ms | no | none | no | 1 |
| reviewed | 150 ms | 237 ms | 1,726 ms | no | none | no | 1 |
| reviewed | 150 ms | 229 ms | 1,731 ms | no | none | no | 1 |
| reviewed | 700 ms | 782 ms | 1,635 ms | no | none | no | 1 |
| reviewed (control) | 3,000 ms | 3,085 ms | 3,088 ms | no | `graph+sidebar` | yes | 2 |
| `b121611` | 150 ms | 227 ms | 2,200 ms | yes | none | yes | 1 |
| `b121611` | 700 ms | 777 ms | 2,146 ms | no | none | no | 1 |
| `b121611` | 700 ms | 775 ms | 2,125 ms | no | none | no | 1 |

In the control run, the read had finished when the commit landed: the 3,088 ms timestamp is when the probe collected the response.

**§4 Pipe behavior** (250,000 commits, 63 MB of log output, `RunStreamingAsync` with a 64 KB buffer, 5 runs each):
- Without `GIT_FLUSH`: 1,164–1,231 ms; 195,463–208,168 reads; read sizes with a median of 265 bytes and a maximum of 4,240 bytes.
- With `GIT_FLUSH=0`: 970–1,020 ms; 15,721–16,067 reads.
- Full `RefreshAsync`, 4 runs each: 1,533–1,772 ms without, 1,329–1,385 ms with.
- A slow consumer pausing after each MB finished normally: exit 0, 66,028,855 bytes, 1,672 ms.
