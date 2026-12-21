# Analysis report: fix-history-read-error / 001 (milestone, task 6.3)

## Review target

- Reviewer / role: code-analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, subagent in auto mode, `claude-opus-5-5`
- Date: 2026-12-21T14:15Z
- Change root / assignment: `openspec/changes/fix-history-read-error`, analyzer part of task 6.3 (milestone tier; QA reviews in parallel)
- Task and requirement references: tasks 2.1–2.3, 3.1–3.2, 4.1–4.3, 5.1; [spec](../specs/damaged-repositories/spec.md) (all five requirements); [design](../design.md) decisions 1–6
- Scope and relevant neighboring paths: `src/ZeusApps.Git.Core/Repositories/{BrokenReferences,ReferenceRepair,ReferenceReader,GitClient,HistoryReader,OpenRepository,RepositoryWriter}.cs`, `src/ZeusApps.Git.Core/ProcessRunner.cs`, `src/ZeusApps.Git.Server/LocalServer.cs`, `src/ZeusApps.Git.Server/Repositories/{RepositoryEndpoints,RepositoryManager,WriteEndpoints,RepositoryTab,ChangeEndpoints}.cs`, `ui/src/app/core/{http,repository-service,draft-service,sync-service,api-client}.ts`, `ui/src/app/state/{app.store,with-references,with-ref-writes,notice}.ts`, sidebar and main-view, the new and changed tests, `docs/architecture.md`
- Baseline commit: 5068017
- Implementation identity (before): `pwsh -NoProfile -File ./scripts/review-identity.ps1 -Baseline 5068017 -Paths src,tests,ui,docs,Directory.Build.props,openspec/changes/fix-history-read-error/screenshots` -> HEAD 5068017d34b6…, 57 files (32 modified, 25 untracked), tracked diff SHA-256 `122548d5486b00567e98d28a762d9515cd59b402f1bd8d40ef506f11016d447c`, summary `head=5068017 baseline=5068017 files=57 diff=122548d5486b untracked=25/19bbc4deb626`
- Before/after identity: after the analysis the same command printed `head=5068017 baseline=5068017 files=57 diff=122548d5486b untracked=25/19bbc4deb626`. Identical; no unexpected change.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Complexity of the damaged ref read | Read `BrokenReferences.cs` against design decision 2; git probes P6, P7 | [probes](analysis-001-git-probes.txt) | ANALYSIS-004, ANALYSIS-005 |
| Duplication with existing ref reading | Compared `ReferenceStore.ParseNames`, `ReferenceRepair.FirstObject`, `ReferenceReader.ParseReferences`, `ReferenceSet.Tips` and the inline tips in `OpenRepository.RefreshAsync` | source | ANALYSIS-006 (and ANALYSIS-001 for `FirstObject`) |
| Normal-path cost, large repositories | Read the normal path. Process count: one `for-each-ref` as before, one `git log` as before, no extra process when git exits 0 with empty stderr. `--stdin` input is about 41 bytes per distinct tip (10,000 refs is about 410 KB). Checked `ProcessRunner` writes stdin concurrently with reading stdout and stderr (lines 116–122), so a large input cannot deadlock `log --stdin` or `cat-file --batch-check`. Probe P8: tags at a tree or blob give the same log as `--tags`. | source, P8 | No finding. The ref text is parsed twice per refresh (ANALYSIS-006). Not measured. QA measures on the largest fixture, as design Risks says. |
| Repair structure and restore logic | Read `ReferenceRepair.cs`; git probes P1–P5 on git 2.51 | [probes](analysis-001-git-probes.txt) | ANALYSIS-001, ANALYSIS-002 |
| Logging: one place, `GitException.Command` | Searched for every `new GitException(` and `catch (GitException` in `src`, and every call of `RepositoryWriter.Checked` | source | ANALYSIS-003 |
| `LocalServer` middleware | Read `AnswerUnexpectedAsync` and where it sits in the pipeline | source | No finding. It is the first middleware, ignores cancellations by the client, and answers JSON only before the response has started. |
| Interface error handling | Searched for every reader of `{ error }` in `ui/src/app/core` | source | ANALYSIS-007 |
| Interface state and boundaries | Read `with-references.ts`, `app.store.ts` (`retryRead`, `repairReference`), `with-ref-writes.ts`, `OpenRepository.WriteAsync` (`AfterWrite`), `applyChange` | source | ANALYSIS-008. `referenceErrors` follows the keyed-state pattern of the other features; no finding. |
| Tests | Read the two new .NET test files, the `GitTestRepo` changes, the new and changed unit specs, and the browser spec. Traced which code path each damage case takes. | source, P5 | ANALYSIS-009 |
| Architecture drift | Compared against `docs/architecture.md` (the new section) and the layering (Core has no ASP.NET) | source | No drift: Core stays free of server types, and repair runs under the existing write queue. The doc's repair paragraph describes the packed-entry step that ANALYSIS-001 proposes to remove. |

