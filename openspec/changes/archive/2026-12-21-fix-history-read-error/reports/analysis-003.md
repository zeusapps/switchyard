# Analysis report: fix-history-read-error / 003 (recheck of fix round 2)

## Review target

- Reviewer / role: code-analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, subagent in auto mode, `claude-opus-5-5`
- Date: 2026-12-21T15:32Z
- Change root / assignment: `openspec/changes/fix-history-read-error`, fix-tier recheck of fix round 2 (step 8a1, 0.1.1); the only reviewer of this round
- Task and requirement references: tasks 3.1, 3.2; [spec](../specs/damaged-repositories/spec.md) "Repairing a remote default-branch pointer" (scenario "Repair without main or master") and "Server errors are logged"; [ledger](findings.md) "Review 2" decisions
- Scope and relevant neighboring paths: the round's files `src/ZeusApps.Git.Core/Repositories/ReferenceRepair.cs`, `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs`, `tests/ZeusApps.Git.Tests/BrokenReferenceEndpointTests.cs`, `docs/architecture.md` (step 8a1 section); neighbors `src/ZeusApps.Git.Server/Repositories/{WriteEndpoints,GitFailureLog,RepositoryTab}.cs`, `src/ZeusApps.Git.Server/LocalServer.cs` (`AnswerUnexpectedAsync`), `src/ZeusApps.Git.Core/Repositories/WriteRefusedException.cs`, `tests/ZeusApps.Git.Tests/GitTestRepo.cs` (`Break`, `AddRefsOfEveryKind`)
- Baseline commit: 5068017
- Implementation identity (before): `pwsh -NoProfile -File ./scripts/review-identity.ps1 -Baseline 5068017 -Paths src,tests,ui,docs,Directory.Build.props,openspec/changes/fix-history-read-error/screenshots` -> HEAD 5068017d34b6…, 80 files (49 modified, 31 untracked), tracked diff SHA-256 `b219c962ed3f8b0d23ad61e94231d02c367a8c257bf89fb0946a35e7bd73f478`, `ReferenceRepair.cs` `4709ef31be5f…`, `BrokenReferenceEndpointTests.cs` `7b772db4d2b6…`, summary `head=5068017 baseline=5068017 files=80 diff=b219c962ed3f untracked=31/98495454647c` (matches the assignment)
- Before/after identity: after the analysis the same command printed `head=5068017 baseline=5068017 files=80 diff=b219c962ed3f untracked=31/98495454647c`. Identical; no unexpected change.
- Prior reports / rechecked findings: [analysis-002.md](analysis-002.md) ANALYSIS-001 (remainder), -102, -103, -104 and its [probes](analysis-002-git-probes.txt); [qa-002.md](qa-002.md) QA-101; ANALYSIS-101 was dismissed in the ledger and is not rechecked

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Round scope | Files under the identity paths newer than `analysis-002.md`, compared with the manifests of Analysis 2 and QA 2 | source, file times | Only the four named files changed. The two extra untracked files since Analysis 2 are QA 2's `qa-002-*` screenshots (QA 2 recorded them). Interface code untouched. |
| Repair sequence | Read `ReferenceRepair.cs`; probes C, D, E and F through a Release `--no-window` backend with a disposable data folder and isolated git | [backend probes](analysis-003-backend-probes.txt) | ANALYSIS-001 / QA-101 fixed in all four cases |
| Refusals and log | Lock and junction cases through the same backend; read the backend log | [backend probes](analysis-003-backend-probes.txt) | 409 with the message, no warning line |
| Read-path log | Read `WithTab`, `Guarded`, `AnswerUnexpectedAsync`; tried to make a read start git in a vanished folder | source, [backend probes](analysis-003-backend-probes.txt) (last paragraph) | catch matches `Guarded`; endpoint path not reproduced (rename refused by Windows) |
| Complexity of the round | Read the round's code and tests | source | ANALYSIS-201 (one test line) |
| Suite | `dotnet build -c Release --no-restore`; `dotnet test -c Release --no-build --no-restore`; `--filter FullyQualifiedName~BrokenReferenceEndpointTests` with normal verbosity | console | build 0 warnings 0 errors; 946 passed, 0 failed; the 20 endpoint tests passed by name, including both cases of the new theory and the junction and lock tests |
| Format | `dotnet format ZeusApps.Git.slnx --no-restore --verify-no-changes --include` the three changed `.cs` files | console | exit 0 |

