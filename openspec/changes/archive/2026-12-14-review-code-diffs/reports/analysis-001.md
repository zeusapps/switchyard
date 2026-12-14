> Saved verbatim by the orchestrator. Reviewer: code-analyzer (assignment A1), Claude Code 2.1.346, subagent in auto mode, model claude-opus-5-5. The client refused the reviewer's own write with the message: "Subagents should return findings as text, not write report files. Include this content in your final response instead." The reviewer wrote `analysis-001-probes.txt` itself.

# Analysis report: review-code-diffs / A1 (milestone, group 1)

## Review target

- Reviewer / role: assignment A1 subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code (the ledger records 2.1.346; this agent did not see the version itself) / subagent assignment, auto mode / `claude-opus-5-5`
- Date: 2026-12-11T21:35Z
- Change root / assignment: `openspec/changes/review-code-diffs` / A1
- Task and requirement references: tasks 1.1 to 1.5 ([tasks.md](../tasks.md)); [design.md](../design.md) decisions 1 to 4, 8, 10 and 12; [changed-files spec](../specs/changed-files/spec.md) (kinds of change, large change lists)
- Scope and relevant neighboring paths: `src/ZeusApps.Git.Core/Repositories/` (new: `ChangeList.cs`, `ChangePlan.cs`, `ChangeReader.cs`, `ChangeTarget.cs`, `DiffRecords.cs`, `FileDiff.cs`, `FileDiffReader.cs`, `IndexCopy.cs`, `PatchParser.cs`, `UntrackedFiles.cs`; modified: `GitClient.cs`, `OpenRepository.cs`, `StatusReader.cs`), `src/ZeusApps.Git.Server/Repositories/RepositoryTab.cs`, the new and modified tests, plus `ReadGroup.cs`, `ProcessRunner.cs` and `docs/architecture.md` (Repositories) for context
- Baseline commit: `3c10a09`
- Implementation identity: `./scripts/review-identity.ps1 -Baseline 3c10a09 -Paths src tests` before the analysis gave HEAD `d8e6b08cfe7baaeb57bac0bab046d20532f5e83f`, 20 manifest entries (6 modified, 14 untracked), tracked diff SHA-256 `65e7c0b9410f3968124aef1d322416d4be040e2b3d5f032f645a18057ff98f66`. Summary: `head=d8e6b08 baseline=3c10a09 files=20 diff=65e7c0b9410f untracked=14/65d1fb9d18b1`. This matches the assignment.
- Before/after identity: the same command after the analysis gave the same summary line. No unexpected change.
- Prior reports / rechecked findings: none (first analysis of this change)

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Build, tests, format | `dotnet build -c Release --no-restore`; `dotnet test -c Release --no-build --no-restore --filter` over ChangeReaderTests, FileDiffReaderTests, FileDiffSizeLimitTests, ReadOnlyReadingTests, RepositoryRefreshTests; `./scripts/format.ps1 -Verify` | build 0 warnings and 0 errors; 79 passed, 0 failed; format exit 0 | Passed on Windows. Not run on macOS. The full suite was not rerun: the developer and QA report 288 passing. |
| Architecture | Read the readers against `docs/architecture.md` (Repositories) and `docs/development.md` (conventions) | Readers sit in Core and use argument lists only. Every hash goes through `ChangeTarget.Validate` and every path comes after `--` with `--literal-pathspecs`. The only call that differs by platform is `File.GetUnixFileMode`, behind `!OperatingSystem.IsWindows()`. `OpenRepository` gets two thin methods. | No drift. One documentation gap is noted under Assessment. |
| Shape for group 2 and step 6 | Checked whether `ReadChangesAsync(ChangeTarget)` and `ReadFileDiffAsync(target, path, oldPath, ignoreWhitespace, force)` map onto decision 10's query fields | The fields of `ChangeTarget` are decision 10's query fields. The documented `ArgumentException` maps to 400 and `GitException` carries git's message. Both take the request's token. | Fits group 2. A list sent whole is the open question in ANALYSIS-001. There is a note for step 6 under Assessment. |
| Performance, file diff | Probe 1: timed the exact process sequence on a temporary repository shaped like git/git | Each git process costs about 27 to 32 ms here. A commit file diff runs 4 steps one after another (rev-list, raw, two `cat-file -s` in parallel, patch): 118 ms. Using one `--batch-check` gives 114 ms. A working-tree file diff (index copy, raw, patch) takes 64 ms. | Measured. The "five processes" cost about 120 ms, far inside decision 11's 1 s target for first lines. No finding: merging steps would save 4 to 30 ms and add a second code path. |
| Performance, index copy | Probe 1 and probe 3 | `File.Copy` of a 383 KiB index takes 0.9 ms. A working-tree list through the copy takes 95 ms, the same as `git status`. When the index's stat data is stale, the list takes 1,435 ms (see ANALYSIS-003). | Measured. In the normal case the copy costs almost nothing. |
| Performance, change list | Probe 2 | `--numstat` is most of the cost of a large list. `-C` costs 11 times as much on a commit that both adds and modifies many files. | ANALYSIS-001, ANALYSIS-002 |
| Performance, status fingerprint | Probe 1, using `StatusReader.Fingerprint`'s loop | 0.5 ms per check with 20 changed files. With 1,000 untracked files it is 33 ms; with 10,000 it is 366 ms and a 370 KiB string. That is about as much as `git status` itself in that state. | Measured. Cost grows with the number of listed files. It does not grow with the size of the tree: git/git's 4,900 tracked files cost nothing unless they are listed. An un-ignored folder of 10,000 generated files is a rare path, so it needs no code; at most it needs a one-line known limitation (Assessment). No finding. |
| Performance, untracked files | Probe 1 and probe 4 | `UntrackedFiles.Describe` reads every untracked file to its end. That is 664 ms per 10,000 small files and 207 ms per GiB with a warm cache. The diff reader calls it only to get the mode. | ANALYSIS-004 |
| Duplication / two mechanisms | Inspection | Untracked files are listed by `git status` in `ChangeReader` but by `ls-files --others` in `FileDiffReader`. Porcelain v2 output is walked three times (`Parse`, `ChangedPaths`, `UntrackedPaths`). | ANALYSIS-005 |
| Simplification, other | Inspection of `ChangePlan`, `DiffRecordParser`, `PatchParser`, `FileDiffReader.Classify`, `IndexCopy`, `GitClient.Merge`, `RepositoryCheck.StatusDiffers` | All are small and each does one job. Two small duplicates did not reach a finding: the 40-zero ID and the untracked entry are built in `ChangeReader` and in `FileDiffReader`, and the NUL check is in `Describe` and in `LooksBinary`. ANALYSIS-004's split would remove the second. | No further finding |
| Tests | Read the test names and the tracked test diff for behaviors checked twice | Each test checks one behavior. The two refresh tests cover the size half and the time half of the fingerprint. | No finding |

