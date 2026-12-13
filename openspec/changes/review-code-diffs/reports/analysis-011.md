# Analysis report: review-code-diffs / A11

## Review target

- Reviewer / role: delegated assignment A11 / code-analyzer.
- Client / version / mode / model: Windows Codex CLI 0.177.4 / delegated session, high reasoning, role default / `gpt-6.1-sol` (assignment-provided resolved identity).
- Date: 2026-12-13T17:50:42Z.
- Change root / assignment: `openspec/changes/review-code-diffs` / bounded D16 milestone review.
- Requirement: [task 3.19](../tasks.md), [Distinguish the two sides while scrolling](../specs/code-diff-view/spec.md).
- Scope: `ui/src/app/layout/diff-view/diff-view.html`, `diff-view.scss`, and divider/clipping regression in `ui/e2e/code-diff-view.spec.ts`; adjacent horizontal reach, virtual rows and copying. Carry forward unaffected [A9](analysis-009.md) and [A10](analysis-010.md) results.
- Baseline and HEAD: `34dce542ede3d44200d15aa78cee195a97fc92e0`.
- Before/after command: `./scripts/review-identity.ps1 -Baseline 34dce54 -Paths ui src tests docs scripts`.
- Tracked diff SHA-256, both times: `5850eefcbc8bb73605e95e3d450fa6bd31ef91515f9e023f7d530e63a71586d9`.
- Summary, both times: `head=34dce54 baseline=34dce54 files=31 diff=5850eefcbc8b untracked=3/33b0b85f7733`.
- Manifest: the same 31 paths/statuses listed in A9, identical before and after. Untracked hashes remain raster spec `aae1bf18ba8923a797efe67476af5dd4bfc46caac97af976b36ed24fed06535a`, badge SCSS `37d426fbea63d39578f1542b0ed7ac1fb2f93e060c294ed6e2ca9901963414ca`, badge TypeScript `c63c031ef3f62c45aab5de2fd00f100613b0c5b559d271c281dea6b0ea69093f`.
- Prior reports / assigned rechecks: A9/A10 carry-forward; no open finding IDs assigned.

## Analysis performed

| Area | Method | Evidence and outcome |
| --- | --- | --- |
| Divider and architecture | Inspected paired-row pseudo-element and fixed-width code wrappers | One 1 px theme-token divider is positioned at the shared 50% edge of every paired row, including empty cells. It does not consume layout width or intercept input. Unified rows have no divider. No store, offset or row algorithm changes. |
| Gutter protection | Fresh independent Edge/backend probe with a real-git temporary repository; horizontal offset 160 in both layouts/themes | Hit testing the line-number gutter finds no code overlay. The new text-column wrapper has overflow:hidden; only its code child translates. Fixed gutters remain outside that clipping region. Passed. |
| Long-line reach | Actual text Range measurement at maximum horizontal offset, both layouts/themes | An 800-character old line remains reachable: unified text right 1047.3 inside clip right 1065; split text right 654.3 inside clip right 672.5. The existing rail/viewport range compensation still works. Passed. |
| One-sided and virtual rows | Same fresh 1,000-line fixture with two additional new-side lines | Empty-cell rows retain the 1 px divider. Whole-file bottom scrolling reaches new-side line 1002 with only 57 rows mounted in each layout/theme. Passed. This is a correctness probe, not a fresh 100,000-line measurement. |
| Copy regression | Selection across two unified code rows containing the new wrappers | Copied selection contains the full long line, newline and second source line, without the change marker. Gutter user-select:none remains unchanged. Passed. |
| Regression/source portability | Read the new browser scenario and CSS alongside existing resize/range scenarios | Both themes test transformed text, gutter hit testing, clipping and divider placement; existing horizontal-range and resize coverage remains. The change uses ordinary browser grid, overflow and pseudo-element behavior with no new platform dependency. macOS runtime was not exercised. |
| Target stability | Before/after identity command | HEAD, manifest, tracked diff and all untracked hashes match. |

## Findings

**No findings.** ANALYSIS-200 through ANALYSIS-219 were not used.

## Re-verification

No finding IDs assigned. A9/A10 conclusions on unchanged details, badges, image presentation and separate marker strip carry forward; this review does not change ledger dispositions.

## Assessment and limitations

The change addresses the reported pane ambiguity and text-over-gutter defect with bounded presentation changes. The independent probe confirms clipping, reachable long-line ends, one-sided dividers, virtual scrolling and copying. No additional correction or simplification request is needed.

The probe used Windows, headless installed Edge, the existing Release backend, a temporary real-git repository, empty global Git configuration and a disposable backend data directory. All processes/browser instances started by this review were stopped; temporary folders were removed after checking containment under the temporary root. No user repository, real window, default application data, shared Playwright outputs, remote or AI provider was used. Full suites, screenshots and measurements belong to PM/QA. No macOS/WebKit execution or physical hardware trial was performed; portability was inspected in source. This report is the only persistent reviewer write, and the implementation identity remained stable.
