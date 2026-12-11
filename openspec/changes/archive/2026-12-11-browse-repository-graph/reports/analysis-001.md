> Saved by the orchestrator (PM). Reviewer: code-analyzer subagent, assignment A1. Client: Claude Code 2.1.340, subagent in auto permission mode. Model: claude-opus-5-5. The client refused the reviewer's own write of this file with the message "Subagents should return findings as text". The text below is the reviewer's returned report, saved verbatim.

# Analysis report: browse-repository-graph / milestone review of group 1 (A1)

## Review target

- Reviewer / role: independent code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.340, subagent assigned by the PM, auto permission mode / claude-opus-5-5
- Date: 2026-12-09T12:06Z (when writing started; the analysis began about 11:50Z)
- Change root / assignment: `openspec/changes/browse-repository-graph` / A1
- Task and requirement references: tasks 1.1 to 1.7 in [tasks.md](../tasks.md); design decisions 1-4, 3a, 6, 8, 9 and 13 in [design.md](../design.md); the [commit-graph](../specs/commit-graph/spec.md) and [repository-refresh](../specs/repository-refresh/spec.md) specs
- Scope and relevant neighboring paths: `src/ZeusApps.Git.Core/Repositories/` (11 files) and the seven new test files in `tests/ZeusApps.Git.Tests/` listed in the manifest. Neighbors read: `src/ZeusApps.Git.Core/ProcessRunner.cs`, `GitLocator.cs`, `GitVersionCheck.cs`, `tests/ZeusApps.Git.Tests/TempFolder.cs`, `docs/architecture.md` and `docs/development.md`
- Baseline commit: d291fc4
- Implementation identity (before), from `pwsh -NoProfile -File scripts/review-identity.ps1 -Baseline d291fc4 -Paths src/ZeusApps.Git.Core tests/ZeusApps.Git.Tests`:
  - HEAD and baseline are both d291fc462936a8518ab609ab42845abe12f0f566; tracked diff SHA-256 e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855 (empty)
  - 18 untracked files: the 11 Core files and 7 test files of the assignment
  - Summary: `head=d291fc4 baseline=d291fc4 files=18 diff=e3b0c44298fc untracked=18/18a52484f05a`, as the assignment expects
