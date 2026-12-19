# Analysis report: sticky-group-headers / Analysis 1

## Review target

- Reviewer / role: code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, subagent in auto mode, `claude-opus-5-5`
- Date: 2026-12-19T18:55Z
- Change root / assignment: `openspec/changes/sticky-group-headers` / Analysis 1 (completion tier, focused on the list's new scroll tracking and overlay header)
- Task and requirement references: tasks 1.1 and 1.2 in [tasks.md](../tasks.md); "Working tree changes" in [specs/changed-files/spec.md](../specs/changed-files/spec.md), scenarios "Long unstaged group" and "Next group arrives"; Build 1 in [findings.md](findings.md)
- Scope and relevant neighboring paths: `ui/src/app/layout/file-list/file-list.ts`, `file-list.html`, `file-list.scss`, `ui/e2e/sticky-group-headers.spec.ts`; read for context: `ui/src/app/layout/file-list/file-rows.ts`, `ui/src/app/shared/menu-target.ts`, `ui/src/app/layout/details-panel/details-panel.{html,scss}`, `ui/src/app/core/themes/theme-mapping.ts`, `@angular/cdk` 21.2.14 `fesm2022/scrolling.mjs` and `_directionality-chunk.mjs`, `docs/development.md`, `docs/architecture.md`
- Baseline commit: `f0801a0`
- Implementation identity (before): `pwsh scripts/review-identity.ps1 -Baseline f0801a0 -Paths docs scripts src tests ui`: HEAD `0d77476ae42acb74152b3dc070f3ead9ee39b94d`; manifest `A ui/e2e/sticky-group-headers.spec.ts`, `M ui/src/app/layout/file-list/file-list.html`, `M ui/src/app/layout/file-list/file-list.scss`, `M ui/src/app/layout/file-list/file-list.ts`; tracked diff SHA-256 `a514af3a322886603166aadf6eaa2b6a5b401f9a8786972e412be49a64df99fd`; no untracked files. Summary: `head=0d77476 baseline=f0801a0 files=4 diff=a514af3a3228 untracked=0/e3b0c44298fc`
- Before/after identity: after the analysis the same command printed `head=0d77476 baseline=f0801a0 files=4 diff=a514af3a3228 untracked=0/e3b0c44298fc`, identical. Outside the scoped paths the change root holds other roles' files (modified `reports/findings.md`, `reports/evidence/`, `screenshots/qa-001-*`); the analyzer wrote none of them.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Baseline unit suite | `npm test` in `ui/` of a disposable copy (`git archive 0d77476 ui`, no `.git`, `node_modules` linked to the worktree's), below-normal priority | check-boundaries, node script tests, `ng test`: 46 files, 751 tests passed | Passed. No unit test covers `FileList` (no component spec exists); the new behavior is covered only by the browser spec |
| Performance: work per scroll event | Scratch spec in the disposable copy (jsdom, Angular dev mode, so `detectChanges` includes the check-no-changes pass) that mounts `FileList`, makes the viewport render 40 rows, then sets the private `scrollOffset` signal and calls `detectChanges` | 39 calls of `menuTargetOf` per offset change; refresh per offset change at 3,102 rows: 1.51 ms with 0 marked rows, 140.76 ms with 30, 144.35 ms with 300, 721.76 ms with 3,000 | Measured in jsdom, not in WebView2. See ANALYSIS-001, ANALYSIS-002 |
| Mutation: equality on `sticky` | Same spec with `computed(..., { equal: (a, b) => a?.row === b?.row && a?.push === b?.push })` | 0 calls of `menuTargetOf` per offset change; refresh 0.05 ms (0 marked), 0.05 ms (30), 0.07 ms (300), 0.12 ms (3,000); pinned node kept between offsets in both variants | Measured; supports ANALYSIS-001. The copy was restored and then deleted |
| Cost of finding the current group | Same spec, 20,002 rows (10,000 unstaged, 10,000 staged), 2,000 offsets each | `sticky()` per offset: 26–63 µs with the top in the first group, 45–140 µs in the last group (three runs, the first one cold) | Measured in jsdom; under a frame budget but linear in rows. See ANALYSIS-004 |
| Correctness at group edges and push-out math | Same spec, offsets around the Staged header at row 10,001 | offset 0 → none; 1 → Unstaged/push 0; next−26 → push 0; next−25 → 1; next−1 → 25; next → 26 (fully out); next+1 → Staged/push 0 | Correct. `measureScrollOffset` clamps negative (elastic) offsets to 0, so rubber-band scrolling cannot pin a header |
| Change detection and leaks on destroy | Source reading of `file-list.ts:109-125` and CDK `scrolling.mjs:309-323, 785-811` | The effect's `onCleanup` unsubscribes and disconnects on re-run and on destroy; `_elementScrolled` also completes on the viewport's destroy. The application is zoneless (no `zone.js` in the build), so the signal write outside Angular's zone schedules a tick, at most one per frame. Writing signals in an effect is allowed in Angular 21 | No leak. The synchronous `measure()` call reads `Directionality.valueSignal` through `measureViewportOffset`, so the effect also depends on the text direction; harmless (direction never changes) and folded into ANALYSIS-005 |
| Overlay width and scrollbar measurement | Source reading of `file-list.ts:115`, `file-list.html:102`, `file-list.scss:1-4, 290-302` | `offsetWidth − clientWidth − 2` is the classic scrollbar width when the viewport has its 1 px border; 0 with overlay scrollbars | See ANALYSIS-006. Not tried on a Mac or at fractional zoom |
| Pointer and wheel input over the overlay | Source reading: `.sticky-clip` is a sibling of `cdk-virtual-scroll-viewport`, not inside the scroll container | Wheel scrolling chains from the event target through its ancestors; the viewport is not an ancestor of the overlay | See ANALYSIS-003. No browser run (assignment) |
| Shared template, ids and accessibility | Source reading of `file-list.html:101-124` | The `groupContent` template has no `id`; test ids get a `-sticky` suffix, so no duplicate ids and no strict-mode clash in other specs (they locate `file-group`, `group-count`, `stage-all`, which keep their names). The buttons keep `tabindex="-1"`, so the focus order is unchanged | Accessibility tree duplication and focus loss on click: ANALYSIS-007 |
| `reveal` reserving a row | Source reading of `file-list.ts:359-369`, worked through the browser keyboard test's offsets | Upward: the row lands just below the pinned header; for the first row of a group the real header is at the top and the previous group's copy is pushed fully out (push 26). Downward: unchanged, the bottom is not covered. Without groups `cover` is 0, so commit, stash and All files lists behave as before. Near a boundary, while the copy is partly pushed out, `cover` still reserves a full row: one row more than needed, harmless | No finding |
| Tests that cannot fail | Mutations reasoned against `ui/e2e/sticky-group-headers.spec.ts` (browser runs not allowed in this assignment) | `<=` instead of `<` in the group test fails line 58; removing `cover` leaves the ArrowUp row under the header at offset 2,600, failing line 107; removing the background fails line 67; a broken Stage all fails lines 86-87. A `push` of always 0 passes all six tests | Every assertion can fail; the push-out is not asserted (ANALYSIS-008). The opacity regex only catches alpha 0, but `--surface-muted` is opaque in both token sets and in mapped color themes (`mix` of opaque colors) |
| Test duplication | Reading the spec's loops | The three behavior tests run once per theme; only the screenshot and the opacity check depend on the theme | ANALYSIS-008 |
| Simpler alternatives | Source reading of CDK's viewport template and scroll strategy | `position: sticky` inside the content wrapper is offset by the wrapper's `translateY` and needs its own tracking of the rendered offset; `scrolledIndexChange` gives the first visible row but not the pixel offset that the push-out needs. Keeping the overlay outside the scroller is a reasonable choice; its costs are ANALYSIS-003 and ANALYSIS-006. A JavaScript-positioned overlay also follows the scroll on the main thread, while the rows move on the compositor, so during a fast scroll through a boundary the push-out may lag the arriving header by a frame (hypothesis, not measured) | No separate finding |
| Architecture | Against `docs/development.md` and `docs/architecture.md` | The change stays inside the presentational `FileList`: no store or backend access, and the boundary check passed | No drift |

