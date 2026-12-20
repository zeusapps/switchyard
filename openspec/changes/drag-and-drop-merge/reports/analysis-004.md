# Analysis report: drag-and-drop-merge / Analysis 4 (recheck of Build 5)

## Review target

- Reviewer / role: code-analyzer subagent of the PM session / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, subagent, auto mode / claude-opus-5-5
- Date: 2026-12-20T04:12Z
- Change root / assignment: `openspec/changes/drag-and-drop-merge` / Analysis 4, a fix-tier recheck of Build 5
- Task and requirement references: tasks 2.1–2.4 in [tasks.md](../tasks.md); design decision 1 in [design.md](../design.md); ANALYSIS-061, 062, 063 and 064 and the PM decisions on them in [findings.md](findings.md); project facts "Tests"
- Scope and relevant neighboring paths: `ui/src/app/layout/branch-drag/branch-drag.ts`; `ui/src/app/state/notice.ts` (new) and its users `with-integration.ts`, `with-ref-writes.ts`, `with-sync.ts`, `with-drafts.ts`, `with-writes.ts`; `ui/src/app/state/with-integration.spec.ts`; `ui/e2e/app.ts`, `ui/e2e/integration.ts`, `ui/e2e/{drag-and-drop,integrate,merge-progress,mascot-merge,drag-and-drop-screenshots}.spec.ts`, and the changed older specs `ui/e2e/{code-diff-view,overlays,stage-and-commit-commit,stage-and-commit-files}.spec.ts`; `tests/ZeusApps.Git.Tests/OperationFinishTests.cs` and `IntegrationEndpointTests.cs`. Neighbors read: the other `error instanceof Error` expressions in `ui/src`, `withSync.startSync`, `withRefWrites.readStashFiles`, the `browser.newContext` calls in `ui/e2e`, `ui/playwright.config.ts`, `ui/tsconfig*.json`, `scripts/format.ps1`
- Baseline commit: `1b9f3a7`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline 1b9f3a7 -Paths src tests ui` printed `Summary: head=1b9f3a7 baseline=1b9f3a7 files=87 diff=836259d37394 untracked=30/d0b5d436fb87`. This matches the assignment.
- Before/after identity: the same command after the analysis printed the same summary line. No unexpected mutation.
- Prior reports / rechecked findings: [Analysis 3](analysis-003.md). Rechecked ANALYSIS-061, ANALYSIS-062, ANALYSIS-063 and ANALYSIS-064.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS-061, listener cleanup | Read `branch-drag.ts:32-50` | `onBlur` is a constant. `DestroyRef.onDestroy` removes it and also calls `cancel()`. A drag that is still running when the component is destroyed now stops its animation frame, releases the capture and removes the marks | Fixed |
| ANALYSIS-062, marking per frame | Read `move()` (`:61-74`), `tick()` (`:105-115`) and `up()` (`:117-130`) | `move()` updates only `pointer` and `ghost`. `tick()` is the only place that marks while the pointer moves, and `up()` marks once before it reads the target | Fixed. The drop target still comes from a fresh `mark()` in `up()` |
| ANALYSIS-063, one rule for the notice | Read `notice.ts`, the diffs of `with-ref-writes.ts`, `with-sync.ts`, `with-drafts.ts` and `with-writes.ts` against the baseline, and all of `with-integration.ts`. Searched `ui/src` and `ui/e2e` for `errorText`, `keepGitsWords` and `error instanceof Error ? error.message` | See the ANALYSIS-063 row of the re-verification | Fixed, and step 8's behaviour is kept |
| ANALYSIS-064, duplicate tests and helpers | Listed every test title of the five step 10 specs. Read the heads of `merge-progress`, `mascot-merge` and the screenshot spec, the test list of `OperationFinishTests.cs`, `IntegrationEndpointTests.cs:98-127`, and `with-integration.spec.ts` | See the ANALYSIS-064 row | Fixed, with one inline copy of the merge left in the screenshot spec |
| Editor stub structure (QA-061 support) | Read `app.ts:111-136` and `integration.ts:128-137`. Fetched Playwright documentation through `ctx7` (`/websites/playwright_dev`, pages `class-page` and `class-browsercontext`); `ui/package.json` pins `@playwright/test` 1.64.1. Searched `ui/e2e` for other `browser.newContext` calls | See "Editor stub" below | Sound |
| Builds and tests | Not run | QA 4 runs the builds and the full browser suite on this target at the same time | Not performed, by assignment |

### Editor stub

`openApp` now adds `context.route(/\/api\/repositories\/[^/]+\/open-in-editor$/)`, which answers 204 before the context's first page opens. Every test that goes through `openApp` or `signedIn` therefore has a stub, including tests that do not ask for one. `stubEditor` adds a page route on the same pattern, which records the paths and can answer with a refusal. The Playwright documentation says: "Page routes take precedence over browser context routes (set up with browserContext.route()) when request matches both handlers." So a spec that calls `stubEditor` sees every request, and the context route answers only when no page route exists. The two layers have separate jobs: one is the safety net and the other is the probe. Neither is redundant, and the order between them is the documented one, not an accident of registration.

The contexts that are made outside `openApp` (`mascot.spec.ts:340/354`, `repository-tabs.spec.ts:289/333/343`, `measure-graph.spec.ts:57`) restart a backend or measure the graph, and none of them opens a file. They are outside the net and need no stub.

These points are mentioned only and not raised:

- The URL pattern is written twice, in `app.ts:119` and `integration.ts:131`. If the endpoint's path changed, both routes would stop matching together. The specs that use `stubEditor` would then fail because they record nothing, so the change would not go unnoticed.
- The doc comment of `stubEditor` ("so that no program of the machine ever starts") now describes the context route's job. Its own job is recording and refusing. This is wording, not a defect.

## Findings

**No findings.** This is a recheck, so no new suggestions are raised. The residuals below are recorded under the IDs they belong to.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-061 | `files=87 diff=836259d37394 untracked=30/d0b5d436fb87` | `branch-drag.ts:44-49`: `const onBlur = () => this.cancel(); window.addEventListener("blur", onBlur);` and `onDestroy(() => { window.removeEventListener("blur", onBlur); this.cancel(); })`. The add and the remove use the same function and the same (default) capture flag, so the removal matches. Every listener now has a removal | verified |
| ANALYSIS-062 | same | `move()` no longer calls `mark()`. `mark()` is called from exactly two places: `tick()` (`:113`, once per animation frame) and `up()` (`:122`, before the target is read). `begin()` schedules the first `tick()`, so the first highlight comes at most one frame after the drag starts. That delay was the accepted risk. Nothing was measured, as in Analysis 3 | verified by reading the source. The browser drag specs, run by QA 4, are the behaviour check |
| ANALYSIS-063 | same | **One copy.** `errorText` is defined only in `notice.ts:4`. `with-sync.ts`, `with-drafts.ts` and `with-writes.ts` import it, and `with-ref-writes.ts` and `with-integration.ts` no longer use it directly. No `errorText` definition remains anywhere else. The remaining `error instanceof Error ? error.message : String(error)` expressions (`with-changes.ts:204,258`, `with-diff.ts:108`, `with-graph.ts:236,276`, two workers) predate this change, write to their own failed states rather than to the notice, and were not part of the finding. **Step 8 kept exactly.** `keepGitsWords` does what the old bodies did: `setNotice(id, null)` first, then `await work()`, and on an error `console.error` followed by `setNotice(id, { kind: "message", text: errorText(error) })`, answering `null`. `readLostCommits` (`with-ref-writes.ts:71`) is now that call and nothing else. `write` (`:38-46`) calls `begin` before the notice is cleared (the old code cleared it first). Both are synchronous state patches with no `await` between them, so no reader can see the difference. It answers `true` only for a run that went through, keeps `end` in `finally`, and keeps the busy flag on both outcomes. `readStashFiles` and `startSync`, whose notice handling differs on purpose (no notice, and a conditional clear plus the "already running" read), stay outside the helper. **`ConflictMarkersError` first.** In `markResolved` (`with-integration.ts:99-114`) the inner `try` turns `ConflictMarkersError` into the `{ ask, markers }` value before `keepGitsWords` can see an error. On that path the notice is cleared and not set, and nothing is logged. Any other error is thrown again, so `keepGitsWords` logs it and keeps it as the notice, and `null` becomes `"failed"`. `loadOperation` still runs in `finally`. `run`, `readIntegration` and `openInEditor` are one call each, and `loadBranchMenu` keeps its own catch without a notice, as before | verified. Residual: removing the old `errorText` line left a double blank line at `with-writes.ts:100-101`. No format check covers `ui/` (`scripts/format.ps1` runs only `dotnet format`), so it fails nothing |
| ANALYSIS-064 | same | **Removed tests, each behaviour still covered once.** (1) `drag-and-drop.spec.ts`'s "names the branch that is checked out first…" is gone. The suffixed merge title is clicked exactly in `integrate.spec.ts:38-46`, and the rebase suffix is asserted in `drag-and-drop.spec.ts:117-136`. (2) `integrate.spec.ts`'s "a merge that stops on conflicts is not an error" is gone, and its one extra assertion now sits in `merge-progress.spec.ts:50` (`repo-notice` count 0) next to the same bar text and count. The unit test `with-integration.spec.ts:31-39` asserts the notice is null for the store's conflicts result, which is the other layer. (3) The Core test of the unreadable file is gone from `OperationFinishTests.cs`. `IntegrationEndpointTests.cs:98-127` asserts the 409, "could not be read", `markers: false` and `mayForce: true`, on Windows by holding the file and elsewhere through `UnixFileMode.None`. (4) The mascot calm and reduced-motion browser tests stay, as the PM decided. **Helpers.** `entryOf` and `mergeInApp` are exported once from `integration.ts:18,64`. `merge-progress.spec.ts` and `mascot-merge.spec.ts` import them, and `startMerge` is now a local wrapper that adds the repository and the wait for the bar. The screenshot spec imports `entryOf` | verified, with three leftovers for the PM. (a) The screenshot spec still writes the merge inline (`drag-and-drop-screenshots.spec.ts:45-46`, `dragAndDrop` plus `menuItem("Merge feature into main")`) instead of `mergeInApp`. That is two lines, and the spec runs only when the screenshot folder is set. (b) The screenshot spec still imports `type Page` (`:1`), which the removed local `entryOf` used. Two double blank lines remain where helpers were removed (`mascot-merge.spec.ts:10-11`, `drag-and-drop-screenshots.spec.ts:16-17`). Playwright does not type-check unused imports here (`ui/tsconfig.spec.json` includes only `src/**`), so nothing fails. (c) Now that one helper carries the notice rule, the unit tests "keeps the backend's words of a refusal" (`with-integration.spec.ts:41`, through `integrate`) and the `openInEditor` half of `:75` check the same `keepGitsWords` path through two methods. The browser test `merge-progress.spec.ts:97` checks the refusal sentence on screen. This is mentioned only; removing the `openInEditor` assertion would save three lines |

## Assessment and limitations

All four findings are corrected as proposed in Analysis 3, and nothing in their behaviour regressed:

- The drag removes every listener it adds, and it marks drop targets once per frame.
- The rule "clear the notice, run, keep git's words" has one implementation. It serves step 8's two methods and step 10's five, with `ConflictMarkersError` still handled before it. `errorText` has one definition.
- The duplicate browser and .NET tests are gone, each behaviour they checked is still covered once, and the shared helpers live in `integration.ts`.

The editor stub is two layers with separate jobs: a context-wide answer that keeps any test from reaching the real editor adapter, and an optional page route that records or refuses. Playwright documents that the page route takes precedence, so their order holds.

The leftovers listed under ANALYSIS-063 and ANALYSIS-064 are cosmetic or two-line items. None of them blocks the trial, and the PM decides whether a later edit picks them up.

Limitations:

- No build, unit test or browser test was run, because QA 4 runs them on this target at the same time. Every outcome here comes from reading the source.
- No performance was measured. ANALYSIS-062 is verified as a change to the source, and the size of its benefit is still the hypothesis from Analysis 3.
- No snapshot of the Analysis 3 tree exists. The state of the untracked files before the fix (`branch-drag.ts`, `with-integration.ts`, `integration.ts`, the step 10 specs) was taken from the locations and quotes in Analysis 3.
- Nothing ran on macOS. The `UnixFileMode.None` branch of the remaining endpoint test is checked only by the macOS CI job.

Unexpected writes: none. The only file written in the change is this report. One documentation lookup went to the Context7 service. It carried only the library name and a generic question.