Checks: `scripts/review-identity.ps1` before and after (passed, identical). Git probes in disposable repositories, with an isolated configuration and no network (P1–P8). No build, test, format or browser run (not needed for this analysis; the developer reported them and QA runs them).

## Findings

The assignment's scale is used: must-fix, should-fix, suggestion. There are no must-fix findings.

### ANALYSIS-001: Repair has a packed-entry step that git 2.51 never reaches, and re-reads the ref store up to five times

- Severity: should-fix
- Related task / requirement: 3.1; Requirement "Repairing a remote default-branch pointer"; design decision 4
- Locations: `src/ZeusApps.Git.Core/Repositories/ReferenceRepair.cs:14-30` (validation), `:57-61`, `:63-72` (packed step), `:82-85`, `:88-94` (`Check`), `:96-97` (`IsBrokenAsync`), `:102-107` (`FirstObject`); `docs/architecture.md` "Repair" paragraph
- Observation:
  - Probe P5a: a packed `refs/remotes/origin/HEAD` that names a missing object is removed by the first `git update-ref -d --no-deref` (exit 0, packed entry gone). P5b: `symbolic-ref` over it also works. Packed NUL or garbage cannot exist without making all of `packed-refs` unreadable, and the read then fails as a whole. So lines 63–72 and `FirstObject` are not reached on git 2.51. In the tests, both packed repair cases (`BrokenReferenceEndpointTests.cs:46-47`) are settled earlier: by `update-ref -d` for the missing object, and by deleting the loose file for NUL over a valid packed entry.
  - One repair runs the precheck `ReferenceStore.ReadAsync` plus up to three `IsBrokenAsync` calls and one more read for `FirstObject`. That is up to five reads, and in a damaged repository each read is 2–4 git processes and a walk of the ref folders.
  - The rule "repairable" is decided twice. `BrokenReference.Describe` sets `CanRepair` (remote HEAD of a configured remote). `ReferenceRepair` derives it again: `RemoteOfHead`, its own `git remote` call, and membership in `BrokenNames`.
  - `Check` (88–94) copies `RepositoryWriter.Checked` with a hard-coded command name. Line 84 makes up exit code 1 and the command `update-ref`.
- Proposed improvement and benefit:
  1. Validate with one `ReferenceReader.ReadAsync` and require `BrokenReferences.Any(b => b.Name == name && b.CanRepair)`. This drops the separate remote call and the second copy of the rule. Membership in that list already guarantees a name under `refs/remotes/` without `..` or a component that starts with a dot. Keep the cheap path check before `File.Delete` if you want it.
  2. Run `update-ref -d --no-deref`. Delete the loose file only when that command failed, using its exit code instead of a re-read.
  3. Then run `symbolic-ref` to main or master through a checked helper. When neither exists and the loose file was deleted, run a checked `update-ref -d --no-deref` again: this removes a valid packed entry that the deleted loose file was hiding.
  4. Do at most one final read.

  Remove lines 63–72 and `FirstObject`, and update the doc paragraph. That removes about 25 lines and three or four ref-store reads per repair.