## Findings

### ANALYSIS-001: Each scroll frame with a pinned header refreshes every rendered row

- Severity: warning
- Related task / requirement: task 1.1 ("check the virtual scrolling of large lists still works"); Working tree changes
- Locations: `ui/src/app/layout/file-list/file-list.ts:58-74` at `0d77476`; template reads at `ui/src/app/layout/file-list/file-list.html:101-107`
- Observation: `sticky` returns a new object for every offset, so every scroll event while a header is pinned marks the template dirty and refreshes the whole `FileList` view with all its rendered rows. Before the change, rows were refreshed only when the CDK changed the rendered range (about every 200 px with `minBufferPx="200"`) or an input changed. Measured in jsdom: 39 row bindings of `menuTargetOf` run per offset change; a refresh costs 1.5 ms with nothing marked and 141 ms with 30 marked rows in a 3,102-row list (dev mode), because of ANALYSIS-002.
- Proposed improvement and benefit: give the computed an equality, `{ equal: (a, b) => a?.row === b?.row && a?.push === b?.push }` (one line). Within a group, scrolling then refreshes nothing; only the 26 px of a push-out and a group change refresh the view. With this mutation the measured refresh fell to 0.05–0.12 ms and 0 row bindings, for every marked-set size.
- Behavior-preservation risks: none for the visible header: `row` is the same object as long as `rows()` is unchanged, and a refresh of the rows gives a new `row` object, so counts and button states still update. The pinned node was kept between offsets in both variants.
- Evidence type: measured result (jsdom, Angular dev mode); the frame rate in WebView2 is a performance hypothesis
- Verification / measurement plan: the existing browser spec still passes; optionally count template refreshes with Angular DevTools' profiler while wheel-scrolling a 3,000-file working tree in Edge, before and after
- Relationship: amplifies ANALYSIS-002

