# Analysis report: group-worktree-tabs / 002

Result: both findings are fixed. No new finding and no regression found in this fix. `docs/architecture.md` says what the code does.

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.357 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-23T14:31Z
- Change root / assignment: `openspec/changes/group-worktree-tabs` / analysis-002, recheck of fix round 1
- Task and requirement references: tasks 1.4 and 1.5; design decisions 5 and 6 in [design](../design.md); "Mark for uncommitted changes" in [specs](../specs/worktree-tabs/spec.md)
- Scope and relevant neighboring paths: the diff `9c88750..21de829` only; also `OpenRepository.ReadAsync`, `ReadGroup`, `GitFailureLog`, `RepositoryEndpoints.WithTab`
- Baseline commit: `be0992e`
- Implementation identity (before): `head=21de829 baseline=be0992e files=61 diff=563a90c356c4 untracked=0/e3b0c44298fc`; tracked diff SHA-256 `563a90c356c4f13600156b2de54b58834059bd0cfbbdccd558f7b86d696341d8`
- Before/after identity: the same summary line after the analysis.
- Prior reports / rechecked findings: [analysis-001](analysis-001.md); ANALYSIS-001, ANALYSIS-002

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| `git status` runs after a start | Probe A, 3 runs | See Re-verification | ANALYSIS-001 is fixed |
| Waits of the worker | Read `MarkTabsAsync`, `MarkAsync`, `ReadUnlessClosedAsync`; probe C, 22 starts | See Re-verification | ANALYSIS-002 is fixed |
| New order in `GetSnapshotAsync` | Read | See below | No finding |
| A tab that becomes active, closes or opens again during the read | Read; probe C | See below | No finding |
| Leftovers of the old mechanism | Search for `Loaded`, `LoadEnded`, `Moved()` in `src` and `tests` | No match | All removed |
| `docs/architecture.md` | Compared the two changed paragraphs with the code | | Agrees |

Not run: test suites, build, format, macOS. qa-002 owns the suites.

**The probe.** A script started a copy of the Release build with `--no-window`, a disposable data folder and repositories that it created. The build carries the commit `21de829` in its version. The script ran through `scripts/quiet.ps1`. `GIT_TRACE2_EVENT` recorded each git process. The copy, the script and the repositories are deleted, and no process is left.

- **A.** As in analysis-001: main and 14 linked worktrees (2,000 commits, 3,000 files) as remembered tabs, with the requests that the interface sends at start.
- **C.** An active tab with 150,000 commits and two small changed repositories in the background. Each scene is a new start.

**The new order in `GetSnapshotAsync`.** The check is queued before the `loading` lock is released.

- `EnqueueAsync` takes only the short `gate` lock and starts the check on another thread. The check takes the tab's write lock, never `loading`. So there is no lock cycle.
- `baseline` and the number are set before the check is queued. The check compares with this read.
- No `await` stands between the end of `ReadAsync` and the queued check. A late cancel can no longer store a snapshot without the steps that follow it.

## Findings

**No findings.**

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `head=21de829 diff=563a90c356c4` | Probe A, the same in all 3 runs: 17 `git status` runs for 15 tabs (before: 31). Each linked worktree has exactly 1. Main has 3: the first read, the check after it, and the interface's own status request. At most one linked worktree was read at a time. The sidebar's request took 0.2 to 0.7 s (before: 3.4 to 4.6 s). All tabs got the right number. | verified |
| ANALYSIS-002 | `head=21de829 diff=563a90c356c4` | Probe C, below. In every scene the other tabs got their number. | verified |

Probe C. "Others" is the time until both background tabs had a number.

| Scene | Others | History reads (`git log`) of the active tab |
| --- | --- | --- |
| No request for the history | 3.6 s | 1 |
| One request during the worker's read | 1.0 s after its answer | 1, shared |
| Request cancelled at 14 different times, 0 to 2,090 ms; 8 were cancelled, 6 were answered first | 0.6 to 3.2 s after the cancel or the answer | 1 in each start; the next request took 6 to 46 ms |
| Active tab closed during the read | 1.2 s | 1, ended by the close |
| Another tab activated during the read | 1.9 s after its graph, all three tabs | 1; the new active tab answered in 1.0 s, without waiting for the long read |
| Active tab closed and opened again during the read | 0.6 s after its graph, all three tabs | 1 ended, 1 for the new tab |
| Active tab closed while a request waits for the same read | 1.1 s | 1 ended, 1 for the waiting request |
| History that git cannot read (a missing commit) | 0.8 s | 1 by the worker, not repeated for each tab; 1 for the later request, which got git's error |
| Active linked worktree loses its `.git` file during the read | 2.3 s | not counted; the tab became `removed` with no number |

## Assessment and limitations

- Both findings can be closed. No decision is needed.
- After the user activates another tab, the worker still ends the read of the first one before it goes on. This wait ends with that read (about 2 s for 150,000 commits), so it is not the old problem.
- Known detail, no action asked: when the worker's own history read fails, the log line has only the kind of the failure, not git's message. The interface's request for the same history still logs the message.
- During the first look, one `git status` listed `ui/src/app/state/with-repositories.ts` as modified. Seconds later the list was empty, the file's diff was empty and its time was unchanged. QA was building in the same worktree. The identity did not change.
- The times come from one Windows computer under the quiet limits. Use them to compare only.
- No unexpected writes. Triage belongs to the orchestrator.