- Behavior-preservation risks: the packed step may matter for a git older than 2.51 that refuses to delete a packed entry whose object is missing. Only 2.51 (Windows) was probed, and the Mac has 2.54. The five repair cases, the master and remove cases, the refusal case and the failure case cover the result.
- Evidence type: measured result (probes P1–P5), source observation
- Verification / measurement plan: the existing `BrokenReferenceEndpointTests` repair tests stay green after the change. Optionally, run probe P5a once on the Mac's git.
- Relationship: ANALYSIS-002 (same method), ANALYSIS-003 (`Check`)

### ANALYSIS-002: Repair deletes the ref file while another program holds its lock, and relies on writing the broken bytes back

- Severity: should-fix
- Related task / requirement: 3.1; Requirement "Repairing a remote default-branch pointer" ("change no other ref, commit or file", "leave the notice in place"); project facts "Other programs ... using the same repository at the same time"
- Locations: `src/ZeusApps.Git.Core/Repositories/ReferenceRepair.cs:35-49`, `:57-61`; `tests/ZeusApps.Git.Tests/BrokenReferenceEndpointTests.cs:124-140`
- Observation: when `<ref>.lock` exists, `update-ref -d` fails because of the lock, not because the ref is broken. The ref still reads as broken, so line 60 deletes the loose file under the other program's lock. `symbolic-ref` then fails on the same lock, and the `catch` block writes the saved NUL bytes back. The failure test creates exactly this situation and passes only because of that restore. If the program holding the lock renames its `.lock` over the ref between the delete and the restore, the `!File.Exists` guard prevents clobbering it. Otherwise the app has written into a ref that another program is changing.
- Proposed improvement and benefit: refuse up front, before any write, when `<loose>.lock` exists. Use a `WriteRefusedException` with a sentence that another git program is changing the ref. Keep the restore only for a later failure of `symbolic-ref`, which can still happen if a lock appears in between. The app then respects git's lock, as git does, and the common failure path makes no write at all. That is about 4 lines.
- Behavior-preservation risks: the failure test then gets a refusal instead of git's lock message. It asserts "lock" in the text and status 409. Keep both by wording the refusal around the lock, or adjust the assertion. The spec's "git's message" scenario then needs another trigger, for example a lock created between the delete and `symbolic-ref`, which is hard to provoke. Accept the refusal as the message.
- Evidence type: source observation
- Verification / measurement plan: the failure test shows 409, the NUL file unchanged byte for byte, and the notice still there. Add one assertion that the ref file was never deleted, for example that its timestamp is unchanged.
- Relationship: ANALYSIS-001

### ANALYSIS-003: Most git failures are logged as `git (unknown)`; the refresh failure logs in a second format with the repository path

- Severity: should-fix
- Related task / requirement: 3.2; Requirement "Server errors are logged" ("SHALL name the repository's id, the git command"); design decision 5 ("Logging in one place")
- Locations: `src/ZeusApps.Git.Core/Repositories/RepositoryWriter.cs:74-79` (`Checked`, 19 call sites across RepositoryWriter, RefWriter, IntegrationRunner and others), `:365`; `IntegrationRunner.cs:95,250`; `FileDiffReader.cs:109`; `ChangePlan.cs:62,79`; `CommitSummary.cs:25`; `DiffRecords.cs:44,66`; `VersionFiles.cs:250,269,446`; `Drafts/DraftInput.cs:189`; `src/ZeusApps.Git.Server/Repositories/RepositoryManager.cs:73-74`; `RepositoryTab.cs:313-316`; `WriteEndpoints.cs:109-113`
- Observation: `GitException.Command` is set by `RunCheckedAsync`, by the three new `log` sites and by repair. It is null at 14 other throw sites, including `RepositoryWriter.Checked`, which every write goes through. A failed commit, checkout, merge or stage therefore logs `git (unknown) failed`. The only log test uses a history read, so this gap does not show. Separately, a failed watcher refresh logs `Refreshing {Path} failed: {Message}` in `RepositoryTab`. That is a second format for the same `GitException`: it has the full repository path, no id and no command. A write that fails because git cannot start (`Win32Exception`, the `Guarded` branch at 109–113) is answered and not logged.
- Proposed improvement and benefit: let `RepositoryWriter.Checked` take the arguments and pass `GitException.SubcommandOf(arguments)`, or add one `GitClient.RunWriteCheckedAsync`. Use it in `ReferenceRepair` instead of its own `Check` (ANALYSIS-001). Route the `RepositoryTab` refresh failure through `LogGitFailure(id, e)`, so the app has one log format without the path. One line in `Guarded` would cover the start failure, if the PM reads the spec to include it. The result is one rule and one format, and the spec's "names the command" then holds for writes too.
- Behavior-preservation risks: none for the answers to the interface. The log text changes for refresh failures.
- Evidence type: source observation
- Verification / measurement plan: one server test with a failing write, for example a commit refused by a hook, asserting the subcommand in the warning. Note for QA: for writes, `RepositoryWriter.Message` includes the hook's standard output. A hook can print a diff or file lines, and `LogGitFailure` logs up to 500 characters of it. The spec says the warning has no diffs or file contents. Logging only standard error, or only its first line, for writes would avoid that.
- Relationship: none