### ANALYSIS-002: The menu target binding costs rows × marked for every marked rendered row (existing code, amplified)

- Severity: suggestion
- Related task / requirement: task 1.1 (virtual scrolling of large lists); not introduced by this change
- Locations: `ui/src/app/layout/file-list/file-list.html:15` (`[menuTarget]="menuTargetOf(row)"`), `ui/src/app/layout/file-list/file-list.ts:205-215` at `0d77476`
- Observation: every refresh evaluates `menuTargetOf(row)` for each rendered row; for a marked row with more than one mark it runs `entriesOf`, which filters all rows with `marked.includes(...)`. With 30 marked rows of a 3,102-row list one refresh took 141 ms in jsdom (dev mode), with 3,000 marked 722 ms. The menu reads its target only when it opens (`docs/architecture.md`, Context menus), so the eager work is wasted. Shift+click over a long unstaged group is enough to reach this.
- Proposed improvement and benefit: build the marked entries once, in a `computed` from `rows()` and `marked()` with a `Set`, and let `entriesOf` return it for a marked row; `isMarked` can use the same `Set`. Each refresh then costs O(rendered rows). With ANALYSIS-001 fixed the cost stays only at rendered-range changes and push-outs, so this is independent and can wait for triage.
- Behavior-preservation risks: the order of the entries (rows order) and the one-group rule must stay; the context menu and the Stage and Unstage buttons of marked rows use them.
- Evidence type: measured result (jsdom, dev mode) for the refresh cost; source observation for the cause (cost appears only when rows are marked)
- Verification / measurement plan: the existing multi-select browser specs; repeat the jsdom refresh measurement with 30 and 3,000 marked rows
- Relationship: amplified by ANALYSIS-001

### ANALYSIS-003: The mouse wheel does nothing over the pinned header

- Severity: warning
- Related task / requirement: task 1.1; Working tree changes ("stays at the top of the list while the group's entries scroll under it")
- Locations: `ui/src/app/layout/file-list/file-list.html:101-113`, `ui/src/app/layout/file-list/file-list.scss:290-302` at `0d77476`
- Observation: `.sticky-clip` is drawn over the list but is a sibling of the scroll container. A wheel or touchpad scroll whose pointer is over the top 26 px of the list targets the overlay, and scrolling chains to the overlay's ancestors, which do not include the viewport. The first wheel step near the top pins the header under the pointer; once the browser's wheel latching ends, further steps there no longer scroll the list (or scroll an ancestor that overflows). Before the change the top row was part of the list and scrolled it.
- Proposed improvement and benefit: forward wheel events from `.sticky-clip` to the viewport, for example `(wheel)="scrollList($event)"` with `element.scrollBy({ top: event.deltaMode === 1 ? event.deltaY * FILE_ROW_HEIGHT : event.deltaY })` and `preventDefault()`. That takes a few lines and keeps the overlay design. `pointer-events: none` is not a good fix: a click on the header would then choose the hidden file row under it.
- Behavior-preservation risks: horizontal wheel deltas and page-mode deltas (`deltaMode === 2`) need a sensible mapping. The Stage all button must keep receiving clicks.
- Evidence type: source observation plus browser scroll-chaining rules; not run (no browser runs in this assignment)
- Verification / measurement plan: one browser check (QA can run it): scroll so that the header is pinned, move the mouse over it, `page.mouse.wheel(0, 260)`, and expect the list's `scrollTop` to grow
- Relationship: none

