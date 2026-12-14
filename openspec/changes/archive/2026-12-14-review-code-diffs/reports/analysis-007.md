# Analysis report: review-code-diffs / A7

## Review target

- Reviewer / role: delegated assignment A7 / code-analyzer.
- Client / version / mode / model (resolved ID): Windows Codex CLI 0.177.4 / delegated session, high reasoning, role default / `gpt-6.1-sol` (assignment-provided identity).
- Date: 2026-12-13T13:21:41Z.
- Change root / assignment: `openspec/changes/review-code-diffs` / A7 first independent correction recheck of integrated D12.
- Task and requirement references: [tasks](../tasks.md) 3.10 and 3.12; [design](../design.md) decision 13; [diff view](../specs/code-diff-view/spec.md) context and unchanged lines, unified/side-by-side layouts and horizontal input; [refresh](../specs/repository-refresh/spec.md) as horizontal-range regression context.
- Scope and relevant neighboring paths: corrections in `ui/src/app/layout/diff-view/diff-view.ts` and `diff-view.html`, their interactions with `diff-rows.ts` and `ui/src/app/state/with-diff.ts`, and strengthened `ui/e2e/code-diff-view.spec.ts` scenarios. Rechecked only ANALYSIS-100–103 plus proportional regression. No new suggestions.
- Baseline commit and HEAD: `34dce542ede3d44200d15aa78cee195a97fc92e0`.
- Identity command before and after: `./scripts/review-identity.ps1 -Baseline 34dce54 -Paths ui src tests docs scripts`.
- Tracked diff SHA-256, both times: `b8a08e5bbf2ffe4fe5e4ba8ca521700561d286284cc12005e5329f81f5e39096`.
- Untracked SHA-256, both times: `ui/e2e/raster-image-preview.spec.ts` = `9ab315d2903aa8d4d41abeacff70ad48bbc8467690e0c9d5a79526ed897102f5`.
- Summary, both times: `head=34dce54 baseline=34dce54 files=23 diff=b8a08e5bbf2f untracked=1/1a1e5ff7fd24`. HEAD, manifest and hashes matched; no unexpected implementation writes.
- Manifest: exactly the same 23 paths and statuses listed in [analysis-006](analysis-006.md), unchanged before and after this recheck. The aggregate tracked hash differs from A6 because D12 corrects the implementation and browser regressions.
- Prior report / assigned rechecks: [analysis-006](analysis-006.md), ANALYSIS-100, ANALYSIS-101, ANALYSIS-102 and ANALYSIS-103.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS-100: component-to-store fold length | Inspected corrected `expandFold` and actual row-state contract; independent Node/Playwright probe through the existing Release backend and installed Edge, using a temporary real-git repository | Original length is now remaining gap plus amounts already opened. Actual browser clicks alternate below/above. In both layouts, a 34-line gap progresses 34, 14, 0; a 100-line gap progresses 100, 80, 60, 40, 20, 0 | Verified corrected on the component/store/rendering path that failed in A6. |
| ANALYSIS-101: untouched resize | Independent browser session with an overflowing unified file; inspect actual rail and thumb dimensions before wheel input and after viewport resizing | Rail client widths 800, 360 and 1060 with constant scrollWidth 5824 produce thumb widths 13.7363%, 6.66667% and 18.2005%. The narrow case correctly uses the 24 px minimum. First drag moves offset 0 to 1092 | Verified corrected. Actual rail width now has a signal updated by the existing ResizeObserver, and thumb computation consumes it directly. |
| ANALYSIS-101 regression: changed working-tree width | Separate independent backend/browser session and temporary real-git repository; change the working file externally and wait for each actual diff response | With clientWidth 1060, growth changes scrollWidth 5831 to 8644 and thumb 18.1787% to 12.2628%. After scrolling to offset 7584, shrinking the file changes range to scrollWidth 2316 and clamps offset/transform to 1256; thumb becomes 45.7686%. Dragging returns offset and transform to 0 | Passed. Range, thumb and translated text remain synchronized after refresh. |
| ANALYSIS-102: widest Unicode line | Repeated A6's shorter CJK versus longer mostly ASCII fixture; use actual text Range bounds, excluding code-element padding, at maximum horizontal scroll | Unified text ends at 1322.3 inside viewport right 1340. Split text ends at 1321.8 inside pane right 1325. Both are reachable | Verified corrected. Every line contributes its measured glyph-width sum; the single non-ASCII candidate shortcut is removed. |
| ANALYSIS-103: actual wheel events | Independent real browser wheel events over code in each layout and from either split pane, beginning with known horizontal offsets | deltaX 100 produces offset 100 in unified and split; the other pane advances split from 100 to 200. One diagonal event adds 100 horizontally and 30 vertically | Verified corrected. Redundant pane bindings are removed; the viewport handles the bubbling event once. |
| Regression quality | Read the strengthened existing fold and shared-wheel cases, and focused resize/CJK scenarios in `code-diff-view.spec.ts` | Existing edge assertions remain; incremental folds are now clicked until the gap disappears, including a short gap. Wheel assertions use exact 100 px increments and diagonal input. Resize assertions inspect an untouched thumb and then drag it; Unicode assertions check actual rendered tail containment in both layouts | Tests now exercise the previously failing call sites rather than only pure helper behavior or any-positive-scroll assertions. Full suite execution belongs to PM. |
| Architecture and simplification | Inspected corrections within their existing component/store responsibilities | Fold state remains in the same store. One resize observer updates geometry; there is one horizontal offset. A local glyph-width map avoids repeated canvas calls for identical non-ASCII glyphs during one width computation. Removing two pane handlers simplifies event ownership | No new finding or suggestion. No compatibility branch, new service, benchmark framework or additional scroll mechanism was introduced. |
| Windows/macOS compatibility | Inspected platform guard, native rail styles, shared fold/width code and browser-test conditions | macOS still uses the native rail and has no custom Windows thumb; removal of duplicate event bindings applies to either pane on both systems. Shared corrections use browser APIs already present in the implementation | Source inspection only for macOS; no WebKit/macOS or physical trackpad execution. |
| Documentation context | Reused the current Angular version/context lookup performed in A6 | Framework version and API choices did not change; runtime evidence establishes the correction outcome | No additional library API introduced or documentation claim needed. A6 records the precise Context7 commands and their limited returned material. |
| Target stability | Ran review identity before and after | Identical HEAD, manifest, tracked diff and untracked content hash | Passed. |

