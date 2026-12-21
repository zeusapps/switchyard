# Analysis report: fix-history-read-error / 002 (recheck of fix round 1)

## Review target

- Reviewer / role: code-analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, subagent in auto mode, `claude-opus-5-5`
- Date: 2026-12-21T15:10Z
- Change root / assignment: `openspec/changes/fix-history-read-error`, analyzer recheck of Build 2 (fix round 1); QA rechecks in parallel
- Task and requirement references: tasks 2.2, 3.1, 3.2, 4.1, 4.3; [spec](../specs/damaged-repositories/spec.md) "Repairing a remote default-branch pointer" and "Server errors are logged"; [design](../design.md) decisions 4 and 5; [ledger](findings.md) Review 1 decisions
- Scope and relevant neighboring paths: `src/ZeusApps.Git.Core/Repositories/{ReferenceRepair,BrokenReferences,GitClient,ReferenceReader,OpenRepository,RepositoryWriter,RefWriter,IntegrationRunner}.cs`, `src/ZeusApps.Git.Server/Repositories/{GitFailureLog,RepositoryEndpoints,WriteEndpoints,RepositoryTab,SyncManager}.cs`, `src/ZeusApps.Git.Server/LocalServer.cs`, `ui/src/app/core/{http,repository-service,draft-service,sync-service,api-client}.ts`, `ui/src/app/state/{with-ref-writes,app.store}.ts`, `ui/src/app/layout/main-view/main-view.html`, `tests/ZeusApps.Git.Tests/{BrokenReferenceEndpointTests,GitTestRepo}.cs`, `docs/architecture.md` (the step 8a1 section)
- Baseline commit: 5068017
- Implementation identity (before): `pwsh -NoProfile -File ./scripts/review-identity.ps1 -Baseline 5068017 -Paths src,tests,ui,docs,Directory.Build.props,openspec/changes/fix-history-read-error/screenshots` -> HEAD 5068017d34b6…, 78 files (49 modified, 29 untracked), tracked diff SHA-256 `c6be9ae2f380874187d738925262ccfa99892153e4683ab12589b43d4396e692`, summary `head=5068017 baseline=5068017 files=78 diff=c6be9ae2f380 untracked=29/3b9e07ddb460` (matches the assignment)
- Before/after identity: after the analysis the same command printed `head=5068017 baseline=5068017 files=78 diff=c6be9ae2f380 untracked=29/3b9e07ddb460`. Identical; no unexpected change.
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md) ANALYSIS-001, -002, -003, -005, -006 (touched code), -007, -008; [qa-001.md](qa-001.md) for context

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Repair sequence on packed damage | Seven cases A–G in disposable repositories, isolated configuration, the exact sequence of `ReferenceRepair.cs:36-54`, with and without a second `update-ref -d` | [probes](analysis-002-git-probes.txt) | ANALYSIS-001 partly fixed; packed-entry answer below |
| Repair validation and reads | Read `ReferenceRepair.cs` against ANALYSIS-001 steps 1–4 | source | one reference read, no extra `git remote`, `FirstObject` and `Check` gone |
| Write checks | Searched every `RunWriteAsync`, `RunWriteCheckedAsync`, `Checked(` and `new GitException(` in `src` | source | `RepositoryWriter.Checked` is gone; 19 call sites use `RunWriteCheckedAsync`; every throw site names a command. The three remaining `RunWriteAsync` callers inspect the exit code themselves (`IntegrationRunner.cs:218`, `SyncRunner.cs:294`, `ReferenceRepair.cs:36`), which is correct. |
| Logging consistency | Read `GitFailureLog`, `WithTab`, `Guarded`, the refresh catch in `RepositoryTab`, `AnswerUnexpectedAsync`, the sync and draft failure paths | source | ANALYSIS-103, ANALYSIS-104 |
| New complexity: repair body, link check | Read `RepositoryEndpoints.cs:184-205`, `ReferenceRepair.cs:68-80`; pwsh probe of `LinkTarget` on a junction | source, [probes](analysis-002-git-probes.txt) (last paragraph) | ANALYSIS-101, ANALYSIS-102 |
| Interface error reading and repair state | Searched `ui/src/app` (non-spec) for hand-written `{ error }` reads and for `refWrites()[` | source | ANALYSIS-007 and -008 fixed |