### ANALYSIS-004: One list of group positions would replace two full scans

- Severity: suggestion
- Related task / requirement: task 1.1
- Locations: `ui/src/app/layout/file-list/file-list.ts:58-75` at `0d77476`
- Observation: `sticky` walks the rows from 0 to the first group header below the offset on every scroll event. That is the whole list when the top is in the last group, and in every list without groups, where nothing is ever found (commit, stash, compare and All files lists, which can hold thousands of rows). `hasGroups` scans the rows a second time. Measured 45–140 µs per offset with the top in the last group of 20,002 rows (jsdom).
- Proposed improvement and benefit: one `computed` of the indices of the group rows (at most three), from which `sticky` takes the last one above the offset and the next one, and `hasGroups` becomes `starts.length > 0`. The effect can also skip writing `scrollOffset` when there are no groups, so lists without groups stop scheduling a tick per scroll frame. The per-scroll work becomes independent of the list's length, with fewer lines than today.
- Behavior-preservation risks: the strict `<` at the header's own offset (no copy at offset 0 or exactly at a header) and the push value must stay as measured above.
- Evidence type: measured result for the scan cost (jsdom); the benefit in WebView2 is a performance hypothesis (small)
- Verification / measurement plan: the existing browser spec; the edge values above as a quick check
- Relationship: none

### ANALYSIS-005: The scroll handler measures the scrollbar and the viewport position on every event

- Severity: suggestion
- Related task / requirement: task 1.1
- Locations: `ui/src/app/layout/file-list/file-list.ts:109-125` at `0d77476`; `@angular/cdk` 21.2.14 `fesm2022/scrolling.mjs:785-811`
- Observation: `measure` runs for both scroll and resize. On each scroll it reads `offsetWidth` and `clientWidth`, and `viewport.measureScrollOffset()` also calls `getBoundingClientRect` twice through `measureViewportOffset` (always 0 here, because the viewport is its own scroller). The scrollbar width changes only on a resize or when the scrollbar appears, which the `ResizeObserver` already reports (the content box excludes the scrollbar). Because `measure()` runs synchronously inside the effect, the effect also tracks `Directionality.valueSignal`.
- Proposed improvement and benefit: on scroll, set `scrollOffset` from `element.scrollTop`; measure the scrollbar only in the `ResizeObserver` callback; wrap the first call in `untracked`. That means fewer layout reads per frame, and the effect depends only on the viewport.
- Behavior-preservation risks: the ResizeObserver must still run once at start, which it does on `observe()`.
- Evidence type: source observation; the cost is a performance hypothesis (likely small, since the layout is normally clean during a scroll)
- Verification / measurement plan: existing browser spec; optional Edge performance trace of a wheel scroll for forced layouts in the scroll handler
- Relationship: can be done together with ANALYSIS-004

### ANALYSIS-006: The overlay's right edge depends on rounded widths and a 1 px border written in three places

