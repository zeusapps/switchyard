# Analysis report: stage-and-commit / Analysis 3 (milestone 2 review of task group 2, recheck of ANALYSIS-021 to 023)

> Saved by the PM on 2026-12-18. The code analyzer (Claude Code subagent, auto mode, `claude-opus-5-5`) returned this report inline because its client's instructions forbid writing report files; it attempted no write. The text below is its report; only this note was added.

**Summary by the analyzer:** one critical defect: discarding chosen lines can remove lines the user never chose (ANALYSIS-031). Two warnings and four suggestions (ANALYSIS-032 to 037). ANALYSIS-021 to 023 are verified; checks that broke the code on purpose show the new tests catch the defects.

## Review target

- **Reviewer / role:** code analyzer subagent / code-analyzer
- **Client / version / mode / model (resolved ID):** Claude Code (the subagent cannot see the version) / auto mode / `claude-opus-5-5`
- **Date:** 2026-12-18 (UTC)
- **Change root / assignment:** `openspec/changes/stage-and-commit` / Analysis 3
- **Task and requirement references:**
  - Tasks 2.1 to 2.4.
  - [design](../design.md) decision 6, with decisions 1 and 4 for the guard.
  - [staging](../specs/staging/spec.md), [committing](../specs/committing/spec.md) and [changed-files](../specs/changed-files/spec.md).
  - The ledger's "Build 3" section and "Choices for the user's review" 13 to 16 in [findings](findings.md).
  - [Analysis 2](analysis-002.md), for ANALYSIS-021 to 023.
- **Scope and relevant neighboring paths:**
  - In `ui/src/app/state/`: `with-changes.ts`, `app.store.ts` and `with-overlay.ts`.
  - In `ui/src/app/layout/diff-view/`: `diff-view.ts` and `.html`, `diff-rows.ts` and `line-choice.ts`.
  - In `ui/src/app/layout/`: `file-list/file-list.ts` and `.html`, `details-panel/commit-box.ts` and `.html`, `details-panel/details-panel.ts`, and `overlays/actions.ts` and `overlays.ts`.
  - The browser-test harness: `ui/e2e/app.ts` and `ui/e2e/writing.ts`.
  - For the rechecks and context: `src/ZeusApps.Git.Core/Repositories/GitClient.cs`, `PatchBuilder.cs` and `RepositoryWriter.cs`, and `tests/ZeusApps.Git.Tests/StagingEdgeCaseTests.cs`. I also read `with-diff.ts`, `with-graph.ts` and `RepositoryTab.cs`.
- **Baseline commit:** `59a2084`
- **Implementation identity (before):**
  - Command: `./scripts/review-identity.ps1 -Baseline 59a2084 -Paths docs,scripts,src,tests,ui`, run in PowerShell 7.
  - Output: 27 files modified and 12 untracked. Tracked diff `cc3f98580f614b3b…`.
  - Summary line: `head=59a2084 baseline=59a2084 files=39 diff=cc3f98580f61 untracked=12/e8fdb579ac0d`. This matches the assignment.
