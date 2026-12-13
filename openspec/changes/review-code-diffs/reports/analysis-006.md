# Analysis report: review-code-diffs / A6

## Review target

- Reviewer / role: delegated assignment A6 / code-analyzer.
- Client / version / mode / model (resolved ID): Windows Codex CLI 0.177.4 / delegated session, high reasoning, role default / `gpt-6.1-sol` (assignment-provided identity).
- Date: 2026-12-13T13:00:23Z.
- Change root / assignment: `openspec/changes/review-code-diffs` / A6 independent integrated milestone and combined review.
- Task and requirement references: [tasks](../tasks.md) 3.8–3.14; [design](../design.md) decisions 13 and 14; [changed files](../specs/changed-files/spec.md), [diff view](../specs/code-diff-view/spec.md), [comparison](../specs/commit-comparison/spec.md), [refresh](../specs/repository-refresh/spec.md), and [graph](../specs/commit-graph/spec.md). Read the proposal, roadmap and development/architecture rules.
- Scope and relevant neighboring paths: all 23 manifest paths below, plus file-list tree construction, change-target planning, Git command/streaming adapters, store refresh and comparison integration. A4/A5 findings have no open IDs assigned for recheck; unaffected conclusions carry forward with the limitations below.
- Baseline commit and HEAD: `34dce542ede3d44200d15aa78cee195a97fc92e0`.
- Identity command before and after analysis: `./scripts/review-identity.ps1 -Baseline 34dce54 -Paths ui src tests docs scripts`.
- Tracked diff SHA-256, both times: `c1cdc7c74f0eff2c8c408b7d067982ea0c51bdde953753a874176de339408936`.
- Untracked SHA-256, both times: `ui/e2e/raster-image-preview.spec.ts` = `9ab315d2903aa8d4d41abeacff70ad48bbc8467690e0c9d5a79526ed897102f5`.
- Summary, both times: `head=34dce54 baseline=34dce54 files=23 diff=c1cdc7c74f0e untracked=1/1a1e5ff7fd24`. HEAD, manifest and hashes matched; no unexpected implementation writes.
- Prior reports: [analysis-004](analysis-004.md), [analysis-005](analysis-005.md). No assigned existing finding recheck.

The before/after manifest was identical:

