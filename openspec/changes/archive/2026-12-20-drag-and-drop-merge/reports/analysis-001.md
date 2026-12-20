# Analysis report: drag-and-drop-merge / Analysis 1 (milestone, task group 1)

## Review target

- Reviewer / role: code-analyzer subagent of the PM session / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, subagent, auto mode / claude-opus-5-5
- Date: 2026-12-20T02:26Z
- Change root / assignment: `openspec/changes/drag-and-drop-merge` / Analysis 1
- Task and requirement references: tasks 1.1–1.6 in [tasks.md](../tasks.md); design decisions 2–6 in [design.md](../design.md); [branch-integration](../specs/branch-integration/spec.md), [merge-progress](../specs/merge-progress/spec.md), [changed-files](../specs/changed-files/spec.md), [context-menus](../specs/context-menus/spec.md)
- Scope and relevant neighboring paths: the 27 files of the target in `src` and `tests`; neighbors read: `src/ZeusApps.Git.Core/Repositories/{RefWriter,SyncRunner,RepositoryWriter,GitClient,UntrackedFiles,FileDiffReader,RepositoryOpener}.cs`, `src/ZeusApps.Git.Core/GitLocator.cs`, `src/ZeusApps.Git.Server/Repositories/{ChangeSources,RepositoryTab,SyncManager}.cs`, `docs/architecture.md` (write queue, step 8 sync)
- Baseline commit: `1b9f3a7`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline 1b9f3a7 -Paths src tests` → HEAD `1b9f3a775651d06f9998d2ae6ba232c715a9d736`, 14 modified and 13 untracked files, tracked diff SHA-256 `b53d5baebd3c9453a940db54b479be7300542d894007677356e1250867154cef`; `Summary: head=1b9f3a7 baseline=1b9f3a7 files=27 diff=b53d5baebd3c untracked=13/65a5ecd5d3e4` (matches the assignment)
- Before/after identity: the same command after the analysis printed the same summary line. No unexpected mutation.
- Prior reports / rechecked findings: none. PM-001 is known and is not repeated; ANALYSIS-010 extends it.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Reuse versus duplication | Read `IntegrationRunner` against `RefWriter`, `SyncRunner`, `RepositoryWriter`, `UntrackedFiles` | It reuses `RefWriter.ResolveAsync/RequireHash/RequirePlausible`, `RepositoryWriter.Checked/Message`, `FileDiffReader.ValidatePath/SizeLimit`, `WorktreeReader`, and `GitClient`'s existing environment merge | Mostly reuse. Copies remain: ANALYSIS-003, -004, -006, -007, -008 |
| Hash guard, and check-out then act in one queue slot | Read `IntegrationRunner.RunAsync` and `OpenRepository.IntegrateAsync/WriteAsync` | Both hashes are checked, the options are rebuilt from them, then `switch` and the merge or rebase run inside one `WriteAsync` with one `AfterWrite` check. A refusal after the check-out appends "'x' is now checked out." | Correct. Merge and fast-forward run by short name and rebase by full ref after the check, which is step 8's known limitation (architecture.md:375). Passing the checked hash for fast-forward and rebase would cost nothing; this is mentioned only, not raised as a finding |
| OperationReader parsing | Read the code, and ran a probe on git 2.51.0.windows.2 in a temporary repository with isolated config | Linked worktrees use `RepositoryLocation.GitFolder` (per worktree). `rebase-merge` uses `msgnum/end`, `rebase-apply` uses `next/last`, and `git am` (`rebase-apply/applying`) is excluded. A missing file reads as null. A rebase that stopped at a merge has both `MERGE_HEAD` and `rebase-merge/` | ANALYSIS-001 (measured) and ANALYSIS-002 (hypothesis) |
| Watcher wiring | Read `ChangeSources.cs` (`WatchRoots`, `ChangeFilter`) | The watcher already watches the git folder and the common folder recursively, and drops only `objects/` and `*.lock`. `MERGE_HEAD` and the rebase folders already raise events, so no wiring change was needed and none was made | Correct as is |
| `operation` change part frequency | Read `OpenRepository.MakeCheck`, `OperationReader.Key`, `RepositoryTab.CheckCoreAsync` | The key is empty when nothing is in progress, so the part never fires outside a merge or rebase. During one, it fires on a new step or a new conflicted count. A conflicted-count change also fires `status`, which is expected. Checks wait for this tab's writes, so the app's own rebase shows no steps in between | Correct. The per-check cost is a few `stat` calls (hypothesis, not measured) |
| GitClient `extraEnvironment` and `GIT_EDITOR=true` | Read the diff. Ran a probe with `cmd\git.exe` and `mingw64\bin\git.exe`, using a PATH of only the Windows folders | `RunWriteAsync` now uses the existing `Merge`, so there is no duplication. `true` is not found when git runs as `mingw64\bin\git.exe`; `:` works for both | ANALYSIS-005 (measured) |
| Open-in-editor path checks | Read `EditorOpenPolicy`, `EditorLauncher`, `IntegrationEndpoints`, `RepositoryPath`, `OpenInEditorTests` | Canonical paths: `Path.GetFullPath` plus `RepositoryPath.Normalize`. Containment and case: `WatchRoots.IsInside` with `RepositoryPath.Comparer` (case-insensitive on Windows and macOS). Links: `LinkTarget` on every segment below the top folder, which covers junctions and symbolic links. Trailing dots and spaces: `GetFullPath` strips them and `WouldRunFile` trims again. macOS: execute bit for user, group or other. Folders fail `File.Exists` | Correct for the cases named. The deny-list gaps are in ANALYSIS-010 |
| Desktop/Server boundary | Read `Program.cs`, `LocalServerOptions`, `EditorLauncher` | The server owns the whole policy. The Desktop adapter only builds `ProcessStartInfo` (shell default on Windows; `open` with one argument and no shell on macOS). The callback is set as `PickFolder` is | Clean. The callback is also set without a window, which does no harm |
| macOS portability | Inspection only | Nothing outside the adapter is Windows-specific: `/usr/bin/true` exists, `GetUnixFileMode` is guarded, `open` is found through PATH | Not run on a Mac; no claim is made |
| Tests | Listed every test name and read the overlapping bodies | Overlaps are in ANALYSIS-006 and ANALYSIS-009 | No build or test run: QA runs them on the same target |
| Performance | Inspection | The options read runs 2–4 `rev-list`/`merge-base` calls and one `worktree list`. The operation read runs `ls-files -u` and `for-each-ref --points-at` | No concern; nothing was measured |

Probe evidence (temporary folders under the session scratch folder, `GIT_CONFIG_GLOBAL` set to the null device and `GIT_CONFIG_NOSYSTEM=1`):

```
[Git/cmd/git.exe]          GIT_EDITOR=true -> "Aborting commit due to empty commit message."  (the editor ran)
[Git/cmd/git.exe]          GIT_EDITOR=:    -> "Aborting commit due to empty commit message."
[Git/mingw64/bin/git.exe]  GIT_EDITOR=true -> "error: cannot spawn true: No such file or directory / unable to start editor 'true'"
[Git/mingw64/bin/git.exe]  GIT_EDITOR=:    -> "Aborting commit due to empty commit message."

