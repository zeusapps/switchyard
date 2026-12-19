# Analysis report: stage-and-commit / Analysis 5 (recheck of Build 5's fixes for ANALYSIS-051 to 055)

> Saved by the PM on 2026-12-18. The code analyzer (Claude Code subagent, auto mode, `claude-opus-5-5`) returned this report inline because its client's instructions forbid writing report files; it attempted no write. The text below is its report; only this note was added.

**In short**
- ANALYSIS-051 to 055 and both notes Build 5 took are fixed as reported.
- **051:** the chosen line numbers and the hash sent with them always come from the same read now. The new unit test is meaningful: it would fail with the old code.
- **054:** after a refused write, the lists and the diff are still read again, through the server's notice alone. When the live connection is down, the refresh on reconnect does it. Nothing else used the removed re-reads.
- **Design:** decisions 1 and 6 match the code.
- **New, both suggestions:**
  - ANALYSIS-071: two focus returns, after a refused line write and after a commit, can still take the focus from where the user went while a slow write ran. Build 5's new rule is not applied to them.
  - ANALYSIS-072: leftovers: a doc comment above the wrong method, one stale comment, one test name that claims more than it checks, and two copies of one rule.
- The target was unchanged before and after.

## Review target

- **Reviewer / role:** code analyzer subagent / code-analyzer
- **Client / version / mode / model:** Claude Code (the version is not visible to the subagent) / auto mode / `claude-opus-5-5`
- **Date:** 2026-12-18 (UTC)
- **Change root / assignment:** `openspec/changes/stage-and-commit` / Analysis 5
- **References:**
  - [Analysis 4](analysis-004.md): ANALYSIS-051 to 055, and its notes on the tab id, `UnauthorizedAccessException` and the test name.
  - The ledger's "Build 5" section in [findings](findings.md).
  - [design](../design.md) decisions 1, 4 and 6.
- **Scope:**
  - Build 5's whole change. I compared it with commit `d344f30`, which is still in the reflog. Analysis 4 showed it is byte-identical to Build 4 in the scoped paths. For the untracked files I extracted the `d344f30` versions to a scratch folder and diffed them with `git diff --no-index`.
  - The files Build 5 touched:
    - `ui/src/app/layout/diff-view/diff-view.ts`, and the new `diff-view.spec.ts`
    - `ui/src/app/layout/file-list/file-list.ts` and `details-panel/details-panel.html`
    - `ui/src/app/state/with-writes.ts`, `with-changes.spec.ts` and `app-store-writes.spec.ts`
    - `ui/src/app/layout/diff-view/line-choice.spec.ts`
    - `ui/e2e/stage-and-commit-files.spec.ts` and `stage-and-commit-lines.spec.ts`
    - `src/ZeusApps.Git.Server/Repositories/WriteEndpoints.cs`
  - Neighbours I read:
    - `app.store.ts` (notice handling, `refreshWorkingTree`, `refresh`), `with-connection.ts`, `live-connection.ts`
    - `OpenRepository.cs` (`WriteAsync`, `ApplyLinesAsync`), `RepositoryTab.cs` (`CheckCoreAsync`)
    - `line-choice.ts`, `commit-box.ts`, `actions.ts`
    - Angular 21.2.25's `refreshView` in `ui/node_modules/@angular/core/fesm2022/_debug_node-chunk.mjs`
  - The last look covered the whole diff `59a2084..` the working tree for `ui`, plus the .NET line Build 5 changed.