- **Before/after identity:** the same command afterwards printed the same summary line. Nothing in the target changed.
- **Prior reports / rechecked findings:** [Analysis 2](analysis-002.md); ANALYSIS-021, 022 and 023.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS-021 to 023 | A disposable copy of `ZeusApps.Git.Core` plus `StagingEdgeCaseTests.cs` and its three helpers, built as a minimal `ZeusApps.Git.Tests` project outside the worktree. The SDK pin in `global.json` (10.0.115) was not installed in my shell, so the copy dropped `global.json` and used 10.0.116. Run with `dotnet test -c Release --filter StagingEdgeCaseTests`. | 13 of 13 pass. Three deliberate defects in the copy were each caught (see the re-verification table): pair order changed to removed-then-added; the final-newline guard disabled; `diff.suppressBlankEmpty=false` taken out of `DiffBase`. | Verified |
| State and races | Source reading of the write methods and of `commitStaged`, `applyChange`, `refreshWorkingTree`, the diff read and abort in `with-diff.ts`, the overlay `run` closure, and the diff view's hash-change effect | A discard confirmation sends the line numbers from before the dialog with the hash read after it. The working state is always cleared, including on failure; nothing stays "working". The draft is kept per tab and dropped on success and on tab close. The `ownWrite` rule is right. | ANALYSIS-031, 033, 034 |
| Line choice | Source reading of the gutter, range and keyboard paths in both layouts, with folds and Show more. `hunksOf` compared with git's rule for joining hunks. | The line numbers sent are always the same set that is drawn as chosen: one set of numbers into the diff, and only changed lines can enter it. Folds hide only unchanged lines. Hunks join when the gap is at most 6 unchanged lines, which matches git's `-U3` rule. The headers match git's. The reasons for unavailable actions cover every case in the staging spec. | Consistent. Space on a focused hunk button is taken by the diff view (ANALYSIS-035). |
| Speed | Node 24 with type stripping, on a disposable copy of `diff-rows.ts`. Synthetic 10,000 to 100,000-line diffs, comparing row building with and without hunk rows, and `hunksOf` with a linear variant. | `hunksOf` takes time proportional to lines times hunks: 247 ms for 100,000 lines with 2,000 hunks, against 1.6 ms for the linear variant, with the same output. | ANALYSIS-032 (measured) |
| Structure and duplication | Line counts and reading of `diff-view.ts` (1,053 lines, +229), `with-changes.ts` (533, +183), `details-panel.ts` (246), `commit-box.ts` (117). Compared with step 5's overlays and actions registry. | Writes, drafts and commit state sit inside the changes feature. The store still has 15 features. There are two kinds of question dialog. Line-choice state lives in the view component. | ANALYSIS-036 |
| Design and specs against the code | Decision 6 and the three spec deltas compared with the code; ledger choices 13 to 16 | Choices 13, 14 and 16 are not in decision 6. One example in the committing spec is not what the code does. | ANALYSIS-037 |
| Browser-test git isolation | `ui/e2e/app.ts` and `ui/e2e/repository.ts` | The backend gets its own `GIT_CONFIG_GLOBAL` (placeholder identity, `core.autocrlf=false`) and `GIT_CONFIG_NOSYSTEM=1`; the test-side git calls already had both. This also covers the XDG configuration file. | Sound. No finding. |
| Builds and suites | Not run; QA 2 runs them | n/a | Not run, as assigned |

## Findings

### ANALYSIS-031: A discard confirmation sends line numbers chosen in one read of the diff with the hash of a later read

- **Severity:** critical. It can permanently discard uncommitted lines the user did not choose, while another program edits the file.
- **Related task / requirement:**
  - Task 2.2, and design Goals: "writes that can never act on a version the user did not see".
  - Decision 4: the hash guard.
  - Staging, "Discarding changes": "Lines that are not chosen SHALL stay as they are".
- **Locations:**
  - `ui/src/app/layout/diff-view/diff-view.ts:840-870`: `act()`, the closure `run` at `:846`, and `write()` at `:860-865`.
  - `ui/src/app/layout/overlays/overlays.ts:93-97`: `confirmAction` runs the closure.
- **Observation:**
  1. When the user clicks Discard, `act()` captures the line numbers (`lines`, or `hunk.changed` for a hunk) and opens the question dialog with `run = () => void this.write(action, lines)`.
  2. When the user confirms, `write()` reads `this.diff()` at that moment and sends `hash: diff.hash` along with the earlier `lines`.
  3. While the dialog is open, a change notice for the file, such as an agent editing it, re-reads the open diff (`refreshWorkingTree` → `rereadDiff`).
  4. The view's hash effect clears the visible choice. The dialog's closure keeps the old numbers.
  5. On Confirm, the server reads the diff again, finds that the hash matches the new diff, and applies the old numbers to the new lines. A number that now falls on a changed line is discarded.
- **Second, smaller instance:** after `await writeLines`, `write()` only checks that the tab is still active (`:866`). If the user opened another file in the same tab meanwhile, the refusal message shows on that file, its choice is cleared, and that file is read again.
- **Proposed improvement and benefit:**
  - In `act()`, capture `{ path, oldPath, hash }` from the diff the choice belongs to. Pass them to `write()` and send that hash. Then a diff that changed under the dialog makes the server refuse with "The file changed; look again", as decision 4 intends.
  - After the `await`, compare the open file and target with those captured values before touching `lineError` or the choice.
  - About 5 changed lines.
