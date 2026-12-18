# Analysis report: stage-and-commit / Analysis 6 (completion)

> Saved by the PM on 2026-12-18. The code analyzer (Claude Code subagent, auto mode, `claude-opus-5-5`) returned this report inline because its client's instructions forbid writing report files; it attempted no write. The text below is its report; only this note and the summary line were added.

**Summary by the analyzer:** six new suggestions (ANALYSIS-091 to 096) and nothing critical. ANALYSIS-071 and 072 are fixed, the path is now kept with the hash, and the code of QA-061 and 062 is right.

## Review target

- **Reviewer / role:** code analyzer subagent / code-analyzer
- **Client / version / mode / model:** Claude Code (the subagent cannot see the version), auto mode, `claude-opus-5-5`
- **Date:** 2026-12-18 (UTC)
- **Change root / assignment:** `openspec/changes/stage-and-commit`, Analysis 6 (completion review)
- **Task and requirement references:**
  - Tasks 1.1–1.4, 2.1–2.4 and 3.2.
  - Design decisions 1–6 (decision 1 as updated today).
  - Spec deltas `staging`, `committing` and `changed-files`.
- **Scope and neighbouring paths:**
  - Build 7: `src/ZeusApps.Git.Core/Repositories/WriteQueue.cs`, `OpenRepository.cs` and `tests/ZeusApps.Git.Tests/WriteQueueTests.cs`.
  - Build 6: `ui/src/app/shared/focus-free.ts`, `commit-box.ts`, `diff-view.ts`, `diff-view.html`, `diff-view.scss`, `file-list.ts`, `app-store-writes.spec.ts` and the three browser specs.
  - Docs: `docs/architecture.md` and `docs/development.md`.
  - The whole change `11cc17d..` working tree.
  - Neighbours: `RepositoryOpener.cs`, `RepositoryTab.cs`, `RepositoryManager.cs`, `ChangeSources.cs`, `RepositoryWriter.cs`, `PatchBuilder.cs`, `WriteEndpoints.cs`, `ChangeEndpoints.cs`, `GitClient.cs`, `VersionFiles.cs`, `with-writes.ts`.
- **Baseline commit:** `a57cb19`. The step starts at `11cc17d`.
- **Identity before:** `head=9cf8f75 baseline=a57cb19 files=15 diff=ca69d2bafc42 untracked=2/e41bd090a820`
  - Tracked diff SHA-256 `ca69d2bafc42f8c569c8872435f65e746276dec31eb7141552165b872e121d0f`.
  - Untracked `WriteQueue.cs` `a8d1db9b…` and `focus-free.ts` `7347b966…`.
- **Identity after:** identical.
  - No local `[user]` section in the repository settings.
  - No stash; HEAD `9cf8f75`.