git rebase -r main   (topic holds a merge whose conflict recurs)
rebase exit=1
.git/MERGE_HEAD  .git/REBASE_HEAD  .git/rebase-merge   (all three present)
```

## Findings

### ANALYSIS-001: A rebase that stops at a merge is read as a merge

- Severity: suggestion
- Related task / requirement: 1.3, 1.4; merge-progress "Progress bar", "Continue and abort"
- Locations: `src/ZeusApps.Git.Core/Repositories/OperationReader.cs:30-42`; `IntegrationRunner.cs:270,277`
- Observation: `Read` checks `MERGE_HEAD` before `rebase-merge/`. A rebase run with `--rebase-merges` (by an agent or a terminal) that stops at a merge leaves both (see the probe). The bar then says "merge". Continue runs `commit --no-edit`, which finishes only that merge, and Abort runs `merge --abort`, which leaves the rebase in progress. Nothing is lost: the bar then shows the rebase, and a second Abort or Continue works. Git's own prompt script checks the rebase folders first.
- Proposed improvement and benefit: check `rebase-merge/` and `rebase-apply/` before `MERGE_HEAD`, which is a reorder with no new code. Continue and Abort then act on the operation that encloses the merge.
- Behavior-preservation risks: none for a plain merge or rebase. In the rare case the bar names the rebase, and its source and target come from `head-name` and `onto`.
- Evidence type: measured result (probe above) for the state files; the effect on Continue and Abort comes from reading the source.
- Verification / measurement plan: rerun the probe and call `OperationReader.Read` on it. A rare path, so a one-line known limitation is the alternative if the PM prefers no change.
- Relationship: none

### ANALYSIS-002: A file that git is writing reads as "nothing in progress"

- Severity: suggestion
- Related task / requirement: 1.3; merge-progress "Started in a terminal"
- Locations: `src/ZeusApps.Git.Core/Repositories/OperationReader.cs:44-48,141`
- Observation: `ReadFirstLine` opens with `new StreamReader(file)`, which uses `FileShare.Read`. On Windows that open fails while git holds the file open for writing (`msgnum`, `MERGE_MSG`, `HEAD`). The whole read then returns null. The watcher's key turns empty and back, which sends two `operation` notices and makes the bar blink. `UntrackedFiles` already opens with `FileShare.ReadWrite | FileShare.Delete` for this reason.
- Proposed improvement and benefit: open with `FileShare.ReadWrite | FileShare.Delete`, as `UntrackedFiles` does. The `catch` then covers only real failures.
- Behavior-preservation risks: none; it is a read.
- Evidence type: performance hypothesis (timing-dependent); not measured.
- Verification / measurement plan: no test is requested. If needed, hold `msgnum` open for writing in a test and read the state.
- Relationship: none

### ANALYSIS-003: Two readers of the operation in progress, and three copies of its refusal

- Severity: suggestion
- Related task / requirement: 1.2, 1.3, 1.5
- Locations: `src/ZeusApps.Git.Core/Repositories/RepositoryWriter.cs:254-273,339-343`; `OperationReader.cs:25-49`; `IntegrationRunner.cs:213-216`; `SyncRunner.cs:301-304`
- Observation: `RepositoryWriter.InProgress` and `OperationReader.Read` each read `MERGE_HEAD` and the rebase folders, and they disagree on `git am`: the first reports it as "rebase", the second as nothing. The sentence "A {kind} is in progress. Continue or abort it first." is written three times. `RefuseWhileInProgressAsync` is synchronous but returns a `Task`.
- Proposed improvement and benefit: keep one reader. `RepositoryWriter.InProgress` returns `OperationReader.Read(location)?.Kind` and then checks `CHERRY_PICK_HEAD` and `REVERT_HEAD`. Add one `OperationReader.RefuseWhileInProgress(location)` (synchronous) for the commit, integrate and pull refusals. About 15 lines fewer, and one rule for what "in progress" means, so ANALYSIS-001's reorder applies everywhere.
- Behavior-preservation risks: a commit during `git am` is then no longer refused by the app, and git refuses it itself. Keep `am` in `InProgress` if the PM wants the app's sentence there.
- Evidence type: source observation
- Verification / measurement plan: the existing commit-state and integration refusal tests.
- Relationship: ANALYSIS-001, ANALYSIS-004

### ANALYSIS-004: Pull and merge / Pull and rebase copy Pull's opening, and refuse an operation in progress only after the fetch

- Severity: suggestion
- Related task / requirement: 1.5; branch-integration "Pull with merge or rebase"
- Locations: `src/ZeusApps.Git.Core/Repositories/SyncRunner.cs:248-271` (PullAsync) and `290-317` (PullIntegrateAsync); `SyncRunner.PlanAsync:115-124`; `docs/architecture.md:351`
- Observation: `PullIntegrateAsync` repeats about 20 lines of `PullAsync`: the fetch of the upstream's remote, the check that the upstream exists, and the `rev-list --left-right --count`. Its "merge or rebase in progress" refusal runs inside the write queue after the network fetch, and ends as a `failed` outcome. The step 8 architecture says `CheckSyncAsync` plans the request and refuses before the queue is taken.
- Proposed improvement and benefit:
  - Move the in-progress refusal into `PlanAsync` for the Pull kinds. A 409 then comes before any network work, and plain Pull gains it too.
  - Extract one helper that fetches and returns ahead and behind, or the early outcome, and use it in both pulls.
- Behavior-preservation risks: `PullIntegrationTests.Nothing_to_integrate_is_up_to_date_and_a_stuck_operation_is_a_failure_with_the_sentence` would expect the refusal from `CheckSyncAsync` instead of a `failed` outcome. The interface's handling of a 409 on `/sync` is step 8's and already exists.
- Evidence type: source observation
- Verification / measurement plan: the PullIntegration and step 8 pull tests.
- Relationship: ANALYSIS-003

### ANALYSIS-005: `GIT_EDITOR=true` depends on a `true` program on git's PATH

- Severity: suggestion
- Related task / requirement: 1.2, 1.4; design decision 3; merge-progress "Continue and abort" (never opens a text editor)
- Locations: `src/ZeusApps.Git.Core/Repositories/IntegrationRunner.cs:50-55,191,224,278`; `src/ZeusApps.Git.Core/GitLocator.cs:79-86` (PATH first)
- Observation: git starts `true` as a program. It works when the app runs `Git\cmd\git.exe`, which adds `usr\bin` to the PATH, and on macOS (`/usr/bin/true`). The probe shows it fails ("cannot spawn true") when the first `git.exe` on PATH is `mingw64\bin\git.exe`. In that case `rebase --continue` would end with "The rebase has stopped but is still in progress". Git treats `GIT_EDITOR=:` as "no editor" and starts no process: this is measured for both executables. On this machine the locator finds `Git\cmd` first, so the user's setup works today. There is also some redundancy:
  - `GIT_MERGE_AUTOEDIT=no` repeats `--no-edit`, which every merge and commit here already passes.
  - `GIT_SEQUENCE_EDITOR` applies only to `rebase -i`, which the app never runs.
  - The variables are also passed to `switch` and `--abort`, which never edit.
- Proposed improvement and benefit: set only `GIT_EDITOR=:`, and pass it only to `RunIntegrationAsync`. That removes a PATH dependency and a process start per continue, and shrinks the dictionary to one entry. Design decision 3's text names `GIT_EDITOR=true`, so it needs a one-word update.
- Behavior-preservation risks: none for the tested commands. The test `No_command_opens_an_editor_even_when_one_is_configured` and the continue tests with `core.editor` set keep proving that no editor runs.
- Evidence type: measured result (probe above)
- Verification / measurement plan: the existing continue-a-rebase test, plus the probe repeated with `:`.
- Relationship: none

### ANALYSIS-006: The merge and rebase command lines are written twice, and their autostash policy is tested twice

- Severity: suggestion
- Related task / requirement: 1.2, 1.5
- Locations: `src/ZeusApps.Git.Core/Repositories/IntegrationRunner.cs:160-168`; `SyncRunner.cs:318-320`; `tests/ZeusApps.Git.Tests/IntegrationWriteTests.cs:191-214`; `tests/ZeusApps.Git.Tests/PullIntegrationTests.cs:107-122`
- Observation: `["merge", "--no-ff", "--no-edit", "--no-autostash", rev]` and `["rebase", "--no-autostash", rev]` exist in both runners. The flags that carry the "never stash, never edit" rule must therefore be kept the same in two places, and each place has its own autostash test.
- Proposed improvement and benefit: add `IntegrationRunner.MergeCommand(rev)` and `RebaseCommand(rev)`, use them from both runners, and keep one autostash test, the one in `IntegrationWriteTests`. One home for the rule.
- Behavior-preservation risks: none; the arguments are unchanged.
- Evidence type: source observation
- Verification / measurement plan: the remaining autostash test and the pull tests.
- Relationship: none

### ANALYSIS-007: `IntegrationRunner.RunAsync` repeats checks, and its check-out copies `RefWriter.CheckoutBranchAsync`

- Severity: suggestion
- Related task / requirement: 1.2
- Locations: `src/ZeusApps.Git.Core/Repositories/IntegrationRunner.cs:61-81,149-152,189-193,198-202`; `RefWriter.cs:32,199-203`
- Observation:
  - `RequireNames` calls `RequirePlausible` on both names, and `ResolveSideAsync` does it again.
  - `RequireHash` runs in `RunAsync` and again inside `ResolveSideAsync` on the same value.
  - The literal "The branches changed; look again." repeats `RefWriter.ChangedMessage("branches")`.
  - The check-out is a second `switch --no-guess` command line beside `RefWriter.CheckoutBranchAsync`.
- Proposed improvement and benefit: drop `RequireNames`. Pass the raw hash once and let `ResolveSideAsync` validate it. Make `ChangedMessage` internal and use it. Check out through `RefWriter.CheckoutBranchAsync(git, location, choice.Branch, <its checked hash>)`, which adds one `rev-parse` and leaves one check-out path. About 10 lines fewer.
- Behavior-preservation risks: the hash check order is unchanged. `CheckoutBranchAsync` throws `GitException` from `Checked`, as now.
- Evidence type: source observation
- Verification / measurement plan: the `IntegrationWriteTests` suite.
- Relationship: none

### ANALYSIS-008: The marker check rebuilds the binary probe and misses one read failure

- Severity: suggestion
- Related task / requirement: 1.4; design decision 5
- Locations: `src/ZeusApps.Git.Core/Repositories/IntegrationRunner.cs:302-335`; `UntrackedFiles.cs:7,54-67`
- Observation: `HasMarkers` repeats git's binary rule with a literal `8000` (`UntrackedFiles.BinaryProbeLength` and `LooksBinary` exist) and reads the whole file into memory. It catches `IOException` but not `UnauthorizedAccessException`, so an unreadable conflicted file gives a 500 instead of staging or a sentence.
- Proposed improvement and benefit: use `UntrackedFiles.LooksBinary(top, path)`, then scan with `File.ReadLines` and catch both exceptions. That is one binary rule and one failure path.
- Behavior-preservation risks: line splitting via `ReadLines` also handles `\r\n`. The size limit stays.
- Evidence type: source observation
- Verification / measurement plan: the existing marker and binary tests.
- Relationship: none

### ANALYSIS-009: The mark-resolved tests check one behavior twice

- Severity: suggestion
- Related task / requirement: 1.4
- Locations: `tests/ZeusApps.Git.Tests/OperationFinishTests.cs:132-143` and `145-161`
- Observation: `Mark_resolved_without_markers_leaves_the_conflicted_list` stages a file without markers and checks that the conflicted count is 0. The second half of `Each_kind_of_marker_line_is_found_and_text_that_only_looks_similar_is_not` does the same three times, with text that only looks like markers.
- Proposed improvement and benefit: remove the first test, or move its `status --porcelain` assertion into the theory. One test per behavior.
- Behavior-preservation risks: none.
- Evidence type: source observation
- Verification / measurement plan: none needed.
- Relationship: none

### ANALYSIS-010: Runnable types that the deny lists still miss, beyond PM-001

- Severity: warning
- Related task / requirement: 1.6; design decision 6; merge-progress "Resolving files"; shared decision 8 (repository content is untrusted)
- Locations: `src/ZeusApps.Git.Server/Repositories/EditorOpenPolicy.cs:21-27`
- Observation: besides PM-001's interpreted script types, these common types run or launch something through the default action:
  - **Windows:** `.pif`, `.scf`, `.chm`, `.application`, `.gadget`, `.msp`, `.appx`, `.msix`, `.appinstaller`, `.diagcab`, `.website`, `.xbap`, `.settingcontent-ms`.
  - **macOS:** `.jar` runs through Jar Launcher when a JDK is installed. It is on the Windows list but not the macOS one.
  - **macOS:** `.fileloc`, `.inetloc` and `.webloc` make Finder open their target, which can be a program or a `file://` URL.

  `.app` and `.workflow` on the macOS list are bundle folders and are already refused by `File.Exists`, so those entries do no harm.
