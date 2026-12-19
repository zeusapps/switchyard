# Analysis report: stage-and-commit / Analysis 8 (fix recheck of Build 9)

> Saved by the PM on 2026-12-18. The code analyzer (Claude Code subagent, auto mode, `claude-opus-5-5`) returned this report inline because its client's instructions forbid writing report files; it attempted no write. The text below is its report; only this note was added.

**Summary:**
- **ANALYSIS-111 is verified.**
  - The shared-queue test no longer repeats the tab-level check. The kept tab-level test bounds its wait and releases the hook in a `finally`. Its comment now says what it asserts.
  - Both mutations from Analysis 7, repeated in a disposable copy, behave as required. With the check waiting for the queue, the kept test fails in 32 s and no `sh`, `git` or testhost process is left. With a write skipping its tab lock, the single-tab test fails.
- **ANALYSIS-112 is verified in the code.** QA 7 checks it in the browser.
  - The extent formula matches the CSS in all three views.
  - It gives the old values (88, 70 and 136) at 3 digits or fewer.
  - The tooltip is now on the number that the user can see.
- **The stale hash comment is fixed.**
- **No new problems.** I found two smaller points about the tests and one about the comment; they are under "Notes, no finding" below.

## Review target

- **Reviewer / role:** code analyzer subagent / code-analyzer
- **Client / version / mode / model:** Claude Code (the subagent cannot see the version), auto mode, `claude-opus-5-5`
- **Date:** 2026-12-18 (UTC), finished at 10:39Z
- **Change root / assignment:** `openspec/changes/stage-and-commit`, Analysis 8 (fix recheck of Build 9)
- **Task and requirement references:**
  - Tasks 1.1 and 2.2.
  - [Analysis 7](analysis-007.md): ANALYSIS-111, ANALYSIS-112 and its note on the hash comment.
  - Ledger section "Build 9".
- **Scope and neighbouring paths:**
  - `tests/ZeusApps.Git.Tests/WriteQueueTests.cs`
  - `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs` (for the mutations)
  - `src/ZeusApps.Git.Server/Repositories/RepositoryTab.cs` (`CheckAsync`, `ChecksRun`, `WhenIdleAsync`)
  - In `ui/src/app/layout/diff-view/`: `diff-view.ts` (`horizontalExtent`, `numberDigits`), `diff-view.html` and `diff-view.scss`
  - `ui/e2e/stage-and-commit-lines.spec.ts`
  - `ui/src/app/core/repository-types.ts:256`, compared with `ChangeEndpoints.cs:28` and `:224`, and with `PatchBuilder.cs:29-34`
  - `docs/architecture.md:306`
- **Baseline commit:** `a57cb19`
- **Identity before:** `head=9cf8f75 baseline=a57cb19 files=20 diff=d65261e156d3 untracked=2/7026a76a4b39`
  - Tracked diff SHA-256 `d65261e156d3fbe87c70396730a9de593aba2e70fcd0c11c106640afb4329cce`.
  - `WriteQueue.cs` `ad9d0ddb…`, `focus-free.ts` `7347b966…`.
  - This matches the expected line.
  - Compared with Analysis 7, the 20th file is `ui/src/app/core/repository-types.ts`.
- **Identity after:** the same summary line.
  - HEAD is `9cf8f75`, there is no stash and no local `user.*` entry.
  - `git status --short` shows the same 71 entries as at the start.
- **Prior reports / rechecked findings:** [Analysis 7](analysis-007.md): ANALYSIS-111, ANALYSIS-112 and the stale hash comment.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| 111: one test per behaviour | Read all 10 tests in `WriteQueueTests.cs` | The `WaitForWritesAsync` line is gone from `Two_worktrees_…` (now `:143-176`). Only the tab test (`:368-404`) checks that another tab's check runs while a hook holds the queue. | Verified. One older overlap is under Notes. |
| 111: bounded wait and `finally` | Read `:381-403` | `SettleAsync(idB).WaitAsync(TimeSpan.FromSeconds(30))` at `:389`, with a comment that says the limit only stops a hung test. The `finally` at `:395-403` writes the release file and awaits the commit. | Verified, and measured under mutation 1 |
| 111: does the test assert what its comment says? | Compared `:391-393` with `RepositoryTab.cs:214` | The comment says the hook is still held and the other tab's check has run. The test asserts `!slow.IsCompleted` and `ChecksRun > checksBefore`. `ChecksRun` counts a check when it starts, and `WhenIdleAsync` waits for it to finish. | Verified |
| 111: mutations | Disposable copy, see Assessment | Mutation 1 and mutation 2 below | Both behave as required |
| 112: extent formula against the CSS | Algebra on `diff-view.ts:171-173` and `diff-view.scss:188`, `:215`, `:253`, `:310` | See "112 arithmetic" below | Matches in all three views |
| 112: same values at 3 digits or fewer | Same | `numberDigits` is at least 3. With a digit width up to 7.33 px, the column stays 48 px, so the extents are again 88, 70 and 136. | Verified |
| 112: tooltip binding | `diff-view.html:178`, `:184` and `:193-195` | See "Tooltip" below | Verified |
| 112: what the new browser test proves | Read `lines.spec.ts:441-474` and worked out the old formula's cut | See "Browser test" below | The unified case catches a return of the bug; the side-by-side case at 5 digits cannot (note) |
| Stale comment | `repository-types.ts:256` compared with the server | See Re-verification | Fixed (one note) |
| New problems this round | Read the Build 9 changes in the files above. Searched `ui/src` for other uses of `--number-width`, `numberDigits` and the old constants. | No other place assumes the 48 px gutter | None found |