All measurements: [analysis-001-probes.txt](analysis-001-probes.txt). They were taken on one Windows machine with a warm file cache, through disposable C# programs that use `GitCommands`' argument lists. They are not the app's endpoints, and the interface time is not included.

## Findings

### ANALYSIS-001: A large modification commit spends about 0.95 s in `--numstat` alone, and the speed measurement would not cover it

- Severity: warning
- Related task / requirement: 1.1, 4.1; design decisions 2, 10 and 11; changed-files requirement "Large change lists"
- Locations: `src/ZeusApps.Git.Core/Repositories/GitClient.cs:145` (`DiffList` with `--raw --numstat`), `src/ZeusApps.Git.Core/Repositories/ChangeReader.cs:8-35` (one process, answer returned whole)
- Observation: on 4,900 files, `--raw` alone takes 41 to 45 ms. `--raw --numstat` takes 502 ms for a root commit of added files and 936 to 957 ms for a commit that modifies every file. Git computes every file's diff to count its lines, and that runs on one thread. Decision 11's script builds "a commit of 5,000 files", which reads as added files (about 0.5 s in git). A reformat, a license header or a line-ending change touches every file, and such a commit already uses about 0.95 s of the 1 s target in git alone, before parsing, JSON and the first rendered rows. Decision 2 sends the list whole, so nothing reaches the interface until git finishes.
- Proposed improvement and benefit: no code change in group 1. (a) Have task 4.1's script also measure a commit that modifies 5,000 files. (b) If that misses the target, the smallest change is to answer the list from `--raw` (about 45 ms) and supply the counts afterwards: a second request, or a stream that sends counts later. Either changes group 2's endpoint, so the PM should choose before group 2 fixes that endpoint's shape. Accepting the cost for such commits and recording it is also a valid choice.
- Behavior-preservation risks: (b) would leave counts and totals empty for a moment. The changed-files spec asks for counts for every entry but does not say when they must appear.
- Evidence type: measured result (git process time only). That the target would be missed end to end is a hypothesis.
- Verification / measurement plan: add a 5,000-file modification commit to the 4.1 script. Record the time from request to first entries for both commit shapes in a release build.
- Relationship: none

### ANALYSIS-002: `-C` costs 11 times as much on lists of commits that both add and modify many files