All checks ran on Windows only. No browser or interface suite (not assigned).

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 (remainder) / QA-101 | `diff=b219c962ed3f`, `ReferenceRepair.cs` `4709ef31be5f…` | `ReferenceRepair.cs:45-48`: after `File.Delete(loose)` a second `update-ref -d --no-deref` runs through `RunWriteCheckedAsync`, inside the `try` at `:34`, so its failure reaches the `catch` at `:59-68`, which writes the saved bytes back. Backend probes through the app: C (NUL over a valid packed entry, no main/master), D (NUL over a missing-object packed entry, no main/master), E (same, main exists) and F (NUL loose only) all answer 204, leave no packed line, clear the notice, and `git log --all` works. C, D and F remove the ref; E points it at `origin/main`. The theory `A_packed_entry_with_a_missing_object_behind_an_unreadable_file_is_removed_too` (`BrokenReferenceEndpointTests.cs:101-126`) passes in both cases. Its setup really builds case D or E: `AddRefsOfEveryKind` makes no `origin/HEAD`, so `Break(…, MissingObject, packed: true)` creates and packs it before the NUL file goes over it (`GitTestRepo.cs:171-183`). `docs/architecture.md:65` no longer has the "known limitation" sentence. The Repair paragraph describes the code: lock and link 409 before any write, the first delete, the file deletion and second delete only when git failed, `symbolic-ref` to main, then master, else none, and restoration on failure. | **fixed** |
| ANALYSIS-102 | same | `ReferenceRepair.cs:72-84`: the loop walks from the ref file up to, but not including, the git directory (`path.Length > root.Length`), and refuses only when `info.Exists && info.LinkTarget is not null` (`:79`). `ReparsePoint` is no longer tested anywhere in the file. `A_ref_reached_through_a_link_is_refused_and_the_file_behind_it_stays` passes; the junction probe through the backend gives 409 "reached through a link", and the file behind the junction is unchanged. | **fixed** |
| ANALYSIS-103 | same | `ReferenceRepair.cs:30` (lock) and `:81` (link) throw `WriteRefusedException`; `Guarded` answers it with 409 `{ error }` and does not log it (`WriteEndpoints.cs:100-103`). The messages are unchanged in substance (lock: "Unable to create '…lock': File exists…"; link: "…reached through a link."). The lock test now asserts no "git update-ref failed" line (`BrokenReferenceEndpointTests.cs:169-171`). In the backend probe, the log after the lock and junction refusals has no warning or error line at all. | **fixed** |
| ANALYSIS-104 | same | `RepositoryEndpoints.cs:280-285`: `WithTab` catches `Win32Exception or IOException or UnauthorizedAccessException`, logs through `GitFailureLog.Unreachable` (type only) and answers `Results.Json(new { error = e.Message }, 500)`. That is the status and body that `AnswerUnexpectedAsync` gave before (`LocalServer.cs:177-184`). The catch list is the same as `Guarded`'s (`WriteEndpoints.cs:109`). `Guarded` runs inside `WithTab` and catches these first for writes, so a write failure is still answered 409 and logged once. Not tested through an endpoint: the developer could not, and my attempt to make a read start git in a folder that had gone failed, because Windows refused to rename a folder that the backend holds open. `GitFailureLog.Unreachable` itself is covered by `A_failure_to_reach_git_or_its_files_is_logged_by_kind_without_its_message`. | **fixed** (by source; the endpoint path was not exercised) |

## Findings

### ANALYSIS-201: one assertion in the new theory is always true when `mainExists` is false

- Severity: suggestion
- Related task / requirement: ANALYSIS-001 / QA-101 regression test; review item "nothing new is more complex than it needs to be"
- Locations: `tests/ZeusApps.Git.Tests/BrokenReferenceEndpointTests.cs:124`
- Observation: `Assert.Equal(mainExists ? "refs/remotes/origin/main" : string.Empty, mainExists ? repo.Run("symbolic-ref", …) : string.Empty)` compares `""` with `""` in the `false` case. That case asserts nothing on this line. It still proves removal, because the other assertions hold only when the ref is gone: an empty broken list, no packed line, and `log --all` works. So the line costs reading effort and checks only the `true` case.
- Proposed improvement and benefit: `if (mainExists) { Assert.Equal("refs/remotes/origin/main", repo.Run("symbolic-ref", "refs/remotes/origin/HEAD")); } else { Assert.False(File.Exists(HeadFile(repo))); }`. Each case then states what it expects, at the same length.
- Behavior-preservation risks: none; test only.
- Evidence type: source observation
- Verification / measurement plan: the theory stays green in both cases.
- Relationship: none

No must-fix or should-fix findings.

## Assessment and limitations

The round does what the ledger decided, and nothing more. ANALYSIS-001's remainder (QA-101), ANALYSIS-102, -103 and -104 are fixed. The repair now removes a packed entry hidden behind an unreadable file in every case that was probed. Both refusals answer as before and leave the log clean, and reads log a failure to reach git by kind only. The added code is small: one git call, one condition removed, two exception types changed, and one `catch`. The tests check new behavior once. ANALYSIS-201 is a one-line test cleanup that can be deferred.

Observation, not a finding: the refresh's catch in `RepositoryTab.cs:313` lists `GitException`, `Win32Exception` and `IOException`, without `UnauthorizedAccessException`. That predates this round, and the diff from the baseline does not change that line.

Limitations:

- ANALYSIS-104 was verified by reading the code. A read endpoint that fails to start git was not reproduced: Windows refused to rename the open repository's folder.
- Windows only, with git 2.51.0.windows.2. Nothing ran on macOS. The junction check covered `mklink /J` only.
- No interface or browser suite was run (not assigned). The interface did not change in this round.

Processes and writes: I started one `--no-window` backend, which exited 0 when its standard input was closed. The two `switchyard` processes running on the machine were started before this review from another install, and I did not touch them. The probe repositories, the data folder and the junction were in a scratch folder outside the repository, which I deleted afterwards. The only writes are this report and [analysis-003-backend-probes.txt](analysis-003-backend-probes.txt). Build outputs under `bin`/`obj`/`TestResults` are ignored.