### ANALYSIS-004: The damaged-path re-listing can be one `for-each-ref --exclude` instead of a chunked name list

- Severity: suggestion
- Related task / requirement: 2.2; design decision 2
- Locations: `src/ZeusApps.Git.Core/Repositories/BrokenReferences.cs:62`, `:78-93`, `:141-170` (`ReadNamedAsync`); `src/ZeusApps.Git.Core/Repositories/GitClient.cs:228` (`ReferencesOf`)
- Observation: when a ref's object is missing, the full listing is repeated with every usable ref name as an argument, in chunks of 20,000 characters for the Windows command line. The broken set is small (one to a few refs). Probe P6: the full `References` format with `--exclude=<broken ref>` lists everything else with exit 0, sorted as before.
- Proposed improvement and benefit: `git.RunCheckedAsync(top, [.. GitCommands.References, .. missingNames.Select(n => "--exclude=" + n)])`. This removes `ReadNamedAsync`, `MaximumArgumentLength`, `ReferencesOf` and the `usable` list, about 35 lines. It is one process instead of one per chunk, and the argument length no longer depends on the repository's size.
- Behavior-preservation risks: `for-each-ref --exclude` needs git 2.42 or later (2023). The installed versions are 2.51 (Windows) and 2.54 (Mac), and the app checks no minimum. If thousands of objects are missing, the exclude list grows. Such a repository is beyond this change's scope.
- Evidence type: measured result (P6), source observation
- Verification / measurement plan: the `MissingObject` cases of `BrokenReferenceTests` stay green.
- Relationship: ANALYSIS-005 (same method)

### ANALYSIS-005: The loose-file comparison names a valid ref that another program creates during the read as broken

- Severity: should-fix
- Related task / requirement: 2.2; Requirement "Broken refs notice"; design decision 2 ("treat a file that does not hold a valid object name or a `ref:` line as broken"); project facts (other programs at the same time)
- Locations: `src/ZeusApps.Git.Core/Repositories/BrokenReferences.cs:74`, `:95-99`, `:176-221`
- Observation: on the damaged path, `ReferenceNames` lists the refs first, and the folders are walked afterwards. Any loose file that is not in that listing is reported as broken. Probe P7: a ref written between the two steps shows up in that difference. The damaged path runs on every read and every change check while a repository has a broken ref. So the user's repository with the broken `origin/HEAD` takes this path all the time, and a `git fetch` in a terminal that adds a remote branch can briefly put "The remote branch … is broken and was skipped" on screen. The next check clears it. The code does not apply the rule that the design names, which is a check on the file's content.
- Proposed improvement and benefit: in `LooseNames`, report a file only when its content is neither a `ref:` line nor a 40- or 64-character hex object name, plus whitespace. `IsSymbolic` already opens the file, so this is the same read with a wider check. The comparison with `known` (95–99) can then go. A missing object stays the job of `cat-file`. This makes the result race-free and matches the design's rule. It also stops naming files that git skips for an invalid ref name but whose content is valid, which the spec does not call broken.
- Behavior-preservation risks: a loose file that holds a valid hash that git still ignores for another reason would no longer be named. The spec does not cover that case.
- Evidence type: measured result (P7 simulates the interleaving), source observation; the on-screen effect is a hypothesis
- Verification / measurement plan: the existing NUL, garbage and dangling-symbolic tests stay green. No timing test is needed.
- Relationship: ANALYSIS-004