- Severity: suggestion
- Related task / requirement: 1.1; design decision 12 ("Copies use `-M -C`"); changed-files spec ("Renamed files SHALL be detected as git detects them by default")
- Locations: `src/ZeusApps.Git.Core/Repositories/GitClient.cs:135-139` (`DiffBase` holds `-M`, `-C` for every diff read)
- Observation: on a commit that adds 900 files and modifies 900 others with unrelated content, `--raw --numstat -M` takes 76 ms and the same with `-C` takes 856 ms. `-C` found no copies. With `-C`, every modified file is a copy source for every added file. The cost is bounded only by `diff.renameLimit` (sources times destinations up to 1000²), and 900 × 900 is under that bound. Copies are git's non-default detection, and the spec requires only the default rename detection. "Copied" is listed among the kinds that an entry shows. The cost also applies to the staged and unstaged lists, which are read again on every `status` notice. One-file diffs are not affected (31 ms), because of their pathspec.
- Proposed improvement and benefit: a PM decision. (a) Keep `-C` and record the measured cost as accepted, next to decision 12. (b) Drop `-C` from `DiffList` only, which lists copies as added files. That removes the 0.8 s on such commits. The kind and the rest of the code can stay, and copies made by other means still show where git reports them.
- Behavior-preservation risks: (b) changes decision 12's second bullet and the test `A_copy_next_to_a_modified_source_is_listed_as_copied` (ChangeReaderTests.cs:70). A file diff opened from a list entry with no `OldPath` stays consistent: that pathspec would not find the copy either.
- Evidence type: measured result
- Verification / measurement plan: rerun probe 2's mixed commit after the decision. With (b), a single list test shows that a copied file is listed as added.
- Relationship: none

### ANALYSIS-003: With stale stat data in the index, every working-tree list takes about 1.4 s, because the private copy never keeps git's refresh

