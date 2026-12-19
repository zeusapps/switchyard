# Analysis report: stage-and-commit / Analysis 7 (fix recheck of Build 8)

> Saved by the PM on 2026-12-18. The code analyzer (Claude Code subagent, auto mode, `claude-opus-5-5`) returned this report inline because its client's instructions forbid writing report files; it attempted no write. The text below is its report; only this note was added.

**Summary:** ANALYSIS-091, 092, 093, 096 and the hash note are fixed as assigned. The 094 exception note is correct, and so is the QA-081 line. This round introduced two small new problems, ANALYSIS-111 and 112, both suggestions.
- **ANALYSIS-111:** the two tests that guard 091 check one behaviour twice. If 091 regresses, both hang the test run instead of failing. I confirmed this by mutation.
- **ANALYSIS-112:** 095 widened the number columns, but the fixed gutter widths in the horizontal scroll width were not updated. I also found one lost tooltip.

## Review target

- **Reviewer / role:** code analyzer subagent / code-analyzer
- **Client / version / mode / model:** Claude Code (the subagent cannot see the version), auto mode, `claude-opus-5-5`
- **Date:** 2026-12-18 (UTC)
- **Change root / assignment:** `openspec/changes/stage-and-commit`, Analysis 7 (fix recheck of Build 8)
- **Task and requirement references:**
  - Tasks 1.1, 1.2, 2.2 and 3.2.
  - Design decisions 1 and 4 and the hook risk, as updated today.
  - Ledger section "Build 8".
  - [Analysis 6](analysis-006.md).
- **Scope and neighbouring paths:**
  - Build 8 code: `WriteQueue.cs`, `OpenRepository.cs`, `WriteQueueTests.cs`, `FileDiffReader.cs`, `RepositoryWriter.cs`, `VersionFiles.cs`, `ChangeEndpoints.cs`, `docs/architecture.md`.
  - Interface: `diff-view.html`, `diff-view.scss`, `diff-view.ts`, and `ui/e2e/stage-and-commit-lines.spec.ts` and `-screenshots.spec.ts`.
  - Neighbours: `RepositoryTab.cs` (check chain, `CheckCoreAsync`), `WriteEndpoints.cs`, `RepositoryOpener.cs` (`RepositoryPath`), `line-choice.ts`, `repository-types.ts`, and the staging spec.
- **Baseline commit:** `a57cb19`
- **Identity before:** `head=9cf8f75 baseline=a57cb19 files=19 diff=a7b508ad6334 untracked=2/7026a76a4b39`
  - Tracked diff SHA-256 `a7b508ad63347711558e72212f916acf2705e4b6f7d5426b0263d942201d19de`
  - `WriteQueue.cs` `ad9d0ddb…`, `focus-free.ts` `7347b966…`
  - This matched the expected line.
- **Identity after:** identical summary line.
  - HEAD is `9cf8f75`, there is no stash, and the repository settings have no local `user.*` entry.
- **Prior reports / rechecked findings:** [Analysis 6](analysis-006.md): ANALYSIS-091, 092, 093, 094 (the exception note), 096, the hash note, and the QA-081 line.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Lock order (091) | Mapped every semaphore: shared `WriteQueue`, `tabLock`, `refreshing`, `loading` | See "Lock map" below | No cycle; matches decision 1 |
| What the 091 tests prove | Read the tests. Ran mutations in a disposable copy (no `.git`, outside any repository) | See "Mutations" below | ANALYSIS-111 |
| Strong registry and test independence (092) | Read `WriteQueue.cs`. Searched `src`, `tests`, `docs` and the change for `AliveCount`, `WeakReference`, `GC.Collect`, "weak" | See "Registry" below | Verified |
| Docs (093, 094) | Read each sentence of the step 6 section (`docs/architecture.md:254-321`) against the code | See Re-verification | Verified. Two notes below, no finding |
| Shared containment helper (096) | Compared the old conditions with `FileDiffReader.IsInsideWithoutLinkAbove` | See Re-verification | Behaviour kept |
| Hash only for working tree and index diffs | `ChangeEndpoints.cs:224`. Searched the interface for every use of `diff.hash` | See Re-verification | Verified. One stale type comment (note) |
| ANALYSIS-095 code | Read the template, the styles, `numberDigits` and the new browser tests. Searched for other gutter-width assumptions | See ANALYSIS-112 | Click and number overlap fixed. New: ANALYSIS-112 |
| Tests in the copy | Build and filtered tests; see Assessment | Release build: 0 warnings. 99 passed. Mutations as listed | Done |

