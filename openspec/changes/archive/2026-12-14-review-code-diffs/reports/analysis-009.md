# Analysis report: review-code-diffs / A9

## Review target

- Reviewer / role: delegated assignment A9 / code-analyzer.
- Client / version / mode / model (resolved ID): Windows Codex CLI 0.177.4 / delegated session, high reasoning, role default / `gpt-6.1-sol` (assignment-provided identity).
- Date: 2026-12-13T17:25:06Z.
- Change root / assignment: `openspec/changes/review-code-diffs` / fresh independent milestone review of the four second-trial refinements and D14 correction. Replaces interrupted A8; no analysis-008 report was written.
- Task and requirement references: [proposal](../proposal.md), [design](../design.md) decision 15, [tasks](../tasks.md) 3.15–3.18, [commit graph](../specs/commit-graph/spec.md), [diff view](../specs/code-diff-view/spec.md), roadmap second Windows trial, and [findings ledger](findings.md) ANALYSIS-140.
- Scope and relevant neighboring paths: shared status badge, file list, details panel, diff view, chosen-file metadata in repository types/store, corresponding browser scenarios, and the marker/range/viewport interactions. Backend image reads remain context carried forward from A6/A7; no AI features are involved.
- Baseline commit and HEAD: `34dce542ede3d44200d15aa78cee195a97fc92e0`.
- Identity command before and after: `./scripts/review-identity.ps1 -Baseline 34dce54 -Paths ui src tests docs scripts`.
- Tracked diff SHA-256, both times: `a15fcc2b6d63e80c5977949139d6c95cab7ff34a3276294bdefbe3e0e0bf8754`.
- Summary, both times: `head=34dce54 baseline=34dce54 files=31 diff=a15fcc2b6d63 untracked=3/33b0b85f7733`. HEAD, manifest and hashes matched; no unexpected implementation writes.
- Untracked SHA-256 values, identical before and after:
  - `ui/e2e/raster-image-preview.spec.ts`: `aae1bf18ba8923a797efe67476af5dd4bfc46caac97af976b36ed24fed06535a`.
  - `ui/src/app/layout/file-status-badge/file-status-badge.scss`: `37d426fbea63d39578f1542b0ed7ac1fb2f93e060c294ed6e2ca9901963414ca`.
  - `ui/src/app/layout/file-status-badge/file-status-badge.ts`: `c63c031ef3f62c45aab5de2fd00f100613b0c5b559d271c281dea6b0ea69093f`.
- Prior reports / assigned recheck: carry forward unaffected conclusions in [analysis-006](analysis-006.md) and [analysis-007](analysis-007.md). Recheck ANALYSIS-140, first reported in interrupted A8's message and recorded in the ledger. No other open IDs assigned.

The before/after manifest was identical:

