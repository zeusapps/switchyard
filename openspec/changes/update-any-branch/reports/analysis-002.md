# Analysis report: update-any-branch / analysis-002

## Review target

- Reviewer / role: Claude / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code, 2.1.357 (as `claude --version` reports it), subagent, `claude-opus-5-6`
- Date: 2026-12-23T22:21Z
- Change root / assignment: `openspec/changes/update-any-branch` / analysis-002, a recheck
- Task and requirement references: tasks 1.1, 1.2, 1.4, 2.1, 2.2 in [tasks.md](../tasks.md); decision 1 in [design.md](../design.md)
- Scope and relevant neighboring paths: `git show c8546ff -- src tests ui docs`. Neighbors read: `SyncManager.cs`, `ProgressParser.cs`, `with-sync.ts`, `status-bar.html`, `ref-actions.ts`, and the rest of `actions.ts` that builds the command list
- Baseline commit: `bd593f1`
- Implementation identity: `head=c8546ff baseline=bd593f1 files=34 diff=096e292e57e7 untracked=0/e3b0c44298fc`
- Before/after identity: the same summary line before and after. No unexpected change.
- Prior reports / rechecked findings: [analysis-001](analysis-001.md); ANALYSIS-001, ANALYSIS-002, ANALYSIS-003 (item 1 only), ANALYSIS-008

## Analysis performed

The probe ran on Windows with git 2.51.0.windows.2, in a throwaway repository in a temporary folder, with global and system git configuration switched off. The folder was deleted afterwards.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| The local fetch with `fetch.showForcedUpdates=false` | Probe of the exact arguments of `FastForwardRefAsync`, new and old, on three targets | See "Probe" below | The new command keeps the commit. The old one does not |
| The changed test | Read the test and `MoveBranchAsync`, and compared them with the probe of the old command | The old command exits 0 on the diverged target, so the app returns "Done". The test expects "Diverged" and the kept commit | The case without a worktree fails with the old command. By reading and probe; the test was not run against the old code |
| `SyncBranchTests` | `./scripts/quiet.ps1 dotnet test -c Release --no-build --no-restore --filter "FullyQualifiedName~SyncBranchTests"`, one run | 28 passed, 0 failed. The built files are newer than the sources, and `ZeusApps.Git.Core.dll` holds the new option and not `fetch.all=false` | Passed, on Windows |
| Path of the new progress step | Read from `UpdateAllAsync` through `ProgressThrottle` and `SyncManager` to `applySyncProgress` | A change of phase is always sent. Each message sets `quiet` to false and starts the 5 seconds again | Works as intended. Not tried in the app |
| Readers of the running operation in the interface | Searched `activeSync`, `activeRunKind` and `syncRuns` in `ui/src` | `activeSync()` has one reader left, the status bar, which shows the progress | One older reader of `syncRuns()` in the command list: see "Note on ANALYSIS-008" |
| `docs/architecture.md` against the fixes | Compared the two changed sentences with the code | They match | - |

### Probe

The upstream has one commit that no target has. The target `div` also has one commit of its own. `held` is checked out in a second worktree. The repository also had `fetch.all=true`, `fetch.prune=true`, a second remote and a tag.

| Target | New command (`--show-forced-updates`) | Old command (`-c fetch.all=false`, without the option) |
| --- | --- | --- |
| `div`, diverged | `[rejected] (non-fast-forward)`, exit 1, own commit kept | exit 0, moved, own commit no longer on the branch |
| `behind`, only behind | exit 0, moved to the upstream | exit 0, moved to the upstream |
| `held`, in a worktree | `refusing to fetch into branch`, exit 128, not moved | the same |

With the new command, no other ref changed, no `FETCH_HEAD` was written, and the second worktree stayed clean. With `fetch.showForcedUpdates` not set, the new command refuses `div` in the same way.

## Findings

**No findings.** The fixes brought no new problem. ANALYSIS-009 to ANALYSIS-020 are not used.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `head=c8546ff diff=096e292e57e7` | The probe above. Both callers, the pull and the fast-forward by drag, use the one corrected function. The changed test sets the setting and passes | verified |
| ANALYSIS-002 | the same | The two arguments and the words about them are gone from the code and from `docs/architecture.md`. With `fetch.all=true` and a second remote, the probe moved only the target. The existing test with `fetch.all=true` passes | verified |
| ANALYSIS-003, item 1 | the same | `UpdateAllAsync` reports "Updating branches" with a percentage before each branch. The test checks the steps 0, 33 and 66 for three branches. Each step that is sent clears the sign-in hint and starts its 5 seconds again | verified. Items 2 and 3 are deferred and were not checked |
| ANALYSIS-008 | the same | `branchUpdates`, `pullCount`, `behindHint` and the sidebar template read `activeRunKind()`. It keeps its value while only the progress changes, and becomes null when the run ends | verified for the places that the finding named. See the note |

### The behind count when a run ends

- `activeRunKind` is computed from the same `syncRuns` entry as `activeSync`. It becomes null at the same moment, so the count is enabled again and its hint is new.
- A click calls `pull(row.title)`. That function reads the branch, its hash and its upstream from the current references at the click. It keeps nothing from the time of the run.

### Note on ANALYSIS-008

The command list is still rebuilt by progress messages when the active tab belongs to a group of worktrees. `commands` calls `groupCommands` (`actions.ts`, line 403), which calls `group`. Line 129 there reads the whole `syncRuns()` to ask whether a member runs something. This code is the same in the baseline `bd593f1`, so neither this change nor its fix brought it in, and ANALYSIS-008 did not name it. Analysis-001 said that the sentence in `docs/architecture.md`, "a progress message does not rebuild the toolbar or the command list", becomes true again with the fix. That is right for a tab without a group only. The effect is extra work while the command panel is open during network work; nothing is wrong on the screen. This is a source observation and was not measured. It gets no finding ID, because it is outside this recheck. The PM can add it to the deferred list.

## Assessment and limitations

- All four rechecked findings are fixed on this target. Nothing blocks.
- A single branch whose move takes more than 5 seconds, for example a merge with many files, still brings the sign-in hint. Item 1 asked for one step for each branch, so this is not a failure of the fix.
- Not performed: a run of the app, any other suite, a timing of Update all, and any check on macOS. The developer's results for the full suites were not repeated.
- Writes: this report only.
- Decision needed: none.