- **Behavior-preservation risks:** none for stage and unstage, which run in the same tick. A discard confirmed after an outside edit is refused instead of applied; this is the intended behavior.
- **Evidence type:** source observation (the closure and the live read are explicit in the code). Not reproduced in a running app.
- **Verification / measurement plan:** a browser test for the "Discard lines" scenario.
  1. Open the unstaged diff of a file with two separate changes.
  2. Choose one line and press Discard lines.
  3. With the dialog open, insert lines at the top of the file outside the app, and wait for the choice hint to return.
  4. Confirm.
  5. Expected after the fix: the refusal is shown and the file's bytes are unchanged. Before the fix, a line the user did not choose is gone.
- **Relationship:** new. The whole-file discard has no hash by design (decision 3), so it is not part of this finding.

### ANALYSIS-032: `hunksOf` recounts from the top of the file for every hunk, so working tree diffs of large files with many hunks get slower

- **Severity:** warning. Rendering of large diffs was not supposed to get slower. Architecture records a 100,000-line diff at 861 ms to its first line, against a 1 s target.
- **Related task / requirement:** task 2.2; the step 4 diff speed targets in `docs/architecture.md`.
- **Locations:**
  - `ui/src/app/layout/diff-view/diff-rows.ts:213-243`: the loop at `:228` runs `for (index = 0; index < start; …)` for each hunk.
  - It is used by `diff-view.ts` `hunks` whenever line choice is available (any working tree text diff), whether or not anything is chosen.
- **Observation (measured, Node 24, synthetic diffs, mean of 10 runs):**

| Lines | Hunks | `hunksOf` (Build 3) | Linear variant |
| --- | --- | --- | --- |
| 10,000 | 200 | 1.8 ms | 0.4 ms |
| 30,000 | 1,000 | 29 ms | 0.3 ms |
| 100,000 | 2,000 | 247 ms | 1.6 ms |
| 100,000 | 1 | 1.4 ms | 1.8 ms |

  - The linear variant gave the same output in every case.
  - Adding hunk rows (`withHunkRows`) costs 4 to 11 ms at 100,000 lines, which is acceptable.
  - The cost recurs on every re-read of the open diff, which means after every write and every outside change notice.
- **Proposed improvement and benefit:**
  - Keep running counts across hunks: advance a `counted` index from the previous hunk's start instead of from 0.
  - Or read `oldNumber` and `newNumber` from `lines[start]`, which `numberLines` already set.
  - About 4 lines; 247 ms becomes about 2 ms in the worst case measured.
- **Behavior-preservation risks:** the header text must stay the same; the existing `hunksOf` unit tests cover it.
- **Evidence type:** measured result. The probe was in Node, not in the WebView. Same JavaScript engine family, but not a trial in the app.
- **Verification / measurement plan:** the existing `line-choice.spec.ts` `hunksOf` tests pass. Optionally rerun `scripts/measure-diffs.ps1` with a working tree change of many hunks in the 100,000-line file.
- **Relationship:** new.

### ANALYSIS-033: Every refresh of the working tree lists clears the chosen entries, the keyboard position and the scroll of the file list

- **Severity:** warning. Usability: no data is lost. The multi-file choice of ledger choice 13 disappears whenever another program changes any file, and a long list jumps to the top after each stage.
- **Related task / requirement:** task 2.1; staging "Several entries chosen together SHALL be staged or unstaged together"; scenario "By keyboard" (the focus stays in the list); ledger choice 13.
- **Locations:**
  - `ui/src/app/layout/file-list/file-list.ts:58-69`: the effect depends on `this.groups()` and resets `cursorKey`, `marked`, `markAnchor` and the scroll.
  - `ui/src/app/layout/details-panel/details-panel.ts:83`: `groups` is `groupsOf(…)`, which builds new arrays on every `changes` update.
- **Observation:**
  - The effect is meant for "a different list, or a mode switch". Because `groups` is a new array after every re-read, it runs after every refresh.
  - The reset of the cursor and scroll predates this step. Build 3 adds the reset of the chosen entries to it.
  - Build 3 also makes a refresh follow every write, and with agents working, every few seconds.
  - Steps that show it:
    - Ctrl+click three entries; an agent saves another file; the entries are no longer chosen, and a button acts on one file only.
    - Stage entry 150 of 200; the list scrolls back to the top.
- **Proposed improvement and benefit:**
  - Key the effect on the list's identity, not the array: for example a `computed` of the group ids, targets and mode with an `equal` function, or the changes `key`.
  - On a refresh of the same list, drop only the chosen keys whose rows are gone.
  - About 6 lines.