**112 arithmetic.**
- The CSS gives one number column a width of N = max(48, digits × 1ch + 26). The code uses the same formula with `charWidth`, measured as the width of "0" in the same 12 px font list as `.unified-line` and `.side-line`.
- `1ch` is the width of "0", so the two agree. `--number-width` holds `1ch` as text until a line uses it, so it is measured in the line's own font.
- In the formulas, V is the viewport width. The code has 18 px of padding on the right, so the visible right edge at full scroll is:
  - **Unified:** extent `widest + 2N + 40`. The visible code is `V − 2N − 22` wide, so the visible edge is at `widest + 18` for any N.
  - **Side by side:** extent `widest + V/2 + N + 40`. Each half shows `V/2 − N − 22`, so the visible edge is at `widest + 18`.
  - **Unchanged view:** extent `widest + N + 22`. The visible code is `V − N` wide, so the visible edge is at `widest + 22`, as before.
- With N = 48, the three extents are 88, 70 and 136, the Build 8 constants.

**Tooltip.**
- **Unified layout:** the `title` is now on both `.old-number` and `.new-number`. In the unchanged view (All files) `.old-number` is hidden, and `.new-number`, which shows, carries the tooltip. An added line gets it on its non-empty new number, which settles what QA 6 noted.
- **Side by side:** each cell's `.number` carries it.
- The accessible name stays on the mark (`role="img"`). The mark has `pointer-events: none`, so the pointer reaches the number span beneath it.

**Browser test.** The new test scrolls a 10,000-line file, which has 5-digit numbers, to the end of a long last line. It checks that the text ends inside `.code-clip`, within 0.5 px.
- With Build 8's constants, the unified layout cuts off about 4 px of text in Consolas and about 8 px in Cascadia Code. So the unified case fails if the bug comes back.
- The old side-by-side formula cut text only when N was above 66 px. That takes 6 digits, so the side-by-side case at 5 digits passes on the old code too.
- No test checks the tooltip in the unchanged view. The `title` assertion uses `.number[title].first()`, which would also pass with the Build 8 template.

**Mutations (disposable copy).**
- **Mutation 1:** `WaitForWritesAsync` takes the shared queue, then the tab's lock, and holds both, as in Build 7.
  - `A_change_in_another_worktree_…` failed after 32 s with `System.TimeoutException` at `WriteQueueTests.cs:389`. The whole run took 45 s.
  - The other 9 passed, including `Two_worktrees_…`, which no longer hangs.
  - Afterwards, a process list showed no `sh`, `git` or testhost process from the run. The `finally` released the hook.
- **Mutation 2:** `WriteAsync` no longer takes or releases its tab's lock.
  - `A_check_that_the_watcher_asks_for_during_a_write_…` failed with `Assert.Equal() Failure: Expected 1, Actual 2` (line 297).
  - The other 9 passed.

## Findings

