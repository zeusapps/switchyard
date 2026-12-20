# Analysis report: drag-and-drop-merge / Analysis 2 (fix recheck, fix round 1, backend)

## Review target

- Reviewer / role: code-analyzer subagent of the PM session / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, subagent, auto mode / claude-opus-5-5
- Date: 2026-12-20T02:52Z
- Change root / assignment: `openspec/changes/drag-and-drop-merge` / Analysis 2
- Task and requirement references: tasks 1.2–1.6 in [tasks.md](../tasks.md); design decisions 3–6 in [design.md](../design.md); [merge-progress](../specs/merge-progress/spec.md) "Resolving files", "Continue and abort", "Progress bar"; [branch-integration](../specs/branch-integration/spec.md) "Pull with merge or rebase"
- Scope and relevant neighboring paths: the files of fix round 1 in `src` and `tests`: `OperationReader`, `IntegrationRunner`, `RepositoryWriter.InProgress`, `SyncRunner` (pull), `OpenRepository.MakeCheck`, `RefWriter`, `EditorOpenPolicy`, `IntegrationEndpoints`, `WriteEndpoints.Guarded`, and the tests `OperationStateTests`, `OperationFinishTests`, `PullIntegrationTests`, `OpenInEditorTests`. Neighbors read: `UntrackedFiles.LooksBinary`, `RepositoryPath`, `SyncManager` (refusal handling), `.github/workflows/validate.yml` (macOS job), and, for ANALYSIS-041 only, the interface's caller of `operation/resolve` (`ui/src/app/core/repository-service.ts`, `ui/src/app/layout/overlays/actions.ts`), which is outside the target.
- Baseline commit: `1b9f3a7`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline 1b9f3a7 -Paths src tests` gave HEAD `1b9f3a7`, 14 modified and 13 untracked files, tracked diff SHA-256 `c0a9ee7aebf58f00f7d245199c980994ff401053fadca2c0b70ea7f01cee1675`; `Summary: head=1b9f3a7 baseline=1b9f3a7 files=27 diff=c0a9ee7aebf5 untracked=13/47249671ea3d` (matches the assignment)
- Before/after identity: the same command after the analysis printed the same summary line. No unexpected mutation.
- Prior reports / rechecked findings: [Analysis 1](analysis-001.md): ANALYSIS-001 to ANALYSIS-010. Also the structure of QA-003's rule from [QA 1](qa-001.md), and the `git am` change in `RepositoryWriter.InProgress`.

No snapshot of the Analysis 1 working tree exists, because its untracked files were changed in place. The diff since Analysis 1 was therefore read as the current state of the regions that each finding named.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| One rule for "in progress" | Read `OperationReader.TryRead/Read/RefuseWhileInProgress/InProgressMessage`, `RepositoryWriter.InProgress`, and every caller (`grep "is in progress"`, `RefuseWhileInProgress`) | `RepositoryWriter.InProgress` now asks `OperationReader.Read`, then cherry-pick and revert. The sentence exists once (`OperationReader.cs:61`). The refusal is synchronous and has three callers: integrate, planning of Pull and merge/rebase, and commit (through `InProgressMessage`) | Correct |
| `git am` during a commit | Probe on git 2.51.0.windows.2 in a temporary repository (`GIT_CONFIG_GLOBAL` set to the null device, `GIT_CONFIG_NOSYSTEM=1`). Output below | Git refuses a commit only while files are unmerged. After they are resolved, `git commit` goes through with the user's message and identity, not the patch's. The am session stays in place, and `git am --abort` afterwards keeps the commit ("You seem to have moved HEAD ... Not rewinding") | Acceptable, not a loss path. Analysis 1's line "git refuses it itself" holds only while files are unmerged. See the assessment |
| Planning refusal for Pull and merge or rebase | Read `SyncRunner.PlanAsync:115-122`, `RunAsync:208`, `SyncManager:129,221-224` | The refusal runs in `CheckSyncAsync`, before the queue and the fetch. `RunAsync` plans again inside the queue, so a merge started by a terminal in between still ends as a `failed` outcome with the sentence, not as an exception | Correct. Plain Pull does not gain the refusal. Its `merge --ff-only` is refused by git during a merge, and planning refuses a detached HEAD during a rebase, so this needs no change |
| Shared fetch and count | Read `FetchAndCountAsync`, `PullAsync`, `PullIntegrateAsync` | One fetch, upstream check and `rev-list` for both pulls. The early outcomes are unchanged | Correct |
| Command lines | `grep '"--ff-only"' src` | `MergeCommand` and `RebaseCommand` are used by both runners. The fast-forward line `merge --ff-only --no-autostash` now exists three times: `IntegrationRunner.cs:164`, `SyncRunner.cs:267` (with `--progress`) and `SyncRunner.cs:317`, the last added by the QA-004 fix | ANALYSIS-006 is verified for the two lines it named. The third fast-forward copy is mentioned only and not raised. A `FastForwardCommand` beside the other two would join them |
| Editor variable | Read `IntegrationRunner.cs:49-53,216-219,268-273` | One entry, `GIT_EDITOR=:`. It is passed only through `RunIntegrationAsync`; abort and the check-out pass nothing. Design decision 3 says `:` | Correct |
| Check-out and checks | Read `RunAsync:152-201`, `ResolveSideAsync:66-86`, `RefWriter.CheckoutBranchAsync:199-203` | `RequireNames` is gone. Each hash is validated once, inside `ResolveSideAsync`. `ChangedMessage` is shared. The check-out goes through `RefWriter.CheckoutBranchAsync` with the checked hash, so it costs one more `rev-parse` | Correct |
| Marker check | Read `HasMarkers:300-326`, `UntrackedFiles.LooksBinary:54-67`, `WriteEndpoints.Guarded:96-103`, and the interface's caller | One binary rule (`LooksBinary`, which returns false on a read failure). The read is streamed with shared access, and both exceptions become a 409 with the reason. The refusal for an unreadable file carries no flag, so the interface recognises it by the start of its sentence | Backend verified. The contract gap is ANALYSIS-041 |
| Operation key that does not blink | Read `OperationReader.Key`, `OpenRepository.MakeCheck:365-385`, `ReadFirstLine:159-170` | State files open with `FileShare.ReadWrite \| FileShare.Delete`. A failed read gives a null key, and `MakeCheck` keeps the last key. `Read` (used by the refusals, continue and abort) treats an unreadable state as "nothing in progress"; git refuses on its own in that moment | Correct. The field is a single reference written without a lock, which is safe for a string |
| QA-003: order of the open-in-editor checks | Read `EditorOpenPolicy.Check:62-118` and `IntegrationEndpoints.cs:108-127` | The order is: well formed; inside the tree and not the top; on Windows no `:`; no `.git` segment in any letter case; conflicted now (`ls-files -u`, read in the request); no link on any segment; exists; type and macOS execute bit. The type and link checks come after the conflicted check and apply to every file that passes it | No path to a runnable file: every opened file passes the type, execute-bit and link checks. A non-conflicted file can pass only through a case variant on a case-sensitive folder (`RepositoryPath.Comparer` ignores case on Windows and macOS). The user does not have such folders, so no finding is raised; `StringComparer.Ordinal` would close it, because the interface sends git's own spelling |
| QA-003: `.git` and `:` rules | Source reading of git's index rules | Git does not put an index entry with a `.git` segment into the index, and with `core.protectNTFS` (the default on Windows) it also refuses `:`, `GIT~1` and NTFS stream names. A conflicted path therefore never has them, and the two rules are defense in depth behind the conflicted check | They are the PM's decision for QA-003 and cost about 8 lines. Not raised |
| QA-003 tests on macOS | Read `OpenInEditorTests.cs:118-135`; `.github/workflows/validate.yml:75-101` (a `macos-latest` job runs `dotnet test`); .NET documentation through ctx7 (`/dotnet/docs`): "Starting with .NET 8 on Unix-based operating systems, the runtime no longer converts back slash (`\`) characters to directory separators" | `".GIT\\config"` with `EditorPlatform.MacOS` reaches the `.git` rule only on a Windows host | ANALYSIS-042 |
| Deny lists | Read `EditorOpenPolicy.cs:22-39`; compared them with ANALYSIS-010, QA-002 and PM-001 | Every listed type is present on its system. The tests take samples from arrays | Correct. `.vbs .js .wsf` appear in both `WindowsDenied` and `WindowsDefaultPathExt`, which does no harm |
| Tests named by findings | Listed the test names in the four test files and read the bodies that were changed | The duplicate mark-resolved test is gone. The remaining fact covers `force`, and the theory covers detection and staging without markers. The Pull autostash test is gone, and `IntegrationWriteTests` keeps the only one in this change (step 8's `SyncTests:530` is for plain Pull) | Verified |
| Builds and tests | Not run | QA 2 runs builds and tests on the same target | Not performed, by assignment |

Probe of a commit during a stopped `git am` (git 2.51.0.windows.2, isolated configuration, temporary folder under the session scratch folder):

```
git am --3way 0001-feature.patch      -> exit 128; .git/rebase-apply/applying present; no MERGE_HEAD
git commit -m x   (f.txt unmerged)    -> "error: Committing is not possible because you have unmerged files." exit 128
git add f.txt; git commit -m "typed message" -> exit 0
git am --abort                        -> "warning: You seem to have moved HEAD since the last 'am' failure. Not rewinding to ORIG_HEAD" exit 0
git log                               -> the commit "typed message" is kept; the am session is gone
```

## Findings

### ANALYSIS-041: The refusal for an unreadable file has no flag, so the interface matches its sentence

- Severity: suggestion
- Related task / requirement: 1.4, 2.x (Build 2); design decision 5; merge-progress "Resolving files"; ANALYSIS-008's fix
- Locations: `src/ZeusApps.Git.Core/Repositories/IntegrationRunner.cs:322-325`; `src/ZeusApps.Git.Core/Repositories/WriteRefusedException.cs:8-11`; `src/ZeusApps.Git.Server/Repositories/WriteEndpoints.cs:96-99`. Outside the target: `ui/src/app/core/repository-service.ts:278` and `ui/src/app/layout/overlays/actions.ts:147`, each `startsWith("The file could not be read")`
- Observation: the backend says "may force" for markers with the `markers` flag. The unreadable-file refusal also invites a force ("Mark it resolved anyway, or look at it first.") but sets no flag. The interface therefore recognises it by the first words of its sentence, in two places. That makes two mechanisms for one job. If the sentence changes, the interface shows an unreadable file as a plain error and drops the "Mark resolved anyway" path. Nothing is lost, but the action disappears without any test failing on the backend side.
- Proposed improvement and benefit: set the flag on both refusals: `throw new WriteRefusedException(...) { Markers = true }`, or rename the property to one that means "may force". The interface then branches on the flag and shows the backend's sentence as the line, and the two `startsWith` checks go away. The backend change is one initializer. `A_conflicted_file_that_cannot_be_read_is_a_refusal_with_the_reason` changes its `Assert.False(refused.Markers)` to `True`.
- Behavior-preservation risks: the interface's title for the dialog ("could not be read" versus "still has conflict markers") would come from the sentence or from a second flag. The PM decides which, together with Build 2's owner.
- Evidence type: source observation
- Verification / measurement plan: the existing unreadable-file test with the flag asserted, and the interface's mark-resolved spec.
- Relationship: ANALYSIS-008 (follows from its fix)

### ANALYSIS-042: The `.GIT\config` assertion fails on macOS

- Severity: warning
- Related task / requirement: 1.6; QA-003's fix; AGENTS.md "Windows and macOS" (macOS must keep working; CI runs the tests on `macos-latest`)
- Locations: `tests/ZeusApps.Git.Tests/OpenInEditorTests.cs:131`
- Observation: `EditorOpenPolicy.Check(repo.Path, ".GIT\\config", EditorPlatform.MacOS, conflicted)` expects the "git folder" refusal. On a macOS host, `\` is an ordinary file-name character in .NET 8 and later (documentation quoted above). The path then has one segment, `.GIT\config`, which is not `.git`. It is also not in `conflicted`, which holds `.git/config`. So the call refuses with "That file is not conflicted; look again.", and `Assert.Contains("git folder", ...)` fails. The production code is right for both systems; only the test depends on the host.
- Proposed improvement and benefit: write the path as `".GIT/config"`, since `/` is a separator on both systems. This is a one-character change that keeps the case-insensitive part of the check and makes the macOS job pass.
- Behavior-preservation risks: none; test only.
- Evidence type: source observation plus the documented .NET path behaviour. It was not run on a Mac.
- Verification / measurement plan: the macOS CI job, or the test on the tester's Mac. On Windows the test passes before and after.
- Relationship: QA-003

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `diff=c0a9ee7aebf5 untracked=13/47249671ea3d` | `OperationReader.cs:38-49` checks `rebase-merge/`, then `rebase-apply/` (not `applying`), then `MERGE_HEAD`. `OperationStateTests.A_rebase_that_stopped_at_a_merge_is_a_rebase_not_a_merge` builds the state with real git and asserts that both files exist and that the kind is `rebase`. Through the shared reader, the commit refusal, continue and abort follow | verified |
| ANALYSIS-002 | same | `ReadFirstLine:163` opens with `FileShare.ReadWrite \| FileShare.Delete`. `TryRead` returns false on a read failure, `Key` returns null, and `MakeCheck:368-376` keeps the last key. The test holds `msgnum` open for writing (read succeeds), then exclusively on Windows (key kept) | verified |
| ANALYSIS-003 | same | One reader: `RepositoryWriter.InProgress:254-270` asks `OperationReader.Read`. One sentence: `InProgressMessage`. One synchronous `RefuseWhileInProgress`. `grep "is in progress"` finds no other copy in `src`. The `git am` consequence was measured and is acceptable (see the assessment) | verified |
| ANALYSIS-004 | same | The refusal is in `PlanAsync:117-121`, before the queue and the fetch, and planning repeats inside the queue. `FetchAndCountAsync` is shared by both pulls. The test was renamed to `..._refused_in_planning_with_the_sentence` | verified |
| ANALYSIS-005 | same | `NoEditor` holds only `GIT_EDITOR=:`. It is used only by `RunIntegrationAsync`, and design decision 3 says `:`. The Analysis 1 probe already measured `:` with both `git.exe` | verified |
| ANALYSIS-006 | same | `MergeCommand` and `RebaseCommand` are used by `IntegrationRunner:168,172` and `SyncRunner:318`. The autostash test is only in `IntegrationWriteTests`. The QA-004 fix added a third fast-forward line, which is mentioned only and not raised | verified |
| ANALYSIS-007 | same | `RequireNames` is gone. `RequireHash` runs once per side inside `ResolveSideAsync:77`. `RefWriter.ChangedMessage` is internal and used. The check-out is `RefWriter.CheckoutBranchAsync(changing.Name, changing.Hash)` | verified |
| ANALYSIS-008 | same | `UntrackedFiles.LooksBinary` is reused, the read is streamed, and `IOException` and `UnauthorizedAccessException` become a 409 with the reason. `A_conflicted_file_that_cannot_be_read_is_a_refusal_with_the_reason` covers both systems. The force contract for that refusal is incomplete (ANALYSIS-041) | verified (backend); follow-up ANALYSIS-041 |
| ANALYSIS-009 | same | `Mark_resolved_without_markers_leaves_the_conflicted_list` is removed. The remaining fact asserts `Markers` and then the force path, which the theory does not cover. The theory keeps detection and staging without markers | verified |
| ANALYSIS-010 | same | Every listed type is present: Windows `.pif .scf .chm .application .gadget .msp .appx .msix .appinstaller .diagcab .website .xbap .settingcontent-ms`; macOS `.jar .fileloc .inetloc .webloc`. The test arrays sample the new groups. Since QA-003, only a conflicted file is opened at all | verified |
| QA-003 (structure) | same | Order and reach are in the table above. Every opened file passes the type, execute-bit and link checks. A non-conflicted file can pass only through a case variant on a case-sensitive folder, which the user does not have. One test assertion depends on the host (ANALYSIS-042) | structure verified; ANALYSIS-042 |

## Assessment and limitations

Fix round 1 does what Analysis 1 asked, with the sizes it proposed:

- "In progress" has one reader and one sentence.
- Pull and merge or rebase refuse in planning and share Pull's opening.
- The editor variable is a single `:`.
- The check-out reuses step 8's.
- The marker check reuses the diff reader's binary rule and has one failure path.

QA-003's rule puts the conflicted-now check in front of the link, existence and type checks, so a repository cannot get a runnable file opened through this endpoint. The `.git` and `:` rules are defense in depth, because git keeps such paths out of the index.

`git am`: the app no longer refuses a commit while a `git am` has stopped. Before, it refused and wrongly called the operation a rebase. This is acceptable and not a regression for the rules that always matter:

- Git still refuses while files are unmerged.
- After they are resolved, the commit keeps the user's work under the user's message.
- `git am --abort` keeps that commit.

The only cost is that the patch's author and message are not used, and the am session stays until it is aborted or skipped in a terminal. This is a rare path, so a one-line known limitation is enough: "A `git am` started in a terminal is not shown or refused; finish it there." No code is needed.

Recommendations, in order:

1. ANALYSIS-042: a one-character test change that keeps the macOS job green.
2. ANALYSIS-041: one initializer in the backend and two simpler checks in the interface, for the PM to route to Build 2.

Mentioned only, and not raised:

- The third fast-forward command line.
- `Ordinal` instead of `RepositoryPath.Comparer` in the conflicted check.
- The duplicated `.vbs .js .wsf` entries.

Limitations:

- No build or test was run; QA 2 runs them on this target.
- Nothing ran on macOS. ANALYSIS-042 rests on documented .NET behaviour.
- The `git am` probe ran on Windows only, in a temporary repository with isolated configuration.
- No performance was measured.

Unexpected writes: none. The only file written in the change is this report. The probe repository is in the session scratch folder.