- **Baseline commit:** `59a2084`
- **Identity before:** `./scripts/review-identity.ps1 -Baseline 59a2084 -Paths docs,scripts,src,tests,ui` (PowerShell 7) printed `head=59a2084 baseline=59a2084 files=45 diff=fd74b54e10c2 untracked=14/a6671f02281e`. That is 31 modified and 14 untracked files, and it matches the assignment.
- **Identity after:** the same command printed the same line. Nothing changed during the analysis. The shared repository settings have no local `[user]` section (`git config --local --get-regexp '^user\.'` found nothing).
- **Prior reports / rechecked findings:** [Analysis 4](analysis-004.md); ANALYSIS-051 to 055, and two of its notes.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| 051: line numbers and hash from one read | Read `act()` and the hash effect (`diff-view.ts:306-323`, `:816-839`), and Angular 21.2.25's `refreshView` (`_debug_node-chunk.mjs:5748-5800`, `:5905-5925`) | `choiceHash` changes only in the hash effect, which also clears the choice. Angular runs a view's effects (`runEffectsInView`) in the same synchronous `refreshView` pass that refreshes its template. So `choiceHash`, the cleared choice and the drawn `row.hunk` rows always change together. A choice made between a newer read landing and the next render is cleared in that render. If a second click in that window sends it, the hash is the old read's, and the server refuses it because the file changed. | Verified. The path and the tab id still come from the newest read (see the notes); the hash guards them. |
| 051: unit test | Read `diff-view.spec.ts` | It builds the view with a stub store, renders once (which sets `choiceHash = "old"`), sets a newer read with no render, and calls `actOnHunk`. It expects `hash: "old"`. The old code sends `"new"`, so the test fails on it. If the effect had not run, `choiceHash` would be empty and no write would be sent, so the test cannot pass by accident. The order is fixed: the call is synchronous, and the scheduled render needs a later task. | Meaningful. It is brittle in one way: the store stub lists members by hand, so a new store read in the view breaks it with a TypeError, which is visible and not a silent pass. |
| 052 | Read `returnFocusAfterWrite` (`:865-872`), the effect, and `write()` | The first re-read after a write uses up `focusAt`, whatever hash it finds. The empty diff's `""` counts. It moves the focus only when the focus is on the body, nowhere, or inside the diff. The button that was pressed is still in the page when the effect runs, so it counts as inside. Later re-reads find `focusAt` empty. The connection-down case also holds: `focusAt` stays set until the reconnect re-read, which does not take the focus from the summary. The browser test at `lines.spec.ts:344` stages the only hunk, focuses the summary, changes the file and expects the summary to keep the focus. The old code would move the focus. | Verified. The refusal path and the commit box do not use the new rule (ANALYSIS-071). |
| 053 | Read `file-list.ts:24-25`, `:61`; `details-panel.html:198`; browser test `files.spec.ts:307` | `listKey` now starts with `listId`, which is the active tab id. The details panel is the only place that uses `<app-file-list>`, and it always passes the id. A refresh of the same tab keeps its key. The browser test marks two entries in tab A, switches to tab B, which has the same file names, and expects no marked rows. The old key would keep 2. | Verified by reading; I did not run the browser test. |
| 054: refused writes | Read `with-writes.ts`; `diff-view.ts:841-858`; `OpenRepository.WriteAsync` (`:124-145`); `RepositoryTab.CheckCoreAsync` (`:207-260`); `WriteEndpoints.cs`; `app.store.ts:164-220`; `with-connection.ts` | **Refused before the queue:** a malformed body (400) and the path check in `ApplyLinesAsync` change nothing, so nothing needs reading. **Refused or failed inside the queue:** every app refusal (`WriteRefusedException`), git failure and `ArgumentException` from `RepositoryWriter` runs `AfterWrite` in `finally`, and that always adds `status` marked `ownWrite`. For the active tab with the working tree selected, `applyChange` then re-reads the status, both lists, the open unstaged or staged diff and the commit state. For a background tab, it drops the status, and `loadActive` reads everything when the tab comes back. The old `writeFiles` re-read applied only when the working tree lists were shown, which is the same condition. **Connection down:** `connect(() => refresh())` calls `refresh` on each reconnect, and `refresh` re-reads the active working tree and its diff, as for successful writes since Build 4. | Verified. No other caller depended on the removed re-reads. `withWrites` no longer has the `type<>` inputs. `loadChanges(…, reread)` and `rereadDiff` are still used by the refresh, so neither is dead. The comments in `with-writes.ts:63-64`, `:122-124` and `diff-view.ts:855` now say what happens. |
| 055 | Read `line-choice.spec.ts:76-85`; searched every `*.spec.ts` for `performance.now` and `Date.now` | The timing line is gone, the name is now "writes the headers of many hunks as counting from the top would", and no other unit test has a time budget. | Verified |
| Note: `UnauthorizedAccessException` | `WriteEndpoints.cs:104` | It is now mapped to a 409 with the message. It is not a subclass of `IOException`, so the addition is needed. It covers deleting a read-only untracked file on Windows (`File.Delete`). That happens inside the queue, so a notice follows. | Verified |
| Note: tab id in `act()` | `diff-view.ts:819-827`, `:841` | The id is read once in `act()` and the confirmation captures it. After the await it is compared as before. | Verified |
| Note: test name | `app-store-writes.spec.ts:43` | Renamed to "reads the commit state once for the notice of an own write", which matches what it checks. The test at `:56` has the same kind of name problem (ANALYSIS-072). | Verified for the named test |
| Design against code | Compared decisions 1, 4 and 6 with the code above | Decision 1's "every write that reaches the queue … always publishes the status part, so the interface reads the lists and the open diff again from the notice alone" is now true, with no second way. Decision 6's `withWrites`, joined through `signalStoreFeature`, and `LineChoiceState` match. Decision 4 is unchanged and matches. | Match |
| Last look across `59a2084..` the working tree | Diffs of all interface files; a script that lists names exported but used in no other file; a script that lists test blocks with no assertion; searches for stale comments about re-reads | No test block lacks an assertion. The exports used only in their own file are types or older code, not dead logic. `LineChoiceState`'s methods are all used. The leftovers I found are in ANALYSIS-072. | See ANALYSIS-071 and 072 |
| Builds and suites | Not run: QA 4 runs them at the same time, and the assignment forbids builds in the worktree | n/a | Not run |