- Before/after identity: after the analysis the same command printed the same summary line, `head=d291fc4 baseline=d291fc4 files=18 diff=e3b0c44298fc untracked=18/18a52484f05a`. Nothing changed unexpectedly.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Checks | `dotnet restore --locked-mode`; `dotnet build -c Release --no-restore`; `dotnet test -c Release --no-build --no-restore`; `./scripts/format.ps1 -Verify` | Build: 0 warnings, 0 errors. Tests: 137 passed, 0 failed. Format: exit 0 | Passed on Windows only. Not run on macOS, because no Mac was available. |
| Architecture fit | All Core files read against `ProcessRunner`, `GitLocator`, `docs/architecture.md` and `docs/development.md` | `GitClient` is a thin wrapper over `ProcessRunner` that adds `GIT_OPTIONAL_LOCKS=0` and the test environment. Every git run uses an argument list. Core has no ASP.NET or window dependency. The readers are static functions over `GitClient` and `RepositoryLocation`. | Fits, except for one problem with the repository key (ANALYSIS-002). |
| Duplication and simplification | Read against "Scope of robustness" | A refresh checks twice whether HEAD has a commit. The snapshot keeps two copies of its rows and layout. Two layout tests go through the same code path. `MissingParent` serves a case that git never produces for shallow clones. | ANALYSIS-004, ANALYSIS-006 and ANALYSIS-009. Three loops split records and then fields (`ParseCommits`, `ParseStashes`, `ParseReferences`). They are small and only the first one is slow, so there is no finding. |
| Performance: reading and parsing the history | Generated 80,000-commit histories built with `git fast-import` in the system temp folder. These are not git/git, which task 5.1 measures. A scratch console program used the Release `ZeusApps.Git.Core.dll` to time them on Windows 11 with git 2.51.0.windows.2. A copy of `ParseCommits` and `Preview` was timed against a span-based prototype on the same output. | See "Generated-history measurements" below | ANALYSIS-001. Parsing takes about 0.7 s and allocates 1.24 GB, within a refresh of about 1.8-2.0 s. |
| Performance: `GraphLayout.Compute` | Same program, on a wide history (104 columns, 78 lines per row on average) and a narrow one (19 columns, 8.9 lines per row) | Wide: 180-260 ms and 345 MB allocated; the line lists hold 9.94 M slots for 6.28 M lines. Narrow: 72-94 ms and about 16 MB of line arrays. | Time grows with rows times width, which is acceptable. The unused list capacity is ANALYSIS-003. |
| Performance: `IndexOf`, `GetPage` and search | Same program | 80,000 `IndexOf` calls take 11-26 ms in total, and 400 `GetPage` calls under 0.6 ms. A search by author takes 650-710 ms. A message search that matches all 80,000 rows takes 850-1,070 ms, of which `git log --grep` alone is about 630 ms. | Within the 2 s search target on these generated histories. The in-memory part is negligible and the git walk dominates. No finding. |
| Performance: process starts | Same program, timing each command of `CheckAsync` and of a refresh separately | Each git start takes 27-41 ms on Windows. `CheckAsync` takes 199-210 ms because it runs 6 processes in sequence. A refresh starts 5 processes before `git log`, about 170 ms. | ANALYSIS-005, which applies only if task 5.1 misses a target. |
| Concurrency of `OpenRepository` | Read `RefreshAsync`, `SearchAsync`, `CheckAsync` and `GitClient.RunAsync` | A semaphore serializes refreshes. The version is incremented and the snapshot published inside it with `Volatile.Write`. A cancelled or failed refresh keeps the previous snapshot. Search takes one snapshot, keeps only the hashes from git that this snapshot's `IndexOf` finds, and returns this snapshot's version. Cancellation ends the git process, and `GitClient` throws even when the killed process returned a result. | No finding. A refresh queued behind a running one reads again, which is correct but redundant. Merging such requests is the watcher's job (task 2.4). |
| Portability (Windows and macOS) | Read the code; ran `git rev-parse` probes; opened a repository with `RepositoryOpener.OpenAsync` through a Windows directory junction | `--git-common-dir` prints a relative path (`.git`, `../../.git`) in a main worktree and an absolute one in a linked worktree. Through a junction, the main worktree's `Key` keeps the spelling of the chosen folder, while `TopFolder` and `GitFolder` use git's resolved path. | ANALYSIS-002 (measured on Windows; the macOS effect is predicted). The not-a-repository check relies on git's English message (ANALYSIS-008). It cannot be reproduced here, because this Git for Windows ships no translations. |
| Fit for groups 2 and 4 | Read the public API against tasks 2.1-2.4 and 4.3 | `RepositoryLocation` gives the folders to watch. `CheckAsync`, `RefreshAsync`, `Snapshot`, `SearchAsync`, `GetPage`, `IndexOf` and `HeadRow` cover the planned endpoints. | Two points about the API's shape: ANALYSIS-002 (the key for the shared watcher) and ANALYSIS-007 (lines into the first row of a page). |

### Generated-history measurements

The histories were generated, not cloned from git/git, and kept in the system temp folder. Core was a Release build, timed a few times on one Windows 11 machine with git 2.51.0.windows.2. Each history has 80,000 commits with bodies of 100 to 1,500 characters plus a trailer, which gives 81.9 MB of `git log` output. Each has 400 lightweight tags and packed references. Use these figures for planning only; they are not the task 5.1 measurement.