### ANALYSIS-006: The ref set has an optional broken list with one caller, and the ref text is parsed twice per refresh

- Severity: suggestion
- Related task / requirement: 2.2, 2.3
- Locations: `src/ZeusApps.Git.Core/Repositories/ReferenceReader.cs:36-41`, `:66-70`; `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs:110`, `:115`, `:432`
- Observation: `ReferenceSet` has `Broken = null` plus a `BrokenReferences => Broken ?? []` getter, and `Build` has `brokenNames = null`. The only constructor call and both `Build` calls always pass a list. `RefreshAsync` parses `ReferencesText` for the tips (line 110), and `Build` parses it again (line 115). The tips rule is also written twice: `parsed.Select(r => r.TargetHash)` in `RefreshAsync` and `ReferenceSet.Tips` for search.
- Proposed improvement and benefit: make `BrokenReferences` a required positional member and drop the defaults. Parse once, and give `Build` the parsed list (or build the set, then use `.Tips` for the history). That leaves one shape and one tips rule, about 6 fewer lines, and one parse of a possibly large ref list instead of two.
- Behavior-preservation risks: none; both are internal or have no other callers.
- Evidence type: source observation
- Verification / measurement plan: the build and the existing history and search tests.
- Relationship: none

### ANALYSIS-007: Reading `{ error }` from a failed answer now exists seven times in the interface

- Severity: should-fix
- Related task / requirement: 4.1; design decision 6; proposal Impact ("`core/http.ts` and the services that read errors")
- Locations: `ui/src/app/core/http.ts:12-20` (new `errorMessage`); `ui/src/app/core/repository-service.ts:280-289` (`markResolved`), `:315-324` (`write`), `:328-337` (`readChanges`), `:341-346` (`versioned`, 409); `ui/src/app/core/draft-service.ts:65-72`; `ui/src/app/core/sync-service.ts:17-24`; `ui/src/app/core/api-client.ts:125-129`
- Observation: the change adds the shared helper but keeps six hand-written copies of the same try/parse/trim/fallback. They already differ: `errorMessage` ignores a non-string or blank `error`, the copies do not, and `api-client` does not trim.
- Proposed improvement and benefit: let each copy call `errorMessage(response)` and keep only its own error type and fallback text, for example `throw new WriteError((await errorMessage(response)) ?? \`POST ${path} returned ${response.status}\`)`. `markResolved` and `versioned` read more fields and keep their own parse. That leaves one rule for "what the backend said" and removes about 30 lines.
- Behavior-preservation risks: a whitespace-only `error` becomes the status text everywhere. That is the rule `http.spec.ts` already sets.
- Evidence type: source observation
- Verification / measurement plan: the existing service specs stay green.
- Relationship: ANALYSIS-009 (the duplicated service test)

### ANALYSIS-008: Repair reloads the repository a second time and has no busy state

- Severity: suggestion
- Related task / requirement: 4.3
- Locations: `ui/src/app/state/app.store.ts:384-388`; `ui/src/app/layout/main-view/main-view.html:36`; `ui/src/app/state/with-ref-writes.ts:46-53`; `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs:134-153` (`AfterWrite`)
- Observation: every write ends with `AfterWrite`, which refreshes the snapshot and pushes `RepositoryChanged` with `ownWrite`. `applyChange` then reloads the graph and the sidebar. `repairReference` also calls `loadGraph` and `loadReferences` itself, so the repository is read twice after one repair. The other ref writes use `with-ref-writes` `write`, which has a busy key and no reload. The Repair button stays enabled while the request runs. A second click queues a second repair, the backend answers 400 "… is not broken." after the first one succeeds, and `keepGitsWords` shows that as an error notice. This comes from reading the source and was not run.
- Proposed improvement and benefit: run Repair through the same `write(id, key, …)` helper with a new `RefWriteKey`, disable the button while that key is active, and drop the explicit reload. That is one mechanism for writes, about 3 fewer lines, and no misleading notice after a double click.
- Behavior-preservation risks: the unit test "Repair sends the name and reads the repository again" relies on the explicit reload. It would need to send a change notice instead.
- Evidence type: source observation (the double click is a hypothesis for QA to confirm)
- Verification / measurement plan: one unit test that the button is disabled while the repair runs, if the PM wants the busy state as an acceptance item.
- Relationship: none