- **Prior reports / rechecked findings:** [Analysis 5](analysis-005.md). Rechecked ANALYSIS-071, ANALYSIS-072, the Analysis 5 note on keeping the path with the hash, and QA-061 and 062 (source only).

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Registry thread safety | Read `WriteQueue.For` and `AliveCount` | Every read and write of the registry is under one `Lock`. Lookup, purge and insert are atomic. | Safe |
| Weak references | Traced who holds each queue | `OpenRepository` holds it in a field. A running `WriteAsync` keeps `this` alive. `Release` holds the queue. `MarkReady` on a reopened tab gets the same live queue. | No collection while a tab or a running write needs it. Two live queues for one key are impossible under the lock. |
| Key normalisation | Probe with git 2.51.0.windows.2 in a disposable folder with an isolated configuration. The worktree was added through a junction, and `Identify` was run through the real path, the junction and a lower-case spelling. | `--absolute-git-dir` and `--path-format=absolute --git-common-dir` returned the same resolved real path, in on-disk case, every time. `Key` normalises again, and the comparer ignores case like `RepositoryPath.AreSame`. | Canonical; no finding |
| Deadlocks | Mapped the locks: shared queue, per-tab `refreshing`, `loading`, the manager's `opening` and `gate` | `AfterWrite` runs `CheckCoreAsync` without taking the queue again. No path holds `refreshing` or `loading` while it waits for the queue. `publish` and `TabsChanged` only send to the hub. | No cycle between two tabs' checks and writes. The cost of holding the queue is ANALYSIS-091. |
| What the tests mean | Read the 3 new tests and tried mutations in my head | Test 1 proves the queue is shared and an unrelated repository is not held. Test 2 catches a queue that is looked up on each call instead of kept in a field. Test 3 counts queues across the whole process and does not exercise the purge loop. | ANALYSIS-092 |
| Build 6 | Diff against `a57cb19` | See Re-verification | Verified; ANALYSIS-095 follows on from QA-061 |
| Task 3.2 docs | Checked each sentence against the code; ASP.NET Core docs via Context7 (`/dotnet/aspnetcore.docs`, binding failures) | Three wrong sentences, one rule that conflicts with step 6, two omissions | ANALYSIS-093, ANALYSIS-094 |
| Every write behind the queue and the guard | `grep` for `RunWriteAsync`, file deletes and `RepositoryWriter.` callers | All 5 writes go through `OpenRepository.WriteAsync`. Discard's `ls-files` check runs inside it. Line writes read the diff again and check the hash under the queue. Whole-file writes carry no hash, by decision 3 (Analysis 3). | Matches decision 4 |
| Design and specs against the code | Read decisions 1–6 and the three deltas against the code | Matches, apart from the documentation items below | No new drift |
| Dead code and duplication across builds | Script: exports of the changed interface files used in no other file; read of `RepositoryWriter` | Only types are unused elsewhere; no dead logic. The containment rule is copied in two places. | ANALYSIS-096 |
| Cost when nothing is written | Measured `PatchGuard.Hash` (standalone copy, .NET 10, Release, 20 repeats); read the template helpers per row | 10,000 lines (0.8 MB): 3.1 ms per hash. 100,000 lines (8 MB): 26 ms. The hash is computed for every text diff, including commit diffs where it is never used. The helpers per row cost O(1) and only visible rows are drawn. `hunksOf` was 2.84 ms (Analysis 4). | Small, so no finding (see the notes) |
| Cost of the shared queue | Read `ChangeFilter.IsRelevant` and `Debouncer` (300 ms quiet) | A write in one worktree wakes every other tab of the repository. Each of their checks holds the shared queue. | ANALYSIS-091 (cost not measured) |

## Findings

### ANALYSIS-091: Other tabs' checks hold the shared queue, so they freeze during a long hook and delay the writing tab

- **Severity:** suggestion (asks for a decision on decision 1)
- **Related:** task 1.1, decision 1; staging spec "One write at a time"
- **Locations:**
  - `src/ZeusApps.Git.Server/Repositories/RepositoryTab.cs:197`: `using var queue = await repository.WaitForWritesAsync(...)` held for the whole `CheckCoreAsync`. That includes `RefreshAsync` (a log read) when references moved, and `publish`.
  - `src/ZeusApps.Git.Server/Repositories/ChangeSources.cs:54-64`: `<common>/worktrees/<x>/index` counts as relevant to every tab, because the common folder is one of their watch roots.
  - `WriteQueueTests.cs:153-162`: the test asserts this wait (`checkWaits`).
- **Observation:**
  - Since Build 7, the watcher check of tab B takes the queue that tab A's writes use.
  - **Freeze (shown by the code and test 1).** While A's commit runs a hook, which has no time limit, B's check chain waits. B's lists stop showing outside changes, such as an agent working in B's worktree, until the hook ends. Before Build 7, B kept updating.
  - **Delay (not measured).** Every write in A changes A's index under the common folder. About 300 ms later, every other tab of the repository runs a check, one after another, each holding the queue. With N tabs, A's next write can wait for N−1 checks (status, references, stashes, worktrees). After a commit, it can also wait for a log read in each of them.
  - For B, holding the queue protects little:
    - Worktrees have separate indexes and working folders.
    - A reference update is atomic.
    - B announces A's write as an outside change anyway.
