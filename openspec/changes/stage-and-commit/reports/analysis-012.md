# Analysis report: stage-and-commit / Analysis 12 (recheck of Build 12)

## Review target

- Reviewer / role: independent code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.352 (Agent SDK subagent), auto mode / `claude-opus-5-5`
- Date: 2026-12-18T13:42Z
- Change root / assignment: `openspec/changes/stage-and-commit` / Analysis 12
- Task and requirement references: task 3.4 (TRIAL-004, TRIAL-005); ANALYSIS-171; [code-diff-view delta](../specs/code-diff-view/spec.md) (Compact rows and whole-file overview; Context and unchanged lines); ledger sections "TRIAL-004 and TRIAL-005" and "Build 12" in [findings](findings.md)
- Scope and relevant neighboring paths: `ui/src/app/layout/diff-view/diff-rows.ts`, `diff-rows.spec.ts`, `diff-view.ts`, `diff-view.html`, `diff-view.scss`, `ui/e2e/code-diff-view.spec.ts`, `src/ZeusApps.Git.Core/Repositories/ChangeReader.cs`, `docs/architecture.md`; neighbors `ui/src/styles/_controls.scss`, `ui/e2e/repository-refresh.spec.ts` (overview use)
- Baseline commit: `549d9d6`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline 549d9d6 -Paths docs,scripts,src,tests,ui` (PowerShell 7). Manifest: M `docs/architecture.md`, M `src/ZeusApps.Git.Core/Repositories/ChangeReader.cs`, M `ui/e2e/code-diff-view.spec.ts`, M `ui/src/app/layout/diff-view/diff-rows.spec.ts`, M `diff-rows.ts`, M `diff-view.html`, M `diff-view.scss`, M `diff-view.ts`. Tracked diff SHA-256 `4b8b7faac251796159b12d41fbf16a6b760360adeec49bec9af93b47c93c7c21`; no untracked files. Summary: `head=549d9d6 baseline=549d9d6 files=8 diff=4b8b7faac251 untracked=0/e3b0c44298fc`, as expected.
- Before/after identity: after the analysis the same command printed `head=549d9d6 baseline=549d9d6 files=8 diff=4b8b7faac251 untracked=0/e3b0c44298fc`. Identical. The only write is this report, under `openspec/`, outside the scoped paths.
- Prior reports / rechecked findings: [Analysis 10](analysis-010.md) (ANALYSIS-171)

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Marks among the rows shown | Inspection of `diff-view.ts:195-222` (`overviewMarkers`) and `diff-rows.ts:121-193` | Positions are `index / rows.length` over `rows()`, which holds every row drawn: shown lines, partly opened runs, fold rows, hunk rows (working tree), and pairs in side by side. Every row is 20 px in the fixed-size virtual list, so a row fraction equals a pixel fraction of the scroll height. Fold and hunk rows break a run of marks. | Correct in both layouts and with partly opened runs; follows every Show more and Show all, because `rows()` depends on `open.folds` |
| Condition for the strip | Inspection of `diff-view.ts:223-228`, `:399-413`, `diff-view.html:143-211`, `diff-view.scss:186-211` | The CDK fixed-size strategy sets the scroll height to `rows × itemSize` with `itemSize = DIFF_ROW_HEIGHT = 20`, the viewport has no padding and `overflow-x: hidden`, so `rows × 20 > clientHeight` is exactly "the view scrolls", not an estimate. Resizes reach `viewportHeight` through the existing `ResizeObserver`. The strip is a flex sibling, so showing it changes the viewport's width and not its height: no measurement loop. The `height === 0` clause is subsumed (see ANALYSIS-191). | Correct; one dead clause and a second rule for whole file (ANALYSIS-191) |
| Unmeasured first frame | Same | `measure()` runs synchronously inside the effect once the viewport exists and forces layout, so height is 0 only before that, or while the view sits in a hidden container (strip shown but invisible; the observer corrects it when it shows). | No defect |
| Cost of recomputing marks | Node 24 with type stripping on a copy of `diff-rows.ts` in a scratch folder, and a copy of the `overviewMarkers` loop; 200,000-line whole-file diff, mean of 10 runs | `unifiedRows` 12.0 ms, `sideBySideRows` 46.1 ms, marks unified 8.9 ms, marks side by side 25.9 ms (8,857 marks). Marks recompute only when `rows()` changes, not on scroll or resize (`showOverview` reads the memoized marks). Before Build 12 the template short-circuited marks outside whole file; now they are computed in every mode, but context rows are few, so the worst case is the whole-file case that already existed. | Measured on Node, not in the browser. No finding |
| Directions of each run | Inspection of `diff-rows.ts:139`; the same copy probed with `unifiedRows` and `sideBySideRows` | Start run `0,7,7,canAbove=true,canBelow=false`; end run `14,21,7,false,true`; no change `0,10,10,false,false` (only Show all); start run partly opened above keeps `true,false`; end run opened fully leaves no row; side by side passes the same fold rows through. The flags come from the planned fold, not the opened part, so they stay stable while a run is opened. | Correct for start, end, between, partly opened, no change and side by side |
| Fold row fit and style | Inspection of `diff-view.scss:435-459`, `:665-694`, `_controls.scss:20-61`; screenshots [dev-012-run-at-end](../screenshots/dev-012-run-at-end.png), [dev-012-context-marks-unified-light](../screenshots/dev-012-context-marks-unified-light.png) | Global `border-box`: 20 px row, 1 px top border, 19 px content, 18 px `button-plain` buttons beside the count. The screenshots show bordered buttons next to the count and only the existing directions. The button and row-shell rules are a copy of the hunk row's (ANALYSIS-192). | Fits; duplication noted |
| ANALYSIS-171 | Inspection of `ChangeReader.cs:19-29`, `docs/architecture.md:208` | See Re-verification | Verified |
| Architecture sentences | `docs/architecture.md:49` against the code | Fold: one 20 px row, small-button style of the hunk row, 20 lines per Show more next to the change on that side, Show all opens the run, `canAbove`/`canBelow` for the ends. Strip: positions among the rows shown, every mode, follows Show more and Show all, left out when the rows fit unless the whole file is on. All match the code. The delta's requirement does not state the fit condition (ANALYSIS-191). | Accurate to the code |
| New tests | Inspection of `diff-rows.spec.ts:118-147`, `code-diff-view.spec.ts:353-387`, `:738-814`, `:816-863`, and the older overview tests at `:647-736` | Unit: start/end, between, partly opened between, partly opened end, side by side. Browser: strip absent when the closed view fits, present after Show more, first mark near the top and second near the bottom of the rows shown, moves on Show all, absent after switching files, two marks in whole file; fold buttons only in existing directions, inside the row, 1 px border, beside the count, at most 18.5 px. The `nth(1)` to `nth(0)` changes still pick the middle run, since the start run lost its Show more below (`fold.txt` changes line 36, so a start run exists). Not proved: a resize that crosses the fit threshold. Repeats: ANALYSIS-193. | Prove TRIAL-004 and TRIAL-005 scenarios; some repetition |
| Format / build / tests | Not run | Assignment: no builds in the worktree; the developer reported build, format, .NET 445, interface 671, Edge 330/61/1 then fixed, WebKit 76/7 | Not performed |

## Findings

### ANALYSIS-191: the strip's condition has a dead clause and a second rule for whole file, and the delta does not state the condition

- Severity: suggestion
- Related task / requirement: task 3.4, TRIAL-004; delta "Compact rows and whole-file overview"
- Locations: `ui/src/app/layout/diff-view/diff-view.ts:223-228`; `docs/architecture.md:49`; `openspec/changes/stage-and-commit/specs/code-diff-view/spec.md:6`
- Observation: `showOverview` returns `wholeFile === true || height === 0 || rows × 20 > height` after checking that marks exist.
  - `height === 0` is dead. Marks exist only if rows exist, so with height 0 the third clause is already true.
  - `wholeFile === true` keeps step 3's rule beside the new one. A short file shows the strip in whole-file mode but not in context mode, although all rows are visible in both. So turning Whole file on and off for a short file makes the strip appear and disappear, and the code column shifts by 18 px, with no change shown that the user cannot already see.
  - The delta's requirement says the strip marks changes "whether the view shows the changes with context, more context or the whole file", and it does not say that the strip is left out when the rows fit. Only the scenario "until the view scrolls" and the architecture note say so. The existing test at `code-diff-view.spec.ts:653` (no strip in context mode for a 100-line file that fits) depends on the fit rule.
- Proposed improvement and benefit: one rule in every mode, `overviewMarkers().length > 0 && rows().length * rowHeight > viewportHeight()`. This removes two clauses and the whole-file exception from the architecture sentence. Add "while the rows do not fit the view" to the delta's requirement, so spec, architecture and code agree. If the PM prefers to keep the whole-file exception, drop only the `height === 0` clause and write the exception into the delta.
- Behavior-preservation risks: with the single rule, a whole-file diff that fits the viewport loses its strip. The existing whole-file tests use 100 to 1,000 lines and overflow, so none of the tests read here depends on the exception. Dropping only `height === 0` changes nothing.
- Evidence type: source observation
- Verification / measurement plan: `npm test` in `ui/`, then `code-diff-view`, `repository-refresh` and `stage-and-commit-lines` in the browser suite.
- Relationship: new in Build 12

### ANALYSIS-192: the fold row copies the hunk row's shell and button rules

- Severity: suggestion
- Related task / requirement: TRIAL-005; delta "Context and unchanged lines" ("the app's shared style for small buttons")
- Locations: `ui/src/app/layout/diff-view/diff-view.scss:435-459` and `:665-694`
- Observation: the comment at `:435` says the fold row takes "the height and button style of the hunk row". It does this by repeating `button { height: 18px; padding: 0 6px; font-size: var(--text-xs); }` and the row shell (`display: flex; align-items: center; gap: var(--space-2); padding: 0 var(--space-2) 0 54px; box-sizing: border-box; overflow: hidden;`, top border) in a second block. No shared small-button mixin exists in `_controls.scss`, so the two copies of the "small button" are the only definition. A later change to one row's buttons would split the style that the delta asks to be shared.
- Proposed improvement and benefit: one grouped rule `.hunk-row, .fold-actions { … }` and `.hunk-row button, .fold-actions button { … }`. Keep only the backgrounds, `justify-content` and the fold's `white-space`, `color` and `font-size` apart. About 8 lines fewer, and one place for the shared small-button style.
- Behavior-preservation risks: none if the declarations stay the same. Selector specificity is equal for both blocks.
- Evidence type: source observation
- Verification / measurement plan: the fit test at `code-diff-view.spec.ts:816` and the hunk-row tests in `stage-and-commit-lines.spec.ts` pass unchanged; compare `dev-012-run-at-end` with a new capture.
- Relationship: new in Build 12

### ANALYSIS-193: the new browser tests repeat behavior already proved elsewhere

- Severity: suggestion
- Related task / requirement: task 3.4; project facts "One test per behavior"
- Locations: `ui/e2e/code-diff-view.spec.ts:756-797` (theme loop and geometry check), `:718-720` (the same geometry check in the whole-file test); `ui/src/app/layout/diff-view/diff-rows.spec.ts:141-146` and `code-diff-view.spec.ts:827-836` (side-by-side directions)
- Observation:
  - The marks test repeats all its behavior checks (fit, positions, Show all, geometry) in light and dark. The theme changes neither the rows nor the condition. Only the four screenshots need both themes, and the whole-file test already checks the colors in both themes.
  - Each of its four iterations repeats the strip's geometry and `pointer-events` check, which belongs to the same element and CSS as the whole-file test's check at `:718-720` and does not depend on the mode.
  - The side-by-side direction check exists twice. The unit test `offers the same in the side by side layout` checks a pass-through (`sideBySideRows` copies fold rows from `unifiedRows`), and the browser fit test checks the same buttons in side by side.
- Proposed improvement and benefit: run the marks assertions once per layout and switch the theme only for the screenshots. Drop the geometry check from the new test. Drop either the side-by-side unit test or the side-by-side direction assertions in the browser test (keep the browser fit geometry). About half the run time of the new marks test, and one place per behavior.
- Behavior-preservation risks: none for the product; the screenshots stay.
- Evidence type: source observation
- Verification / measurement plan: the trimmed tests still fail against `549d9d6`'s parent behavior (strip only in whole file; Show more above on the end run).
- Relationship: new in Build 12

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-171 | `head=549d9d6 baseline=549d9d6 files=8 diff=4b8b7faac251 untracked=0/e3b0c44298fc` | `ChangeReader.cs:19-29`: the inner `if (plan.IncludeUntrackedFiles)` and its braces are gone. The untracked loop sits directly under the outer condition, with the same body, so behavior is unchanged. `docs/architecture.md:208` now reads "The unstaged list adds …" and "The staged list does not need this, because the staged side compares object IDs, which the diff reads the same way", as recommended. | verified |
| TRIAL-004 | same | Marks are drawn from `rows()` in every mode and follow Show more and Show all in both layouts. They are left out while the rows fit, which matches the scenario's "until the view scrolls". The browser test proves positions among the rows shown and switching files. See ANALYSIS-191 for the condition's form and spec wording. | verified for the code; QA owns the trial view |
| TRIAL-005 | same | Fold row with the count and bordered 18 px buttons beside it inside a 20 px row. Only the existing directions: start run Show more above and Show all, end run Show more below and Show all, no-change file Show all only. Checked by inspection, a probe on a copy of `diff-rows.ts`, and the screenshots. Duplication in ANALYSIS-192. | verified for the code; QA owns the trial view |

## Assessment and limitations

Build 12 meets the delta for TRIAL-004 and TRIAL-005 and clears ANALYSIS-171 as recommended.

- The marks' positions are exact among the rows shown in both layouts and with partly opened runs.
- The fit test is exact, not an estimate, because the virtual list fixes the scroll height at rows × 20 px.
- Resizes are observed, and the first-frame case cannot leave a wrong state.
- Recomputing the marks costs less than recomputing the rows and happens only when the rows change.
- The direction flags are right for every run shape probed.

The three findings are suggestions about simpler forms and repetition: one condition for the strip and the spec sentence for it (ANALYSIS-191), one shared small-button rule (ANALYSIS-192), and fewer repeated test checks (ANALYSIS-193). None of them blocks the build.

Limitations:

- No build, format or test suite was run, per the assignment. The timing is from Node 24 on a copy of the row functions, not from the browser.
- Not checked: a narrow window where the fold row's buttons are clipped by `overflow: hidden`.
- Not checked: the 1 px rounding of `clientHeight` at fractional zoom. It can matter only when the content height is within a pixel of the viewport.
- Unexpected writes: none.
- Decision for the PM: keep or drop the whole-file exception in ANALYSIS-191, and align the delta's requirement text with the choice.
