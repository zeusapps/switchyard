# Analysis report: share-worktree-history / Analysis 1

Result: no critical finding and no warning. Four suggestions. Three of them make the change smaller. The shared store is correct in every order of events that I could construct from the code.

## Review target

- Reviewer / role: independent reviewer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-27T19:53Z
- Change root / assignment: `openspec/changes/share-worktree-history`, Analysis 1, final review
- Task and requirement references: tasks 1.1, 2.1-2.5, 3.1, 4.1-4.3 in [tasks.md](../tasks.md); decisions 1-8 in [design.md](../design.md); [spec](../specs/worktree-tabs/spec.md)
- Scope and relevant neighboring paths: the 11 files of the manifest below. Beside them, read only: `RepositoryTab.cs`, `RepositoryEndpoints.cs`, `GitClient.cs`, `ProcessRunner.cs`, `ReadGroup.cs`, `Removal/FolderReads.cs`, `WriteQueue.cs`, `ReferenceReader.cs`, `BrokenReferences.cs`, `RepositoryOpener.cs`, `WorktreeReader.cs`, `GraphLayout.cs`, `TestServer.cs`, `RepositoryParallelReadTests.cs`, `scripts/measure-graph.ps1`
- Baseline commit: `97564f6`
- Implementation identity (before), command: `review-identity.ps1 -Baseline 97564f6 -Paths src tests ui scripts docs/architecture.md docs/development.md`

```
HEAD: 1fc0d7cbb6821e4898f91bc4d56c552a79a0321f
  ? scripts/measure-worktrees.mjs
  ? src/ZeusApps.Git.Core/Repositories/SharedHistory.cs
  ? tests/ZeusApps.Git.Tests/SharedHistoryTests.cs
  M docs/architecture.md
  M docs/development.md
  M src/ZeusApps.Git.Core/Repositories/HistoryReader.cs
  M src/ZeusApps.Git.Core/Repositories/OpenRepository.cs
  M src/ZeusApps.Git.Core/Repositories/RepositorySnapshot.cs
  M src/ZeusApps.Git.Server/LocalServer.cs
  M src/ZeusApps.Git.Server/Repositories/RepositoryManager.cs
  M ui/e2e/repository-refresh.spec.ts
Tracked diff SHA-256: 74dd17cde1f10ab8274c4bf6c071dff78c2e81bdfcf569c315301b976b70badc
  f63eb3be40209b5674fcfce69dafd052ef144b0bdf4e2af6178eb36dca9149aa  scripts/measure-worktrees.mjs
  a62f159557d2ea53a7239d8b440116f316ecbf9b8f31b36b232f80ed28ca8d66  src/ZeusApps.Git.Core/Repositories/SharedHistory.cs
  f867bae40819e883d12c03b8e82f2f3dcfa5e411891248b707a9987bc63ae4a3  tests/ZeusApps.Git.Tests/SharedHistoryTests.cs
Summary: head=1fc0d7c baseline=97564f6 files=11 diff=74dd17cde1f1 untracked=3/3a55d5aaa297
```

- Before/after identity: equal. After: `head=1fc0d7c baseline=97564f6 files=11 diff=74dd17cde1f1 untracked=3/3a55d5aaa297`, with the same hashes.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Concurrency of the store | Inspection of `SharedHistories`, `ReadGroup`, `FolderReads`, `ProcessRunner`, `RepositoryTab` | "Points the PM asked about", 1 | No race, deadlock, lost wake-up or kept failure found |
| Life of the shared part | Inspection of every holder of a snapshot, a tab or an `OpenRepository` | Point 2 | Nothing keeps an unused history alive. The store does not grow without limit |
| HEAD | Inspection of `GraphRow`, `SharedHistory`, the endpoints and the label cache | Point 3 | No path gives a tab another worktree's HEAD |
| Duplication, simplification | Inspection; search for other uses and seams | ANALYSIS-001 to ANALYSIS-003 | Three suggestions |
| Architecture | Against `docs/architecture.md` and the profile's "Layout" | Points 5 and 8 | The layers hold. The text agrees with the code |
| Performance | Inspection. The developer's numbers were read, not repeated | Point 9 | No measurement by me, as assigned |
| Targeted tests | `./scripts/quiet.ps1 dotnet test -c Release --no-build --no-restore --filter` for `SharedHistoryTests`, `RepositoryTabFirstReadTests`, `BrokenReferenceTests`, `HistoryReaderTests` | 53 passed, 0 failed, 0 skipped | Windows only. The test build is newer than the changed sources |
| Probe of the search input | git 2.51.0 in a disposable repository, now removed | ANALYSIS-001 | Measured result |

