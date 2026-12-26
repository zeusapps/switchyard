# Analysis report: protect-linked-folders / Analysis 1

## Review target

- Reviewer / role: Analysis 1 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 (from `claude --version`) / subagent, auto mode / `claude-opus-5-6`
- Date: 2026-12-26 15:37 UTC
- Change root / assignment: `openspec/changes/protect-linked-folders` / Analysis 1, the final review
- Task and requirement references: tasks 1.1-1.7, 2.1-2.2 and 3.1 in [tasks.md](../tasks.md); decisions 1-8 in [design.md](../design.md); [spec.md](../specs/linked-folder-protection/spec.md)
- Scope: `LinkGuard.cs`, its callers in `RefWriter.cs`, `SyncRunner.cs` and `IntegrationRunner.cs`, `LinkGuardTests.cs`, `ui/e2e/linked-folders.spec.ts`, and the new text in `docs/architecture.md`. Neighbors: `FolderTree.cs`, `LinkReader`, `OperationReader.cs`, `RepositoryWriter.cs`, `GitClient.cs`, `LinkFileTests.cs`
- Baseline commit: `9272daf`
- Implementation identity before: `head=6382d64 baseline=9272daf files=7 diff=26dc1084ee72 untracked=3/168a3fb39e6a`
- Identity after: the same line, and the same three hashes of the untracked files. No unexpected change
- Prior reports / rechecked findings: none
- Out of scope by a PM note during the review: the wording of the message and task 2.3

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| One rule | Read each caller; search `src` for every git command that writes the working folder | Every action of the spec calls `LinkGuard.RefuseAsync`. The rule and the message text are only in `LinkGuard`. A caller gives an action name and commits | Met. No caller has a rule or a message of its own. Discard keeps its earlier rule, as the document says |
| Reuse | Read `FolderTree`, `LinkReader`, `OperationReader` | `FolderTree.At` and `LinkReader.Read` are reused. The reading of a stopped operation is not | ANALYSIS-002 |
| No listing, no way through a link | Source; probe of `git diff-files` with a junction in a throwaway repository | The app's own looks stop at a link. `diff-files` does not | ANALYSIS-005 |
| Simplification | A second form of the check in a throwaway program, compared with the real one on 14 cases | Same answer in 14 of 14 | ANALYSIS-001 |
| Cost | The same program, through `scripts/quiet.ps1`: packed repositories of 20,000 files, isolated configuration, 15 runs, median | Tables below | Cache not needed. The two forms were run in turn, so the load is the same for both |
| Place of the check | Read the order in each caller | Directly before the write everywhere. Merge and rebase check once, before the check out that they may need | Good. For Pull see ANALYSIS-004 |
| Test seam | Probe with real access rights in place of the hook | The real refusal comes from the real `FolderTree.At` | ANALYSIS-003 |
| Tests | `dotnet test -c Release --no-build --no-restore --filter "FullyQualifiedName~LinkGuardTests"` | 26 passed, 0 failed, 0 skipped, on Windows | Real git, temporary folders, no time budget |
| Platforms | Source | The check returns at once outside Windows, before any git call | No Windows-only assumption outside the junction tests. Not run on macOS |

### Measurements

Windows, git 2.51.0.windows.2, half of the processors, priority below normal. Median, with the range in brackets.

| Repository of 20,000 files | Incoming commits | Current check | Form of ANALYSIS-001 | Estimate with the cache of decision 8 |
| --- | --- | --- | --- | --- |
| One folder | 0 | 107 ms (94-119) | 97 ms (91-111) | 93 ms (89-107) |
| One folder | 1 | 115 ms (100-137) | 103 ms (96-115) | not measured |
| One folder | 3 | 143 ms (125-161) | 114 ms (104-120) | not measured |
| 2,000 folders | 0 | 178 ms (159-205) | 167 ms (148-195) | 158 ms (139-168) |
| 2,000 folders | 1 | 184 ms (174-204) | 164 ms (149-205) | not measured |
| 2,000 folders | 3 | 217 ms (198-240) | 177 ms (156-195) | not measured |

The estimate runs `rev-parse HEAD` and `diff-files` side by side and then looks at every folder. It leaves out the cost of telling that the index is the same, so a real cache saves less.

| Single step | One folder | 2,000 folders |
| --- | --- | --- |
| `rev-parse HEAD`, which is about the cost of starting git | 49 ms | 52 ms |
| `ls-files -s` | 67 ms | 72 ms |
| `ls-tree -r -t HEAD` | 68 ms | 78 ms |
| `diff-files` with `core.fscache=true` | 90 ms | 73 ms |
| `diff-files` without it | 319 ms | 352 ms |
| `FolderTree.At` on every folder | 0 ms | 61 ms |
| `git switch` that changes two files, for comparison | 329 ms | 378 ms |

### Answers to the questions about cost