- **Proposed improvement and benefit:**
  - Bring back a per-tab lock for "never see a write half done", next to the shared queue:
    - Writes take the shared queue, then their own tab's lock.
    - `WaitForWritesAsync` (the watcher check) takes only its own tab's lock.
  - About 8 lines in `OpenRepository`.
  - One write at a time per repository stays.
  - B keeps refreshing during A's hook, and A's writes no longer wait for other tabs' checks.
  - No lock cycle: a check never waits for the queue, and a write always takes the queue before its own lock.
- **Behavior-preservation risks:**
  - Decision 1's sentence "a refresh started by the watcher of any tab … waits for a running write" becomes "…of the writing tab". The `checkWaits` assertion of test 1 must then say the opposite.
  - In later steps a multi-reference write, such as a rebase or fetch in A, could be seen half done by B. B's next check catches up.
- **Evidence type:** source observation (the freeze is what test 1 asserts) and a performance hypothesis (the delay)
- **Verification / measurement plan:**
  - Using the `Worktrees` fixture: while the hook holds A's commit, edit a file in `Linked` and call B's tab check. Expect it to finish before the hook is released.
  - For the delay: in a disposable data folder, open a repository and 3 linked worktrees, stage in one tab at 0.5 s intervals, and compare the request time with that of a single tab.
- **Relationship:** new with Build 7. It does not re-raise Analysis 1's finding that the queue has no deadlock.

### ANALYSIS-092: The weak registry is machinery for a growth the single user does not have, and its test depends on other test classes

- **Severity:** suggestion (simplification)
- **Related:** task 1.1; project facts on the scope of robustness and the test rules
- **Locations:**
  - `WriteQueue.cs:10-46` (`WeakReference`, the purge loop at `:25-28`, `AliveCount`)
  - `OpenRepository.cs:41` (the comment that explains the field)
  - `WriteQueueTests.cs:181-218` (the `GC.Collect` dance in test 2)
  - `WriteQueueTests.cs:220-238` (test 3)
- **Observation:**
  - A strong `Dictionary<string, SemaphoreSlim>` keyed by `Location.Key` would grow by about 100 bytes for each distinct repository opened during one run of the app. The single user opens tens.
  - **Test 3 counts across the process.** It asserts `WriteQueue.AliveCount < 25` over the whole static registry. xUnit 2.9.3 runs test classes in parallel, 24 threads on this machine, and every running test that holds an `OpenRepository` adds a live queue. So the threshold can be crossed by unrelated tests: a hypothesis of a flaky test.
  - **The purge is not checked.** `AliveCount` filters dead entries itself, so test 3 would pass with the purge loop deleted.
- **Proposed improvement and benefit:**
  - **Preferred:** a strong registry: `ConcurrentDictionary<string, WriteQueue>` with `GetOrAdd`.
    - Delete the weak references, the purge, `AliveCount`, the field comment, test 3 and the GC part of test 2.
    - Test 1 keeps the behavior that matters.
    - About 20 lines of code and 25 lines of test removed.
  - **If the weak registry stays:** make test 3 independent of other tests. Keep a `WeakReference` to one queue made in a `NoInlining` method, collect, and assert it is dead. Then drop `AliveCount`.
- **Behavior-preservation risks:**
  - None user-visible.
  - The architecture sentence "the registry holds it only weakly, so a queue with no open tab is collected" changes.
- **Evidence type:** source observation; the flakiness is a hypothesis
- **Verification / measurement plan:** run the .NET suite 10 times. Test 1 must still pass.
- **Relationship:** new with Build 7

### ANALYSIS-093: The step 6 section of the architecture notes has three wrong sentences and lacks two limitations