```text
? ui/e2e/raster-image-preview.spec.ts
? ui/src/app/layout/file-status-badge/file-status-badge.scss
? ui/src/app/layout/file-status-badge/file-status-badge.ts
M docs/architecture.md
M docs/roadmaps/v1.md
M src/ZeusApps.Git.Core/Repositories/FileDiff.cs
M src/ZeusApps.Git.Core/Repositories/FileDiffReader.cs
M src/ZeusApps.Git.Server/Repositories/ChangeEndpoints.cs
M tests/ZeusApps.Git.Tests/ChangeEndpointTests.cs
M tests/ZeusApps.Git.Tests/FileDiffReaderTests.cs
M ui/e2e/changed-files.spec.ts
M ui/e2e/code-diff-view.spec.ts
M ui/e2e/commit-graph.spec.ts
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
M ui/src/app/layout/file-list/file-list.html
M ui/src/app/layout/file-list/file-list.scss
M ui/src/app/layout/file-list/file-list.ts
M ui/src/app/state/with-changes.spec.ts
M ui/src/app/state/with-changes.ts
M ui/src/app/state/with-diff.spec.ts
M ui/src/app/state/with-diff.ts
```

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Shared status badge, 3.15 | Source inspection and fresh independent Edge probe through the existing Release backend and a temporary real-git repository | Added, modified, deleted and renamed entries have exactly matching list/header symbol, computed color and accessible status label; full header labels remain. FileStatusBadge owns the common mapping/styles. Untracked/conflicted row descriptions/tags and header descriptions remain in source | Passed. Copies and type changes use the same common table; those two were inspected rather than independently generated in this probe. |
| Compact details and file space, 3.16 | Fresh real-git fixture with 22 body lines, a co-author trailer and 14 changed folders/files; keyboard Enter disclosure | Initially aria-expanded=false and no body node. Expanded changed-files region is fully visible at 456 px of an 838 px panel at 1440×900, and 355 px of a 706 px panel at 1366×768. The message/metadata region independently scrolls, with client heights 198/169 and scrollHeight 568 | Passed: visible changed-files space exceeds half the panel at both normal sizes. |
| Details selection, scroll and actions | Separate fresh disposable backend/browser session with 14 files in tree mode | Open file remains folder13/file.txt; list scrollTop remains 122 before expansion, after Enter and after Space collapse. Co-author text, author, committer and parent remain available. Full-hash clipboard read matches the displayed hash. Parent selection shows Start and resets disclosure to collapsed | Passed. No file-list reconstruction or shared-state mutation is introduced by the local disclosure. |
| Small-window long details | Independent 800×500 probe with a 120-line body | Details clientHeight 110, scrollHeight 2424; the region reaches its end and contains line 120 and the parent action. Changed-files region remains 221 px high; document fits the window in both dimensions | Passed. Half-panel constraint was measured at normal sizes, not generalized to every small-window content shape. |
| Single image width, 3.17 | Fresh generated 64×48 translucent PNG additions, deletions and modifications at 1440×900 and 800×500 | At normal width, addition/deletion sides each fill the 760 px preview row; modification sides each use 373 px. At narrow width, single sides fill 320 px and modifications retain both versions stacked. All images remain 64×48, matching natural dimensions; Before/After labels persist | Passed. Source preserves binary sizes, checkerboard, aspect containment and existing decode-failure fallback. A6's unaffected decode/version checks carry forward. |
| ANALYSIS-140 horizontal reach | Fresh independent actual text Range measurements against content clipping bounds, excluding native scrollbar gutter; same discriminating shorter CJK versus longer mostly ASCII fixture | Eight combinations of layouts, themes and Whole file off/on all reach the tail. With Whole file on, unified text right 1289.3 and split text right 1288.8 are inside clip right 1307. With it off, text right 1307.3/1306.8 are inside clip right 1325 | Verified corrected. The range now includes the measured difference between rail and viewport widths, rather than assuming they are equal. |
| Separate markers and native dragging, 3.18 | Fresh Edge session launched with ignoreDefaultArgs filtering only --hide-scrollbars; actual pointer drag on the native vertical scrollbar in both layouts | Strip is 18 px wide, starts at viewport right 1322 and remains outside its track. Native drag reaches scrollTop 19314 unified / 19274 split. Marker screen positions stay unchanged while the thumb passes them; only 57 rows are mounted after the drag | Passed on Windows with visible native scrollbar. This is a 1,000-line correctness probe, not the PM's 100,000-line benchmark. |
| Marker mapping and refresh/layout regression | Source inspection of full-row overview aggregation, layout switching, viewport query/resize lifecycle and strengthened browser assertions | Marks derive from full rendered row positions, aggregate contiguous changed runs, preserve replacement colors, and do not depend on mounted rows. Strip has pointer-events:none. Existing query-driven subscription/cleanup and one horizontal offset remain | No additional finding. A7's unaffected folding and wheel corrections carry forward; full current suites belong to QA/PM. |
| Simplification and responsibility boundaries | Inspected the shared badge extraction, metadata flow, disclosure and D14 correction | Duplicate file-list/header status mappings and badge styles are replaced with a focused presentational component and one table. Disclosure stays local. D14 extends the existing range calculation using existing measured dimensions; no second scroll offset or platform workaround is added | No new simplification finding. The four approved refinements stay within existing UI responsibilities. |
| Windows/macOS compatibility | Source inspection of native/custom scrollbar guard, sibling strip, image grid and local disclosure | Strip is a sibling outside the viewport, so its placement does not rely on scrollbar width or overlap the track. macOS retains its native horizontal rail and visibility preferences; shared text/row logic has no new OS dependency | macOS and overlay scrollbar behavior inspected structurally only; no macOS/WebKit or real-trackpad execution claimed. |
| Current probe API documentation | `npx ctx7@latest library Playwright "Chromium headless launch ignoreDefaultArgs hide-scrollbars to test native scrollbar dragging"`; `npx ctx7@latest docs /microsoft/playwright/v1.64.1 "browserType.launch ignoreDefaultArgs array filtering default browser arguments headless hide-scrollbars"` | Primary installed-version docs establish that an array filters specified default arguments. Installed Playwright source confirms --hide-scrollbars is a default argument. The native-drag probe removes only that argument | Supports meaningful scrollbar input testing rather than dragging an intentionally hidden headless track. [Primary launch documentation](https://github.com/microsoft/playwright/blob/v1.64.1/docs/src/api/class-browsertype.md). |
| Target stability | Review identity before and after | Identical HEAD, scoped manifest, tracked diff and all three untracked hashes | Passed. |

## Findings

**No new findings.** ANALYSIS-160 through ANALYSIS-179 were not used. All four approved refinements have proportionate independent evidence; ANALYSIS-140 is verified corrected on Windows. The orchestrator owns finding disposition.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-140 | A9 identity above; diff-view.ts horizontalExtent adds the measured rail/viewport difference | Actual widest-line text Range fits the visible content area at maximum horizontal offset in both layouts, both themes, with Whole file on and off. Native gutter is excluded from the unified clipping bound. A8's approximately 15 px clipping with the new strip no longer occurs | Verified corrected on Windows. Strip separation and native scrollbar dragging also pass. PM owns ledger status. |

## Assessment and limitations

No additional correction is requested. Status presentation now has one shared implementation; compact commit details preserve the open file and tree position while leaving at least half the normal panel for changed files; single image sides use the full row without stretching small images; and the separate overview strip keeps native dragging available. D14 restores horizontal reach by accounting for the difference between the rail and visible viewport. This report covers all four refinements and the assigned regression, not only the D14 correction.

Carry forward A6/A7's unaffected assessment of raster version selection/bounds/read-only behavior, highlighting/text bindings, fold direction and repeated reveal, and one-time wheel handling. Those conclusions were not independently rerun as complete suites during this milestone. Full builds, unit/.NET/browser suites, formatting, screenshots and performance measurements belong to concurrent QA/PM. No fresh 100,000-line timing claim is made from the 1,000-line native-drag probe.

Fresh probes ran on Windows with headless installed Edge, the existing Release backend, temporary real-git repositories, empty global Git configuration and disposable backend data directories. All processes/browser instances started by this review were stopped, and disposable folders were removed after checking they stayed within the temporary root. No user repository, real window, default application data, Git remote, AI provider or shared Playwright output was used. No macOS execution, real-Mac trial, physical MX Master thumb-wheel trial or actual trackpad trial was performed. Overlay/native behavior on macOS remains a runtime limitation rather than an inferred pass. The reviewed implementation identity matched before and after; this report is the only persistent reviewer write.