## Findings

These are new suggestions, which the role file does not allow in a recheck. Scope items 2 and 3 of this assignment explicitly ask for new things and leftovers, so I raised them.

### ANALYSIS-071: Two focus returns still take the focus after a slow write, whatever the user did in the meantime

- **Severity:** suggestion (usability; no data loss)
- **Related task / requirement:** task 2.2 and 2.3; QA-024; ANALYSIS-052
- **Locations:**
  - `ui/src/app/layout/diff-view/diff-view.ts:855-857`: after a refused line write, `this.focusAt = null; this.returnToDiff();`
  - `ui/src/app/layout/details-panel/commit-box.ts:108-112`: `finish()` focuses the summary after every commit.
  - The rule Build 5 added is at `diff-view.ts:865-872`.
- **Observation:**
  - For ANALYSIS-052, Build 5 moves the focus after a successful line write only when it is on the body or inside the diff.
  - The other two focus returns move it without that check, after an await that can be long:
    - A commit hook runs with no time limit (decision 5).
    - A line write waits in the queue behind such a commit.
  - If the user clicks into the graph, the diff or the file list while a hook runs, the focus jumps to the summary when the commit ends. The same happens for a refused line write: the focus jumps to the diff.
  - Keys typed in that moment go to the summary, or to the diff, where Space chooses a line and Escape clears the choice or closes the diff. Nothing is lost, because a discard always asks first.
- **Proposed improvement and benefit:**
  - Use one guard in both places: move the focus only when `document.activeElement` is the body, missing, or inside the component's own element.
  - In the diff, the refusal branch can call that guard before `returnToDiff()`.
  - The commit box needs its host `ElementRef` and the same test.
  - About 4 lines. The rule is then the same for all three returns.
- **Behavior-preservation risks:**
  - These browser tests must still pass:
    - "returns the focus to the diff after a refused line action" (`lines.spec.ts:362`)
    - the focus checks after a commit and after a refused commit in `commit.spec.ts`
  - In those tests the button that had the focus is removed or disabled, so the focus is on the body.
- **Evidence type:** source observation. Not reproduced in the running app.
- **Verification / measurement plan:** a browser test with a `pre-commit` hook that waits until a marker file appears. Commit, click the graph, create the marker, and expect the focus to stay on the graph.
- **Relationship:** follows ANALYSIS-052. The new rule covers only the path that finding named.

