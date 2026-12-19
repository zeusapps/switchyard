# Analysis report: draft-commit-messages / Analysis 3 (fix recheck of Build 3)

## Review target

- Reviewer / role: code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, subagent in auto mode, `claude-opus-5-5`
- Date: 2026-12-19, 13:48 to 14:00 UTC
- Change root / assignment: `openspec/changes/draft-commit-messages` / Analysis 3 (fix recheck)
- Task and requirement references: the Build 3 entry in [findings.md](findings.md); "What a draft sends" and "Cancel and failures" in [spec.md](../specs/commit-message-drafts/spec.md); decision 4 in [design.md](../design.md); tasks 1.2, 1.4, 2.1–2.3 in [tasks.md](../tasks.md)
- Scope and relevant neighboring paths: `src/ZeusApps.Git.Core/Repositories/GitClient.cs` (`DiffDraft`, `DiffList`), `src/ZeusApps.Git.Core/Drafts/DraftInput.cs`, `src/ZeusApps.Git.Core/Drafts/DraftClients.cs`, `src/ZeusApps.Git.Server/Repositories/DraftManager.cs`, `docs/architecture.md` (step 7 section), `tests/ZeusApps.Git.Tests/DraftInputTests.cs`, `DraftClientTests.cs`, `DraftEndpointTests.cs`; interface `ui/src/app/state/with-drafts.ts`, `app.store.ts`, `layout/overlays/actions.ts` and their specs
- Baseline commit: `92a4102`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline 92a4102 -Paths docs scripts src tests ui` → `head=92a4102 baseline=92a4102 files=47 diff=bcd576407975 untracked=12/ab964c85df89`, the assigned target
- Before/after identity: the same command after the analysis printed the same summary line. No change in the target. The only write of this analysis in the worktree is this report; builds, tests, mutations and probes ran in a copy without `.git` and in disposable repositories, all outside the repository.
- Prior reports / rechecked findings: [Analysis 2](analysis-002.md): ANALYSIS-021, ANALYSIS-028; Build 3 changes for 022–025 and QA-021 read for correctness and simplicity

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Build in a copy | Copy from `git ls-files -co --exclude-standard` (checked: no `.git`), interface `node_modules` linked; SDK 10.0.115 through `DOTNET_ROOT` and `PATH` for the process only, `global.json` unchanged; `dotnet restore --locked-mode`, `dotnet build -c Release --no-restore` | 0 warnings, 0 errors | Passed (Windows) |
| .NET tests | `dotnet test -c Release --no-build --no-restore` in the copy | 519 passed, 0 failed (3 min 25 s) | Passed (Windows); matches the developer's count. No live or paid drafts |
| Interface unit tests | `npm test` in the copy's `ui/` | 45 files, 734 passed | Passed (Windows); matches the developer's count |
| Format | `dotnet format ZeusApps.Git.slnx --no-restore --verify-no-changes --include` the seven changed .NET files | exit 0 | Passed |
| Threshold scope | Search for `bigFileThreshold` and `DiffDraft` in `src`, `tests`, `docs`, `ui/e2e` | One occurrence in `GitCommands.DiffDraft`; `DiffList` (the list with counts) has no threshold; `DiffDraft` has one caller, `DraftInputBuilder.ReadWholeFilesAsync` | Limited to the draft's patch read |
| Mutations | In the copy, one rebuild with three independent mutations, the three new tests run, files restored and compared byte for byte with the worktree | M1 threshold removed from `DiffDraft` → `A_file_over_one_megabyte_is_not_diffed_by_the_patch_read_and_the_small_files_still_are` **failed**. M2 the `* Unmerged path` branch disabled → `An_unmerged_path_line_does_not_end_up_in_the_diff_of_the_file_before_it` **failed**. M3 `Unreadable` ignores the exit code → `Claude_failing_with_an_exit_code_and_no_output_gets_the_failure_message_with_advice` **failed** | The three new tests can fail |
| Timing case of ANALYSIS-021 | Disposable repository (isolated git configuration, git 2.51.0.windows.2): a 29.7 MB `linguist-generated` file and a 7.7 MB `package-lock.json`, every 7th line changed, plus a 1-line change in `small.txt`. Timed three ways: (a) git through a Git Bash pipe, as in Analysis 2; (b) the app's `GitClient.RunStreamingAsync` with a line reader like the builder's, in a scratch test in the copy; (c) the whole `DraftInputBuilder.BuildAsync`, with and without M1 | (a) patch without threshold 5.5–6.4 s (43.3 MB), with threshold 0.10–0.30 s, list 0.40–0.54 s. (b) patch without threshold 0.73–0.87 s, with threshold 0.08–0.13 s, list 0.48–0.60 s. (c) `BuildAsync` without threshold 1.08–1.29 s, with it 0.73–1.07 s; the input is identical (1,586 characters, one file shown, not partial) | Measured. Through the app the saving is about 0.7 s, not the 6–7 s of a shell pipe; see ANALYSIS-041. The list read with counts still diffs the big files (about 0.5 s); it did so before step 7's Build 2 too |
| Side effect of the threshold | Disposable repository: `data.sql` of 1.49 MB with one line changed, plus `a.txt`; `BuildAsync` in the copy | The file list says `data.sql (modified +1 -1)` with no "not shown" note; the diff section is `Binary files a/data.sql and b/data.sql differ`; `FilesShown` 2, not partial. Before Build 3 the one-line hunk would have been sent | Measured; ANALYSIS-041 |
| Deleted test (ANALYSIS-028) | Search for `The_tab_is_free_when_the_final_event_arrives`; read `DraftManager.RunAsync` and the remaining endpoint tests | The test is gone. The tab is freed by one line after the outcome is chosen, for ready, cancelled and failed alike. A start after the final event is still asserted after `DraftFailed` (`Any_exception_gives_one_DraftFailed...`) and after `DraftCancelled` (`One_draft_runs_per_tab_and_cancel_ends_it_and_allows_the_next`); a tab never freed would fail both | Nothing covered only by the deleted test was lost |
| ANALYSIS-022 | Read `ReadWholeFilesAsync`; M2 | The unmerged line ends the current section and resets the header, and is not counted toward the scan limit. A diff content line always starts with a space, `+`, `-`, `@` or `\`, so no file content can match the prefix | Correct and minimal |
| ANALYSIS-023 | Read `app.store.ts` `draftReady` handler and `app-store-drafts.spec.ts` | `showTicket()` only when `draft.id === store.activeId()`; the box of the other tab still fills | Correct, one condition |
| ANALYSIS-024 | Read `endDraftsAfterLostConnection` and `refresh` in `app.store.ts`; `with-drafts.spec.ts` | On reconnect each run with a `draftId` is cancelled on the server (errors ignored), the run ends and the tab gets a message. A run whose start was still unanswered has no `draftId` and is only ended locally; its answer is then dropped, so the server keeps that one draft until it finishes or times out | Correct for the reported case; the remaining window (the connection lost while the start request is in flight) is a rare path, noted below without a finding |
| ANALYSIS-025 | Read `actions.ts` and `actions.spec.ts` | Cancel whenever the active tab's draft runs, whatever is selected; Draft keeps the commit box's rule | Correct, simpler than before |
| QA-021 | Read `ClaudeDraftClient.ReadAnswer`; M3; compare with `CodexDraftClient` | A non-zero exit with unreadable output gives the advice message; a zero exit keeps "could not be read"; the tool-use check still runs before the exit-code check for readable output. Codex already checked the exit code first | Correct; parity holds |

## Findings

### ANALYSIS-041: The threshold saves about 0.7 s through the app, not seconds, and its side effect contradicts "files that fit SHALL be sent whole"

- Severity: suggestion
- Related task / requirement: 1.2; "What a draft sends"; design decision 4; ANALYSIS-021
- Locations: `src/ZeusApps.Git.Core/Repositories/GitClient.cs:170-176` (`DiffDraft`); `specs/commit-message-drafts/spec.md:47` in the change; `docs/architecture.md:353`
- Observation: ANALYSIS-021 reported 6.3–7.3 s for the patch read without paths, and Build 3 reports 5.8–7.7 s to 0.12–0.14 s. Those figures come from git writing through a shell pipe. Measured through the app's own `GitClient.RunStreamingAsync`, the same 43 MB patch takes 0.73–0.87 s, and the whole `BuildAsync` goes from 1.08–1.29 s to 0.73–1.07 s with the threshold. The cost grows with file size, so it reaches seconds only for staged changes to files of a few hundred MB. The side effect is real. A text file over 1 MiB that is not a lock, generated or minified file (for example a 1.49 MB `data.sql` with one changed line) is now sent as `Binary files ... differ`. Its list line still shows line counts with no "not shown" note, and the draft is not marked partial. Before Build 3 its one-line hunk was sent. The spec says that the files that fit are sent whole. Both the gain and the side effect are on paths the user rarely hits. `docs/architecture.md` states the behavior, but the spec and design do not.
- Proposed improvement and benefit: the PM chooses one of these.
  - (a) Keep the option and add a one-line known limitation to design decision 4 (or the requirement's text): "a text file above 1 MB is sent as git's binary line". No code change and no fix round.
  - (b) Remove the option and its test (one argument, about 18 test lines), and keep the architecture sentence without the threshold clause. The spec then holds as written, and a huge generated or lock file costs its diff time (about 0.7 s for 38 MB here).
  - Analyzer's view: (a), because it is the smaller step from here and keeps git's patch output bounded. The gain is too small to justify a fix round in either direction.
- Behavior-preservation risks: (a) none. (b) restores the hunk for big text files and the full patch read for big list-only files. The list's counts are unchanged either way.
- Evidence type: measured result (three disposable repositories; three or four runs each; Windows only)
- Verification / measurement plan: for (a), read the design line. For (b), M1 above is the code state, and the timing case through `BuildAsync` gives 1.1–1.3 s.
- Relationship: follows ANALYSIS-021 and corrects its measured size

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-021 | `head=92a4102 baseline=92a4102 files=47 diff=bcd576407975 untracked=12/ab964c85df89` | `-c core.bigFileThreshold=1m` appears only in `DiffDraft`; `DiffList` has none, so the counts are unchanged (the list still reports `+54286 -54286` for the generated file). The new test fails without the option (M1). The architecture sentence matches the code: no path list, the 1 MB threshold, the 8 MB scan limit on candidate sections, and list-only sections read past. Timing case repeated: through `BuildAsync` 1.08–1.29 s became 0.73–1.07 s, and the small file's diff is still sent. The side effect is confirmed and judged against the spec in ANALYSIS-041 | verified; the size of the gain and the spec text in ANALYSIS-041 |
| ANALYSIS-028 | same | `The_tab_is_free_when_the_final_event_arrives` is absent from the tree. The tab is freed on one shared line for every outcome, and a start after the final event is still asserted after a failure and after a cancel. Nothing was covered only by the deleted test | verified |
| ANALYSIS-022 | same | Read; M2 caught by the new conflict test (real merge conflict in a temporary repository) | correct by reading and mutation; behavior is QA's |
| ANALYSIS-023 | same | Read; one condition on the active tab, with a store test | correct by reading; behavior is QA's |
| ANALYSIS-024 | same | Read; reconnect cancels each server draft with a known `draftId` and ends it locally with a message | correct by reading; behavior is QA's |
| ANALYSIS-025 | same | Read; Cancel is offered for any selection while a draft runs, with a test that switches away from the working tree | correct by reading; behavior is QA's |
| QA-021 | same | Read; M3 caught by the new client test; Codex already checks the exit code | correct by reading and mutation; behavior is QA's |

## Assessment and limitations

ANALYSIS-021 and ANALYSIS-028 are fixed as assigned. The other Build 3 changes are small and correct, and each adds no more than it needs. The new .NET tests for 021, 022 and QA-021 fail against the unfixed code, which the developer had not checked. One finding, ANALYSIS-041, corrects the measured size of ANALYSIS-021 and asks the PM to settle the spec text for the threshold's side effect. Neither option needs more than one line or one small revert.

Measurement note: the 6–7 s in Analysis 2 came from a shell pipe, which is several times slower than the app's own stream reading on this machine. The developer's Build 3 figures look like the same method. Recorded figures should come from the app's reader.

Not raised, as a rare path: if the connection drops while a start request is still unanswered, that run is ended locally without a server cancel, so the server keeps that draft until it ends or times out (two minutes at most). A second Draft in that tab is refused during that time. The tab-close cancel still applies.

ANALYSIS-041 is the only new ID used; it concerns a rechecked fix, and no unrelated suggestions are raised. Checks ran on Windows only. No macOS check, no live or paid drafts, and no browser tests (QA owns behavior). The two scratch timing tests existed only in the copy and were deleted before the format check. No `switchyard.exe` was started or stopped.