- Proposed improvement and benefit: add these to the lists in the same fix round as PM-001. That closes the common gaps on both systems; the list stays data.
- Behavior-preservation risks: a user who wants to open one of these from the app must use the editor, which is the stated fallback.
- Evidence type: source observation, plus the platform behavior as documented. No file was opened.
- Verification / measurement plan: the `OpenInEditorTests` theories take their lists from arrays, so adding entries extends the tests.
- Relationship: PM-001 (same fix round)

## Re-verification

None: this is the first analysis of this change.

## Assessment and limitations

Group 1 is well integrated with step 8. The writes run in the existing queue with the hash guard, check-out then act is a single slot, and the conflict outcome is a result, not an error. Mark resolved, continue and abort go through `OpenRepository.WriteAsync`. The watcher needs no new wiring because it already watches the git folders recursively. The `operation` part fires only when the operation key changes, and never outside a merge or rebase. The open-in-editor checks:

- handle canonical paths, containment and case, junctions and symbolic links on every segment, and trailing dots and spaces;
- add the macOS execute-bit rule;
- keep the policy in the server, with a thin platform adapter in Desktop.

Recommendations, in order:

1. ANALYSIS-010, with PM-001.
2. ANALYSIS-001 and ANALYSIS-005: a reorder and a one-character change.
3. The simplifications ANALYSIS-003, -004, -006 and -007, which share one home for the in-progress rule and the command lines.
4. ANALYSIS-002, -008 and -009, which are small.

Not raised as findings:

- **Hash guard:** fast-forward and rebase run by name or ref after the guard. This is within step 8's known limitation (architecture.md:375). Passing the checked hashes would tighten it at no cost.
- **`StatusDto.Conflicted`:** the interface does not read it at this revision, and the operation read already carries the count. Whether to keep it depends on Build 2.

Limitations:

- No build or test was run; QA runs them on this target.
- Nothing was run on macOS, and no performance was measured.
- The probes ran only on Windows (git 2.51.0.windows.2), in temporary repositories with isolated configuration.

Unexpected writes: none. The only file written in the change is this report. The probe repositories are in the session scratch folder.