- **Behavior-preservation risks:** a real change of list (another commit, or a mode switch) must still reset. The step 4 and 5a browser tests for the file list cover that.
- **Evidence type:** source observation.
- **Verification / measurement plan:** a browser test. Choose two entries with Ctrl+click, change a third file outside the app, wait for the list to update, press Stage on one chosen entry, and expect both to be staged.
- **Relationship:** new; the cursor and scroll part predates this step.

### ANALYSIS-034: After a write the lists and the diff are read twice, and the commit box reads the commit state up to three times per refresh, in no fixed order

- **Severity:** suggestion
- **Related task / requirement:** decision 1 (the refresh after an own write publishes a notice); task 2.4
- **Locations:**
  - `ui/src/app/state/with-changes.ts:469`: `writeFiles` reads the lists again.
  - `ui/src/app/layout/diff-view/diff-view.ts:870`: `write()` reads the diff again after a success.
  - `ui/src/app/state/app.store.ts:163-176`: `applyChange` handles the own-write notice with `refreshWorkingTree`, which re-reads the status, the lists and the open diff.
  - `ui/src/app/layout/details-panel/commit-box.ts:50-57`: an effect on `activeChanges()` calls `loadCommitState`.
  - `with-changes.ts:517`: `commitNow` also calls `loadCommitState`.
- **Observation:**
  - Two mechanisms do one job. `RepositoryTab.AfterWrite` publishes an `ownWrite` notice from inside the write queue, before the HTTP answer. The interface then reads the lists and the open diff once for that notice and once more on its own; the second read cancels the first.
  - Each `loadChanges` patches `changes` up to three times (start, then one per part). Each patch makes the commit box ask `/commit/state`, which runs three git processes. That is up to 9 git processes per refresh while the working tree is shown.
  - `loadCommitState` has no abort or generation check, so an older answer can overwrite a newer one. Example: the last message from before an amend refills the box when Amend is ticked again. This is rare.
- **Proposed improvement and benefit:**
  - Drop the success re-reads in `writeFiles` and `write()`; the notice does them.
  - Keep the re-read after a refusal, and keep `commitStaged`'s awaited reads: it needs the status before `selectHash`.
  - Load the commit state once per completed working tree refresh, for example at the end of `refreshWorkingTree` and when the box first appears, and discard stale answers per tab.
  - The result is fewer git processes per write. The two unit tests that check "reads the lists again" (`with-changes.spec.ts` and `app-store-writes.spec.ts`) then test one mechanism once.
- **Behavior-preservation risks:**
  - The lists must still update when the HTTP answer arrives before the notice, because SignalR and HTTP use separate connections. The notice always follows, so the update comes a moment later at worst.
  - When the live connection is down, `refresh()` on reconnect covers it.
- **Evidence type:** source observation; the request counts are inferred from the code, not measured.
- **Verification / measurement plan:** count requests with `page.on("request")` in one staging browser test, before and after.
- **Relationship:** new.

### ANALYSIS-035: Space on a focused hunk or "Show more" button chooses a line instead of pressing the button

- **Severity:** suggestion
- **Related task / requirement:** task 2.2; ledger choice 14 (keyboard model)
- **Locations:** `ui/src/app/layout/diff-view/diff-view.ts:788-799` (`choiceKey`); `diff-view.html`, where the viewport's `(keydown)` encloses the hunk and fold buttons.
- **Observation:** once a cursor line exists, a Space keydown bubbling from a focused "Stage hunk", "Discard hunk" or "Show more" button calls `preventDefault()` and toggles the cursor line. The button is not pressed. Enter still works.
- **Proposed improvement and benefit:** in `choiceKey`, handle only events whose target is the viewport itself (`event.target === event.currentTarget`). One line.
- **Behavior-preservation risks:** none; the arrow keys and Space on the viewport keep working.
- **Evidence type:** source observation
- **Verification / measurement plan:** in the keyboard browser test, focus a "Stage hunk" button after choosing a line with the arrows, press Space, and expect the hunk to be staged.
- **Relationship:** new.

### ANALYSIS-036: Structure — writes inside the changes feature, line choice inside the view, and a second kind of question dialog