### ANALYSIS-009: The damage matrix tests the same code paths several times

- Severity: suggestion
- Related task / requirement: 2.2, 2.3, 3.1, 4.1; project facts "One test per behavior"
- Locations: `tests/ZeusApps.Git.Tests/BrokenReferenceTests.cs:9-17` (6-case `Cases`, used by three theories: 18 runs), `:98-110` (search theory); `tests/ZeusApps.Git.Tests/BrokenReferenceEndpointTests.cs:42-48`; `ui/src/app/core/repository-service.spec.ts:57-62` versus `ui/src/app/core/http.spec.ts:6-8`; the `References` literal in `app.store.spec.ts` (4 copies), `with-references-and-search.spec.ts`, `toolbar-state.spec.ts`, `sidebar-tree.spec.ts`
- Observation: detection has three distinct paths: an unreadable loose file found by the folder walk, a missing object in a loose ref, and a missing object in a packed ref, the last two found by `cat-file`. NUL and garbage take the same path. Their "packed" variants write a loose file over a valid packed entry, which is the loose path again. So 3 of the 6 cases repeat a path in each theory. Search uses the same `LogInput` and tips as the history, yet repeats all 6 cases, although the spec has one search scenario. In the repair theory, NUL and garbage take the same path (P1–P3). The service spec tests the message rule of `readJson` again through `graphPage` and `references`. Adding `brokenReferences` to `References` meant editing 6 copies of the same literal in specs.
- Proposed improvement and benefit: change `Cases` to NUL (loose), missing object (loose) and missing object (packed). Garbage can be a single fact if the PM wants the spec's wording covered. Make search one `[Fact]`, drop garbage from the repair theory, and drop the failed-read test in `repository-service.spec.ts`. Use one exported `emptyReferences` fixture next to `fakeService`. That removes about 12 test runs, each of which creates a git repository with about 20 git processes, and makes the next field addition one edit.
- Behavior-preservation risks: tasks 2.2 and 2.3 name "the three damage cases"; keeping garbage once satisfies them.
- Evidence type: source observation, probes P1–P5 for the repair paths
- Verification / measurement plan: none beyond the suite staying green.
- Relationship: ANALYSIS-007

## Re-verification

Not applicable (first analysis of this change).

## Assessment and limitations

The change does what the spec asks, in a sensible shape. The normal path costs the same processes as before. The ref list is read once and given to the log through `--stdin`, which the process runner writes alongside reading the output. The server's exception middleware is one small place. The findings simplify the damaged path and the repair (ANALYSIS-001, -004, -005, -006), make the logging rule hold beyond the history read (ANALYSIS-003), avoid writing under another program's lock (ANALYSIS-002), and remove copies in the interface and the tests (ANALYSIS-007, -008, -009). None blocks the 0.1.1 update test. The PM decides whether ANALYSIS-001, -002, -003, -005 and -007 go into a fix round before the release.

Not analyzed or not performed:

- No build, format, .NET, unit or browser run. The developer reported them; QA runs the full browser suite and the real window.
- No performance measurement. Normal-path cost is assessed from the source only. QA measures on the largest fixture, as the design says.
- Git behavior was probed only with 2.51.0.windows.2, not on the Mac's 2.54 or an older git.
- The correctness of the 0.1.1 version and release-notes steps, the screenshots, and `docs/architecture.md` wording beyond the repair paragraph.
- Styles (`*.scss`) and the browser spec for screenshots were only skimmed.

Writes: this report and [analysis-001-git-probes.txt](analysis-001-git-probes.txt). The git probes ran in a disposable scratch folder outside the repository, which was deleted afterwards. No other file was changed.