**No findings.** ANALYSIS-131 to 150 are unused.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-111 | `WriteQueueTests.cs:143-176`, `:368-404` | The duplicate line is removed, and the tab-level test is the one kept. Its wait is bounded at 30 s. The hook is released in `finally`, and the comment matches the assertions. Mutation 1 fails the kept test within the bound and leaves no process. Mutation 2 still fails the single-tab test. Unmutated, all 10 tests pass in 13 s. | Verified |
| ANALYSIS-112 (code; the browser check is QA 7's) | `diff-view.ts:171-173`, `diff-view.html:178`, `:184`, `:194-195`, `lines.spec.ts:441-474` | The arithmetic and the tooltip review above | Verified in the code. Not rendered by me. |
| Analysis 7 note: stale hash comment | `repository-types.ts:256` | It now says "Null unless the diff is of the working tree or the index". That matches `ChangeEndpoints.cs:224`. | Fixed (note below) |

## Assessment and limitations

**What is right:**
- One test now guards "another tab's check does not wait for a write held by a hook". A regression fails it within 30 s instead of hanging the run.
- The extent of the horizontal scroll uses the same gutter width as the stylesheet, in every view and for any number of digits, and is unchanged for files under 1,000 lines.
- The tooltip shows wherever the number shows.

**Notes, no finding:**
- **Older test overlap.** `A_second_tab_of_the_repository_waits_behind_a_running_write_and_goes_on_after_it` (`:178-206`) checks what `Two_worktrees_…` already checks: a second worktree's write waits behind the first and then goes on.
  - It was already there in Build 8: Analysis 7 counted 10 tests, as now. So it is not new this round.
  - About 28 lines could go, and nothing would be lost. Since this is a recheck, I leave it for you to triage rather than raise it.
- **Side-by-side browser case.** It cannot catch a return of 112 at 5 digits. That would need 6 digits, a file of 100,000 lines. It still catches a formula that leaves out N entirely.
- **Tooltip test.** No browser test covers 112's tooltip item. Under the project rules this does not call for a test.
- **Test name.** The kept test's name says the change "reaches its tab". The test asserts that the check ran while the hook was held, which is the behaviour of 091. The comment is accurate; only the name says more.
- **Hash comment.** The interface comment no longer mentions that the hash is also null for diffs that are not text (`PatchBuilder.cs:31-34`). The server comment (`ChangeEndpoints.cs:28`) states both conditions. This has no effect, because every reader already checks `diff.hash` before using it.

**Checks:** all on Windows, in a disposable copy at `%TEMP%\…\scratchpad\a8copy`.
- **The copy:** made from `git ls-files -co --exclude-standard` plus `ui/dist`, with timestamps kept. It had no `.git`; `git rev-parse` there reported "not a git repository". `diff -rq` against the worktree's `src`, `tests` and `ui/src` found no differences.
- **SDK:** `artifacts/sdk-10.0.115` through `DOTNET_ROOT`, for the process only.
- `dotnet restore --locked-mode` passed.
- `dotnet build tests/ZeusApps.Git.Tests -c Release` passed with 0 warnings, both unmutated and under each mutation.
- The `WriteQueueTests` filter passed 10 of 10 unmutated; under each mutation the results are as described above.

**Not run:**
- The full .NET, interface and browser suites, and format verification. The developer and QA 7 cover them.
- Any browser render of 112. QA 7 is checking it now.
- macOS.

**My writes:**
- The copy `a8copy`, the results folder `a8results` and one backup file, all in the scratchpad. All are deleted.
- Nothing was written to the worktree.
- Git commands in the worktree were read-only and ran with `GIT_OPTIONAL_LOCKS=0`: `diff`, `ls-files`, `rev-parse`, `stash list`, `config --local --get-regexp`, `status` and the identity script.
- MSBuild worker processes from before my first build were reused by it. I did not stop them, because they were not mine. My last build ran with `-nodeReuse:false`.

```
status: done
role / client / model: code-analyzer / Claude Code (version not exposed to the subagent), auto mode / claude-opus-5-5
task / finding IDs: rechecked ANALYSIS-111 -> verified; ANALYSIS-112 (code) -> verified, browser check is QA 7's; Analysis 7's stale hash comment -> fixed; no new findings; ANALYSIS-131 to 150 unused
changed or report paths: none written; full report inline, intended for openspec/changes/stage-and-commit/reports/analysis-008.md
checks: review-identity before and after -> identical; dotnet restore --locked-mode and Release build of the test project in a disposable copy without .git -> passed, 0 warnings; WriteQueueTests filter unmutated -> 10 passed; mutation 1 (check waits for and holds the queue) -> kept tab test fails in 32 s with TimeoutException at :389, other 9 pass, no sh/git/testhost left; mutation 2 (write skips its tab lock) -> single-tab test fails (Expected 1, Actual 2), other 9 pass; full suites, format, browser -> not run (QA 7 and the developer cover them; no builds in the worktree)
target identity: before head=9cf8f75 baseline=a57cb19 files=20 diff=d65261e156d3 untracked=2/7026a76a4b39; after the same; HEAD 9cf8f75, no stash, no local user.* entry, git status unchanged (71 entries)
limitations / decisions needed: report write not attempted (client instructions forbid report files); the PM saves the inline text. 112 checked by arithmetic, not rendered. Optional for the PM: the older overlapping test A_second_tab_… (about 28 lines; see Notes). macOS not covered.
next: PM merges this with QA 7's browser result for 112, then the completion assessment
```