```text
? ui/e2e/raster-image-preview.spec.ts
M docs/architecture.md
M src/ZeusApps.Git.Core/Repositories/FileDiff.cs
M src/ZeusApps.Git.Core/Repositories/FileDiffReader.cs
M src/ZeusApps.Git.Server/Repositories/ChangeEndpoints.cs
M tests/ZeusApps.Git.Tests/ChangeEndpointTests.cs
M tests/ZeusApps.Git.Tests/FileDiffReaderTests.cs
M ui/e2e/changed-files.spec.ts
M ui/e2e/code-diff-view.spec.ts
M ui/e2e/measure-diffs.spec.ts
M ui/e2e/repository-refresh.spec.ts
M ui/src/app/core/repository-types.ts
M ui/src/app/layout/details-panel/details-panel.html
M ui/src/app/layout/details-panel/details-panel.scss
M ui/src/app/layout/details-panel/details-panel.ts
M ui/src/app/layout/diff-view/diff-rows.spec.ts
M ui/src/app/layout/diff-view/diff-rows.ts
M ui/src/app/layout/diff-view/diff-view.html
M ui/src/app/layout/diff-view/diff-view.scss
M ui/src/app/layout/diff-view/diff-view.ts
M ui/src/app/state/with-changes.ts
M ui/src/app/state/with-diff.spec.ts
M ui/src/app/state/with-diff.ts
```

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Folding correctness | Imported the actual `diff-rows.ts` module with `node --experimental-strip-types`; repeated the component's exact length argument through `openFold` and `unifiedRows` | A 100-line hidden gap progresses 100, 80, 60, 40, 20, 20, 20, 20; the last 20 never open through either incremental direction | ANALYSIS-100. Browser coverage currently exercises one click from each edge and then Show all; pure-function coverage supplies the correct fixed original length rather than the component's shrinking argument. |
| First horizontal input and resizing | Standalone Node/Playwright probe with its own existing Release backend, disposable data directory, temporary real-git repository and headless installed Edge; no shared suite outputs | First-open thumb exists and a first drag moves from offset 0 to 1092. Unified rail resized from 800 to 360 to 1060 px, but thumb remained 13.7363% | Initial drag passed on the probe. Resize fails: ANALYSIS-101. |
| Widest rendered line | Same independent browser probe; file contains a 150-CJK-character line and a longer-by-character-count mostly ASCII line | At maximum split offset 964, the CJK line's right edge is 1796.8 while its pane ends at 1325; approximately 472 px remain inaccessible | ANALYSIS-102. Both layouts use the same underestimated width calculation. |
| Wheel correctness and simplification | Separate independent backend/browser session and temporary real-git repository; actual `page.mouse.wheel(100, 0)` over code, starting at horizontal offset 0 | Unified result 100 px; side-by-side result 200 px | ANALYSIS-103. Duplicated pane and parent handlers are one concrete removal opportunity. |
| Overview, compact rows and virtualization | Inspected full row construction, overview run aggregation, 20 px row constant/styles, viewport sizing, refresh anchor and measurement-probe changes | Markers use complete rendered rows rather than mounted virtual DOM; adjacent changed rows aggregate into runs and replacements retain both colors. Styles and viewport use 20 px; graph/file-list row constants remain unchanged | No additional source-level finding. PM owns the requested fresh 100,000-line measurement; no new performance budget claim is made here. |
| Tree controls and navigation | Inspected allFolderKeys, store update, listRows/treeRows and previous/next navigation | Collapse keys include ancestors and hidden descendants per current group; Expand all clears them; neither operation mutates chosen file or open diff; navigation still uses the expanded file order and reveals ancestors | No additional finding. QA owns browser/keyboard execution. |
| Raster versions, bounds and read-only design | Inspected FileDiffReader, ChangePlan, private-index use, DTO/types, UI failure state, browser scenarios and real-git tests | Reads select existing raw old/new blob IDs, index for staged/unstaged left, current regular file for working right, and stash pass IDs. Per-side 5 MiB bounds and allowed byte signatures gate optional images; regular-mode checks and component-by-component link rejection protect working-image reads. No new mutation command or external image URL is introduced | No material new image finding. Source inspection is not an independent full image/backend test run. Decode failure keeps the usable other side and binary sizes. |
| Refresh and comparison regressions | Inspected store rereads, query-driven viewport subscription/cleanup, anchor restoration, comparison target construction and image swap/refresh scenarios | A5's viewport lifetime mechanism remains; reduced row height is used by scrolling/restoration; images follow the same target and refresh pipeline; comparison selection/reconciliation code is unchanged in this target | Carry forward A5's unaffected assessment. Existing prior measurements are not represented as fresh runtime checks. |
| Library documentation | `npx ctx7@latest library Angular "Angular signals computed dependencies memoization equality changes reading non-signal DOM layout properties inside computed ResizeObserver render timing"`; two `docs /angular/angular/v21.2.25` queries about computed dependencies | CLI resolved the installed Angular version. Documentation results primarily covered reactive-context purity and did not directly answer the DOM-layout invalidation detail | Three-command limit respected. The resize finding rests on observed browser state and concrete source, not a claim that the returned excerpts established invalidation semantics. |
| Target stability | Review identity command before and after | Identical HEAD, manifest, tracked diff and untracked content hash | Passed. This report is the only persistent reviewer write. |

## Findings

### ANALYSIS-100: Repeated incremental fold expansion stalls before the gap is fully revealed