- Severity: suggestion
- Related task / requirement: task 1.1 ("inside the border, left of the scrollbar"); macOS policy in `AGENTS.md`
- Locations: `ui/src/app/layout/file-list/file-list.ts:115` (`- 2`), `ui/src/app/layout/file-list/file-list.html:102` (`+ 1`), `ui/src/app/layout/file-list/file-list.scss:290-298` (`top: 1px; left: 1px`) at `0d77476`
- Observation: `offsetWidth` and `clientWidth` are integers, so at a fractional zoom or display scale the measured scrollbar can be off by one pixel, leaving a 1 px sliver of the row beside the header or covering 1 px of the scrollbar (hypothesis). With macOS overlay scrollbars the width is 0, so the header spans the full width and covers the top 27 px of the overlay scrollbar while it shows (hypothesis; not tried on a Mac). The border width is repeated in the stylesheet, the template and the code.
- Proposed improvement and benefit: either record a one-line known limitation (cosmetic, preferred under the project's scope of robustness), or compute `right` from fractional rectangles (`viewport.getBoundingClientRect().right − contentWrapper.getBoundingClientRect().right`), which also removes the hard-coded border in the code.
- Behavior-preservation risks: none for function; the header's look on Windows at 100% is already confirmed by the screenshots.
- Evidence type: source observation; both visual effects are hypotheses
- Verification / measurement plan: the macOS tester looks at the pinned header while scrolling; on Windows, a screenshot at 125% display scale
- Relationship: none

### ANALYSIS-007: Screen readers get the pinned copy as well, and a click on it takes the focus out of the list

- Severity: suggestion
- Related task / requirement: task 1.1
- Locations: `ui/src/app/layout/file-list/file-list.html:101-113` at `0d77476`
- Observation: `role="presentation"` on the pinned row's `div` changes nothing for its contents, so the copy (title, count, a second "Stage all" or "Unstage all" button) is in the accessibility tree, after the listbox in reading order. While the real header is still rendered in the buffer (up to about 400 px after it scrolls off), both copies are present. There are no duplicate ids and the focus order is unchanged (the buttons keep `tabindex="-1"`). A click on the copy's text lands outside the focusable viewport, so the list loses focus and the arrow keys stop working until the list is clicked again, which a click on the real header did not do.
- Proposed improvement and benefit: `aria-hidden="true"` on `.sticky-clip` (allowed, because its button is not in the tab order), and `(mousedown)="$event.preventDefault()"` on it to keep the focus where it was.
- Behavior-preservation risks: `preventDefault` on `mousedown` must not stop the button's `click`. It does not, but check Stage all from the pinned header still works (the browser spec covers it).
- Evidence type: source observation
- Verification / measurement plan: the existing browser spec; optionally a check that the list keeps focus after a click on the pinned title
- Relationship: none

### ANALYSIS-008: The behavior tests run twice for the themes, and the push-out is not asserted

- Severity: suggestion
- Related task / requirement: task 1.2; project facts "One test per behavior"
- Locations: `ui/e2e/sticky-group-headers.spec.ts:46-110` at `0d77476`
- Observation: the three behavior tests (pinning and replacement in the list and in the tree, the keyboard test) run once per theme, so six browser tests per engine, each building a 260-file repository. Only the screenshot (lines 69-72) and the opacity check (line 67) depend on the theme. Separately, no test asserts a partly pushed header: a mutation that sets `push` to 0 passes all six. The push math itself was verified by measurement in this analysis.
- Proposed improvement and benefit: run the behavior tests once (for example in the light theme) and take the dark screenshots in one small test, or switch `colorScheme` inside one test before the second screenshot. That removes three browser tests per engine (six runs per suite), which matters because the user reports the machine lagging during the suite. A push-out assertion is optional: the spec only requires that the next header takes the previous one's place, and a review does not request tests for suggestions.
- Behavior-preservation risks: the review screenshots for both themes must still be produced when `SWITCHYARD_SCREENSHOT_DIR` is set.
- Evidence type: source observation
- Verification / measurement plan: the browser spec's test count drops from 6 to 3 or 4 per engine with the same screenshots
- Relationship: none

## Re-verification

No findings to recheck in this round.

## Assessment and limitations

The scroll tracking is correct: the current group, the strict edge at a header's own offset, the push-out values and `reveal` in both directions and without groups all behave as intended, and the effect cleans up on destroy. The overlay keeps the change inside the presentational list, and no simpler approach clearly beats it with this virtual list. The two warnings are ANALYSIS-001, a one-line equality that removes a per-frame refresh of every rendered row (measured), and ANALYSIS-003, the wheel dead zone over the pinned header (not run; QA can confirm with one wheel step). ANALYSIS-002 is existing code, which ANALYSIS-001 makes worse. The other findings are small simplifications, cosmetics and test economy.

Limitations: no browser runs, as the assignment set; all performance numbers come from jsdom in Angular dev mode inside the unit test runner, at below-normal priority, and are not WebView2 frame times. The macOS and high-DPI effects in ANALYSIS-006 and the main-thread lag of the push-out are hypotheses. Mutations and measurements ran only in a disposable copy (`git archive`, no `.git`) under the session scratch folder, which was deleted afterwards together with its link to `node_modules`. Every process the analyzer started exited before the end of the analysis. The analyzer wrote nothing in the worktree except this report. The orchestrator owns triage and ledger status.