- **Severity:** suggestion
- **Related task / requirement:** design decision 6; `docs/development.md` ("one `with-*` feature per concern")
- **Locations:**
  - `ui/src/app/state/with-changes.ts:68-116` and `:411-531`: write state, drafts and commit state, in a second `withMethods`. The file grows to 533 lines.
  - `ui/src/app/layout/diff-view/diff-view.ts:118-126` and `:736-875`: the line-choice state and handlers, about 150 lines. The file grows to 1,053 lines.
  - `ui/src/app/state/with-overlay.ts:28-29, 42-43` and `ui/src/app/layout/overlays/overlays.html:3-30`: kinds `question` and `confirm`.
- **Observation:**
  1. Committing is its own concern: draft, commit state, pushed check and commit. Decision 6 allows joining a new feature through `signalStoreFeature`, as step 5 did with `searchAndOverlay`, without a sixteenth store feature. Build 3 placed it in the changes feature instead.
  2. The choice handling in `diff-view.ts` is pure state with no DOM use apart from focus and scrolling: the chosen set, cursor, anchor, click with Shift or Ctrl, the arrow keys, and the range over changed lines. It has no unit test; only browser tests cover it.
  3. The tab-close question (step 5) and the new confirmation are two dialog mechanisms for one job. Tab close could become a `Confirmation`, which removes the `question` kind, `tab` and `confirm()` (about 15 lines). Its confirm button is focused by default today, which the new rule ("destructive button not focused") would also settle.
- **Proposed improvement and benefit:**
  1. Move the write block into `with-writes.ts` and compose `changesAndWrites = signalStoreFeature(withChanges(), withWrites())` with the comment about the limit.
  2. Move the choice state into a small class in `line-choice.ts` with unit tests for click, Shift, Ctrl, the arrows and Space.
  3. Express tab close as a `Confirmation`.
  - Each can be done alone; none changes behavior.
- **Behavior-preservation risks:** low. Item 3 changes which button has the focus in the tab-close dialog; that is a product choice for the PM.
- **Evidence type:** source observation
- **Verification / measurement plan:** the existing unit and browser suites pass unchanged.
- **Relationship:** new.

### ANALYSIS-037: The design and the committing spec lag behind Build 3's choices

- **Severity:** suggestion
- **Related task / requirement:** task 3.2; design decision 6; committing "Commit message box"
- **Locations:** `openspec/changes/stage-and-commit/design.md` decision 6; `specs/committing/spec.md` ("When git has prepared a message, such as after a failed commit or during a merge, the box SHALL start with it"); `src/ZeusApps.Git.Core/Repositories/RepositoryWriter.cs:255-275` (only `MERGE_MSG` and `SQUASH_MSG`).
- **Observation:**
  - Decision 6 does not name:
    - choosing several files (choice 13);
    - the arrow keys and the Escape order in the diff (choice 14);
    - one message per tab under the lists, with a refused line choice shown in the bar (choice 16).
  - Decision 6 says the message shows "under the group". The code shows one message below all groups, labelled with the group's name.
  - The committing spec's example "after a failed commit" is not what happens. The code reads no prepared message after a failed commit; the typed draft is kept instead, which the "Hook refuses" scenario already requires.
- **Proposed improvement and benefit:**
  - Fold choices 13, 14 and 16 into decision 6.
  - In the spec, drop "after a failed commit" or replace it with "such as during a merge or after `git merge --squash`".
  - The documents then describe the code that gets archived.
- **Behavior-preservation risks:** none (documents only)
- **Evidence type:** source observation
- **Verification / measurement plan:** `openspec validate --strict` after the edit.
- **Relationship:** new.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-021 | `tests/ZeusApps.Git.Tests/StagingEdgeCaseTests.cs:110-265` at the identity above | **What changed:** the test now builds the exact expected text in pair order (`KeptInPairOrder`), handles the no-newline flag (`FlaggedLines`), and adds CRLF to the generator. It asserts that a choice is refused exactly when a flagged line would not be last.<br>**Read check:** `PatchParser` strips `\r`, so appending the file's single ending to each expected line is correct.<br>**Run in the disposable copy:** 13 of 13 pass.<br>**Pair order changed** (removed lines, then added lines): fails at `:188`, a refusal although a result can be written.<br>**Guard disabled:** fails at `:194`, a line without a final newline joined to the next.<br>The optional removal of overlapping test 1 was not done; that does not matter. | verified |
| ANALYSIS-022 | `src/ZeusApps.Git.Core/Repositories/GitClient.cs:148`; test `StagingEdgeCaseTests.cs:317-333` | **What changed:** `-c diff.suppressBlankEmpty=false` is now in `DiffBase`, which the list, raw and file diffs share. The test sets the option to true and checks both the kinds and a staged result.<br>**Option taken out in the copy:** the test fails.<br>**Other diff command:** the untracked diff (`:167`) does not use `DiffBase`, but has no context lines, so it is not affected. | verified |
| ANALYSIS-023 | `PatchBuilder.cs:173`; `ui/e2e/stage-and-commit-lines.spec.ts:186` | The message now reads "A line at the end of this file has no newline after it, so the change at the end of the file has to be chosen too." That is true for either side. The browser test checks it. | verified |