**Lock map (091).**
- **Write:** queue, then the tab's lock (`OpenRepository.cs:131`, `CancellationToken.None`), then `write()`, then `AfterWrite`. `AfterWrite` is `CheckCoreAsync`, which may take `refreshing` through `RefreshAsync`.
- **Watcher check:** the tab's lock only (`OpenRepository.cs:160`), then `CheckCoreAsync`, then `refreshing`.
- **First read:** `loading`, then `refreshing`.
- No path holds `refreshing` or `loading` while it waits for the tab's lock or the queue. A check never waits for the queue. `AfterWrite` calls `CheckCoreAsync` directly, so it takes neither lock again. There is no cycle.
- One tab's `CheckCoreAsync` runs are still serialised by its own lock, so `baseline` and `RefreshError` are never written by two runs at once.
- A write holds the queue while it waits for its own tab's running check. That check is short and does not need the queue.

**Mutations (091 tests).**
- **Mutation 1:** the watcher check waits for the queue again, as in Build 7. Both "Two_worktrees_…" and "A_change_in_another_worktree_…" hung and were killed only by `--blame-hang-timeout`.
- **Mutation 2:** a write no longer takes its tab's lock. "A_check_that_the_watcher_asks_for_during_a_write_waits_for_it…" failed with `Assert.Equal`, and the other 9 passed.

**Registry (092).**
- `ConcurrentDictionary<string, WriteQueue>(RepositoryPath.Comparer)` with `GetOrAdd`.
- A factory that loses a race is never handed out.
- The searches found no leftovers.
- No test counts process-wide state. Every assertion is on its own temporary repositories.

## Findings

### ANALYSIS-111: The two tests for ANALYSIS-091 check the same behaviour, and a regression hangs the run instead of failing it

- **Severity:** suggestion
- **Related:** task 1.1, decision 1; project facts, Tests ("One test per behavior"; "A timeout that only stops a hung test is fine")
- **Locations:**
  - `tests/ZeusApps.Git.Tests/WriteQueueTests.cs:163`: `(await b.WaitForWritesAsync()).Dispose();` in `Two_worktrees_of_one_repository_share_one_queue_and_an_unrelated_repository_is_not_held`
  - `:371-395`: `A_change_in_another_worktree_reaches_its_tab_while_a_hook_holds_the_commit_of_the_first`, with `:387` `SettleAsync(idB)` and `:389-391`
- **Observation:**
  - Both tests guard "another tab's check does not wait for a write held by a hook". The first does it at the `OpenRepository` level and the second through the tab.
  - Both wait without a limit. Under mutation 1, neither failed: both hung until the blame collector killed the test host after 60 to 90 s. Without that option, which neither the project nor CI sets, `dotnet test` hangs, and the waiting hook `sh` keeps running.
  - The second test's comment says the check "ran and saw the new file". It only asserts `ChecksRun > checksBefore`, which counts a check that has started, not a change that reached the tab.
- **Proposed improvement and benefit:**
  - Keep one of the two tests. The tab-level test is the behaviour the user sees, so it is the better one to keep. Drop the line at `:163`, or the whole tab test.
  - Bound the wait that stands for the check. For example, `await fixture.Tab(idB).WhenIdleAsync().WaitAsync(TimeSpan.FromSeconds(30))`; that limit only stops a hung test. A regression then fails quickly and the `finally`/`Dispose` releases the hook.
  - Either assert that B's notice contains the `status` part, or reword the comment to say what is checked.
  - In all, about 3 lines change and 1 line is removed.
