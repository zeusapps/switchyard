> Saved by the orchestrator (PM). Reviewer: code-analyzer subagent, assignment A2. Client: Claude Code 2.1.340, subagent in auto permission mode. Model: claude-opus-5-5. The client refused the reviewer's own write of this file with the message "Subagents should return findings as text, not write report files". The text below is the reviewer's returned report, saved verbatim.

# Analysis report: browse-repository-graph / fix recheck of ANALYSIS-001 and ANALYSIS-002 (A2)

## Review target

- Reviewer / role: independent code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.340, subagent assigned by the PM, auto permission mode / claude-opus-5-5
- Date: 2026-12-09T14:43Z (when writing started; the analysis began about 14:30Z)
- Change root / assignment: `openspec/changes/browse-repository-graph` / A2, a fix recheck of developer assignment D2
- Task and requirement references: tasks 1.1 and 1.2 in [tasks.md](../tasks.md); design decisions 2, 6 and 13 in [design.md](../design.md); task 5.4 (macOS CI)
- Scope and relevant neighboring paths: the code that D2 changed:
  - `src/ZeusApps.Git.Core/Repositories/HistoryReader.cs` (`ParseCommits`, `Preview`)
  - `src/ZeusApps.Git.Core/Repositories/GitClient.cs` (`GitCommands.Identify`)
  - `src/ZeusApps.Git.Core/Repositories/RepositoryOpener.cs`
  - `tests/ZeusApps.Git.Tests/RepositoryOpenerTests.cs`, `RepositoryReadersTests.cs` and `GitTestRepo.cs`

  `StatusReader.Parse` (QA-001) was read for regressions only, because QA rechecks it. Neighbors read: `OpenRepository.cs`, `tests/ZeusApps.Git.Tests/TempFolder.cs`.
- Baseline commit: d291fc4
- Implementation identity (before), from `pwsh -NoProfile -File scripts/review-identity.ps1 -Baseline d291fc4 -Paths src/ZeusApps.Git.Core tests/ZeusApps.Git.Tests`:
  - HEAD and baseline are both d291fc462936a8518ab609ab42845abe12f0f566. Tracked diff SHA-256 is e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855, which is empty.
  - There are 18 untracked files: 11 Core files and 7 test files. The changed files hash as follows: `HistoryReader.cs` fdd7c738…, `GitClient.cs` be506836…, `RepositoryOpener.cs` 94e1308d…, `StatusReader.cs` 7e273616…, `RepositoryOpenerTests.cs` 3a4b6864…, `RepositoryReadersTests.cs` 2f62c280…, `GitTestRepo.cs` 5da29216….
  - Summary: `head=d291fc4 baseline=d291fc4 files=18 diff=e3b0c44298fc untracked=18/161e8903da9b`, as the assignment expects.
- Before/after identity: after the analysis the same command printed the same summary line, `head=d291fc4 baseline=d291fc4 files=18 diff=e3b0c44298fc untracked=18/161e8903da9b`. Nothing changed unexpectedly.
- Prior reports / rechecked findings: [analysis-001](analysis-001.md), ANALYSIS-001 and ANALYSIS-002

## Analysis performed