## Assessment and limitations

**Covered:**

- Every item of the assignment's focus list.
- **State and races:** no error path leaves "working" set. A diff read that answers after a write is cancelled by the next read. The draft is kept per tab, and the `ownWrite` rule is right. The race that matters is ANALYSIS-031.
- **Line choice:** the line numbers sent equal the lines drawn as chosen, in both layouts, with whole file on or off, with folds, and after Show more. Interface hunks group as git's `-U3` does. The reasons for unavailable actions match the staging spec.

**Recommendations:**

- **Fix before milestone 2 closes:** ANALYSIS-031, which has an acceptance criterion in design Goals and in the staging spec.
- **ANALYSIS-032 and 033:** small and contained; they suit the same fix round.
- **ANALYSIS-034 to 037:** can wait for task 3.2 or later.

**Minor observations, for the PM only (no finding; rare paths):**

- A write that finishes after its tab closed recreates an empty `writes` entry for that tab, and a commit then asks for the commit state of the closed tab.
- Pressing Ctrl+Enter twice while the pushed check runs can start two amends. With the same message and the same index, the result is the same commit apart from its date.
- In the side-by-side layout, a Shift range over two blocks also takes the removed lines of the second block. They are drawn as chosen, so what is sent equals what is shown.

**Not covered:**

- No running-app reproduction of ANALYSIS-031 or 033. The evidence is the code.
- macOS.
- The full builds and suites, which belong to QA 2.
- The speed measurement ran in Node, not in the WebView.

**Environment note:** in my shell the pinned SDK 10.0.115 (`global.json`, `rollForward: disable`) was not installed; only 10.0.116 was. The disposable copy ran without the pin. The developer's builds passed, so their environment differs. QA 2 may want to note which SDK it used.

**Writes:** no unexpected writes. My probe folders in the session scratch folder (`a3net`, `a3probe`) were deleted, which I checked. Nothing was written to the worktree. The orchestrator owns triage and ledger status.

```
status: done
role / client / model: code-analyzer / Claude Code (version not exposed to the subagent), auto mode / claude-opus-5-5
task / finding IDs: rechecked ANALYSIS-021, 022, 023 (all verified); new ANALYSIS-031 (critical), 032 (warning, measured), 033 (warning), 034, 035, 036, 037 (suggestions)
changed or report paths: none written; report text inline above, intended for openspec/changes/stage-and-commit/reports/analysis-003.md
checks: disposable copy of Core + StagingEdgeCaseTests (dotnet test, SDK 10.0.116) -> passed 13/13; mutation pair order -> failed as intended; mutation guard off -> failed as intended; mutation suppressBlankEmpty removed -> failed as intended; Node benchmark of diff-rows.ts hunksOf and withHunkRows -> measured (247 ms vs 1.6 ms at 100,000 lines and 2,000 hunks); release build, interface and browser suites -> not run (QA 2)
target identity: before head=59a2084 baseline=59a2084 files=39 diff=cc3f98580f61 untracked=12/e8fdb579ac0d; after identical
limitations / decisions needed: report write not attempted because my client's instructions forbid report files; text is inline for the PM to save. Decide whether ANALYSIS-031 (recommended blocking), 032 and 033 go into a fix round before milestone 2 closes, and when 034 to 037 are done. No running-app reproduction of 031 or 033; macOS not covered; the pinned SDK 10.0.115 was absent in my shell.
next: PM triage; developer fix round for 031 (and 032 and 033 if accepted); recheck of the fixes by a new analysis
```
