# Analysis report: create-worktrees / 002 (recheck of fix round 1)

Verdict: **no blocking finding**. ANALYSIS-001 to ANALYSIS-006 are verified. The fix diff brings two suggestions, and both can wait: 0 critical, 0 warnings, 2 suggestions.

## Review target

- Reviewer / role: analysis-002 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-25T02:55Z
- Change root / assignment: `openspec/changes/create-worktrees` / analysis-002
- Task and requirement references: [tasks](../tasks.md) 1.1 to 3.1; [worktree-creation](../specs/worktree-creation/spec.md); [design](../design.md) decisions 1, 2, 5 and 6
- Scope and relevant neighboring paths: `git diff 5024910 3be6ae5 -- src tests ui docs`; for the third question also `RepositoryTab`, `RepositoryManager`, `RemovalManager`, `SyncManager`, `ProcessRunner`, `live-connection.ts`, `with-repositories.ts`
- Baseline commit: `e52d7ed`
- Implementation identity: `head=3be6ae5 baseline=e52d7ed files=42 diff=5081b1730db5 untracked=0/e3b0c44298fc` (tracked diff SHA-256 `5081b1730db543a962b91384588ed52f964a3b8a57bbdcfaa634ee1dfaf5403b`)
- Before/after identity: the same summary line after the analysis
- Prior reports / rechecked findings: [analysis-001](analysis-001.md), ANALYSIS-001 to ANALYSIS-006; [qa-001](qa-001.md)

## Analysis performed

The probe ran on Windows with git 2.51 through `scripts/quiet.ps1`. It used Core built from `git archive` of the target, in a temporary folder with isolated git configuration. The folder is removed, its link first.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Own step for a new branch | Read; probe | Another program's branch stays. The run's own branch is taken back when the folder is taken meanwhile | No finding |
| Path comparison through `Real` | Read; probe with a junction as parent, another case, and a short 8.3 name | All three: `Created`, and the result has git's path | No finding. It resolves only the one entry that has the branch, so it costs nothing. Case is ignored on Windows and macOS, as everywhere else in the app. A drive letter made with `subst` or mapped to a share is not resolved; not tried |
| Cancel of a fetch | Read `with-sync.ts`, `create-window.ts`, `SyncManager` | A cancel before the start was answered goes out later. After "old" a late end, a late read of the start and a failure change nothing. A closed window ignores all answers. The fetch keeps its own tab ID, so a changed tab does not matter. A closed tab ends its fetch on the server. `cancelSync` moved without a change | ANALYSIS-031 |
| Separate links request | Read | Create waits for it, a waiting Enter goes on when it arrives, and the choice of last time cannot be lost by a fast Enter. When the whole read fails, the window shows the error and Try again; the typed name is then lost. One worktree that cannot be read does not cause this | No finding |
| Parallel read of worktrees | Read | Four at a time. The result is taken in git's order, so it does not depend on which one ends first. A cancel ends all | No finding |
| One listing for each folder | Read; probe | The walk stops at the first link, so no folder behind a link is listed. A folder that cannot be listed falls back to the old look at each path | No finding. macOS only read |
| `RemembersLinks` | Read with `Remember` | Without a chosen and without a remembered link both lists are empty, and nothing is saved. In each other case the links are read | No finding |
| Architecture and design | Compared | Agree with the code. The sentence about several remotes is corrected | No finding |

## Findings

### ANALYSIS-031: "Go on with the last known state" does not fit every running fetch

- Severity: suggestion
- Related task / requirement: 2.1; design decision 2; follows QA-003
- Locations: `ui/src/app/state/with-sync.ts` `cancelStartFetch` and `readSync`; `ui/src/app/layout/overlays/create-window.ts` `goOnOld`
- Observation: The window's own fetch is recognized by the last request that this tab sent (`requests`), and that entry stays after the operation ended. Two rare cases follow:
  1. A fetch that the tab only found through the backend (`readSync`) gets the old entry. When the tab's last request was a fetch of one remote, a normal Fetch of another tab of the repository is cancelled. One way: Fetch runs in another tab, New worktree says that an operation is running, then Try again, then Go on. Nothing is lost, and Fetch can be started again.
  2. A normal Fetch that the user started on a remote that never answers is not cancelled. After Go on, Create waits behind it in the write queue. The window says "Creating…" and cannot be closed until git ends that fetch.