- **The developer's reason holds.** The cache would save about 14 ms of 107 ms, and 20 ms of 178 ms. The start of git, `diff-files` and the looks at the folders stay. The cache of decision 8 is not needed. The design still asks for it above about 100 ms, so the PM should record the departure there.
- **`core.fscache=true` is sound.** It cuts `diff-files` to about a quarter. The system configuration of the Git for Windows on this computer already sets it, so in the installed app it changes little. It keeps the check fast where that setting is off, as in the isolated tests.
- **The number of processes** is 3 for Stash, 4 for a check-out and 6 for a pop of a stash with new files. They run side by side, so one more costs about 10 to 15 ms, not the 50 ms of a start.
- **The effect on an action:** the check adds about a third to a half of the time of one `git switch` in a repository of this size. Pull pays it twice (ANALYSIS-004).

## Findings

Five suggestions. No critical finding and no warning.

### ANALYSIS-001: The check reads whole trees where it needs only what the index lacks

- Severity: suggestion
- Related task / requirement: 1.2, 1.6; decisions 3 and 8
- Locations: `src/ZeusApps.Git.Core/Repositories/LinkGuard.cs:35`, `:40-82`, `:161-176`
- Observation: `ls-tree -r -t` lists every path of `HEAD` and of each incoming commit, 20,000 records each time. The code then drops the ones that the index has. This needs the `files` set, a second pass over the first tree (`i == 0`), a second record format and a second rule for submodules.
- Proposed improvement and benefit: ask git for the difference: `diff-index --cached --name-only --no-renames --ignore-submodules=none --diff-filter=D -z <commit> --`. It gives exactly the paths that the commit has and the index lacks. The places to look at are then the union of these lists, `diff-files`, the submodules of the index and the replayed paths; the folders are those above the places and above the index's paths. This removes about 25 lines, the `files` set and the double pass. It also saves 10 to 40 ms.
- Behavior-preservation risks: before the first commit `HEAD` names nothing, so the present fallback must stay. A replayed path that the index has is looked at too, which is harmless.
- Evidence type: measured result. Both forms gave the same answer for a junction at a folder, a deeper folder, a file, a submodule and above a submodule; at an incoming folder and file; at a path that only a replayed commit has; at a folder and a submodule taken out of the index; at a path that no commit has; and before the first commit.
- Verification / measurement plan: the existing `LinkGuardTests`. No new test.
- Relationship: none

### ANALYSIS-002: `StoppedAsync` reads the stopped operation a second time, by its own rules

- Severity: suggestion
- Related task / requirement: 1.5; decision 4
- Locations: `src/ZeusApps.Git.Core/Repositories/IntegrationRunner.cs:361-382`; the existing reader is `OperationReader.TryRead`, `ReadMerge`, `ReadRebase` and `ReadFirstLine` in `src/ZeusApps.Git.Core/Repositories/OperationReader.cs`
- Observation: both callers already hold `state` from `OperationReader.Read`. Its `Hash` is `MERGE_HEAD` for a merge and `onto` for a rebase. `StoppedAsync` finds the rebase folder again and reads both files again. Only `orig-head` is new. The two readers also differ: `OperationReader.ReadFirstLine` opens the file with `FileShare.ReadWrite | FileShare.Delete`, so that git can replace it meanwhile. `File.ReadLines` does not share it that way. When the second read fails, the commit is left out and the check covers less without a word.
- Proposed improvement and benefit: let `OperationReader` also give the original head of a rebase, next to `Hash`, and build the `Incoming` from the state in a few lines. One place then knows git's state files. About 15 lines go.
- Behavior-preservation risks: a rebase that stopped at a merge commit has `MERGE_HEAD` too, and `state` does not hold it. The app never starts such a rebase. If `OperationState` gets a new member, check that it does not reach the interface by accident.
- Evidence type: source observation
- Verification / measurement plan: `Continue_and_abort_of_a_stopped_operation_are_refused_and_it_stays_stopped`, and the tests of `OperationReader`.
- Relationship: none

### ANALYSIS-003: The test hook `LinkGuard.Look` is not needed

- Severity: suggestion
- Related task / requirement: 1.2; the scenario "A folder that cannot be looked at"
- Locations: `src/ZeusApps.Git.Core/Repositories/LinkGuard.cs:20-21`, `:107`; `tests/ZeusApps.Git.Tests/LinkGuardTests.cs:471-486`; the existing helper is `Hide` in `tests/ZeusApps.Git.Tests/LinkFileTests.cs:221`
- Observation: production code holds a static `AsyncLocal` that only one test sets. It is the only one in `src`. The hook is safe, because its value stays in the flow of that test. But the test then proves only that a thrown exception becomes a refusal, not that the real look fails for a real folder. The tests of step 9c already make such a folder with access rights.
- Proposed improvement and benefit: move `Hide` to the shared test support, use it here, and delete the hook. The product code loses its test-only state, and the test covers the real path.
- Behavior-preservation risks: none for the product. `Hide` needs a parent folder inside the repository, so the test needs a committed file in a deeper folder, such as `docs/deep/b.md`.
- Evidence type: measured result. With the access rights of `Hide` on `docs` and `docs/deep`, the git reads of the check succeeded, and Stash was refused with "'docs/deep' cannot be looked at". The hook was not set.
- Verification / measurement plan: the changed test and the class `LinkFileTests`.
- Relationship: none

