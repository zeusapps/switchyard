# Analysis report: stage-and-commit / Analysis 10 (fix recheck of Build 11: ANALYSIS-151 to 153)

## Review target

- Reviewer / role: Analysis 10 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.352, subagent in auto mode, `claude-opus-5-5`
- Date: 2026-12-18 12:55 UTC
- Change root / assignment: `openspec/changes/stage-and-commit` in the step 6 worktree; Analysis 10, fix recheck of Build 11
- Task and requirement references: TRIAL-001; ANALYSIS-151, 152 and 153 in [analysis-009.md](analysis-009.md); [findings.md](findings.md), section "Build 11"
- Scope and relevant neighboring paths: the Build 10 and 11 diff: `src/ZeusApps.Git.Core/Repositories/{StatusReader,ChangeReader,FileDiffReader,FileDiff,GitClient}.cs`, `src/ZeusApps.Git.Server/Repositories/ChangeEndpoints.cs`, `ui/src/app/core/repository-types.ts`, `ui/src/app/layout/diff-view/diff-view.{html,ts}`, `tests/ZeusApps.Git.Tests/ChangeReaderTests.cs`, `docs/architecture.md`. Neighbors read: `ChangePlan.cs`, `IndexCopy.cs`, `ChangeTarget.cs`.
- Baseline commit: `9ddfe2e`
- Implementation identity: `./scripts/review-identity.ps1 -Baseline 9ddfe2e -Paths docs scripts src tests ui` (PowerShell 7.6) -> manifest of the 11 modified files above, tracked diff SHA-256 `145be961e2b5921f9bac7bdc04eacb6dab1618c0c82240de4f136cbcf0619850`, no untracked files; summary `head=9ddfe2e baseline=9ddfe2e files=11 diff=145be961e2b5 untracked=0/e3b0c44298fc`. Matches the assignment.
- Before/after identity: the same command after the analysis gave the same summary line. No unexpected mutation.
- Prior reports / rechecked findings: [Analysis 9](analysis-009.md): ANALYSIS-151, 152, 153

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| 151: single-path status | Inspection of `GitClient.cs:139-141`; disposable repositories, git 2.51.0 on Windows, system and global config off, `GIT_OPTIONAL_LOCKS=0` | `StatusOf` now passes `--untracked-files=all`, the same as `Status`. Submodule with an untracked file: full status and `StatusOf(sub)` both give `1 .M S..U 160000 160000 160000 ...`; the old flag (`no`) gives nothing; the diff on an index copy and `--cached` give nothing | The diff read now finds the entry the list shows |
| 151: other submodule states | Same probes | Modified content: status `.M S.M.`, the diff lists `M sub`. New commit: status `.M SC..`, the diff lists `M sub` with a new ID. Modified plus untracked: status `.M S.MU`, the diff lists `M sub` | Only the untracked-only case reaches `statusOnly`; the others keep their diff, so no path gets the new sentence by mistake |
| 151: text and writes | Inspection of `diff-view.html:277`, `diff-view.ts:752`, `docs/architecture.md:208`; probe of `add -A -- sub` and `restore --worktree -- sub` | Mode `160000` (the working-tree mode, `newMode`) selects the title "Git lists this submodule as changed" and the body "This submodule has changes inside it. Open it as its own repository to work with them." Stage and discard leave `.M S..U` in place; the architecture note says staging does not clear it | Verified. The new test covers the list and the diff kind with mode |
| 152: staged side | Inspection of `ChangePlan.cs:42-45`, `ChangeReader.cs:19-32`, `FileDiffReader.cs:150-158` | `IncludeUntrackedFiles` is true only for `Unstaged`, so the staged list no longer runs status. `FindStatusOnlyAsync` returns before running git unless the target is `Unstaged`. The `staged` parameter is gone | Behavior verified. A redundant inner condition and a stale doc sentence remain (ANALYSIS-171) |
| 153: fields and parser | Inspection of `StatusReader.cs:52-75`; the copied `StatusReader.cs` compiled in a scratch console project outside the worktree (.NET SDK 10.0.115) and run on records captured from the probes | `MM` record (staged change, stale CRLF size): `IndexId` = `0f7bc7...` (the index blob, as `ls-files -s` shows), not `422c2b...` (HEAD). Submodule: modes `160000`/`160000`. Rename `RM` with a working mode change: path is the new name, modes `100644`/`100755`. Intent-to-add `.A`: kind `A`, modes `000000`/`100644`. `M.`, `u` and `?` records are skipped | Verified: `parts[4]`, `parts[5]`, `parts[7]`, on top of `ChangedEntries` |
| Shortened text | Inspection of `diff-view.html:277`, `diff-view.ts:752` | Title "Git lists this file as changed, but its content is the same"; body "This often comes from line endings or file times. Staging it clears the entry." The body no longer repeats the title | Verified in source; the browser view is QA's part |
| User's case (Analysis 9 probe repeated) | LF file whose index entry records the CRLF size, `core.autocrlf=true`; also a name with pathspec characters, `g [a].txt` | Status `.M N...`; diff on the index copy empty; `StatusOf` finds it; `--literal-pathspecs` does not match `g a.txt`; index hash unchanged around the status and diff commands | Unchanged from Build 10, still verified |
| Dead code and leftovers | `Grep` for `statusOnly`, `StatusOnly`, `TrackedChange` outside `openspec/` | Only the uses listed above; the redundant condition at `ChangeReader.cs:23` and the doc sentence (ANALYSIS-171) | One leftover |
| Format / build / tests | Not run in the worktree | Assignment: no builds in the worktree; the developer reported build, format, .NET 445, interface 667, Edge 329/61 | Not performed |