## Points the PM asked about

1. **Concurrency.**
   - *One read for each input.* The look-up of a finished history, the look-up of a running read, the start of a read and the count of the waiters are all under one lock. `flight.Result` is set before the lock is released, so no other asker sees it empty.
   - *A failed or cancelled read is not kept.* `newest` is written only after `read` returned. A cancelled git run cannot look like a success: `StreamAsync` throws after the run when its token is cancelled, and `HistoryReader` throws on an exit code other than 0. The read leaves `reading` before its task completes, so a later asker never joins a failure.
   - *A cancelled waiter.* `Leave` counts down under the lock. A new asker that arrives first keeps the read alive. One that arrives after the last waiter left starts a new read, because the old one is already out of `reading`. `Remove` compares the flight, so the old read cannot remove the new one.
   - *Removal during a shared read.* The removal cancels the git run in that folder and that tab's own wait. The tabs of other folders get `FolderBusyException` from the read and ask again. The loop ends, because an asker whose own folder failed throws.
   - *Deadlock.* A shared read takes no write queue, no tab lock and no `refreshing` lock. The last waiter cancels and waits outside the store's lock.
   - *Two tabs at different moments.* The later tab finds the history that the first tab's snapshot holds. Between them, both the old and the new history exist, which the design accepts.
2. **Life of the shared part.**
   - A finished history has only a weak reference in the store. A finished `Flight` is out of `reading`, and nothing else points to it.
   - One entry for each input is better than only the newest: a detached tab and the others would push each other out, and each would read again. This keeps the point of decision 4.
   - `Prune` runs in every `GetAsync`, so dead entries last only until the next read of that repository. An entry without its history is a hash text and a weak reference.
   - The static registry holds one small object for each common git folder for the rest of the run, as `WriteQueue` does. Worktrees that agents create and remove share one common folder, so they add nothing to it.
3. **HEAD.** `GraphRow` and the layout hold nothing about HEAD or labels. The mark of a detached HEAD, `headRow` and `headColumn` come from the tab's own `References.Head`. The label cache has the tab's own snapshot as its key, not the shared history. The hash of HEAD enters the input, so two tabs share a history with a loose commit only when both stand on that commit.
4. **HEAD as a hash; the retry is gone.** Both are sound. The hash comes from the same read as the references, so the log reads what the check saw; before, git resolved the name `HEAD` later. A HEAD with no commit has no hash and is not named, so the first run cannot fail for that reason. The existing tests cover it and pass. The search did not get the same rule: ANALYSIS-001.
5. **`RepositoryManager`.** The change for a closed tab is right and needed. An async method keeps its last local values while it waits, so the loop held the last tab, and `tried` held a repository. The separate method and the weak reference remove both. The worktree list cache is right too. A main worktree's tab does not fill it, and it should not: for a submodule or a separate git folder, its top folder is not what git's list names first. So a linked tab would get another main worktree when the main tab is open. The cost is one run for each repository at a start.
6. **The test seam.** It is internal and harmless, but an existing seam does the same job: ANALYSIS-002.
7. **The measurement script.** It belongs in `scripts/`, beside `measure-graph.ps1` and `measure-diffs.ps1`, which also make their own disposable commits. Step 9g can use it again. The record tells how each number is measured and is honest about the spread. One step to repeat the "before" half is missing: ANALYSIS-004.
8. **The known limit in `docs/architecture.md`.** The text is true. The check compares only branches, remote branches, tags, HEAD and stashes. A deeper fetch of a shallow clone, `git replace` and grafts change none of them, so the input stays equal.
9. **Platforms.** Nothing works on one system only. The paths use `RepositoryPath`. The script has a branch for each system for the memory and the executable. I ran nothing on macOS.