All checks ran on Windows 11 with git 2.51.0.windows.2. None ran on macOS, because no Mac was available.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Checks | `dotnet restore --locked-mode`; `dotnet build -c Release --no-restore`; `dotnet test -c Release --no-build --no-restore`; `./scripts/format.ps1 -Verify` | Build: 0 warnings, 0 errors. Tests: 139 passed, 0 failed. Format: exit 0. The Core Release DLL was built after the last source edit. | Passed on Windows only. |
| ANALYSIS-001: rows identical | A scratch console program in the session scratchpad ran two parsers on the same decoded `git log` text and compared the rows field by field: the old `ParseCommits` and `Preview`, copied verbatim from analysis-001, and the new `HistoryReader.ParseCommits`, called through reflection. The fields compared were kind, hash, parents, subject, author name, author email, author time, committer time, preview and stash name. To prove the copy verbatim, the program also ran against the pre-fix Core build. That build is still in the scratchpad (its `Preview` takes a `string`, and its `Identify` has no `--path-format`). | Generated wide history: 80,000 rows each, 0 rows differ. Generated narrow history: 80,000 rows each, 0 rows differ. 16 hand-made records cover whitespace runs, Unicode spaces, exactly 199, 200 and 201 characters, a space at position 200, a surrogate pair across 200, a lone high surrogate at 199, a separator inside the body, an empty body, a root commit, a record with too few fields, leading newlines and a last record without NUL: 0 differ. Text without a final NUL and empty text: same results. Copy against the pre-fix build: 0 differ. | Verified. See "Generated-history measurements". |
| ANALYSIS-001: time and allocations | Same program. Both the old and the new Core build ran alternately on the same repositories in the same session, timed with `Stopwatch` and `GC.GetTotalAllocatedBytes` | See the table below | Verified. Parse allocations went from 1,244 MB to 82 MB. History read and parse fell by 0.5-0.8 s. A whole refresh allocates 868 MB instead of 2,031 MB and takes 0.6-0.9 s less. |
| ANALYSIS-002: one key through a junction | Read `RepositoryOpener` and `GitCommands.Identify`. Ran the git probe and a `RepositoryOpener.OpenAsync` probe with the old and the new Core build on a repository in the system temp folder, opened through Windows directory junctions | See ANALYSIS-002 in "Re-verification" | Verified on Windows. |
| ANALYSIS-002: tests on macOS | Read `RepositoryOpenerTests`, `GitTestRepo` and git's `rev-parse` path rules | See ANALYSIS-002 in "Re-verification" | Predicted to pass. Not run. |
| Regression in the touched code | Read the new `ParseCommits` and `Preview` (range slicing, the 7-separator guard, the overflow and surrogate rule), `RepositoryOpener` lines 57-81, `StatusReader.Parse` and the test changes | `RepositoryPath.Normalize` now gets only absolute paths, so `GetFullPath` no longer depends on the process's current folder. Bare and git-folder detection still reads answers 0 and 1, which come before `--path-format`. In a linked worktree, `--path-format=absolute` also applies to `--show-toplevel`, which was already absolute. `StatusReader.Parse` skips only empty fields and keeps the length guard for `1` and `2` records. | No regression found. |

### Generated-history measurements

These histories were generated, not cloned from git/git. The generator is the same one used for analysis-001, with the same seed: 80,000 commits, bodies of 100 to 1,500 characters plus a trailer, and 400 lightweight tags. It runs `git fast-import` into the system temp folder, and `git pack-refs --all` packed the references afterwards. The `git log` output is 81.7 MB (wide) and 81.9 MB (narrow). The repositories were deleted after the analysis. These are not the task 5.1 figures.

| Step | analysis-001 (old build) | Old build, measured now | New build, measured now |
| --- | --- | --- | --- |
| Parse alone, wide | 668-778 ms, 1,244 MB | 531-1,179 ms, 1,244 MB | 88-149 ms, 82 MB |
| History read and parse (`HistoryReader.ReadAsync`), wide | 1,538-1,569 ms, 1,673 MB | 1,398-1,881 ms, 1,673 MB | 908-1,075 ms, 510 MB |
| History read and parse, narrow | not measured | 1,376-1,857 ms, 1,663 MB | 880-1,027 ms, 498 MB |
| Whole `RefreshAsync`, wide | 1,895-2,080 ms, about 2.0 GB | 2,532-3,166 ms, 2,031 MB | 1,945-2,331 ms, 868 MB |
| Whole `RefreshAsync`, narrow | 1,789-1,856 ms, about 1.7 GB | not repeated | 1,844-2,155 ms, 562 MB |
| `git log` alone through `ProcessRunner` | 850-880 ms, 265 MB | | 757-856 ms, 265 MB |
| `ReferenceReader.ReadAsync` (unchanged code) | part of about 170 ms for the five reads before `git log` | 743-777 ms | 729-813 ms |

Notes on reading the table:

- The parse is now dominated by reading git's output. History read and parse costs git's 0.76-0.86 s plus about 0.1-0.2 s, against 0.5-1.0 s before.
- The regenerated repositories have 7,282 branches. With so many branches the unchanged `for-each-ref` read takes about 750 ms, both in the old and in the new build. A probe of the format atoms showed that `%(upstream)` and `%(upstream:track,nobracket)` account for about 350 ms each. In the analysis-001 runs this read took a small part of 170 ms. Absolute refresh times are therefore not comparable with analysis-001. Old and new builds measured now, on the same repository, are comparable.
- Timings varied by up to 2x within a run while other work ran on the machine. Allocations were stable to within 1 MB. The ranges are the minimum and maximum of 3-6 runs.
- Without the reference read, the new refresh on the wide history is about 1.2-1.5 s. Analysis-001 predicted 1.1-1.2 s. Whether the first-rows and refresh targets hold on git/git is for task 5.1.

## Findings