- **Severity:** suggestion (contradictory documentation)
- **Related:** task 3.2
- **Locations:** `docs/architecture.md:260`, `:262`, `:266`, `:275`, `:310-316`
- **Observation:**
  1. **`:260`** says "a check never takes the queue, so there is no deadlock". The code (`RepositoryTab.cs:197`) and `:262` ("The watcher's own check takes the same queue") say it does. The true reason there is no deadlock: the check after a write runs inside the write and does not take the queue again.
  2. **`:266`** says "All are `POST` with a JSON body". The table has two `GET` rows (`commit/state` and `commit/pushed`).
  3. **`:275`** says "A 400 comes with an `error` text for a body that cannot be read".
     - Malformed JSON never reaches `WriteEndpoints`.
     - ASP.NET Core minimal APIs (`ThrowOnBadRequest` is false outside Development) write a bare 400 with no body (aspnetcore.docs, "Binding failures").
     - Only the 400s that `WriteEndpoints` writes itself carry `error`. The interface never sends such a body.
  4. **Omissions in "Known limitations of writing":**
     - Whole-file discard has no hash (decision 3). It also removes changes another program made after the user looked.
     - A hook that waits holds the writes, and since Build 7 the checks, of every tab of the repository. Design Risks says this; the architecture notes do not. The second half goes away if ANALYSIS-091 is taken.
- **Proposed improvement and benefit:**
  1. Write "the check that follows a write runs inside it and does not take the queue again, so there is no deadlock".
  2. Write "The writes are `POST` with a JSON body; the two reads are `GET`".
  3. Write "A 400 for a body the framework cannot read has no text; the others carry `error`".
  4. Add the two one-line limitations.
  - Four sentences in all.
- **Behavior-preservation risks:** none (documentation only)
- **Evidence type:** source observation and primary documentation
- **Verification / measurement plan:** read the corrected sentences against `RepositoryTab.cs:187-204` and `WriteEndpoints.cs:41-108`
- **Relationship:** new (task 3.2 output)

### ANALYSIS-094: The rule for later steps says writes return at once and report over the live connection; step 6's writes answer in their request

- **Severity:** suggestion (contradictory rules; needs a decision)
- **Related:** task 3.2; decision 2; `docs/architecture.md`, "Rules for later steps"
- **Locations:**
  - `docs/architecture.md:214`
  - The step 6 section at `:260` and `:264-275`
  - `WriteEndpoints.cs:22-27`
- **Observation:**
  - **The rule** (unchanged since `438f84e`) says writes "are started by a request that returns at once… and report progress and results over the live connection. Cancelling a write is an explicit action."
  - **Step 6's writes:**
    - They are awaited requests that answer 204, 200 or 409 with git's message, and a commit request stays open for as long as a hook runs.
    - A write still waiting in the queue is dropped when its request ends, for example on a page reload. That is a cancellation that is not an explicit action.
  - Build 7 met the "common folder" half of the same sentence because the rule is a standing decision. The other half is now contradicted by the section just below it.
- **Proposed improvement and benefit:** a PM or user decision. Either:
  - (a) Amend the rule. For example: "Writes that finish quickly answer in their request; network commands and other long work start in a request that returns at once and report over the live connection."
  - (b) Record step 6 as a deliberate exception until step 8, so the next step does not follow either text by accident.
  - Either is one or two sentences.
- **Behavior-preservation risks:** none for step 6. Option (a) changes what step 8 must do.
- **Evidence type:** source observation
- **Verification / measurement plan:** re-read `:214` against `WriteEndpoints.cs`
- **Relationship:** new

### ANALYSIS-095: The no-newline mark takes gutter clicks on the very line the final-newline rule asks the user to choose, and covers long line numbers

- **Severity:** suggestion
- **Related:** task 2.2; QA-061 and QA-062; staging spec (the final-newline refusal)
- **Locations:**
  - `ui/src/app/layout/diff-view/diff-view.scss:463-482`: `position: absolute; z-index: 1; left: 3px; width: 11px` plus a 1 px border, with no `pointer-events: none`.
  - `diff-view.html:177`, `:184`, `:191`.
  - The gutter: `.number { padding: 0 7px 0 2px; text-align: right }` in a 48 px column (`:213`, `:267`).
- **Observation:**
  - **Clicks.** The mark lies over x 3–16 px of the gutter span, which carries `gutter()` (the old-number span in unified, the number span side by side). A click there lands on the mark, and nothing is chosen. The marked line is the last change of the file, which the refusal "the change at the end of the file has to be chosen too" sends the user to choose.
  - **Line numbers.** Digits end at x 41 px. At 12 px:

    | Line number | Cascadia Code (about 7.0 px per digit) | Consolas (about 6.6 px per digit) |
    | --- | --- | --- |
    | 4 digits | starts near 13 px: about 3 px under the mark | starts near 14.6 px: about 1.4 px under the mark |
    | 5 digits | starts near 6 px: one to two digits covered | starts near 8 px: one to two digits covered |

  - That line's number is the file's line count, so any file of 1,000 lines or more without a final newline is affected. Agents often write such files.
  - The new browser test uses 2-line files and checks only that the mark ends before the code.