- Severity: suggestion
- Related task / requirement: 1.1, 1.5; design decisions 8 and 12 ("Reads against the working tree use a private copy of the index")
- Locations: `src/ZeusApps.Git.Core/Repositories/IndexCopy.cs:22-35`, `src/ZeusApps.Git.Core/Repositories/ChangeReader.cs:12-16`
- Observation: after all 4,900 files were touched to a past time with their content unchanged, an unstaged list through a fresh copy took 1,435 ms. `git status` took 338 ms in the same state, and the list took 93 ms once the real index had been refreshed. In this state each read hashes every stat-dirty file again, and the refreshed copy is deleted afterwards. The probe checked that the real index stayed byte-identical. Hypothesis for the factor of 4 over `git status` (git's source was not read for this review): porcelain `git diff` compares the content of stat-dirty files and then refreshes and writes the whole index again (`refresh_index_quietly`), so it hashes twice and on one thread. One-file diffs are not affected: a stale 63 ms against 64 ms normally, consistent with refreshing only the pathspec. The state clears as soon as any other program runs `git status` with optional locks on, such as a terminal, an editor or an agent. Switchyard alone never clears it, because its own status check does not write either.
- Proposed improvement and benefit: preferred is a one-line known limitation in `docs/architecture.md` (task 4.3), because the state is rare and clears itself in the user's normal work. If the trial in task 4.2 runs into it, (b) run `git update-index -q --refresh` on the copy before the list. Probe 3 measured this at 429 ms in the stale state, one extra process (about 30 ms) in the normal case, and only the private copy is written. Keeping a refreshed copy per tab is faster (92 ms), but it is a cache with invalidation, so it is not recommended.
- Behavior-preservation risks: (b) writes only the temporary copy. The read-only test in task 1.5 still applies.
- Evidence type: measured result. The cause is a hypothesis.
- Verification / measurement plan: probe 3 in [analysis-001-probes.txt](analysis-001-probes.txt). With (b), rerun probe 3 and `ReadOnlyReadingTests`.
- Relationship: none

### ANALYSIS-004: The diff reader reads a whole untracked file to get only its mode, before the size limit applies

- Severity: suggestion
- Related task / requirement: 1.2, 1.3; design decision 4 ("The sizes are known before reading")
- Locations: `src/ZeusApps.Git.Core/Repositories/FileDiffReader.cs:217` (`var (mode, _, _) = UntrackedFiles.Describe(...)`), `src/ZeusApps.Git.Core/Repositories/UntrackedFiles.cs:9-50` (`Describe` counts every line), `UntrackedFiles.cs:54-67` (`LooksBinary` repeats the NUL check), `src/ZeusApps.Git.Core/Repositories/ChangeReader.cs:22-26`
- Observation: `FindUntrackedAsync` calls `Describe` and throws away the line count. `Describe` reads a text file to its end, so opening the diff of a large untracked text file (a growing log that is not ignored) reads the whole file, and only then answers `TooLarge`. Measured: 207 ms per GiB with a warm cache; a cold read takes longer. The unstaged list also counts lines in every untracked file: 664 ms per 10,000 small files. That runs again on every `status` notice, and a growing untracked log causes one notice per check (decision 8).
- Proposed improvement and benefit: split `Describe` into a mode lookup (link target and executable bit, no read) and the line count. `FindUntrackedAsync` uses the mode lookup only. The line count can reuse `LooksBinary` for its first chunk, which removes the second NUL check. A size cap on the count (for example, stop at `SizeLimit` and give no counts) would need the PM's agreement on what the list shows, so it is left out here.
- Behavior-preservation risks: none for the diff; the mode logic is unchanged. The list's counts are unchanged.
- Evidence type: source observation; read cost measured (probe 4, probe 1)
- Verification / measurement plan: the existing untracked diff, size limit and list tests cover the behavior. No new test is needed.
- Relationship: none

### ANALYSIS-005: Untracked files come from two commands, and porcelain v2 output is walked three times

- Severity: suggestion
- Related task / requirement: 1.1, 1.4; design decision 12 ("Untracked files still come from `git status`")
- Locations: `src/ZeusApps.Git.Core/Repositories/ChangeReader.cs:19-28` (a full `git status -uall` only for untracked paths), `src/ZeusApps.Git.Core/Repositories/FileDiffReader.cs:209-215` and `GitClient.cs:162` (`ls-files --others --exclude-standard` for the same question), `src/ZeusApps.Git.Core/Repositories/StatusReader.cs:53-62` (`UntrackedPaths`), `StatusReader.cs:64-93` (`ChangedPaths`), `StatusReader.cs:110-154` (`Parse`)
- Observation: on the 4,900-file repository, `git status -uall` takes 94 ms and `ls-files --others --exclude-standard -z` takes 33 ms. Both listed the same paths, including names with spaces, an ignored file left out, and a nested repository as `sub/nested/`, which both readers already drop by its trailing slash. In `ChangeReader` the status call also runs after the diff instead of beside it. `UntrackedPaths` copies the `?` case of `ChangedPaths`.
- Proposed improvement and benefit: the unstaged list uses the command that the diff reader uses, without the path (`ls-files --others --exclude-standard -z --`), and runs it beside the diff. `StatusReader.UntrackedPaths` is then deleted. This is one mechanism for one job, about 10 lines fewer, and probably about 60 to 90 ms less per unstaged list on this size of repository. Decision 12's bullet would say `ls-files`.
- Behavior-preservation risks: an untracked nested repository must still be left out. The trailing-slash filter moves with the call. The ignored-files test and the stash and unstaged tests cover the rest.
- Evidence type: measured result (process times, same output); the saving per list is derived
- Verification / measurement plan: the existing ChangeReaderTests for unstaged lists (ignored files left out, untracked files marked, a repository with no commit).
- Relationship: none

## Re-verification

None: this is the first analysis of this change.

## Assessment and limitations

Group 1 is well structured. One plan type (`ChangePlan`) serves both readers. Hashes and paths are validated once. The readers sit in Core with no platform-specific calls apart from the guarded Unix mode. Their shape suits group 2's endpoints. The private index copy costs about 1 ms in the normal case, and a file diff of about 120 ms is far inside the targets. The open cost questions are all in the change list. ANALYSIS-001 needs a PM decision before group 2 fixes whether the list is sent whole. ANALYSIS-002 needs a decision on whether copy detection is worth its measured cost. ANALYSIS-003 to ANALYSIS-005 are small or are a documentation line.

Notes that are not findings:

- Status fingerprint: 0.5 ms per check in normal use. With 10,000 un-ignored untracked files it costs about as much as `git status` (366 ms). It fits as a one-line known limitation in task 4.3 if the PM wants one. No code is suggested.
- `docs/architecture.md` (Repositories) still says that reads with `GIT_OPTIONAL_LOCKS=0` "never rewrite the index". Decision 12 showed that this is not true for porcelain `git diff`. Task 4.3 already covers documenting diff reading, and that sentence should be corrected then.
- For step 6: `FileDiff.Lines` loses information. Trailing CRs are dropped (decision 12), and text that is not UTF-8 is decoded with replacement characters. Patches for partial staging therefore have to be built from git's bytes in the backend, not from the wire model. Nothing needs to change now.
- A repository with `core.splitIndex` may get a new `sharedindex.*` file in the git folder when git writes the private copy. This was not checked. It is a rare configuration, worth one line in the limitations at most.

Not performed: no measurements on macOS; no cold-cache numbers; no measurement through the app's process runner or a real endpoint (group 2 does not exist yet); no git/git clone (no remote contact). Every number comes from one Windows machine with a warm cache. My probes and temporary repositories were outside the repository and have been deleted. I wrote only this report and [analysis-001-probes.txt](analysis-001-probes.txt). The review identity was the same before and after.