**No findings.** No defect in the fixes and no regression was found. ANALYSIS-020 to ANALYSIS-029 are unused.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `untracked=18/161e8903da9b`; `HistoryReader.cs` lines 35-83 (`ParseCommits`) and 86-127 (`Preview`) | **Rows:** identical to the old code for all 80,000 rows of both generated histories and for 16 hand-made edge records, compared field by field. The fields were hash, parents, subject, author, email, both times, preview, kind and stash name. **Parse alone:** 1,244 MB became 82 MB, and 531-1,179 ms became 88-149 ms. **History read and parse:** 1,673 MB became 510 MB, and 1.40-1.88 s became 0.91-1.08 s. **Whole refresh on the same repository:** 2,031 MB became 868 MB, and 2.53-3.17 s became 1.95-2.33 s. The new code finds each NUL and the seven separators in a span and creates strings only for the fields that are kept. Its preview is one pass that stops at 200 characters. It keeps the old rules: `char.IsWhiteSpace`, no leading or trailing space, a high surrogate at position 200 dropped, and the body ends at an eighth separator. | verified, measured on a generated history on Windows. The effect on git/git is for task 5.1. |
| ANALYSIS-002 | `untracked=18/161e8903da9b`; `GitClient.cs` lines 93-94; `RepositoryOpener.cs` lines 79-81; `RepositoryOpenerTests.cs` lines 13-15 and 58-92 | **Windows probe:** a repository at `<T>\real` with a linked worktree at `<T>\linked`, and junctions `<T>\via` → `real` and `<T>\vialinked` → `linked`. `git rev-parse ... --path-format=absolute --git-common-dir` printed `<T>/real/.git` from `via`, from `via/src/deep` and from `vialinked`. Results through `RepositoryOpener.OpenAsync` with each build: (1) Old build: `via` got key `<T>\via\.git`, `linked` got `<T>\real\.git`, and `via\src\deep` got `<T>\via\.git`. `AreSame` was false for all three pairs, including `real` against `via`. (2) New build: all of them got `<T>\real\.git`, `AreSame` was true for all three pairs, and `TopFolder` and `GitFolder` were unchanged. The new test `A_main_worktree_opened_through_a_link_has_the_same_key_as_its_linked_worktree` passes. The same scenario with the old build gives different keys, so the test would have caught the defect. **macOS (predicted, not run):** the opener tests now take every expected path from git with `--path-format=absolute`, which git resolves with realpath. The opener's values also come from git: `--absolute-git-dir` is canonical, `--git-common-dir` is now absolute, and `--show-toplevel` comes from the physical current folder. So both sides are spelled `/private/var/...`, and `AreSame` and `Assert.Equal` on the keys should hold. On macOS the link test makes a symbolic link with `Directory.CreateSymbolicLink`. Git's current folder resolves through it as it does through the junction, so both keys should be `/private/var/.../repo/.git`. The link is removed with `Directory.Delete(link, recursive: false)`. On Unix, .NET removes a top-level symbolic link to a folder and keeps the target. This is predicted from the .NET runtime's Unix implementation. The Directory.Delete page on Microsoft Learn, fetched through ctx7, describes only Windows reparse points. `RepositoryReadersTests` line 115 still compares with `GitTestRepo.Real(repo.Path)`, which adds `/private` on macOS. That matches the realpath that `git worktree list` prints. | verified on Windows. macOS is predicted to pass. Confirmation is the macOS CI run at the first push (task 5.4), as the ledger already plans. |

## Assessment and limitations

- Both fixes do what analysis-001 proposed, and the touched code shows no regression. The build, all 139 .NET tests and the format check passed on Windows only. Interface checks were not run, because D2 changed no interface code.
- ANALYSIS-001: the new parse gives the same rows as the old one, compared field by field, and it removes about 1.16 GB of allocation per refresh on the generated 80,000-commit history. It also saves 0.5-0.8 s of history reading and 0.6-0.9 s of refresh on the same repository. Absolute refresh times differ from analysis-001 because of the unchanged reference read (see the notes under the table). Old and new builds were compared on the same data in the same session. The measurements come from generated histories, not git/git, and are not the task 5.1 measurement.
- ANALYSIS-002: one key per repository through a junction was measured on Windows. That the tests pass on macOS is a prediction, based on git's documented and implemented realpath behavior and on .NET's Unix handling of `Directory.Delete` on a symbolic link. Neither was run on a Mac. The second point is the less certain one: if .NET threw there, only the new link test would fail on macOS, at the cleanup step.
- Disposable data:
  - The generated repositories and the junction probe were in the system temp folder. The junctions were removed with `rmdir` before the folders were deleted, and all of it is gone.
  - The timing program is in the session scratchpad, outside the repository. A copy of it built against the pre-fix Core DLL was also there and was deleted.
- The client refused the reviewer's write of this report with "Subagents should return findings as text, not write report files". The report was returned inline for the orchestrator to save. No file in the repository was written: no source, test, task or ledger file was changed.