### ANALYSIS-072: Leftovers in the interface diff: a doc comment above the wrong method, a stale comment, a test name that says more than it checks, and two copies of one rule

- **Severity:** suggestion
- **Related task / requirement:** task 3.2; project facts on simplification (copies of one rule)
- **Locations and observations:**
  1. **`diff-view.ts:864`:** Build 5 inserted `returnFocusAfterWrite` between `returnToDiff` and its doc comment. The comment ("Gives the keyboard back to the diff … with the cursor on the changed line nearest to the one acted on") now sits on the guard, and `returnToDiff` (`:874`) has no comment.
  2. **`file-list.ts:60`:** the comment on `listKey` still says "its mode and the targets of its groups". Since ANALYSIS-053 the key also starts with the tab.
  3. **`app-store-writes.spec.ts:56`:**
     - The test "still reads the lists again for an own write" never selects the working tree, so no list is read. It checks only that the status is read once.
     - This is the same kind of name problem Build 5 fixed at `:43`.
     - Together with `:43`, it covers one behaviour twice: a notice marked `ownWrite` still refreshes.
     - Since Build 5 that notice is the only way a refusal refreshes the lists, and `files.spec.ts` checks it in the browser by counting list reads.
  4. **Copies of one rule:**
     - `file-list.ts:137` builds the key of a running write as `` `${row.group}:${row.path}` `` by hand. `with-writes.ts:16` exports `entryKey` for that key, and nothing else uses it. If one copy changes, the entries stop showing that they are working, and nothing reports it.
     - `commit-box.ts:7` returns the same sentence as the general line at `:9` ("Finishing a merge …").
- **Proposed improvement and benefit:**
  1. Move the doc comment back onto `returnToDiff`, and give the guard one line of its own.
  2. Add "and the tab" to the `listKey` comment.
  3. Rename `:56` to "reads the status again for the notice of an own write", or delete it, since `:43` already shows that the notice refreshes. Deleting it is the "one test per behavior" choice.
  4. Use `entryKey(row)` in `isWorking`, and delete the merge line in `commitReason`.
  - About 6 lines in all, with no change in behavior.
- **Behavior-preservation risks:**
  - None.
  - `entryKey` takes `{ group, path }`, and a file row has both.
  - The `commitReason` unit test (`commit-box.spec.ts:16`) still expects the merge sentence, which the general line produces.
- **Evidence type:** source observation
- **Verification / measurement plan:** `npm test` passes.
- **Relationship:** item 3 continues Analysis 4's note on the tests at `:43` and `:56`.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-051 | `diff-view.ts:306-323`, `:816-839`, at the identity above | `act()` sends `choiceHash`. That value, the cleared choice and the drawn hunk rows change in one synchronous Angular `refreshView` pass (21.2.25 source), so no input event can come between them. Every write goes through `act()`, and the confirmation captures the request. The unit test fails with the old code and cannot pass because the effect did not run. | Verified |
| ANALYSIS-052 | `diff-view.ts:865-872`; `lines.spec.ts:344` | `focusAt` is used up on the first re-read, including an empty diff, and moves the focus only from the body or the diff. The browser test checks exactly the reported case. | Verified for the reported path (ANALYSIS-071 covers the two other returns) |
| ANALYSIS-053 | `file-list.ts:24-25`, `:61`; `details-panel.html:198`; `files.spec.ts:307` | The tab is part of the key. It is the only place that uses the list. The browser test would keep 2 marked rows with the old key. | Verified (browser test not run by me) |
| ANALYSIS-054 | `with-writes.ts`; `diff-view.ts:841-858`; `OpenRepository.cs:124-145`; `RepositoryTab.cs:249-260`; `app.store.ts:164-220` | Refusals before the queue change nothing. Refusals and failures inside it always publish `status` marked `ownWrite`, which re-reads the lists, the diff and the commit state for the active tab, and drops the status of a background tab so it is read on return. A reconnect calls `refresh`. The removed unit test went with the behavior it tested, and no other code used the re-reads. | Verified |
| ANALYSIS-055 | `line-choice.spec.ts:76-85` | The timing line and the name are fixed. No other unit test in the interface has a time budget. | Verified |
| Note: `UnauthorizedAccessException` | `WriteEndpoints.cs:104` | Mapped to a 409, with the comment still right. | Verified |
| Note: test name | `app-store-writes.spec.ts:43` | Renamed to what it checks. | Verified (the test at `:56` is ANALYSIS-072 item 3) |