## Findings

### ANALYSIS-171: the ANALYSIS-152 fix leaves a repeated condition in the list read and a sentence in the architecture note that says the staged list still adds entries

- Severity: suggestion
- Related task / requirement: TRIAL-001; ANALYSIS-152 ("no dead code left")
- Locations: `src/ZeusApps.Git.Core/Repositories/ChangeReader.cs:19-32`; `docs/architecture.md:208`
- Observation: the status read sits inside `if (plan.IncludeUntrackedFiles)` (line 19), and the untracked loop inside it is wrapped in a second `if (plan.IncludeUntrackedFiles)` (line 23). The inner condition is always true there; it is what remains of Build 10's split condition. The known-limitation entry in `docs/architecture.md` still begins "The unstaged and staged lists add every tracked file that status lists as changed and the diff did not", and then says "Only the unstaged side needs this". Since Build 11, only the unstaged list does it, so the first sentence contradicts the code.
- Proposed improvement and benefit: remove the inner `if` and its braces (the loop moves out one level, 3 lines fewer). In the doc, write "The unstaged list adds ..." and turn "Only the unstaged side needs this" into the reason why the staged list does not ("the staged side compares object IDs, which the diff reads the same way"). Removing the inner `if` breaks nothing: the outer condition is the same expression.
- Behavior-preservation risks: none; no behavior changes.
- Evidence type: source observation
- Verification / measurement plan: inspection; the existing Build 10 test (empty staged list) still passes unchanged.
- Relationship: residue of ANALYSIS-152

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-151 | `head=9ddfe2e baseline=9ddfe2e files=11 diff=145be961e2b5 untracked=0/e3b0c44298fc` | `StatusOf` uses `--untracked-files=all`; in disposable repositories it returns `.M S..U` for a submodule with only untracked content, where the diff returns nothing, so the diff read yields `statusOnly` with `newMode` `160000` and the view shows the submodule title and sentence. A submodule with modified content, with modified and untracked content, and with a new commit is listed by the diff and keeps its submodule view. Stage and discard leave the untracked-only entry, as the architecture note says | verified |
| ANALYSIS-152 | same | The staged list runs no status (`IncludeUntrackedFiles` is only set for `Unstaged`); the staged diff runs no status (`FindStatusOnlyAsync` returns first); the `staged` parameter is gone. A redundant inner condition and a stale doc sentence remain | verified for behavior; the leftover is ANALYSIS-171 |
| ANALYSIS-153 | same | `TrackedChanges` walks `ChangedEntries`, keeps `1` and `2` records, and takes `parts[4]`, `parts[5]`, `parts[7]`. The copied method, run on probe records, returns the index blob for `MM`, the working-tree mode for a rename with a mode change, and skips `M.`, `u` and `?` records | verified |
| Shortened status-only text | same | Body is now the cause and the way out; the title carries the statement | verified in source |

## Assessment and limitations

Build 11 fixes ANALYSIS-151 to 153 as recommended. The one leftover, ANALYSIS-171, is a redundant condition and a doc sentence that still names the staged list. Both are small and change no behavior. Nothing else regressed in the probed cases: the user's case, a pathspec-character name, the `MM` record, renames, intent-to-add, unmerged and untracked records, and four submodule states.

Limitations: git behavior was probed with commands that match the reader's commands. The real .NET reader was not built or run, and the developer's test run was not repeated, because the assignment allows no builds in the worktree. Only `StatusReader.cs` was copied, without `.git`, into a scratch project outside the worktree and run there. Windows only, git 2.51.0. macOS was not checked, and nothing here is platform-specific. The browser view is QA's part. The disposable repositories and the scratch project were deleted. Nothing ran against the main checkout apart from the .NET SDK binary under its `artifacts` folder, which the assignment named. The only write in the worktree is this report.