- Severity: warning.
- Related task / requirement: 3.10; diff-view context and unchanged lines; design decision 13.
- Locations at reviewed identity: `ui/src/app/layout/diff-view/diff-view.ts:308`, `:310`; `ui/src/app/layout/diff-view/diff-rows.ts` openFold/unifiedRows; `ui/src/app/state/with-diff.ts:104`.
- Observation: `fold.end - fold.start` already equals the remaining hidden length. Adding `fold.hidden` doubles that remaining length; it does not recover the original gap length expected by openFold. openFold then subtracts the lines previously opened from this shrinking value. The actual pure-module probe on a 100-line gap leaves 20 lines permanently hidden after four clicks; later clicks add zero. A 34-line gap reveals 20, then 8, then stalls with 6. The same wiring serves above, below, mixed directions and both layouts.
- Proposed improvement and benefit: pass the actual original fold length, or pass the remaining length under an explicit contract that does not subtract already opened lines twice. Keep the existing single fold-state mechanism. This restores repeated reveal and short-gap clamping.
- Behavior-preservation risks: preserve the corrected edge direction, original stable fold ID, mixed clicks, leading/trailing folds and Show all. Avoid using an index from already folded display rows as an original line count.
- Evidence type: executed actual row module plus source observation.
- Verification / measurement plan: exercise the component/store argument path until a 34-line and 100-line gap disappear, including mixed directions, in the existing browser scenario or an appropriately focused component/store regression. The existing helper-only fixed-length assertions do not cover the faulty call site.
- Relationship: new A6 finding.

### ANALYSIS-101: Resizing leaves the Windows horizontal thumb with obsolete geometry

- Severity: warning.
- Related task / requirement: 3.12; reachable draggable scrollbar; design decision 13.
- Locations at reviewed identity: `ui/src/app/layout/diff-view/diff-view.ts:60`, `:93`, `:200`, `:286`.
- Observation: horizontalThumb reads rail clientWidth/scrollWidth from the DOM, but its reactive dependencies are horizontalExtent, the rail query and horizontalOffset. For an overflowing unified file, changing viewport width leaves horizontalExtent's returned pixel string unchanged. The thumb therefore retains its cached dimensions. Independently measured rail widths 800, 360 and 1060 with constant scrollWidth 5824 all displayed width 13.7363%, although the latter two require approximately 6.1813% and 18.2005%. Position and drag-travel calculations also use this stale width until another dependency changes.
- Proposed improvement and benefit: make actual rail viewport/range metrics reactive and update them after layout/content-size changes, or otherwise explicitly invalidate thumb geometry from the existing resize path. Keep a single source for thumb geometry and drag mapping, including range clamping after a width/content change.
- Behavior-preservation risks: account for the difference between viewport and bottom-rail widths; preserve first drag, zero-overflow behavior, minimum thumb width and macOS native scrolling. Avoid introducing a second competing horizontal offset.
- Evidence type: measured browser result plus source observation.
- Verification / measurement plan: open an overflowing unified file, resize narrower and wider without wheel input, compare thumb proportions to current rail geometry, then drag to both endpoints. Also exercise a working-tree reread that changes the widest line so updated content uses current metrics.
- Relationship: new A6 finding.

### ANALYSIS-102: The width estimate can leave the actual widest Unicode line unreachable