| Step | Wide history (104 columns) | Narrow history (19 columns) |
| --- | --- | --- |
| `OpenRepository.OpenAsync` | 32-44 ms | 32-33 ms |
| `git log` alone, run through `ProcessRunner` (output read into bytes) | 850-880 ms, 265 MB allocated | 806-909 ms, 252 MB allocated |
| Whole `RefreshAsync` | 1,895-2,080 ms, about 2.0 GB allocated | 1,789-1,856 ms, about 1.7 GB allocated |
| Of which reading and parsing the history | 1,538-1,569 ms, 1,673 MB allocated | not measured separately |
| Of which `GraphLayout.Compute` | 177-264 ms, 345 MB allocated | 72-94 ms |
| Parsing alone, current code (copied) | 668-778 ms, 1,244 MB allocated | |
| Parsing alone, span-based prototype, identical rows | 83-93 ms, 82 MB allocated | |
| Snapshot contents (computed from string lengths and list capacities) | 24.1 M characters of row strings (about 48 MB plus object headers, about 75 MB with the rows and parent arrays); about 159 MB of line arrays | row strings as for the wide history; about 16 MB of line arrays |

The first measurement was taken before the references were packed, with about 5,000 loose branch files, and `for-each-ref` took 1.6 s. A real clone has packed references, so the table uses the packed repository.

## Findings

### ANALYSIS-001: The history parse allocates about 15 times its input and takes about a third of the refresh

- Severity: warning
- Related task / requirement: 1.2; design decision 13 (first rows within 2 s, refresh within 3 s); commit-graph "Large histories"
- Locations: `src/ZeusApps.Git.Core/Repositories/HistoryReader.cs` lines 35-59 (`ParseCommits`) and 62-72 (`Preview`) at the reviewed identity
- Observation: `ParseCommits` copies the text three times:
  - splitting the whole decoded output on NUL makes a full copy;
  - trimming each record copies every record after the first;
  - splitting each record into fields makes another copy.

  `Preview` then splits the entire body into words and joins them again, only to keep 200 characters. On the wide generated history (81.9 MB of output) parsing took 668-778 ms and allocated 1,244 MB, against 850-880 ms for git itself. `RefreshAsync` took 1.8-2.1 s in total. The time to the first rows is open plus refresh plus the first page, so it is already at or over the 2 s target on this machine before the server and interface add anything.
- Proposed improvement and benefit: parse over a `ReadOnlySpan<char>` of the decoded text. Find each NUL and the seven field separators, and create strings only for the fields that are kept. Build the preview in one pass that collapses whitespace and stops at 200 characters. A prototype of exactly this (about 35 lines, replacing about 35) took 83-93 ms and allocated 82 MB. Its rows were identical to the current code's for all 80,000 commits, comparing hash, parents, subject, email, committer time and preview. The same history should then refresh in about 1.1-1.2 s.
- Behavior-preservation risks: the preview rule must stay the same: whitespace is what `char.IsWhiteSpace` says, and a surrogate pair is not split at 200. `HistoryReaderTests` already cover the preview, non-ASCII text and merges.
- Evidence type: measured result on a generated history. The current code was copied verbatim into the timing program and timed against the prototype on the same string. The effect on git/git is a hypothesis until task 5.1.
- Verification / measurement plan: the existing history reader tests; task 5.1 reports the refresh and first-page times on git/git. Reduce further only if 5.1 still misses the target, for example by streaming the bytes instead of using `ProcessRunner`'s `MemoryStream` and `ToArray`, which allocate about 265 MB for 82 MB of output.
- Relationship: none

### ANALYSIS-002: The repository key uses the chosen folder's spelling in a main worktree but git's resolved path in a linked one