- **Proposed improvement and benefit:** two small CSS changes; the developer chooses where the mark goes.
  - `pointer-events: none` on `.no-newline`, so the gutter takes the click. The accessible name stays; the `title` can move to the line's gutter span.
  - Keep the mark clear of the digits, for example inside the 22 px marker column, or with the number's left padding widened only on that line.
- **Behavior-preservation risks:**
  - The "marks a missing final newline in the gutter" tests check `title` on the mark. Adjust them if it moves.
  - The mark must stay out of the code (QA-061).
- **Evidence type:** source observation and layout arithmetic; not rendered by me
- **Verification / measurement plan:** a browser check on a 10,000-line file without a final newline, in both layouts:
  - A click at gutter x 5–15 px chooses the line.
  - The box of the mark does not intersect the box of the number text.
- **Relationship:** follows QA-061 and QA-062, whose stated defects (the label covering code, and the label never visible side by side) are fixed

### ANALYSIS-096: The rule "inside the repository with no link in the folders above" is written twice

- **Severity:** suggestion (a copy of one rule)
- **Related:** task 1.2, decision 3 (discard safety)
- **Locations:**
  - `src/ZeusApps.Git.Core/Repositories/RepositoryWriter.cs:133-137`, added in step 6. It compares with ordinal `!=` after `Normalize`.
  - `VersionFiles.cs:372-375`, from step 5a. It compares with `RepositoryPath.Comparer`.
- **Observation:**
  - Both build `full` and `parent` and test `IsContainedPath(top, full) && (parent == top || !ContainsLink(top, parent))`.
  - They spell the parent comparison differently. Both are correct today, because `parent` derives from `TopFolder`'s own spelling.
  - It is the deletion-safety rule, so the two copies drifting apart would matter.
- **Proposed improvement and benefit:**
  - One helper, for example `FileDiffReader.IsInsideWithoutLinkAbove(top, full)`, used in both places.
  - About 4 lines net.
- **Behavior-preservation risks:** none. The link-discard and version-file tests cover both callers.
- **Evidence type:** source observation
- **Verification / measurement plan:** `StagingFilesTests` (link and junction discard) and the step 5a version-file tests pass
- **Relationship:** new across the step

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-071 | `shared/focus-free.ts`; `commit-box.ts:24`, `:109-113`; `diff-view.ts:862-873` | All three focus returns use `focusIsFree`: the focus is on the body, nowhere, or inside the component's own element. The refused-line branch returns the focus only through the guard. The commit box takes its host's `ElementRef`. The buttons that had the focus are inside each host, so the existing focus tests still hold. | Verified (source; the browser suites belong to QA 5) |
| ANALYSIS-072 item 1 | `diff-view.ts:867-878` | The doc comment is back on `returnToDiff`, and the guard has its own. | Verified |
| ANALYSIS-072 item 2 | `file-list.ts:61` | The comment now names the tab. | Verified |
| ANALYSIS-072 item 3 | `app-store-writes.spec.ts` | The duplicate test was deleted; `:43` keeps the behavior. | Verified |
| ANALYSIS-072 item 4 | `file-list.ts:138`; `commit-box.ts:6-9` | `entryKey(row)` is used. The merge line is gone, and the general line gives the same sentence the unit test expects. | Verified |
| Analysis 5 note: keep the path with the hash | `diff-view.ts:285-326`, `:822-831` | `choiceRead` is set beside `choiceHash` in both branches of the effect, and `act()` sends `read.path` and `read.oldPath`. **Residual:** the tab id, the `fileKey` passed to `write()`, and the discard title (`diff.path`) still come from the newest state, in the same-frame race that Analysis 5 named. At most a one-line known limitation; no new finding. | Verified for the path |
| QA-061, QA-062 (source only) | `diff-view.html:177`, `:184`, `:191`; `diff-view.scss:463-482`; `lines.spec.ts` | The mark is absolutely positioned outside the grid in both layouts. The new test checks a 400-character line in both layouts. The code is no longer covered. | Fixed as reported. Visual check is QA 5's. Follow-on is ANALYSIS-095. |