## Findings

**No new findings.** ANALYSIS-120 through ANALYSIS-139 were not used. All four assigned A6 defects are independently verified corrected on Windows. The orchestrator owns finding disposition.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-100 | A7 identity above; `diff-view.ts:320`–`:325` correction and existing fold regression | Actual component clicks completely reveal both 34-line and 100-line gaps, using mixed directions, in unified and split layouts. A6 stalled with 6 or 20 lines remaining | Verified corrected on Windows. |
| ANALYSIS-101 | A7 identity above; horizontalRailWidth signal, thumb computation and resize effect | Same A6 resize shape now changes thumb ratios correctly; initial drag works. External working-tree growth/shrink updates the range and thumb, clamps the horizontal position and keeps the rendered transform in agreement | Verified corrected on Windows, with refresh regression passed. |
| ANALYSIS-102 | A7 identity above; horizontalExtent width calculation | Same shorter wide-glyph line beside longer mostly ASCII text now has its actual final text inside the clipping bounds at maximum scroll in both layouts | Verified corrected on Windows. No timing improvement is claimed. |
| ANALYSIS-103 | A7 identity above; removed side-line wheel bindings, retained viewport binding | Actual deltaX 100 is applied once in both layouts and from either pane. Diagonal deltaY 30 is also applied once | Verified corrected on Windows. The duplicated mechanism was removed. |

## Assessment and limitations

The assigned corrections resolve all four A6 reproductions and stay within the existing component, row-state and scroll responsibilities. No further correction is requested by this recheck. Carry forward A6's unaffected image/tree/overview assessment and A4/A5's unaffected integrated conclusions; this bounded recheck does not reopen or newly verify those areas.

Two standalone Node/Playwright probes ran on Windows with headless installed Edge and the existing Release backend. Each created its own temporary real-git repository, empty global Git configuration and disposable backend data directory. They used no shared Playwright outputs, user repositories, real window, default application data, Git remote or AI provider. All browser/backend processes started by the review were stopped, and disposable folders were removed after checking they stayed within the temporary root.

The PM owns the full suite, builds, package and fresh performance evidence; these probes are focused correction checks, not a new 100,000-line timing run. No macOS execution, real-Mac trial, physical MX Master thumb-wheel trial or actual trackpad trial was performed. Portability was inspected in source and is not presented as a macOS runtime result. The before/after target identities matched; this report is the only persistent reviewer write.