- Severity: warning
- Related task / requirement: 1.1; design decisions 2 and 6 (tabs of one repository share the common folder's watcher); architecture "Rules for later steps" (the write queue is keyed by the common folder); task 5.4 (macOS CI)
- Locations: `src/ZeusApps.Git.Core/Repositories/RepositoryOpener.cs` line 80; `src/ZeusApps.Git.Core/Repositories/GitClient.cs` lines 93-94 (`Identify`); `tests/ZeusApps.Git.Tests/RepositoryOpenerTests.cs` lines 23 and 36
- Observation: `git rev-parse --git-common-dir` prints a path relative to the chosen folder in a main worktree: `.git` at the top and `../../.git` in a subfolder. In a linked worktree it prints an absolute, resolved path. `RepositoryOpener` joins the relative form to the chosen folder, so `CommonFolder` and `Key` follow the chosen spelling. `TopFolder` and `GitFolder` come from `--show-toplevel` and `--absolute-git-dir`, so they follow git's resolved path.

  Measured on Windows with `RepositoryOpener.OpenAsync`, opening a repository through a directory junction:
  - the main worktree got `TopFolder=...\real` but `Key=...\via\.git`;
  - its linked worktree got `Key=...\real\.git`;
  - `RepositoryPath.AreSame` on the two keys returned false.

  On macOS the temporary folder `/var/folders/...` resolves to `/private/var/folders/...`. The two tests that compare `CommonFolder` with `GitTestRepo.Real(...)` (lines 23 and 36) are therefore expected to fail in macOS CI. Any repository reached through a symbolic link gets two keys. That would split the shared watcher of task 2.4, and later the per-repository write queue.
- Proposed improvement and benefit: ask for `--path-format=absolute --git-common-dir` and use `RepositoryPath.Normalize(lines[3])`, as for the git folder, removing the `Path.Combine` with the chosen folder. `--path-format` needs git 2.31, and the readers already need git 2.36 for `worktree list -z`. Each repository then has one key, in git's spelling, on both systems.
- Behavior-preservation risks: none known. The opener tests for the top folder, a subfolder and a linked worktree cover the change. `--path-format` applies only to the options after it, so it must come before `--git-common-dir`.
- Evidence type: measured on Windows, with a git probe and a Core probe through a junction. The macOS test failure is predicted from the source and git's documented output; it was not run.
- Verification / measurement plan: the existing `RepositoryOpenerTests` on Windows, and the macOS CI run.
- Relationship: none

### ANALYSIS-003: Each layout row's line list keeps unused capacity for the life of the snapshot

- Severity: suggestion
- Related task / requirement: 1.4; design decision 3 (a snapshot of "tens of megabytes")
- Locations: `src/ZeusApps.Git.Core/Repositories/GraphLayout.cs` line 70
- Observation: `new List<LayoutLine>()` doubles its capacity as pass-through and parent lines are added, and `LayoutRow` stores the list as it is. On the wide generated history the lists held 9.94 M slots for 6.28 M lines, which is about 59 MB of the roughly 159 MB of line storage. Computing the layout allocated 345 MB. Line storage grows with rows times width: 16 MB on the narrow history, and the largest part of a snapshot on a wide one.
- Proposed improvement and benefit: create the list with capacity `lanes.Count + node.Parents.Count`, a one-line change. This removes the unused capacity and most of the copying as the list grows. Storing pass-through lines more compactly would save more, but it changes what group 4 draws, so it is not recommended now.
- Behavior-preservation risks: none; the contents are the same.
- Evidence type: list capacities measured on the generated history; the saving is computed from them
- Verification / measurement plan: `GraphLayoutTests`; the memory figure from task 5.1.
- Relationship: none

### ANALYSIS-004: A refresh checks twice whether HEAD has a commit

- Severity: suggestion
- Related task / requirement: 1.2, 1.5
- Locations: `src/ZeusApps.Git.Core/Repositories/HistoryReader.cs` lines 6 and 14-33; `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs` lines 43-47 and 111; `src/ZeusApps.Git.Core/Repositories/RepositorySnapshot.cs` lines 17 and 42-43
- Observation: `RefreshAsync` reads the references before the history, and they include `HeadState.Hash` from `rev-parse --verify -q HEAD^{commit}`. `HistoryReader.ReadAsync` then runs `git log ... HEAD`. If that fails, it runs the same `rev-parse` again and retries without `HEAD`. The answer is carried in the `History` record and in `RepositorySnapshot.IncludesHead`, which search uses to repeat the same set of revisions.
- Proposed improvement and benefit: pass `includeHead: references.Head.Hash is not null` to the history read, and use the same expression in search. This removes the fail-and-retry branch (about 12 lines), the `History` record and the `IncludesHead` constructor parameter. It also saves two git processes in a repository without commits.
- Behavior-preservation risks: if HEAD stops pointing at a commit between the two reads (`checkout --orphan` at that moment), the log fails and the refresh keeps the previous snapshot until the next change. The refresh-failure requirement already covers that. The tests that assert `IncludesHead` (`HistoryReaderTests` lines 76 and 91) would assert `References.Head.Hash` instead.
- Evidence type: source observation
- Verification / measurement plan: the empty-repository and orphan-branch tests in `HistoryReaderTests`.
- Relationship: none

### ANALYSIS-005: Independent git reads run one after another

- Severity: suggestion, only if task 5.1 misses a target
- Related task / requirement: design decision 13; task 2.4 (cheap checks)
- Locations: `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs` lines 42-44 and 69-77; `src/ZeusApps.Git.Core/Repositories/ReferenceReader.cs` lines 42-47 and 52-53
- Observation: each git process takes 27-41 ms to start on Windows. A refresh runs `stash list`, `for-each-ref`, `remote`, `symbolic-ref` and `rev-parse` one after another, about 170 ms in total, before it starts `git log`. `CheckAsync` runs six processes in sequence, measured at 199-210 ms.
- Proposed improvement and benefit: start the independent reads together with `Task.WhenAll`: the stashes and references in a refresh, the four parts of `ReferenceReader.ReadAsync`, and the checks. This should save about 120-150 ms per refresh and per check on Windows, and less on macOS, where processes start faster.
- Behavior-preservation risks: the reads take no locks (`GIT_OPTIONAL_LOCKS=0`), so running them together is safe, and cancellation already ends each process.
- Evidence type: the cost per process is measured; the saving is a hypothesis
- Verification / measurement plan: apply only if task 5.1 still misses the first-rows or refresh target after ANALYSIS-001, then measure again with the same script.
- Relationship: none

### ANALYSIS-006: `MissingParent` never occurs for a shallow clone, only for a stash whose base commit is gone

- Severity: suggestion
- Related task / requirement: 1.3, 1.4, 4.3; design decisions 3a and 4
- Locations: `src/ZeusApps.Git.Core/Repositories/GraphLayout.cs` lines 13-16 and 79-88; `tests/ZeusApps.Git.Tests/HistoryReaderTests.cs` line 109; `tests/ZeusApps.Git.Tests/GraphLayoutTests.cs` lines 65-73 and 137-144
- Observation: git reports no parents for the oldest commit of a shallow clone, so in real data every parent is in the list. The shallow-clone test asserts exactly that (`MissingParent` is false). The flag can only be set by a stash whose base commit became unreachable, which is rare. Design decision 4 still calls this the shallow-clone case, so task 4.3 may build a short-line drawing for a case that only that rare stash produces. The test for a missing parent and the test for a stash with a missing base go through the same branch of `Compute`; the `IsStash` flag plays no part there.
- Proposed improvement and benefit: keep the `known` check, because it prevents a lane that never ends. Then either remove `MissingParent` from `LayoutRow`, so the line simply ends as it does for a shallow clone, or keep it and tell group 4 that it only applies to stash rows. Remove one of the two duplicate layout tests. Both changes are small.
- Behavior-preservation risks: removing the flag changes decision 3a for a stash whose base is gone: instead of "the stash's line ends below it", no line is drawn. The PM decides.
- Evidence type: source observation, confirmed by the passing shallow-clone test
- Verification / measurement plan: the remaining layout test and the shallow-clone test.
- Relationship: none

### ANALYSIS-007: A page does not include the lines coming into its first row

- Severity: suggestion
- Related task / requirement: 2.3, 4.3; design decisions 3, 4 and 5
- Locations: `src/ZeusApps.Git.Core/Repositories/RepositorySnapshot.cs` lines 57-63; `src/ZeusApps.Git.Core/Repositories/GraphLayout.cs` lines 6-16
- Observation: `LayoutRow.Lines` holds the lines from a row down to the next row. In decision 5 each row draws "the lines coming in from above and the lines going down". The first row of a page therefore needs the lines of the row above it, which belongs to another page. That page may not be loaded after a jump from search, the keep-place lookup or the scroll bar.
- Proposed improvement and benefit: decide before task 2.3. One option: the page endpoint also returns the lines of the row above the page, a one-line addition when the page does not start at row 0. The other: the interface draws each row's lines down into the next row's area, and accepts that the row above a page edge must be loaded. Deciding now avoids reworking either the endpoint or the drawing in group 4.
- Behavior-preservation risks: none in Core.
- Evidence type: source observation
- Verification / measurement plan: the commit-graph scroll scenario in task 4.3.
- Relationship: none

### ANALYSIS-008: Not-a-repository is recognized by git's English message

- Severity: suggestion
- Related task / requirement: 1.1; the refusal messages in repository-tabs
- Locations: `src/ZeusApps.Git.Core/Repositories/RepositoryOpener.cs` line 69
- Observation: the refusal depends on finding `not a git repository (or any` in git's error output. Git translates that message when it is built with translations and the language setting is not English, for example Homebrew git on macOS with a non-English `LANG`. The folder is then refused as `GitFailed`, with git's translated message instead of the app's. The Git for Windows used here ships no translations: with `LANG=de_DE.UTF-8` and `LANG=uk_UA.UTF-8` it still printed the English message, so this cannot happen with it.
- Proposed improvement and benefit: a one-line known limitation, since the folder is still refused, with git's own message. No code is recommended for this rare path. Forcing `LC_ALL=C` for every git call would also change `git log -i --grep` for non-ASCII text.
- Behavior-preservation risks: none.
- Evidence type: source observation plus a Windows probe; the macOS behavior is a hypothesis
- Verification / measurement plan: none needed for a documented limitation.
- Relationship: none

### ANALYSIS-009: The snapshot holds its rows twice and a copy of its layout list

- Severity: suggestion
- Related task / requirement: 1.2, 1.4
- Locations: `src/ZeusApps.Git.Core/Repositories/RepositorySnapshot.cs` lines 9-11 and 21-28; `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs` lines 45-46
- Observation: the snapshot stores both `rowArray` and `Rows`, which are the same array, and `layoutArray`, a copy of `layout.Rows`, next to `Layout`. `RefreshAsync` copies the history list with `ToArray`. Each refresh also builds three hash tables over the same 80,000 hashes: one in `MergeStashes` when there are stashes, `GraphLayout`'s `known`, and the snapshot's index. The snapshot's index takes 10-25 ms here.
- Proposed improvement and benefit: let `GraphLayout.Compute` return arrays, and keep one field each for the rows, the layout rows and the column count. That means fewer fields and no copy. The hash tables are cheap and can stay.
- Behavior-preservation risks: `HistoryReaderTests` line 109 uses `Snapshot.Layout`; it would use the remaining field instead.
- Evidence type: source observation
- Verification / measurement plan: the existing tests.
- Relationship: none

## Re-verification

None; this is the first analysis of this change.

## Assessment and limitations

- Scope covered: all 11 Core files and the 7 new test files, together with Core's existing process runner and git search. Build, the 137 .NET tests and the format check passed on Windows. Interface checks were not run, because group 1 changes no interface code.
- The Core API fits the existing Core. It serves groups 2 and 4 once ANALYSIS-002 is fixed (needed for the shared watcher of task 2.4 and for macOS CI) and ANALYSIS-007 is decided. `OpenRepository` handles concurrency correctly for the planned watcher and search: refreshes are serialized, each search uses one snapshot and reports its version, and cancellation ends git and keeps the last snapshot.
- Fix before group 2: ANALYSIS-001, the largest part of the 2 s first-rows budget that Core controls, and ANALYSIS-002. The other findings are small and optional, and ANALYSIS-005 applies only if task 5.1 misses a target.
- The measurements come from generated histories on one Windows machine, not from git/git, and they are not the task 5.1 measurement. The macOS effects in ANALYSIS-002 and ANALYSIS-008 are predictions, because no Mac was available.
- Disposable data: the generated repositories and the junction probe were in the system temp folder, outside the repository, and were deleted afterwards. The timing program was in the session scratchpad. No file in the repository was written. The client refused the attempt to write this report, which is why it is returned inline. No source, test, task or ledger file was changed.