- **Behavior-preservation risks:** none. This changes tests only. Mutation 2 must still fail the single-tab test.
- **Evidence type:** measured result (mutations in a disposable copy)
- **Verification / measurement plan:** run the same two mutations. Each should fail within the bound and leave no `sh` or `git` process.
- **Relationship:** new with Build 8's tests for ANALYSIS-091

### ANALYSIS-112: The wider number columns of ANALYSIS-095 are missing from the fixed gutter widths in the horizontal scroll width, and the tooltip is lost in the unchanged view

- **Severity:** suggestion
- **Related:** task 2.2; ANALYSIS-095
- **Locations:**
  - `ui/src/app/layout/diff-view/diff-view.ts:171`: `widest + viewportWidth / 2 + 88` and `widest + (this.unchanged() ? 70 : 136)`. These constants assume 48 px number columns.
  - `diff-view.scss:188`: `--number-width: max(48px, calc(var(--number-digits, 3) * 1ch + 26px))`. Also `:215`, `:253`, `:310`.
  - `diff-view.html:193` and `diff-view.scss` `.unchanged-view .unified-line .old-number { display: none }`.
- **Observation:**
  1. **Scroll width.** The number columns now grow with the digits of the largest line number. The width that sets how far the code can scroll still adds the old fixed gutter.
     - In the unified layout, the right edge of the code you can see at full scroll works out to `widest + 114 − 2W`, where W is the width of one number column. This includes the 18 px right padding of the code. So any W above 57 px cuts off text.
     - At 12 px, a digit is about 7.0 px wide in Cascadia Code and about 6.6 px in Consolas. The cut is:

       | Largest line number | Number column W | End of the widest line that cannot be scrolled into view |
       | --- | --- | --- |
       | 5 digits (10,000 and up) | about 59 to 61 px | about 4 to 8 px, roughly one character |
       | 6 digits (100,000 and up) | about 66 to 68 px | about 22 to 26 px, three to four characters |

     - Side by side, text is cut only from about 67 px, so only 6-digit files lose at most about 2 px. The unchanged view is not affected.
     - These are the long, generated files that ANALYSIS-095 was about. The new browser test uses 10,000 lines but short lines, so it does not reach this.
  2. **Tooltip.** The tooltip moved from the mark to the gutter span, which is right because the mark no longer takes the pointer. In the unified template it is on `.old-number`, which the unchanged view (All files) hides. There the mark has its accessible name but no tooltip. Line 306 of the notes promises a tooltip.
- **Proposed improvement and benefit:**
  1. Derive the gutter in `horizontalExtent` from `numberDigits()` and the measured `charWidth`, the same way the CSS does: `max(48, digits * charWidth + 26)`, once per number column. About 3 lines.
  2. Put the `title` on whichever number column is visible: `.new-number` in the unchanged view, or both spans. One binding.
- **Behavior-preservation risks:**
  - Line numbers under 10,000 keep the same extent.
  - The extent must stay in step with the CSS formula. Reading the column width from the drawn grid would also work, but costs a layout read.
- **Evidence type:** source observation and layout arithmetic. Not rendered by me; QA 6 is checking 095 in the browser now.
- **Verification / measurement plan:**
  - Open a file of 10,000 or more lines in the unified layout, in Edge, with one line about 400 characters long and ending in a marker character. Scroll fully right and check that the marker's box is inside `.code-clip`.
  - In All files, hover the mark of a file without a final newline and check for the tooltip.
