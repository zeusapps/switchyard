# Analysis report: stage-and-commit / Analysis 2 (fix recheck of Build 2)

> Saved by the PM on 2026-12-18. The code analyzer (Claude Code subagent, auto mode, `claude-opus-5-5`) returned this report inline because its client's instructions forbid writing report files; it attempted no write. The text below is its report; only this note and the removal of the first paragraph, which asked the PM to save the file, were added.

## Review target

- Reviewer / role: code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code (the subagent cannot see the version) / auto mode / `claude-opus-5-5`
- Date: 2026-12-18 (UTC)
- Change root / assignment: `openspec/changes/stage-and-commit` / Analysis 2, fix recheck of Build 2
- Task and requirement references: tasks 1.2 to 1.4; [design](../design.md) decisions 1 to 5 as corrected on 2026-12-18; [staging](../specs/staging/spec.md) "Staging hunks and lines"; ledger sections "Analysis 1 and triage" and "Build 2" in [findings](findings.md); [Analysis 1](analysis-001.md); [QA 1](qa-001.md) (QA-001 is a duplicate of ANALYSIS-001)
- Scope and relevant neighboring paths: `src/ZeusApps.Git.Core/Repositories/{PatchBuilder,RepositoryWriter,GitClient,FileDiffReader,PatchParser,WriteRefusedException}.cs`, `src/ZeusApps.Git.Server/Repositories/WriteEndpoints.cs`, `tests/ZeusApps.Git.Tests/StagingEdgeCaseTests.cs`, `tests/ZeusApps.Git.Tests/StagingLinesTests.cs` (names only)
- Baseline commit: `11cc17d`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline 11cc17d -Paths docs,scripts,src,tests,ui` gave 7 modified and 10 untracked files, tracked diff `8d2df917f98a6f95…`, untracked `PatchBuilder.cs` `9fcad2af…`, `StagingEdgeCaseTests.cs` `ff13b28b…`, summary `head=11cc17d baseline=11cc17d files=17 diff=8d2df917f98a untracked=10/88b8303c5848`. This matches the assignment.
- Before/after identity: the same command afterwards gave the same summary line. Nothing in the target changed.
- Prior reports / rechecked findings: [Analysis 1](analysis-001.md), ANALYSIS-001 to 008

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS-001, correctness | Property probe. I compiled a copy of Build 2's `PatchBuilder` in a disposable project outside the worktree. The copy is byte-identical apart from the `PatchGuard` class being removed, the class made public, and a thread-static switch that skips `RefuseMarkerInTheMiddle` (used only to measure over-refusal). Random modified files of 1 to 7 lines use a small alphabet that includes empty lines and an inner space. Endings are LF, CRLF or mixed, and each side may lack its final newline. The diff comes from real `git diff` with the app's `DiffBase` options and `-U2147483647`. Every non-empty choice is tried (60 random choices when more than 7 lines changed), in both directions, with real `git apply [--reverse] --whitespace=nowarn`. The result is compared byte for byte with an independent oracle: the kept lines in the spec's pair order, each with its own ending. Two seeds, 367 files. Isolated configuration: `GIT_CONFIG_GLOBAL` at a temporary file, `GIT_CONFIG_NOSYSTEM=1`, `GIT_CEILING_DIRECTORIES`, `core.autocrlf=false`. | 28,204 choices. 24,097 were accepted, all exact. 0 wrong content, 0 refused by git. 4,107 were refused, and every one is a choice whose exact result cannot be written as a file because a line without a final newline would be followed by another line. Without the guard, git applied all 4,107 and joined lines. | Fixed. See the re-verification table. |
| ANALYSIS-001, over-refusal | The same probe. For each refused choice, the patch is built with the guard off, applied, and compared with the oracle wherever the oracle can be written. | **0 over-refusals**: no refused choice had a result that can be written. 496 choices made of whole changed blocks (what a hunk action sends) were all accepted (run 2). 464 refusals (332 + 132) could be written if a block were ordered as removed lines first and added lines after, instead of pairing them. That ordering is not the spec's, so these are not over-refusals. | See the assessment |
| App commands | A sample of accepted patches was applied again inside the repository with the app's exact commands: `apply --cached`, `apply --cached --reverse`, and `apply --reverse` on the working tree | 859 of 859 gave the same bytes as the probe | The worktree-mode probe is equivalent to the app's commands |
| Build 2 property test | The probe also ran the test's comparison: sorted lines, empty entries dropped | Correct results with only the final newline toggled passed the comparison 24,097 of 24,097 times. Results with the lines reversed passed it 22,992 of 22,992 times. Of the guard-off joins, 4,063 were caught and 44 passed (run 2). | ANALYSIS-021 |
| ANALYSIS-002 to 005 | Disposable repositories with git 2.51.0.windows.2 and the isolated configuration | `diff.noprefix`, `diff.mnemonicPrefix` (also with `--cached`), `diff.srcPrefix` and `diff.dstPrefix` all give `a/`/`b/` headers under `DiffBase`. `git --literal-pathspecs reset -q --` exits 0 with HEAD plus an unstaged edit, without `-q`, and for a staged deletion. On a commit signed with a throwaway SSH key and `log.showSignature=true`, the `GitCommands.LastMessage` command prints only `signed subject`. `ssh-keygen` is on the Windows PATH, so the signed test is not skipped here. Its precondition holds: stdout contains "No signature" or "Good … signature". | Fixed |
| ANALYSIS-006 to 008 | Source inspection | See the re-verification table | Fixed |
| Builds and suites | Not run. Build 2 reported .NET 438. The probe exercises the builder directly with real git. | n/a | Not run, because it was not needed for the recheck |

## Findings

### ANALYSIS-021: The property test for ANALYSIS-001 compares lines as a multiset, so it misses reordering and a lost or gained final newline

- Severity: suggestion
- Related task / requirement: 1.3; staging "Lines that are not chosen SHALL stay as they are" and "A choice that would join a line without a final newline … SHALL be refused"; acceptance test for ANALYSIS-001
- Locations: `tests/ZeusApps.Git.Tests/StagingEdgeCaseTests.cs:110-204`, in particular `:175-179` and `:193-195`
- Observation:
  - The test is named "…gives exactly the expected lines…". It sorts the expected lines, and it splits the actual file on `\n` with `RemoveEmptyEntries` before sorting.
  - Measured with the same comparison on correct results:
    - Every variant with the final newline toggled passes: 24,097 of 24,097.
    - Every variant with the lines reversed passes: 22,992 of 22,992.
  - The test therefore cannot detect a regression in final-newline handling, which is the property ANALYSIS-001 is about, or in the pair order of decision 4.
  - It does catch the original defect, because a join changes the set of lines. One exception: joining onto an empty line is invisible once empty entries are dropped. That is my reading of the 44 joins that passed in the probe; the test's own generator makes no empty lines, so this does not affect it today.
  - The generator is small and uses no CRLF: 6 rounds, at most 4 changed lines.
  - Tests 1 and 4 overlap: staging only a line added after a last line without a newline uses the same layout in both (`:32-48` and `:95-96`).
- Proposed improvement and benefit:
  - Build the expected bytes in pair order. Within each block of changed lines, keep the k-th removed line, then the k-th added line, by the direction's rule, and append `\n` unless the line carries the no-newline flag. Compare the bytes exactly.
  - Assert that a choice is refused exactly when a kept line with the no-newline flag is not the last kept line. This also fixes the zero over-refusal measured here.
  - This is about 15 changed lines. Optionally, add a CRLF ending to the generator and drop test 1, which test 4 covers.
- Behavior-preservation risks: none, because only the test changes. The expected lines must keep `\r`, so read them from the bytes or from the endings, not from `diff.Lines`, which strips `\r`.
- Evidence type: measured result (probe emulation of the test's comparison)
- Verification / measurement plan: the rewritten test passes on Build 2. As a check of the test, swapping the order of removed and added lines in `PatchOrder` must make it fail.
- Relationship: verification gap of ANALYSIS-001. This is not a product defect.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 (and QA-001) | `head=11cc17d … untracked=10/88b8303c5848`, `PatchBuilder.cs:138`, `:156-177` | Property probe: 28,204 choices in both directions, exact bytes, real `git apply`. 0 wrong, 0 git failures. Every refusal is a choice that cannot be written. 0 over-refusals. No whole-block choice is refused. By analysis, counting a context line on both sides adds no refusal: a context line with the flag is the last line of its own side, so only the result side can have a later item. Messages and tests: `StagingEdgeCaseTests.cs:31-107`. | verified |
| ANALYSIS-002 | `PatchBuilder.cs:106-109` | Every patch drops `old mode`/`new mode`, which matches decision 4 ("a partial patch never carries the mode lines") and keeps a mode change a file-level action. `new file mode` and `deleted file mode` are not matched. Test `:217-233`. | verified |
| ANALYSIS-003 | `GitClient.cs` `DiffBase` | Probe: all four prefix settings are overridden. `DiffBase` is shared with `DiffList` and `DiffRaw`, where prefixes have no effect. Test `:237-254`. | verified |
| ANALYSIS-004 | `RepositoryWriter.cs:59-64` | Probe: `reset -q --` exits 0 with HEAD and an unstaged edit, and for a staged deletion. Build 2's tests cover the unborn branch at `:258-287`. Decision 3 and the spec match. | verified |
| ANALYSIS-005 | `GitClient.cs` `GitCommands.LastMessage`; `RepositoryWriter.cs:248` | Probe on a signed commit: only the message is printed. `log.showSignature=false` is now shared through `Plain`. The test runs on this machine because `ssh-keygen` is on PATH. | verified |
| ANALYSIS-006 | `RepositoryWriter.cs:94-108` | The folder check now runs in the pre-check loop, before `restore` and before any delete. `DeleteUntracked` keeps its own check for a folder created between the check and the delete. Test `:322-340`. | verified |
| ANALYSIS-007 | `design.md` decisions 1, 2, 3 and 5; `WriteRefusedException.cs`; `WriteEndpoints.cs:22-27` | The design now says 400 for invalid input, 409 with JSON for refusals and git failures, `whitespace` cleanup, and `ownWrite`. Both comments now say that an invalid line is a refusal (409). | verified |
| ANALYSIS-008 | `PatchBuilder.cs:81-89`; `RepositoryWriter.cs:207` | `Build` takes `diff.Lines.Count` from `PatchParser` and refuses a different count. Test `:206-213`. | verified |

## Assessment and limitations

All eight findings hold against the code. Build 2 introduced no new defect.

**Over-refusal.** None measured. The new rule refuses exactly the choices whose result cannot be written as a file. It never refuses a whole hunk, because the flagged line is always in the last block. A user meets the refusal only when choosing part of the last block of a file that lacks a final newline on one side. The usual example is staging one of several lines appended to such a file. The message tells the user what to add, and adding it makes the choice valid. `git add -p` cannot split that hunk either. **For a user, this does not matter.**

The 464 refusals that removed-lines-first ordering would accept come from the pairing choice in decision 4, not from the guard. Changing that ordering is not recommended: it would move a chosen added line away from the line it replaces.

**Test (scope item 3).** Yes, the test needs exact comparison, as described in ANALYSIS-021. It is the only test that can protect the final-newline behavior against regression, and today it cannot see that behavior. This is a small, test-only change. It can go with group 2 and does not need its own fix round.

**Outside this recheck, for the PM's information only:**

- The refusal message says "The file has no newline at its end" even when the missing newline is on the old side, for example a discard where the working-tree file does end with a newline. This is wording only.
- A user setting `diff.suppressBlankEmpty=true` makes git print an empty context line without its leading space (probed).
  - `PatchParser` then leaves the hunk, so the diff view stops at the first blank context line. `PatchBuilder` stops at the same place, so its count matches and nothing is corrupted.
  - The view problem predates this step and the setting is rare. Adding `-c diff.suppressBlankEmpty=false` to `DiffBase` would close it, in the same way as ANALYSIS-003. Otherwise it is a one-line known limitation.

**Not covered:**

- Added, deleted and partly new files in the probe (only modified files were probed).
- macOS.
- The .NET and interface suites, which were not run.

No unexpected writes. Disposable probe folders were created in the session scratch folder and deleted (checked). The orchestrator owns triage and ledger status.

```
status: done
role / client / model: code-analyzer / Claude Code (version not exposed to the subagent), auto mode / claude-opus-5-5
task / finding IDs: rechecked ANALYSIS-001 to 008 (all verified, QA-001 with 001); new ANALYSIS-021 (suggestion, test-only)
changed or report paths: none written; report text inline above, intended for openspec/changes/stage-and-commit/reports/analysis-002.md
checks: property probe of a PatchBuilder copy with real git apply, 2 seeds -> passed (28,204 choices, 0 wrong, 0 git failures, 0 over-refusal, 4,107 refusals all of choices that cannot be written); app-command confirmation -> passed (859/859); git probes for 002-005 -> passed; dotnet build/test -> not run (not needed for the recheck; Build 2 reported 438)
target identity: before head=11cc17d baseline=11cc17d files=17 diff=8d2df917f98a untracked=10/88b8303c5848; after identical
limitations / decisions needed: report write refused by my client's instructions (no report files), so the text is inline for the PM to save. Decide whether ANALYSIS-021 (exact comparison in the property test) goes with group 2. Optional: the diff.suppressBlankEmpty one-token fix or a known-limitation line. macOS not covered.
next: PM triage of ANALYSIS-001 to 008 to verified and of ANALYSIS-021, then group 2
```