### ANALYSIS-004: Pull runs the whole check twice, and the first run protects no file

- Severity: suggestion. It needs a decision, because it touches a sentence of the spec
- Related task / requirement: 1.4; "A refused action SHALL run no git command that writes"
- Locations: `src/ZeusApps.Git.Core/Repositories/SyncRunner.cs:376-377`, `:481-485`, `:626`
- Observation: all three pulls check before the fetch and again before the merge or rebase. The second check looks at everything that the first one does, and at the upstream. A fetch does not write the working folder, so only the second check protects files. The first one costs 107 to 178 ms on each pull of a large repository, also when nothing is behind. For a named branch it also reads the worktrees a third time. It also refuses a pull that would only say "Already up to date".
- What the first check gives: no fetch when the link already stands in the way, as the spec's sentence asks. The app does not hold to that sentence everywhere. A junction over a path that only the upstream has is refused after the fetch, and Update all branches always fetches first.
- Proposed improvement and benefit: remove the three early checks (about 9 lines), and let the spec say that a refused pull may have fetched. All pulls then behave like Update all branches, and each pull pays once. Keeping the early check is also sound, if "no fetch" matters more than the time.
- Behavior-preservation risks: a refused pull then updates the remote branches. The document already says this for the second check. "Nothing was changed" then means the branch and the files, as in the present message for a diverged branch.
- Evidence type: source observation for the double run; measured result for the time of one check. A whole pull was not measured.
- Verification / measurement plan: `Pull_is_refused`, `Pull_looks_at_what_only_the_fetched_commits_have` and `A_branch_that_another_worktree_holds_is_checked_in_that_worktree`. In each, the branch is behind, so the second check refuses it.
- Relationship: none

### ANALYSIS-005: Git's `diff-files` looks behind the junction, and the text says that nothing does

- Severity: suggestion
- Related task / requirement: 1.2, 1.7; decision 3; "SHALL look only at the working folder's own entries on the way to committed paths"
- Locations: `src/ZeusApps.Git.Core/Repositories/LinkGuard.cs:7-8`, `:34`; `docs/architecture.md:588`
- Observation: git takes a junction for a folder, so `diff-files` looks at the committed paths behind it. In a throwaway repository with a junction at `docs`, `diff-files` listed nothing while the target matched the index. It listed `docs/b.md` after that file changed in the target. The class comment and the document say that nothing behind a link is looked at. That is true only for the app's own looks. Nothing behind the link is changed.
- Proposed improvement and benefit: correct the two sentences: the app itself goes through no link, and `diff-files` reads the size and time of the committed files behind a junction. `git status` takes a junction for a folder in the same way, and the app runs it on every refresh, so the check adds no new kind of access. The spec's sentence needs the same limit.
- Other option: look at the folders first and run `diff-files` only when no link was found. It keeps the strict rule, but it takes away the parallel run. Hypothesis, not measured: it adds about the time of `diff-files`, 70 to 90 ms, to each action. Not recommended.
- Behavior-preservation risks: none for the text.
- Evidence type: measured result (probe) for the look; source observation for the text
- Verification / measurement plan: read the corrected text. No test.
- Relationship: none

## Considered, and not a finding

- `RefWriter.SwitchAsync` writes without a check. Its two kinds of caller check first, and its comment says so. The other way, a second full check for a merge or rebase that needs a check out, costs more than it gives.
- The refusal of Continue for a merge protects nothing, because the probe table says that `commit` leaves the target unchanged. The spec names Continue, and the plain rule is decided.
- `RepositoryWriter` has its own loop over folders for Discard. Its rule is different: it also refuses symbolic links and files in the way. A shared loop would join two rules.
- The browser spec repeats refusals of the .NET tests, but it checks another behavior: the whole message is visible.

## Re-verification

None assigned.

## Assessment and limitations

- The change meets the first goal of the design: one check, one rule and one message for all actions. The structure fits `docs/architecture.md` and the shared decisions. No finding blocks the change.
- The most useful of the five are ANALYSIS-001 and ANALYSIS-002, because they remove code. ANALYSIS-003 removes test-only state from the product.
- Decisions needed: whether Pull keeps its early check (ANALYSIS-004), the limit in the spec's sentence (ANALYSIS-005), and a record that the cache of decision 8 was left out for a measured reason.
- Not performed: any run on macOS, a mounted disk, the time of a whole pull, the full .NET suite, any browser suite and the format check. QA runs the suites.
- The measurements ran while no other quiet run worked. Other programs of the computer may still have had an effect.
- All probes worked in throwaway folders outside the repository. The folders and links are removed, and no process is left.