## Assessment and limitations

**Recommendations:**
- ANALYSIS-071 and 072 are small and need not block the milestone. They can go with task 3.2, or into a last fix round if one happens anyway.
- 071 is the one that affects the user: it matters only with slow commit hooks.

**Minor notes, for the PM only (no finding):**
- **The path and the tab id in a line write come from the newest read; only the hash and the lines come from the read on screen** (`diff-view.ts:819`, `:824`). Between a newer read landing and the next render, a click sends the old read's hash with the newest read's path or tab. The server refuses that, unless the two files' diffs are byte-identical: same kinds, same lines, same end-of-file flags. In that case the same lines would be staged in the other file. This needs two identical diffs and a click in the same frame as a file or tab switch. By the project's scope rules, it is at most a one-line known limitation. If wanted, the effect can keep the path next to `choiceHash`, one line.
- `with-changes.spec.ts:351` ("writes") still tests `withWrites` inside the `withChanges` spec with a joined store. Since Build 5 `withWrites` stands alone, so these tests could move to `with-writes.spec.ts`. This is about where the tests live, not a defect.
- In tree mode, `entriesOf` (`file-list.ts`) acts only on marked entries that are visible. A marked entry inside a folder collapsed later is left out without a word. Discard still names the files it will delete. This is rare.

**Not covered:**
- I ran no builds or suites, and no browser tests, including Build 5's two new ones. QA 4 owns those, and builds in the worktree were forbidden.
- I did not reproduce ANALYSIS-071 in the running app.
- macOS.

**My writes:**
- One scratch folder, `a5old`, in the session scratchpad, holding the `d344f30` versions of the 14 untracked files. It is deleted.
- Nothing was written to the worktree. I ran only read-only git commands: `diff`, `show`, `status`, `cat-file`, `ls-tree`, `diff --no-index`, and one `config --get-regexp` with `GIT_OPTIONAL_LOCKS=0`. I made no copy of the worktree.

```
status: done
role / client / model: code-analyzer / Claude Code (version not exposed to the subagent), auto mode / claude-opus-5-5
task / finding IDs: rechecked ANALYSIS-051, 052, 053, 054, 055 and Analysis 4's notes on UnauthorizedAccessException and the test name, all verified; new ANALYSIS-071 (suggestion), ANALYSIS-072 (suggestion); ANALYSIS-073 to 090 unused
changed or report paths: none written; report text inline, intended for openspec/changes/stage-and-commit/reports/analysis-005.md
checks: Build 5 delta read against reflog commit d344f30 (git diff, and git diff --no-index for the 14 untracked files) -> done; Angular 21.2.25 refreshView source read (component effects run in the same pass as the template) -> confirms 051's fix; script for exports used in no other file and for test blocks with no assertion -> no dead logic, no assertion-free tests; release build, .NET, interface and browser suites -> not run (QA 4 runs them; no builds in the worktree)
target identity: before head=59a2084 baseline=59a2084 files=45 diff=fd74b54e10c2 untracked=14/a6671f02281e; after the same; no local [user] section in the repository settings
limitations / decisions needed: report write not attempted (client instructions forbid report files); the PM saves the inline text. Decide whether ANALYSIS-071 and 072 go with task 3.2 or a last fix round. The path/tab residual of 051 (identical diffs only) is a possible one-line known limitation. No browser run of Build 5's new tests by me; macOS not covered.
next: PM triage of 071 and 072, together with QA 4's report; then the completion assessment
```