## Findings

### ANALYSIS-001: The history and the search build the same log input by two rules

- Severity: suggestion
- Related task / requirement: 2.1, 2.3; decision 2
- Locations: `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs:126-128` and `:468-469`; `src/ZeusApps.Git.Core/Repositories/GitClient.cs:208-219` (`LogInput`); `src/ZeusApps.Git.Core/Repositories/RepositorySnapshot.cs:12-28` (`IncludesHead`)
- Observation: After the change, the history names HEAD by its hash and passes `includeHead: false`. The search still names the word `HEAD` through `includeHead: true`, although its comment says "The same refs as the history". So there are two mechanisms for one rule. `RepositorySnapshot.IncludesHead` is now always equal to `References.Head.Hash is not null`, and the search is its only user in `src`. The two rules also give different results when HEAD moved after the snapshot was read. In a disposable repository with a loose commit in the shown history:
  - HEAD moved to `main`: the search by name finds nothing, and the search by hash finds the commit.
  - HEAD has no commit: the search by name fails with `fatal: bad revision 'HEAD'` (exit 128), and the search by hash works.

  The search was like this before the change, and the next check ends the difference. So this is not a regression.
- Proposed improvement and benefit: Give `LogInput` the hash: `LogInput(IEnumerable<string> tips, string? head)`. Call it with `output.Head.Hash` for the history and with `current.References.Head.Hash` for the search. Then remove the `includeHead` branch, the `IncludesHead` property and its constructor parameter. This removes about 10 lines, and one rule stays.
- Behavior-preservation risks: Low. The input of the history stays byte for byte the same. Four assertions in `BrokenReferenceTests` and `HistoryReaderTests` use `IncludesHead`; they can look at `References.Head.Hash`.
- Evidence type: source observation; measured result for the two git runs
- Verification / measurement plan: `HistoryReaderTests`, `BrokenReferenceTests`, `SharedHistoryTests` and the tests of the search. No new test is needed.
- Relationship: none

### ANALYSIS-002: The option `GitRunner` in the server is not needed, because the tests already have a seam that counts git runs

- Severity: suggestion
- Related task / requirement: 3.1; decision 8 ("a seam of the same kind that the tests already use")
- Locations: `src/ZeusApps.Git.Server/LocalServer.cs:14` and `:42-43`; `src/ZeusApps.Git.Server/Repositories/RepositoryManager.cs:998`; `tests/ZeusApps.Git.Tests/SharedHistoryTests.cs:22-23`, `:43` and `:272-293`
- Observation: Product code got a new option that one test uses. `LocalServerOptions.GitEnvironment` already reaches every git process of the server, and `TestServer.StartAsync` already takes it. `RepositoryParallelReadTests.cs:72-108` already sets `GIT_TRACE2_EVENT` in that environment and reads the order of the commands from the trace file. The new measurement script counts the `worktree list` runs in the same way.
- Proposed improvement and benefit: In `The_start_reads_the_worktree_list_once_for_the_tabs_of_a_repository`, add `GIT_TRACE2_EVENT` to the environment and count the `start` events with `worktree list` before the first `for-each-ref`. Then remove `GitRunner`, its `using`, the changed argument in `CreateClientAsync`, and `LogRunner.Commands`. `LocalServer.cs` then leaves the change, and with it the question of the permitted folders.
- Behavior-preservation risks: None for the product. The trace file must be inside the test's own folder. The other tests of the class still need `LogRunner`, which goes directly to `GitClient`.
- Evidence type: source observation
- Verification / measurement plan: Run `SharedHistoryTests`. Make sure that the test still fails when the cache of the restore is switched off.
- Relationship: none

