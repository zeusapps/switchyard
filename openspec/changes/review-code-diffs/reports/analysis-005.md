# Analysis report: review-code-diffs / A5

## Review target

- Reviewer / role: delegated assignment A5 / code-analyzer.
- Client / version / mode / model (resolved ID): Windows Codex CLI 0.177.3 / delegated session, high reasoning, role default / `gpt-6.1-sol` (assignment-provided identity).
- Date: 2026-12-12 UTC.
- Change root / assignment: `openspec/changes/review-code-diffs` / A5 final integrated implementation review after D8.
- Task and requirement references: [tasks](../tasks.md) 3.7; [design](../design.md) decision 8; [repository refresh](../specs/repository-refresh/spec.md), especially "Open diff edited" and "Comparison side gone"; [commit comparison](../specs/commit-comparison/spec.md).
- Scope and relevant neighboring paths: correction in `ui/src/app/layout/diff-view/diff-view.ts`, `ui/src/app/state/with-graph.ts`, `ui/e2e/repository-refresh.spec.ts`, and `ui/e2e/commit-comparison.spec.ts`; inspected the diff template as lifecycle context. Carry forward the integrated A4 assessment on other paths, with rationale below.
- Baseline commit and HEAD: `9e96639f98668de8d652ddbb2b193c23cf54bb58`.
- Identity command before and after: `pwsh -NoProfile -File scripts/review-identity.ps1 -Baseline 9e96639 -Paths ui src tests docs scripts`.
- Tracked diff SHA-256, both times: `ae5eb86712823f7ddb396de454773ecea7e52a0f48bd20fe50f433c9b76ab43f`.
- Summary, both times: `head=9e96639 baseline=9e96639 files=39 diff=ae5eb8671282 untracked=10/cdd22c6dc0e2`. The assigned target stayed unchanged during A5.
- Manifest: the same 39 paths and statuses listed in [analysis-004](analysis-004.md), with no additions or deletions. The eight unchanged untracked paths retain the A4 SHA-256 values, including the diff template. Updated untracked hashes: `ui/e2e/commit-comparison.spec.ts` = `d8fb2dd73eb8c91e621acc695621eb18c3ab063a193841811d72c373ae966518`; `ui/src/app/layout/diff-view/diff-view.ts` = `1b84f80b0d4b775b676fb0f99fc2f53e7b35ca4789886378029ed0a709a989e6`. These values also matched before and after A5.
- Prior reports / assigned rechecks: [analysis-004](analysis-004.md), ANALYSIS-060 and ANALYSIS-061. No other previous finding was rechecked.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Viewport lifecycle and simplification | Read the corrected effect, its cleanup, the conditional template, anchor restoration and strengthened refresh scenario | The effect observes the viewport query, subscribes when an instance exists and unsubscribes through onCleanup when it changes or the view is destroyed. The one-shot afterNextRender mechanism and its DestroyRef plumbing are removed. | One mechanism now follows the viewport's lifetime; no added compatibility branch or duplicate subscription path. |
| ANALYSIS-060 runtime recheck | Repeated A4's independent disposable Node/Playwright probe through the existing Release backend and installed Edge | 500-line real-git repository; initial diff response delayed by 350 ms; loading state observed; whole-file scroll to new-side line 100; external deletion of first 20 lines; wait for diff response and rendering | Before `{scrollTop:2600,line:"100"}`; after `{scrollTop:3094,line:"100"}`. The anchor is preserved and the scroll offset changes appropriately. Passed. |
| Refresh regression quality | Inspected the revised repository-refresh browser scenario | A request gate proves the loading render occurs; subsequent assertions await the actual refresh response and verify both line number and changed line text. A second edit follows leaving and returning to the tab. | The original early-success assertion is removed; the scenario detects the reproduced defect and checks a recreated viewport. Concurrent QA owns suite execution. |
| Comparison reconciliation | Read keepPlace and the existing generation/hash guards | When the primary hash is absent and the second still exists, selection is promoted in one patch, the comparison and old summary are cleared, and the surviving summary is loaded. Disappearance of only the second side keeps the first selection. | Follows the acceptance scenario. The existing asynchronous generation and current-hash protections remain. |
| ANALYSIS-061 runtime recheck | Separate real-git comparison inside the same disposable backend session | Selected a temporary branch commit as the first side, Ctrl-clicked the surviving main commit, opened a comparison diff, deleted the temporary branch outside the app, and waited for reconciliation | Comparison ended, diff closed, surviving main row and summary selected, and its main.txt file entry visible. Passed. |
| Comparison regression quality | Inspected the revised either-side-disappears browser case | The existing second-side-removal assertions remain; primary-side removal now requires the surviving row, summary and file list rather than "Nothing selected" | Both directions now match the spec. No additional parallel test was added. |
| Integrated carry-forward | Compared the declared D8 scope and current correction paths with A4; checked the identity manifest and untracked hashes | Changes are confined to viewport lifetime, graph selection reconciliation and the two regressions. Template hash, highlighting/grammar/contrast artifacts and benchmark script/probe hashes are unchanged. | A4 architecture, text-binding, virtualization, supplemental fingerprint and measurement assessments carry forward; see limits below. |
| Target stability | Ran the review identity command before and after | Same HEAD, manifest, tracked diff hash and all untracked hashes | Passed; no unexpected implementation writes. |

## Findings

**No new findings.** The reserved ANALYSIS-080 through ANALYSIS-099 range was not used. This is a correction recheck with regression inspection, so it adds no unrelated suggestions.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-060 | A5 identity above; DiffView viewport effect and refresh scenario | The same independent probe that moved the top line from 100 to 81 during A4 now keeps line 100, moving scrollTop from 2600 to 3094 after the completed reread. Source inspection confirms subscription cleanup follows query availability. | Verified corrected on Windows. PM owns finding status. |
| ANALYSIS-061 | A5 identity above; graph keepPlace and comparison scenario | Independent real-git browser probe removes the primary comparison side with its diff open. The comparison and diff close, the surviving main row and summary remain selected, and its file list is visible. The revised existing test covers removal of either side. | Verified corrected on Windows. PM owns finding status. |

## Assessment and limitations

The two A4 acceptance defects are corrected on the assigned integrated target. The fixes stay within the existing store and component responsibilities: one query-driven viewport subscription replaces a one-shot callback, and graph refresh promotes the surviving comparison side using the existing reconciliation path. No new framework, cache, compatibility mechanism or duplicate test was introduced.

Carry forward A4's assessment of the unchanged highlighting, text rendering, virtual rows, file navigation, status fingerprint and benchmark/documentation paths. D8's bounded correction does not change those algorithms or their contracts; the relevant untracked hashes remain identical, including the template and measurement script/probe. A4's ANALYSIS-001 measurement-coverage conclusion and its limitation about one-line generated fixtures still apply. The test-duplication suggestion ANALYSIS-062 remains for PM disposition and was not rechecked. This carry-forward uses the declared bounded D8 change and inspected correction; the aggregate tracked hash alone is not per-file proof that every other tracked file is unchanged.

Both independent runtime probes ran on Windows with headless installed Edge and the existing Release backend. Each used a temporary real-git repository, an empty global Git configuration and a disposable backend data folder; temporary resources were removed, and only the process started by this review was stopped. No real window, user repository, Git remote or AI provider was used. Full builds, unit tests, formatting and browser suites were left to concurrent QA. No new benchmark, macOS CI or real-Mac trial was performed. The current Angular lifecycle documentation fetched during A4 remains applicable and was not fetched again. The target stayed unchanged; this report is the only persistent reviewer write.