Checks: `scripts/review-identity.ps1` before and after (passed, identical). Git probes and one pwsh probe in a disposable scratch folder, deleted afterwards. No build, format, .NET, unit or browser run (QA runs them; the probes answer the open question directly).

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `diff=c6be9ae2f380` | Steps 1, 2 and 4 are done: one `ReferenceReader.ReadAsync` and `CanRepair` (`ReferenceRepair.cs:19-24`); the loose file is deleted only when `update-ref -d` failed, judged by its exit code (`:36-46`); `symbolic-ref` through `RunWriteCheckedAsync` (`:53`); no read after the write. The packed step, `FirstObject` and `Check` are gone. Step 3 is not done: there is no second `update-ref -d --no-deref` after the loose file is deleted. Probe cases C and D: when an unreadable loose file hides a packed entry and the remote has neither `main` nor `master`, the packed entry survives. The ref then still exists (C) or is still broken after a 204 (D). This breaks the spec scenario "Repair without main or master". `docs/architecture.md:65` records this as a known limitation, with a cause that the probes show is wrong (see the packed-entry answer). | **partly fixed** (should-fix remains) |
| ANALYSIS-002 | same | `ReferenceRepair.cs:28-31`: 409 before any write when `<ref>.lock` exists. `BrokenReferenceEndpointTests.cs:124-142` asserts that nothing changed. The refusal is a made-up `GitException`, which is logged as a failed git run (ANALYSIS-103). | **fixed** |
| ANALYSIS-003 | same | `GitClient.cs:106-115` (`RunWriteCheckedAsync`, command from `SubcommandOf`), `:169`; every `new GitException(` in `src` names a command (17 sites). `--literal-pathspecs` and `-c k=v` are skipped correctly by `SubcommandOf` (`GitClient.cs:16-30`). `GitFailureLog.Write` leaves out git's message (`GitFailureLog.cs:18-19`). The refresh goes through `GitFailureLog` (`RepositoryTab.cs:316-323`). `Guarded` logs a start failure (`WriteEndpoints.cs:109-113`). One gap remains on the read side (ANALYSIS-104). | **fixed** |
| ANALYSIS-005 | same | `BrokenReferences.cs:174-217`: a loose file is broken only when its content is neither `ref:` nor a 40- or 64-hex name. The comparison with the listing is gone, so the P7 race no longer applies. | **fixed** |
| ANALYSIS-006 (touched code) | same | `ReferenceSet` has a required `BrokenReferences` (`ReferenceReader.cs:36`); `Build` takes the parsed list without defaults (`:64`); `RefreshAsync` parses once (`OpenRepository.cs:110`, `:115`). The tips rule is still written twice: `OpenRepository.cs:111` `parsed.Select(reference => reference.TargetHash)` and `ReferenceSet.Tips` (`ReferenceReader.cs:39`). That is one line, inside the part the ledger deferred. | **fixed** for the ledger's scope |
| ANALYSIS-007 | same | `http.ts:11-24` (`errorBody`, `errorMessage`). `write`, `readChanges`, `draft-service`, `sync-service` and `api-client` call `errorMessage`; `markResolved` and `versioned` use `errorBody`. No hand-written `{ error }` parse is left outside the specs. | **fixed** |
| ANALYSIS-008 | same | `with-ref-writes.ts:89` runs Repair through `write(id, "repair", …)`. `app.store.ts:105` adds `activeRepairing`, and the button is disabled with it (`main-view.html:36`). The explicit reload is gone (no `repairReference` in `app.store.ts`). | **fixed** |

## Packed-entry answer

Both claims hold, for different cases ([probes](analysis-002-git-probes.txt), cases A–G):

- **Analysis 1 (P5a) is right** for a packed entry whose object is missing when there is no loose file. The first `update-ref -d --no-deref` exits 0 and removes it (cases A and B, repeated on the new code path).
- **The developer is right** for a packed entry hidden behind an unreadable loose file (NUL or garbage). The first `update-ref -d` fails on the loose file ("reference broken"), so git never reaches the packed entry. After the app deletes the loose file, the packed entry is the ref again. It is valid (C, so the ref is not removed), broken (D, so a 204 leaves the ref broken and the notice in place), or hidden behind the new symbolic ref (E).
- **`docs/architecture.md:65` is wrong as written.** It says "A broken packed entry whose object is missing is not removed by `update-ref -d`". It is removed. Only the first call cannot reach it while the loose file is in the way.

Simplest correct code: one more line in `ReferenceRepair.cs`, right after `File.Delete(loose);` (line 45):

```csharp
File.Delete(loose);
await git.RunWriteCheckedAsync(location.TopFolder, ["update-ref", "-d", "--no-deref", name]);
```