### ANALYSIS-003: Three small parts of the shared store can be simpler

- Severity: suggestion
- Related task / requirement: 2.2; decisions 3 and 4
- Locations: `src/ZeusApps.Git.Core/Repositories/SharedHistory.cs:49-66` and `:52`; `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs:119`, `:129` and `:144-149`
- Observation:
  - `SharedHistories.For` and `WriteQueue.For` are the same registry with the same key. `WriteQueue` does it in one line with `ConcurrentDictionary.GetOrAdd`. The new one has a dictionary, a lock and 11 lines.
  - Each tab parses the stash list before it asks the store, but only the tab that starts the read uses the result.
  - The field `newest` holds one entry for each input. The name says the rule that the developer did not follow.
- Proposed improvement and benefit: Use `Registry.GetOrAdd(key, _ => new SharedHistories())`. Move `ParseStashes(output.StashesText)` into `ReadSharedAsync` and give it the text. Rename `newest` to `finished`. This removes about 10 lines and one local value that crosses three methods.
- Behavior-preservation risks: Very low. `GetOrAdd` can build a second object in a race, but every caller gets the one that is stored, as with `WriteQueue`.
- Evidence type: source observation. I claim no speed gain.
- Verification / measurement plan: `SharedHistoryTests` and `HistoryReaderTests`
- Relationship: none

### ANALYSIS-004: The record does not say how to measure the "before" build, and the script has options that nothing uses

- Severity: suggestion
- Related task / requirement: 1.1, 4.1; decision 7
- Locations: `docs/development.md`, "Measuring worktree tabs" and "Before and after the shared history"; `scripts/measure-worktrees.mjs:3-8`, `:19-36`, `:282` and `:303`
- Observation: The record says "before" is commit 9f3be4c, measured with the same script. That commit does not hold the script. A reader has to build it in another folder and give that build to today's script with `--executable`, which the page does not name. The pages for the other two measurement scripts do name `-Executable`. On the other hand, `--generate-only`, `--folder` and `--keep` have no use in the record; the text only lists them.
- Proposed improvement and benefit: Add one sentence: "To measure another commit, build it in a separate folder and pass its executable with `--executable`." Consider removing `--generate-only` and `--folder`; then the script always makes its own folder, and about 8 lines and one check go.
- Behavior-preservation risks: None for the product. Somebody who wants only the generated repository loses the short way; `--keep` still leaves it.
- Evidence type: source observation (`git ls-tree 9f3be4c scripts` has no such file)
- Verification / measurement plan: Read the text against the options of the script. No new measurement is needed for the sentence.
- Relationship: none

## Re-verification

None. This is the first round.

## Assessment and limitations

- Tasks 1.1, 2.1-2.5, 3.1, 4.1 and 4.2 are met in the code and the documents that I read. Task 4.3 depends on QA's full runs. No finding needs a fix before acceptance.
- The change removes more than it adds in the readers: the second pass of the log for a HEAD with no commit, and one copy of the rows and the lookup for each tab. A change of branch in a worktree, or a new upstream, now runs no log at all, because the input stays equal.
- A new dependence, not a finding: one shared read serves several tabs. When git is slow or fails in one folder, all tabs that wait for it are slow or show the error. Each tab tries again at its next change, as before.
- The saving holds for tabs whose commit a branch or a tag points at. A tab detached on an older commit reads and keeps its own history, as decision 2 says. The measurement has only worktrees with branches, so its numbers do not describe detached worktrees. If many worktrees are detached in daily use, step 9g is the place to look at it. This is a hypothesis about use; I measured nothing.
- One run of the start had 23 `worktree list` runs until the marks, and two had 17. From the code, each more run is one more check of a tab, for example after a file event. That is a hypothesis. The count for the restore, which the change is about, was 1.
- Not done, as assigned: the full .NET suite, the browser suite, the measurement script and any visible check. Not done: any run on macOS.
- Unexpected writes: none. I wrote only this report. The two probe repositories in the session's temporary folder are removed. I stopped no process.