- Proposed improvement and benefit: cancel whatever run of the kind `fetch` the tab has, without the look at `requests`. The user has just said not to wait for a fetch, and a fetch can be repeated. This is less code and ends both cases. If a normal Fetch must go on, delete the entry in `readSync` before `begin`; that ends only the first case.
- Behavior-preservation risks: with the first form a normal Fetch can end by this choice. Pull, push and Update all branches still go on.
- Evidence type: source observation
- Verification / measurement plan: reading, and the present browser test with the silent server.

### ANALYSIS-032: The check of the open tabs after a creation runs one tab at a time

- Severity: suggestion, can wait; best done together with ANALYSIS-007
- Related task / requirement: 1.2
- Locations: `src/ZeusApps.Git.Server/Repositories/CreationManager.cs`, the `finally` of `CreateAsync`; the same loop in `RemovalManager.cs` 270 to 280
- Observation: Each tab runs about six git reads side by side, and then reads its history again, because the new branch changed the references. The next tab starts only after that. The answer to the window waits for all of them. Six tabs of a small repository: 3.2 to 5.6 s one after the other, 2.1 to 2.5 s three at a time (busy computer, half of the processors).
- The loop has a second weakness: when the check of one tab throws something that it does not catch itself, the locks of the tabs after it are never released, and their next write waits for ever. No such error was found by reading.
- Proposed improvement and benefit: `Task.WhenAll` over the held tabs, three or four at a time, each with its own `try`/`finally` that releases its lock. This is safe: each tab has its own repository object, lock and baseline, the tab list is sent under its own lock, and the watchers already check several tabs at the same time today.
- Behavior-preservation risks: more memory at the same moment in a very large repository, so keep the limit. The queue must be released only after all checks, as now.
- Evidence type: measured result for the reads; source observation for the locks
- Verification / measurement plan: the present creation and removal tests, and the same measurement again.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 (QA-002) | `3be6ae5` | Probe: the outcome is `Failed`, git's message says that the branch exists, nothing is named as left, the branch is there | verified |
| ANALYSIS-002 | `3be6ae5` | Read: a new branch sends `read().start.commit`, the value that the window shows. The server makes the branch at exactly the commit that it gets. The new unit test has a check with a later commit | verified by reading; the test is in QA's run |
| ANALYSIS-003 (QA-001) | `3be6ae5` | Probe: a folder below a junction, `Created` with the real path. The new endpoint test also covers the tab, the links and the removal | verified |
| ANALYSIS-004 | `3be6ae5` | Probe: one folder with 5000 ignored files 0.3 to 0.4 s, before 0.8 to 1.4 s. All of 10 worktrees 1.8 to 3.0 s, before 6 to 13 s for 7. The name field no longer waits for it, and it is read once instead of twice before Create | verified |
| ANALYSIS-005 | `3be6ae5` | Read: `refusal` is kept apart from the message of a check and goes when the user types | verified by reading |
| ANALYSIS-006 | `3be6ae5` | Read: the group buttons and the completion call `edited()`, which drops the waiting Enter | verified by reading |

## The creation that took 33 seconds

This is an explanation to test, not a finding.

- The server's path has no retry and no timeout near 30 s. It waits only for the write queue, for each tab's lock, for the lock around opening a tab, and for git. The waits of the removal (100 ms steps) are not on this path.
- One limit of 30 s is near it: the live connection. The interface sets no value of its own, so the default of the installed SignalR client applies: it drops the connection when it hears nothing for 30 s (`DEFAULT_TIMEOUT_IN_MS`). The interface then connects again after 0.5 s.
- The new tab reaches the window **only** through this connection (`with-repositories.ts`: "The new list does not come from the answer"). The answer of the creation alone shows no tab. So a connection that stalled just before the creation would add about 30 s to a normal run of about 3 s, which fits. What would stall it on the same computer is not known; the computer was short of memory in this step.
- The other candidate is a plain stall of the computer during one of the many git starts.
- How to tell them apart when it happens again: the app's log has "Creation of a worktree ended" with a time. When it comes early and the tab late, the connection is the cause; "The interface is ready" then appears a second time. When it comes late, git or a lock is. No code is needed for this.

## Assessment and limitations

- The fixes are small and in the right places. I recommend no further fix round for the two suggestions. The first form of ANALYSIS-031 is one condition less, if the file is opened again anyway.
- ANALYSIS-007 and ANALYSIS-008 are deferred and were not looked at again. ANALYSIS-032 belongs to ANALYSIS-007.
- Not verified: the test suites (QA runs them), macOS, a `subst` or mapped drive, a real stalled live connection, and the 33 s run itself.
- Unexpected writes: none.