- **Relationship:** follows ANALYSIS-095, whose stated defects are fixed (see Re-verification)

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-091 | `OpenRepository.cs:41-43`, `:126-162`; `RepositoryTab.cs:85`, `:197` | Lock map and mutations above. A write takes the queue, then its tab's lock; a watcher check takes only its tab's lock; the check after a write takes neither. No cycle. Mutation 2 shows a tab never sees its own write half done. The new tab test shows tab B's check runs while A's hook holds the queue. | Verified. Test follow-up is ANALYSIS-111 |
| ANALYSIS-092 | `WriteQueue.cs` (22 lines); tests | Strong `ConcurrentDictionary` with the path comparer. The weak references, the purge, `AliveCount`, the GC test and the process-wide count test are gone; no leftovers. No test depends on other test classes. | Verified |
| ANALYSIS-093 | `docs/architecture.md:262`, `:268`, `:277`, `:318-319` | Each sentence matches the code. "No lock cycle; the check that follows a write … does not take either lock again" matches. "The writes are `POST` … the two reads are `GET`" matches `WriteEndpoints.cs:31-52`. The bare 400 matches: no `AddProblemDetails` anywhere in `src`. The 400s the endpoints write themselves carry `error`: `WriteEndpoints.cs:43`, `:67`, `:76`, `:89`. Both missing limitations are added, and the hook line now says the other tabs' checks keep running. | Verified (notes below) |
| ANALYSIS-094 (exception note) | `docs/architecture.md:258` against `:214` | Names the rule, records step 6 as an exception until the user decides, and states the dropped queued write. That last part matches: only `queue.WaitAsync` takes the request token, and the tab's lock wait uses `CancellationToken.None`. | Correct; decision stays with the user |
| ANALYSIS-096 | `FileDiffReader.cs:399-409`; `RepositoryWriter.cs:134`; `VersionFiles.cs:374` | See "096" below | Verified, behaviour kept |
| Analysis 6 hash note | `ChangeEndpoints.cs:224`, DTO comment `:28` | See "Hash note" below | Verified (one stale comment) |
| QA-081 line | `docs/architecture.md:320` | Matches QA 5's observation: the stale commit state for about 500 to 625 ms fills the message of the commit before the one just made. | Accurate |
| ANALYSIS-095 (code; browser is QA 6's) | `diff-view.html:177-193`; `diff-view.scss:188`, `:465-485`; `diff-view.ts:91-99`; `lines.spec.ts` | See "095" below | Stated defects fixed. Follow-on is ANALYSIS-112 |

**096.**
- The old writer test compared with ordinal `!=` after `Normalize`. The old version-file test compared with `Comparer.Equals` without `Normalize`.
- The helper compares with `Comparer.Equals` on both `Normalize`d paths.
- `parent` is built from `GetFullPath(Combine(top, path))`, so it keeps `top`'s spelling. `TopFolder` is already normalised in `RepositoryOpener.cs:81`. So the result is the same for every input either caller can pass.
- `StagingFilesTests` (link and junction discard) and the version-file tests passed in the copy.

**Hash note.**
- `hash` is null unless the target is `Unstaged` or `Staged`.
- In the interface, `hash` is read only by `line-choice.ts:56` and `:58`, after `:30` has already returned null for any other target. It is also read by `diff-view.ts:321` and `:836`. For a commit diff, `""` stays `""`, so no choice is cleared by mistake.
- `PatchGuard.Hash` is still used by the server's re-read (`RepositoryWriter.cs:232`) and by tests.
- Nothing expects the hash for commit, stash or compare diffs.

**095.**
- `pointer-events: none` is on the mark, so a click there reaches the gutter. The browser test clicks the mark and gets "1 line chosen".
- The number columns grow with `numberDigits`. `1ch` resolves in the line's own 12 px monospace font, so the 26 px reserve keeps the digits at x ≥ 19 px, clear of the mark at x 3–16. The new test checks that the boxes do not intersect at 5 digits, in both layouts.
- The accessible name stays on the mark.
- Making `.side-line` relative affects no other positioned child.

## Assessment and limitations

**What is right:** Build 8 does what was triaged.
- The lock order is acyclic.
- A tab never sees its own write half done, and a regression of that fails a test.
- The registry is simple, and its tests are independent of other test classes.
- The step 6 notes match the code sentence by sentence.
- The containment rule has one home.
- The hash is limited to working tree and index diffs.

**Recommendations:** ANALYSIS-111 and 112 are small suggestions; neither needs to block completion.
- 111 is about 4 lines of test.
- 112 is about 3 lines plus one binding. QA 6 can confirm its first item on a long file while it checks 095.

**Notes, no finding:**
- `ui/src/app/core/repository-types.ts:256` still says "Null unless the kind is text"; it should also name the working tree and index. The server DTO comment (`ChangeEndpoints.cs:28`) was updated.
- The list of self-written 400s at `docs/architecture.md:277` leaves out two cases: a discard path that is neither tracked nor untracked (`RepositoryWriter.cs:127`), and a path below a link (`:136`). Both are 400s with `error`, so the sentence's claim holds.
- `docs/architecture.md:264` and decision 1 say "always publishes". `CheckCoreAsync` does not publish when the tab has no baseline yet or when the check itself fails; in the second case it reports a refresh error instead. That was already true before this round, and the user does not hit either case in normal use.

**Checks:** all on Windows, in a disposable copy made with `git ls-files -co --exclude-standard` plus `ui/dist`. The copy had no `.git` (checked), and `git rev-parse` there reported "not a git repository".
- SDK from `artifacts/sdk-10.0.115` through `DOTNET_ROOT`, for the process only.
- `dotnet restore --locked-mode` passed.
- `dotnet build tests/ZeusApps.Git.Tests -c Release` passed with 0 warnings.
- Filtered tests passed, 99 of 99: WriteQueue, StagingFiles, StagingLines, VersionFile*, ChangeEndpoint*.
- Mutation 1 hung both 091 tests; mutation 2 failed the single-tab test.

**Not run:**
- The full .NET, interface and browser suites. QA 6 and the developer cover them.
- Format verification.
- Any browser render of ANALYSIS-112.
- macOS.

**My writes:**
- The scratchpad folders `a7copy` and `a7results` (with hang dumps), and one backup file. All were deleted.
- Nothing was written to the worktree.
- Git commands in the worktree were read-only and ran with `GIT_OPTIONAL_LOCKS=0`: `diff`, `ls-files`, `log`, `stash list`, `config --get-regexp`, and the identity script.
- The hung test processes (testhost, git, sh) were stopped by the blame collector. I checked that none remain.

```
status: done
role / client / model: code-analyzer / Claude Code (version not exposed to the subagent), auto mode / claude-opus-5-5
task / finding IDs: rechecked ANALYSIS-091, 092, 093, 096, the 094 exception note, the hash note and the QA-081 line: verified; ANALYSIS-095 code: stated defects fixed (browser check is QA 6's); new ANALYSIS-111, ANALYSIS-112 (suggestions); ANALYSIS-113 to 130 unused
changed or report paths: none written; full report inline, intended for openspec/changes/stage-and-commit/reports/analysis-007.md
checks: review-identity before and after -> identical; dotnet restore --locked-mode and Release build of the test project in a disposable copy without .git -> passed, 0 warnings; filtered .NET tests (WriteQueue, StagingFiles, StagingLines, VersionFile*, ChangeEndpoint*) -> 99 passed; mutation "check waits for the queue" -> both 091 tests hang until the blame timeout (ANALYSIS-111); mutation "write skips its tab lock" -> single-tab test fails; full suites, format, browser -> not run (QA 6 and developer cover them; no builds in the worktree)
target identity: before head=9cf8f75 baseline=a57cb19 files=19 diff=a7b508ad6334 untracked=2/7026a76a4b39; after the same; HEAD 9cf8f75, no stash, no local user.* entry
limitations / decisions needed: report write not attempted (client instructions forbid report files); the PM saves the inline text. ANALYSIS-112 is layout arithmetic, not rendered. ANALYSIS-094 stays with the user. macOS not covered.
next: PM triage of ANALYSIS-111 and 112 with QA 6's report (QA 6 can measure 112 item 1 on a 10,000-line file with a long last line); then the completion assessment
```