The second call exits 0 when nothing is left (cases F and G), removes a valid or broken packed entry (C, D and E), and sits inside the existing `try`, so its failure restores the loose file. Then delete the "known limitation" sentence from the doc. In practice this case is rare: git never packs a symbolic ref, and `origin/HEAD` is normally symbolic. The user's own repository (a loose NUL file) does not take this path. The spec scenario still requires removal. It is an acceptance criterion, so add `[InlineData(true)]` with `RefDamage.NulBytes` to the removal test (`BrokenReferenceEndpointTests.cs:84-99`), which `GitTestRepo.Break` already supports.

## Findings

The assignment's scale is used: must-fix, should-fix, suggestion. There are no must-fix findings. The open part of ANALYSIS-001 is recorded under its existing ID above and is not repeated here.

### ANALYSIS-101: the repair endpoint reads its body by hand for a case that the interface never sends

- Severity: suggestion
- Related task / requirement: 3.1; QA-004 (ledger: "Fix (round 1): JSON 400 with a message")
- Locations: `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs:185-205`
- Observation: the endpoint takes `HttpRequest`, calls `ReadFromJsonAsync` and catches `JsonException` and `InvalidOperationException`. That is about 12 lines, so that a missing or malformed body gets a JSON 400. Every other POST endpoint binds a typed body and still answers malformed JSON with the framework's empty 400. QA-004 noted that the interface never sends such a request. So one endpoint now has its own parsing rule, for a request that does not happen.
- Proposed improvement and benefit: bind `RepairRequest? request` (a nullable body parameter is optional in minimal APIs) and keep the `string.IsNullOrEmpty(request?.Name)` check. That covers "no body" and "no name" with a JSON 400 in about 2 lines, drops the catch, and puts the endpoint back on the shared binding. Malformed JSON keeps the framework's 400, like every other endpoint.
- Behavior-preservation risks: whether an empty POST without a content type reaches the handler as `null` or gets the framework's 415 was not checked here (no network for the documentation, no run). The existing test `A_repair_request_without_a_body_or_a_name_is_a_400_with_a_message` decides it. If it fails, keep the hand-read.
- Evidence type: source observation; the binding behavior is a hypothesis to verify with the existing test
- Verification / measurement plan: the existing test above stays green.
- Relationship: QA-004

### ANALYSIS-102: the link check guards a case that project facts exclude, and its attribute test is broader than "link"

- Severity: suggestion
- Related task / requirement: 3.1; QA-002 (ledger: fix); project facts "Scope of robustness" ("Attackers who already run programs as the same user": add no code)
- Locations: `src/ZeusApps.Git.Core/Repositories/ReferenceRepair.cs:27`, `:68-80`; `tests/ZeusApps.Git.Tests/BrokenReferenceEndpointTests.cs:172-208` (a test with a platform branch and `cmd /c mklink`)
- Observation:
  - A junction or symbolic link inside `.git/refs/remotes` exists only if a program that runs as the user made it. QA-002 recommended no code for this. The fix adds 14 lines and a 37-line test.
  - The test `Attributes.HasFlag(ReparsePoint) || LinkTarget is not null` is wider than its name says. On Windows, `ReparsePoint` is also set for non-link reparse points, for example the cloud-file placeholders of a OneDrive-synced folder. In such a folder Repair would refuse with "it is reached through a link" although no link exists. This is a hypothesis: it was not tried on a synced folder. `LinkTarget` alone detects a junction (probe: `mklink /J` gives a non-null `LinkTarget` on .NET 10) and a symbolic link on both systems.
- Proposed improvement and benefit: the PM decides between two options. Remove `RefuseLink` and its test and add the one-line known limitation that QA-002 proposed (about 50 lines fewer). Or keep it but test only `info.LinkTarget is not null`. That is one condition, and a false refusal in a synced folder is then impossible.
- Behavior-preservation risks: removal brings back QA-002's behavior (a deletion through a junction that the user's own programs created). With `LinkTarget` only, the existing link test stays green on Windows and macOS.
- Evidence type: measured result (`LinkTarget` on a junction), source observation; the OneDrive effect is a hypothesis
- Verification / measurement plan: the existing link test.
- Relationship: QA-002

### ANALYSIS-103: Repair's own refusals are made-up git failures and are logged as "git update-ref failed"