## Assessment and limitations

**What is right:**
- Build 7 is thread-safe, cannot collect a queue in use, and gives one queue per repository. Git's common-folder path is canonical, by probe.
- Every write path goes through the queue, and line writes go through the hash guard.
- The design and the three spec deltas match the final code.

**Recommendations:**
- **ANALYSIS-091 and 094** need a PM decision. 091 is the one the user would notice when working in several worktrees with slow hooks.
- **ANALYSIS-093** is four sentences in task 3.2's own output and fits the last fix round.
- **ANALYSIS-092, 095 and 096** are small and need not block completion. 095 can be checked by QA 5 on a long file.

**Notes, no finding:**
- `PatchGuard.Hash` runs for every text diff, including commit diffs, where it is never used: 26 ms at 100,000 lines and 3 ms at 10,000 lines (measured standalone, not through the endpoint).
  - Limiting it to working tree targets is one condition.
  - Not worth a round on its own.
- `RepositoryWriter.CommitAsync` reads the whole commit state, including `git log -1` for a last message it does not use, while it holds the queue. That is one extra git process per commit.

**Not covered:**
- No builds or suites. QA 5 runs them, and builds in the worktree were forbidden.
- No browser run and no picture check of the mark.
- I did not measure ANALYSIS-091's delay.
- macOS.

**My writes and commands:**
- **Two disposable folders in the session scratchpad, both deleted.**
  - `a6probe`: a disposable repository with an isolated `GIT_CONFIG_GLOBAL` and `GIT_CONFIG_NOSYSTEM`, one worktree and one junction. The junction was removed without following it.
  - `a6hash`: the standalone hash timing.
- **The worktree.** Nothing written; no copy made. I ran only read-only git commands there: `diff`, `log`, `show`, `rev-parse`, `stash list`, `config --get-regexp` and `status --porcelain`.
  - The single `status` ran without `GIT_OPTIONAL_LOCKS=0`. It may have refreshed the worktree's index stat cache.
  - The content identity is unchanged, and so are the local identity settings.

```
status: done
role / client / model: code-analyzer / Claude Code (version not exposed to the subagent), auto mode / claude-opus-5-5
task / finding IDs: rechecked ANALYSIS-071, ANALYSIS-072 (items 1-4), the path-with-hash note, QA-061 and QA-062 (source): verified; new ANALYSIS-091, 092, 093, 094, 095, 096 (all suggestions); ANALYSIS-097 to 110 unused
changed or report paths: none written; report text inline, intended for openspec/changes/stage-and-commit/reports/analysis-006.md
checks: review-identity before and after -> identical; git common-folder probe (junction, real path, case) in a disposable repository -> canonical path; PatchGuard.Hash timing standalone (.NET 10 Release) -> 3.1 ms at 10k lines, 26 ms at 100k lines; Context7 aspnetcore.docs on binding failures -> bare 400; export-usage script on the changed interface files -> no dead logic; release build, format, .NET, interface and browser suites -> not run (QA 5 runs them; no builds in the worktree)
target identity: before head=9cf8f75 baseline=a57cb19 files=15 diff=ca69d2bafc42 untracked=2/e41bd090a820; after the same; no local [user] section; no stash
limitations / decisions needed: report write not attempted (client instructions forbid report files); the PM saves the inline text. Decide ANALYSIS-091 (per-tab check lock against design decision 1 as written today) and ANALYSIS-094 (amend the rule for later steps or record step 6 as an exception). One git status in the worktree ran without GIT_OPTIONAL_LOCKS=0 (index stat cache only). No browser or picture check of ANALYSIS-095; ANALYSIS-091's delay not measured; macOS not covered.
next: PM triage of 091 to 096 with QA 5's report; ANALYSIS-093's four sentences fit the last fix round; then the completion assessment
```
