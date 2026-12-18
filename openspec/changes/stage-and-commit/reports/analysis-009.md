# Analysis report: stage-and-commit / Analysis 9 (fix recheck of TRIAL-001, Build 10)

## Review target

- Reviewer / role: Analysis 9 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.352, subagent in auto mode, `claude-opus-5-5`
- Date: 2026-12-18 12:06 UTC
- Change root / assignment: `openspec/changes/stage-and-commit` in the step 6 worktree; Analysis 9, fix recheck of TRIAL-001 (Build 10)
- Task and requirement references: TRIAL-001 in [findings.md](findings.md), section "Build 10: TRIAL-001"
- Scope and relevant neighboring paths: the Build 10 diff: `src/ZeusApps.Git.Core/Repositories/{StatusReader,ChangeReader,FileDiffReader,FileDiff,GitClient}.cs`, `src/ZeusApps.Git.Server/Repositories/ChangeEndpoints.cs`, `ui/src/app/core/repository-types.ts`, `ui/src/app/layout/diff-view/diff-view.{html,ts}`, `tests/ZeusApps.Git.Tests/ChangeReaderTests.cs`, `docs/architecture.md`. Neighbors read: `ChangePlan.cs`, `IndexCopy.cs`, `RepositoryWriter.cs` (stage, discard, line writes), `ProcessRunner.cs`, `ui/src/app/layout/diff-view/line-choice.ts`.
- Baseline commit: `9ddfe2e`
- Implementation identity: `./scripts/review-identity.ps1 -Baseline 9ddfe2e -Paths docs,scripts,src,tests,ui` -> manifest of 11 modified files (the scope above), tracked diff SHA-256 `2be1fac4d37cde8b02d5854a0077a1bb451e29f97bedd5387c41cce26ff84d17`, no untracked files; summary `head=9ddfe2e baseline=9ddfe2e files=11 diff=2be1fac4d37c untracked=0/e3b0c44298fc`. Matches the assignment.
- Before/after identity: the same command after the analysis gave the same summary line. No unexpected mutation.
- Prior reports / rechecked findings: TRIAL-001 (from step 5's user trial); no earlier analysis report covers it.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Correctness of the fix (user's case) | Disposable repository, git 2.51.0 on Windows, global and system config off: `core.autocrlf=true`, LF file checked out as CRLF, then rewritten as LF | Status: `1 .M N... ... f.txt`; `git diff` on an index copy (the reader's command): nothing; `StatusOf(f.txt)` lists it; app-style `git add -A` clears it | TRIAL-001's mechanism reproduced; the fix lists it and staging clears it |
| Count and lists, per kind | Same probes, comparing the porcelain v2 records with `DiffList` on an index copy and with `--cached` | Modified, intent-to-add (`.A`, listed by the diff as `A`), staged rename (`R.`, listed as `R old->new`), staged rename with `status.renames=false` (`A.` + `D.`, both paths in the rename record), submodule with modified content (`.M S.M.`, listed by the diff); unmerged entries are skipped by `TrackedChanges` and listed once by `AddFiles` | Agree, no path listed twice (the `listed` set includes `OldPath`). One exception: a submodule with only untracked content (ANALYSIS-151) |
| Staged side | Probes: MM file with stale unstaged stat; rename with and without status rename detection | `git diff --cached` listed every path whose status letter X is not a dot | No staged gap found; the staged status read adds cost only (ANALYSIS-152) |
| Cost | Read-only timing in the step 6 worktree (1,216 tracked files), `GIT_OPTIONAL_LOCKS=0`, five runs | Full `status --untracked-files=all` 64-99 ms; the staged list's own `diff --cached` 51-77 ms | Measured: the staged list read now takes about twice as many git processes. Unstaged list: status already ran for untracked files, so only a parse is added. Diff read: one single-path status only when no diff was found |
| Snapshot status reuse | Inspection of `OpenRepository.cs` | The snapshot's status (`StatusReader.ReadWithFilesAsync`) and the list reads run independently, as for untracked files before | Reusing it would couple list reads to snapshot timing; not recommended |
| Writes on a `statusOnly` entry | Inspection of `RepositoryWriter` and `line-choice.ts`; app-style commands in the probes | Stage: `add -A` refreshes the entry. Discard: `restore --worktree`, tracked-file guard. Line writes: refused with "Lines of this file cannot be chosen; use the whole file." Line choice: the interface's `default` case offers no lines. Unstage: no staged `statusOnly` entry occurs | Existing guards apply; nothing offered that cannot work, except staging or discarding the submodule of ANALYSIS-151 |
| Index never written | Inspection of `ProcessRunner.cs` (`GIT_OPTIONAL_LOCKS=0` for reads); probe hashing `.git/index` around both status commands; the Build 10 test compares the index bytes | Index unchanged | Verified |
| Duplication / simplification | Inspection of `StatusReader.cs` | `TrackedChanges` is a fourth walk of porcelain v2 records beside `Parse`, `ChangedEntries` and `UntrackedPaths`, and it reads the wrong fields (ANALYSIS-153) | Finding |
| Format / build / tests | Not run | Assignment: no builds in the worktree; the developer reported build, format and tests on Windows | Not performed |

## Findings

### ANALYSIS-151: a submodule with only untracked content is listed, but its diff says it has no changes, and staging does not clear it

- Severity: suggestion
- Related task / requirement: TRIAL-001
- Locations: `src/ZeusApps.Git.Core/Repositories/GitClient.cs:140-141` (`StatusOf` uses `--untracked-files=no`); `src/ZeusApps.Git.Core/Repositories/ChangeReader.cs:57`; `ui/src/app/layout/diff-view/diff-view.html:277`; `docs/architecture.md:208`
- Observation: measured in a disposable repository. A submodule with an untracked file inside gets `1 .M S..U` from the full status (`--untracked-files=all`), so the count includes it and Build 10 now lists it on the unstaged side. The diff read finds no diff, then calls `StatusOf`, which uses `--untracked-files=no`. That setting also hides untracked content inside submodules, so the status returns nothing and the view shows "This file has no changes any more." The same single-path status with `--untracked-files=all` does return `.M S..U`. With that flag the view would show the `statusOnly` sentence, but the sentence is also wrong here: the content is not about line endings or file times, and the app's stage (`add -A`) and discard (`restore --worktree`) leave the entry in place (both measured). Before Build 10, this submodule was counted and not listed, which is TRIAL-001's mismatch in another form.
- Proposed improvement and benefit: the simplest step is to make `StatusOf` use `--untracked-files=all`, as `Status` does, so the diff read agrees with the list and the comment "as `Status` lists it" holds. Then either show a separate sentence for a gitlink (new mode `160000`), such as "The submodule has files that are not committed in it", or add one line to the known limitations in `docs/architecture.md`. The PM chooses, since the user may never hit it.
- Behavior-preservation risks: a single-path status with untracked files on walks only that path, so its cost stays small. No write path changes.
- Evidence type: measured result (git 2.51.0, Windows)
- Verification / measurement plan: in a disposable repository with a submodule holding one untracked file, read the unstaged list and that path's diff, and check that the view's text matches the list.
- Relationship: part of TRIAL-001

### ANALYSIS-152: the staged list and the staged diff run a status that can find nothing

- Severity: suggestion
- Related task / requirement: TRIAL-001
- Locations: `src/ZeusApps.Git.Core/Repositories/ChangeReader.cs:19-21`; `src/ZeusApps.Git.Core/Repositories/FileDiffReader.cs:150-158`; the `staged` parameter of `StatusReader.TrackedChanges` (`StatusReader.cs:60`)
- Observation: a `statusOnly` entry comes from stale stat data, which applies only when the index is compared with the working tree. The staged side compares `HEAD` with the index by object ID, both in status (the X letter) and in `git diff --cached`. Rename and copy detection can pair paths differently, but `listed` holds both paths of every rename and copy record. The probes found no staged gap, and the Build 10 test asserts an empty staged list. Build 10 still runs a full `status --untracked-files=all` on every staged list read (the condition at `ChangeReader.cs:19` now includes `Staged`), and a single-path status on every staged diff read that finds nothing. Measured on this repository, the full status takes 64-99 ms, against 51-77 ms for the staged list's own diff. It runs on every refresh, and on large working trees it grows with the walk for untracked files (performance hypothesis, not measured beyond this repository).
- Proposed improvement and benefit: limit the status-only additions to the unstaged side. Restore the condition `if (plan.IncludeUntrackedFiles)` (Unstaged only) around the status read and the `AddStatusOnlyFiles` call. Return `null` in `FindStatusOnlyAsync` unless the target is `Unstaged`, and drop the `staged` parameter. This saves one git process on each staged list read, removes a dead branch, and shortens three signatures. Removing it breaks nothing observed. If an unknown staged gap exists, the staged list would miss that file again, as before Build 10.
- Behavior-preservation risks: the staged side of the count's agreement then rests on `git diff --cached` and status comparing the same objects. Keep the existing test's empty-staged assertion.
- Evidence type: measured result (timing on this repository) plus source observation; the large-repository effect is a hypothesis
- Verification / measurement plan: the existing Build 10 test, unchanged; optionally time one refresh before and after on a large repository.
- Relationship: part of TRIAL-001

### ANALYSIS-153: `TrackedChanges` reads the HEAD fields as the index fields, and repeats the porcelain v2 walk

- Severity: suggestion
- Related task / requirement: TRIAL-001
- Locations: `src/ZeusApps.Git.Core/Repositories/StatusReader.cs:53` (record), `:60-88` (`TrackedChanges`), `:85` (field indexes), `:102` (`ChangedEntries`)
- Observation: porcelain v2 records are `1 XY sub mH mI mW hH hI path`. `TrackedChange(..., parts[3], parts[4], parts[6], ...)` stores `mH`, `mI` and `hH` as `IndexMode`, `WorkingMode` and `IndexId`. For the unstaged side these should be `mI` (`parts[4]`), `mW` (`parts[5]`) and `hI` (`parts[7]`). The probe with a staged change and a stale unstaged stat (`MM`) shows `hH=422c2b...` and `hI=0f7bc7...`, so that list entry carries the HEAD blob as both of its blob IDs. The entry also carries HEAD to index modes, which are wrong whenever the staged change includes a mode change. This has no visible effect today: the interface shows modes only for `modeOnly` and does not use blob IDs. The function is also a fourth walk of the same records, beside `Parse`, `ChangedEntries` and `UntrackedPaths`, with its own copy of the rename's extra field and of the path split.
- Proposed improvement and benefit: build `TrackedChanges` on `ChangedEntries`: take the `1` and `2` records, split the record once, and take `parts[4]`, `parts[5]` and `parts[7]`. With ANALYSIS-152 applied, only the unstaged side remains. This fixes the field values and drops about 15 lines of a second parser.
- Behavior-preservation risks: `ChangedEntries` also yields `?` and `u` records, so they must be filtered out, as `TrackedChanges` does now.
- Evidence type: measured result (the `MM` record) plus source observation
- Verification / measurement plan: the existing Build 10 test, unchanged.
- Relationship: part of TRIAL-001

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| TRIAL-001 | `head=9ddfe2e baseline=9ddfe2e files=11 diff=2be1fac4d37c untracked=0/e3b0c44298fc` | User's mechanism reproduced (LF file whose index entry records the CRLF size): status lists it, the reader's diff on an index copy does not, Build 10's status merge lists it once, `StatusOf` finds it, the index stays byte-identical, and staging clears it. Count and lists agree for modified, type change (diff lists it), deleted, intent-to-add, staged rename with and without status rename detection, unmerged, and submodules with modified content | Verified in code and by git probes, except a submodule with only untracked content (ANALYSIS-151). The browser view is QA 8's part |

## Assessment and limitations

The fix closes TRIAL-001 for the user's case. The design is the simplest one that keeps the index read-only: it merges the status already read for untracked files into the unstaged list. The three suggestions are small. ANALYSIS-152 removes cost and a dead branch. ANALYSIS-153 corrects unused field values and removes a second parser. ANALYSIS-151 is a rare submodule case, and a one-line known limitation is enough for it.

Limitations: the probes used git commands that match the reader's commands. The .NET code was not built or run (no builds in the worktree), and the developer's test run was not repeated. Timings come from one 1,216-file repository on Windows only. macOS was not checked, and nothing here is platform-specific. All disposable repositories were created in a separate scratch folder and deleted. Nothing ran against the main checkout. The only write in the worktree is this report.