- Severity: suggestion
- Related task / requirement: 3.1, 3.2; ANALYSIS-002; spec "Server errors are logged" (a warning for a request that failed *because a git command failed*)
- Locations: `src/ZeusApps.Git.Core/Repositories/ReferenceRepair.cs:30` (lock), `:77` (link); `src/ZeusApps.Git.Server/Repositories/WriteEndpoints.cs:96-107`
- Observation: both refusals happen before git runs. They throw `GitException(…, 1, "update-ref")`, so `Guarded` writes `Repository <id>: git update-ref failed with exit code 1`, which describes a git run that never happened. The lock message imitates git's wording. Every other refusal in the app is a `WriteRefusedException`, which `Guarded` answers with the same 409 `{ error }` and does not log as a git failure.
- Proposed improvement and benefit: throw `WriteRefusedException` with the same sentences. Same answer, no made-up exit code or command, and the app's one rule for refusals. Two lines change.
- Behavior-preservation risks: none for the interface (409 and the message stay); the two tests assert 409 and "lock" or "link".
- Evidence type: source observation
- Verification / measurement plan: the lock and link tests stay green.
- Relationship: ANALYSIS-002, ANALYSIS-102

### ANALYSIS-104: a read whose git cannot start bypasses `GitFailureLog` and logs its message, which names the repository folder

- Severity: suggestion
- Related task / requirement: 3.2; ANALYSIS-003 decision ("refresh failures go through the same logger"); `docs/architecture.md:67` ("A failure to start git or reach its files is logged by kind only. The repository's path is never logged.")
- Locations: `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs:259-280` (`WithTab` catches only `GitException`); `src/ZeusApps.Git.Server/LocalServer.cs:180`; compare `WriteEndpoints.cs:109-113` and `RepositoryTab.cs:313-323`
- Observation: on the write path (`Guarded`) and in the refresh, a `Win32Exception` or `IOException` goes to `GitFailureLog.Unreachable`. That logs the type only, because "its message can hold a path" (`GitFailureLog.cs:21`). On the read path, `WithTab` lets those exceptions through to `AnswerUnexpectedAsync`, which logs the whole exception as an error, with message and stack. `Process.Start` with a working folder that has gone names that folder in its message. An example is a repository folder that is moved or renamed while its tab is open, followed by the next graph, references or check request. So the same failure follows two rules, and the new doc sentence is not true for reads. The spec does not forbid paths, so this is consistency, not a requirement gap.
- Proposed improvement and benefit: in `WithTab`, catch `Win32Exception or IOException or UnauthorizedAccessException`, call `GitFailureLog.Unreachable`, and answer `{ error }` with 500. That is about 4 lines and gives one rule for reads, writes and refreshes, and the doc sentence becomes true. The alternative is to narrow the doc sentence to `GitFailureLog`.
- Behavior-preservation risks: such a read is then a warning instead of an error entry with a stack. The interface answer stays a JSON 500 with the message.
- Evidence type: source observation (the message content of `Process.Start` comes from .NET behavior and was not reproduced here)
- Verification / measurement plan: none required; optionally one server test that removes the repository folder of an open tab and reads the graph, asserting one warning without the path.
- Relationship: ANALYSIS-003, QA-003

## Assessment and limitations

The round fixed what the ledger asked, with one exception. ANALYSIS-002, -003, -005, -007 and -008 are fixed, and ANALYSIS-006 is fixed for the code it touched. `RunWriteCheckedAsync` replaced `RepositoryWriter.Checked` at every write call site with no site missed, and the three remaining unchecked writes check their exit codes themselves. The repair is now shorter and reads the ref store once. ANALYSIS-001 is partly fixed: one missing line leaves a packed entry behind in a rare case that the spec covers, and the doc gives the wrong cause for it. The round added some code that can be smaller: the hand-read body (ANALYSIS-101), the link check (ANALYSIS-102), and two made-up `GitException`s (ANALYSIS-103). It also left the read path outside the new log rule (ANALYSIS-104). None of these affects the user's 0.1.1 update test. The PM decides whether the ANALYSIS-001 line goes in before the release. The others are small enough to take along or defer.

Observation outside the round's scope, not a finding: `SyncManager` logs the redacted message of a failed sync. For a push that includes the output of a `pre-push` hook, which the ANALYSIS-003 decision keeps out of the log for writes. It existed before this change and was not checked in detail.

Not performed:

- No build, format, .NET, unit or browser run. QA runs the suites. The packed-entry answer rests on git probes of the exact sequence, not on a run of the app's code.
- Git was probed only with 2.51.0.windows.2; the Mac's 2.54 was not probed.
- ANALYSIS-101 (binding of an empty body) and the OneDrive effect in ANALYSIS-102 are unverified hypotheses. Both are stated with the check that decides them.

Writes: this report and [analysis-002-git-probes.txt](analysis-002-git-probes.txt). The probes ran in a disposable scratch folder outside the repository, which was deleted afterwards. No other file was changed.