- Severity: warning.
- Related task / requirement: 3.12; long lines reachable in either layout; design decision 13.
- Locations at reviewed identity: `ui/src/app/layout/diff-view/diff-view.ts:66`, `:80`, `:85`.
- Observation: only one non-ASCII line is measured with canvas, selected by expanded character count. Character count does not order rendered width when fallback glyphs have different widths. The probe used a line of 150 CJK glyphs plus `WIDE_TAIL`, and another line of 200 ASCII characters plus an accented character. The latter wins the candidate selection, although the former is visibly wider. In split mode the rail clamps at offset 964 while the real widest line still ends roughly 472 px beyond the pane. More wheel input or dragging cannot reach the end. Unicode comments, strings and document text are ordinary supported source content.
- Proposed improvement and benefit: determine the actual maximum rendered width across relevant non-ASCII candidates, retaining the inexpensive monospace estimate where valid. Cache content measurement separately from viewport-dependent range arithmetic if needed so resizing does not remeasure every file character. Remove the incorrect single-candidate-by-count shortcut.
- Behavior-preservation risks: retain tabs, font/fallback behavior, both sides of split mode, folded/unmounted widest lines and size-limit behavior. Do not repair reachability by mounting every line.
- Evidence type: measured browser result plus source observation. No timing improvement is claimed.
- Verification / measurement plan: use a shorter wide-glyph line beside a longer mostly ASCII line; reach the tail at maximum horizontal scroll in each layout and from either side. Rerun the existing 100,000-line measurement after any width-measurement change.
- Relationship: new A6 finding.

### ANALYSIS-103: Split-pane wheel input is processed twice by redundant handlers

- Severity: warning.
- Related task / requirement: 3.12; shared horizontal wheel/trackpad behavior; simplification goal; design decision 13.
- Locations at reviewed identity: `ui/src/app/layout/diff-view/diff-view.html:59`, `:70`, `:77`; `ui/src/app/layout/diff-view/diff-view.ts:252`.
- Observation: each side-line invokes horizontalWheel, and the same bubbling wheel event invokes it again on the containing viewport. preventDefault suppresses native scrolling but leaves propagation intact. A real wheel deltaX of 100 moved unified code 100 px and split code 200 px. Diagonal input also manually applies deltaY twice because that adjustment is inside the same handler.
- Proposed improvement and benefit: remove the two side-line wheel bindings and let the existing viewport binding handle input from either pane. This removes two mechanisms for the same event without adding an abstraction or branch and gives consistent wheel distance in both layouts.
- Behavior-preservation risks: either pane, empty cells and folds must continue to reach the viewport handler; ordinary vertical input must retain native behavior; horizontal movement must still update both sides.
- Evidence type: measured real browser wheel result plus source observation.
- Verification / measurement plan: the existing shared-wheel scenario should verify a bounded delta or equivalent same-input behavior across unified and split views, from each pane. Check diagonal/trackpad behavior and ordinary vertical input; no separate duplicated policy test is needed.
- Relationship: new A6 correctness and simplification finding.

## Re-verification

No existing finding IDs were assigned. A4/A5 conclusions on unchanged highlighting/text binding, graph preservation, comparison reconciliation and private-index/status behavior carry forward as integration context. This is not a new closure decision on those reports.

## Assessment and limitations

Four reproducible defects require PM triage before accepting the follow-up: incremental folds stall, resize leaves stale thumb geometry, the width shortcut can hide Unicode line ends, and split wheel input is doubled. Each was reported promptly to the orchestrator. ANALYSIS-103 supplies a direct removal opportunity; the other recommendations stay within the existing row-state and horizontal-scroll responsibilities.

The image extension keeps target planning, authentication and private-index reads in their existing layers; the UI uses ordinary image elements with permitted data URLs and keeps binary sizes. Tree controls do not alter open-file selection. No new platform-specific backend dependency, AI feature or provider call was introduced.

Runtime probes ran on Windows with headless installed Edge and the existing Release backend, each with its own temporary real-git repository, empty global Git configuration and disposable data folder. Each process and browser started by this review was stopped, and disposable folders were removed after checking they were within the temporary root. No user repository, real window, default application data, Git remote or shared Playwright output was used. Full builds, unit/.NET/browser suites and formatting were left to concurrent QA; the fresh 100,000-line measurement belongs to PM. No macOS execution, real-Mac trial or physical MX Master thumb-wheel trial was performed, so neither trackpad compatibility nor actual hardware behavior is claimed. Source-level portability was inspected. The before/after implementation identity matched, and this report is the only persistent write.
