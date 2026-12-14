# Analysis report: review-code-diffs / A4

## Review target

- Reviewer / role: delegated assignment A4 / code-analyzer.
- Client / version / mode / model (resolved ID): Windows Codex CLI 0.177.3 / delegated session, high reasoning, role default / `gpt-6.1-sol` (assignment-provided identity).
- Date: 2026-12-12T18:26:40Z.
- Change root / assignment: `openspec/changes/review-code-diffs` / A4 milestone.
- Task and requirement references: [tasks](../tasks.md) 3.1–3.7, supplemental 1.4 and 4.1/4.3; [design](../design.md) decisions 5–11; all five specs: [changed files](../specs/changed-files/spec.md), [diff view](../specs/code-diff-view/spec.md), [comparison](../specs/commit-comparison/spec.md), [graph](../specs/commit-graph/spec.md), [refresh](../specs/repository-refresh/spec.md).
- Scope and relevant neighboring paths: integrated D4–D7 changes under `ui/src/app/core/`, `ui/src/app/layout/`, `ui/src/app/state/`, `ui/src/styles/`, `ui/e2e/`, `src/ZeusApps.Git.Core/Repositories/StatusReader.cs`, corresponding reader/refresh tests, `scripts/measure-diffs.ps1`, and architecture/development documentation. Earlier store, row-function and file-list implementation was read as integration context.
- Baseline commit and HEAD: `9e96639f98668de8d652ddbb2b193c23cf54bb58`.
- Identity command before and after: `pwsh -NoProfile -File scripts/review-identity.ps1 -Baseline 9e96639 -Paths ui src tests docs scripts`.
- Tracked diff SHA-256, both times: `9b821df56d2f97443f04bf057f969582a8e2d3202754063e73a22a1528013f5a`.
- Summary, both times: `head=9e96639 baseline=9e96639 files=39 diff=9b821df56d2f untracked=10/69738fd96a57`. The target stayed unchanged.
- Prior reports / assigned recheck: [analysis-001](analysis-001.md), ANALYSIS-001 only. Other earlier findings were not rechecked.

The 39-entry manifest was identical before and after:

```text
? scripts/measure-diffs.ps1
? ui/e2e/code-diff-view.spec.ts
? ui/e2e/commit-comparison.spec.ts
? ui/e2e/highlighting.spec.ts
? ui/e2e/measure-diffs.spec.ts
? ui/src/app/core/highlight-contrast.ts
? ui/src/app/core/highlight-grammars.ts
? ui/src/app/layout/diff-view/diff-view.html
? ui/src/app/layout/diff-view/diff-view.scss
? ui/src/app/layout/diff-view/diff-view.ts
M docs/architecture.md
M docs/development.md
M src/ZeusApps.Git.Core/Repositories/StatusReader.cs
M tests/ZeusApps.Git.Tests/RepositoryReadersTests.cs
M tests/ZeusApps.Git.Tests/RepositoryRefreshTests.cs
M ui/e2e/repository-refresh.spec.ts
M ui/package-lock.json
M ui/package.json
M ui/src/app/core/highlight.worker.ts
M ui/src/app/core/highlighter.spec.ts
M ui/src/app/core/highlighter.ts
M ui/src/app/core/highlighting.ts
M ui/src/app/layout/details-panel/details-panel.html
M ui/src/app/layout/details-panel/details-panel.scss
M ui/src/app/layout/details-panel/details-panel.ts
M ui/src/app/layout/graph/graph-row.html
M ui/src/app/layout/graph/graph-row.scss
M ui/src/app/layout/graph/graph-row.ts
M ui/src/app/layout/graph/graph-view.html
M ui/src/app/layout/graph/graph-view.ts
M ui/src/app/layout/main-view/main-view.html
M ui/src/app/layout/main-view/main-view.scss
M ui/src/app/layout/main-view/main-view.ts
M ui/src/app/layout/sidebar/sidebar.html
M ui/src/app/layout/sidebar/sidebar.ts
M ui/src/app/state/app.store.ts
M ui/src/app/state/with-graph.ts
M ui/src/styles/_tokens.scss
M ui/src/styles/theme-contrast.spec.ts
```

Untracked SHA-256 values, identical before and after, in the untracked manifest order above:

```text
53aed045a60382bf5c2d3f9ce7d3d6a29c1d866b0e9437a24b11b0faa92c2511
312ec74873bcdeadf83e5a2287b2715456d7d8c735abe0fafb4b9f5beaf29443
87938ee4356fb8f6f49b46b33009d4a18a64bafd2d83c504c14e4ad646495235
c65469004710ac60e18a67bce408abbd7228bc02a3886fc9eb94f6855c321a57
9f1966fe4c9484ee2be1f6d320492a735d7de81b71ffb3cd74d0a604fd958581
924cd097a38f5797b6e1c2e203935957509d28e2ac9f5cc324f6b9e386bdb3b6
316734e47ab5cbb28881b25b43198b611e0be0fbb9ade5a43762cb8663aff5db
fba088d9012c1d9424aeb0c0d64d51d600545f4a9dd0da753219eed7569a6840
1f46bfd1e5d865cc0acb4b1124510865250332be64a612fd9ca0a6b44e215d22
07af9603c931b01bb4ed2ec4ee0bf8d576564a5523fc9127d24b1e8f59038d9c
```

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Correctness: working-tree refresh | Inspected conditional viewport lifecycle, store refresh and browser scenarios; ran a disposable Node/Playwright probe through the existing Release backend and installed Edge | 500-line real-git repository, delayed initial diff response, whole file, scroll to line 100, then externally remove first 20 lines; waited for the diff response and rendering | Reproduced ANALYSIS-060. The probe made no source changes and deleted its temporary repository/data folder. |
| Library lifecycle | `npx ctx7@latest library Angular "afterNextRender callback runs once viewChild conditional template effect query lifecycle"`; `npx ctx7@latest docs /websites/angular_dev "afterNextRender runs once after next DOM render; viewChild signal conditional @if query becomes available later; effect reacting to signal viewChild"` | Primary Angular docs confirm that afterNextRender runs once and an @if-hidden viewChild is undefined | Supports the concrete lifecycle diagnosis. [afterNextRender](https://angular.dev/api/core/afterNextRender), [queries](https://angular.dev/guide/components/queries). |
| Correctness: comparison | Read graph selection reconciliation and the comparison browser scenario against the refresh spec | Losing the first selected hash clears both selection and comparison; the current test expects that outcome | ANALYSIS-061. The existing source and test are sufficient; no second runtime probe was added. |
| Architecture and rendering | Inspected service/store/component calls, worker messages, lazy grammar imports, text bindings, unified/paired rows, folds, special states, navigation and graph preservation | HTTP stays in RepositoryService; the worker belongs to Highlighter; shared state stays in store features; file text is bound as text; viewport rows are virtualized | No additional architectural finding. Full browser/build coverage belongs to concurrent QA. |
| Supplemental status fingerprint | Read the StatusReader diff, the two new .NET scenarios and the terminal-staging browser scenario | Porcelain records, including the original path of a rename, now accompany size/time; index-only staging can change the fingerprint without changing file attributes | Correction follows decision 8. Duplicate testing noted in ANALYSIS-062. No independent full .NET run. |
| Simplification and complexity | Inspected the new lifecycle/refresh paths, row helpers, highlighting/contrast code and overlapping tests | The two .NET additions reproduce the same modified-to-staged fingerprint behavior through different layers | ANALYSIS-062. No speculative abstraction or unsupported compatibility branches are recommended. |
| Performance and measurement | Read the script, browser probe, recorded architecture results and the final-run ledger entry | Both added and modified 5,000-file commits are generated and measured from request to first visible entry; whole-file scroll checks reach line 100,000 | Assigned ANALYSIS-001 recheck below. No new benchmark run while QA uses the build. |
| Documentation and command safety | Inspected measure-diffs parameters, fixture/config isolation, executable resolution, probe invocation, environment restoration and checked temporary cleanup; read architecture/development updates | The documented root command matches the script; Git configuration and backend preferences are disposable; known limitations for stale index stats, many untracked files and splitIndex are present | No new safety finding. The architecture claim about restoring the diff anchor currently depends on fixing ANALYSIS-060. |

## Findings

### ANALYSIS-060: The initial loading render prevents scroll-anchor tracking from attaching

- Severity: warning.
- Related task / requirement: 3.4, 3.7; repository-refresh "Refreshing working tree changes" and "Open diff edited"; design decision 8.
- Locations at the reviewed identity: `ui/src/app/layout/diff-view/diff-view.ts:118`, `:136`, `:282`; `ui/src/app/layout/diff-view/diff-view.html` conditional loading/text branches; `ui/e2e/repository-refresh.spec.ts:295` and `:329`.
- Observation: MainView creates DiffView as soon as an open diff exists, while its HTTP request is still loading. The only scroll subscription runs inside one afterNextRender callback. There is no viewport in that loading render, so the callback returns permanently; the later text viewport never gets its elementScrolled subscription. anchorNewLine stays null, so the refresh effect cannot restore the desired new-side line. A browser probe confirmed this with a 350 ms initial response delay: before refresh `{scrollTop:2600,line:"100"}`; after a confirmed reread following deletion of the first 20 lines, `{scrollTop:2600,line:"81"}`. This is a normal first-open lifecycle, made deterministic by the delay.
- Proposed improvement and benefit: attach the subscription when the viewChild viewport becomes available, and replace/clean it when the conditional viewport changes. Keep the existing single new-side anchor mechanism. Correct the existing refresh scenario to await proof that the new response was applied before asserting the anchor, and use an edit that changes the relationship between unified row index and new-side line number, such as deleting preceding lines.
- Behavior-preservation risks: switching file, layout, special kind or tabs can replace the viewport; the subscription must follow the current instance without retaining old instances. Restore callbacks must continue to respect the current diff generation.
- Evidence type: measured browser result plus source observation and current primary lifecycle documentation.
- Verification / measurement plan: use the existing working-tree refresh browser scenario with an initial loading render and removal of a prefix; wait for the new response/content, then assert the same top new-side line. The current test polls equality immediately after writing, so it can succeed before any refresh; its insertion-only fixture also leaves new-side numbering at the same unified row offset unchanged.
- Relationship: new A4 finding; no previous finding rechecked.

### ANALYSIS-061: Losing the primary comparison side also discards the surviving side

- Severity: warning.
- Related task / requirement: 3.6, 3.7; repository-refresh scenario "Comparison side gone".
- Locations at the reviewed identity: `ui/src/app/state/with-graph.ts:168` and `:185`; `ui/e2e/commit-comparison.spec.ts:83` and `:111`.
- Observation: the spec requires ending a comparison while keeping its surviving side selected. When the originally selected hash disappears, keepPlace calls clearSelection, which also removes comparisons. It then finds no current comparison to reconcile. The surviving second hash is never promoted to selection. The current browser test deliberately asserts "Nothing selected" after removing that primary hash, so its passing outcome contradicts the acceptance scenario. Removing the second hash already keeps the first selection correctly.
- Proposed improvement and benefit: reconcile the two comparison hashes together. If the primary side disappeared and the second still exists, end comparison and select/load the surviving side; clear selection only when neither survives. Correct the existing assertion to require the surviving commit and its summary.
- Behavior-preservation risks: asynchronous lookup and summary responses must not replace a newer user selection; preserve existing generation/hash guards. A single selected commit disappearing should still clear selection as before.
- Evidence type: source observation and the existing explicit browser expectation.
- Verification / measurement plan: update the existing either-side-disappears case to require the surviving side in both directions. No additional parallel scenario is needed.
- Relationship: new A4 finding; no previous finding rechecked.

### ANALYSIS-062: The added .NET tests repeat the same index-only transition through two layers

- Severity: suggestion.
- Related task / requirement: supplemental 1.4; project facts "One test per behavior" and "Do not test the same policy again through another layer".
- Locations at the reviewed identity: `tests/ZeusApps.Git.Tests/RepositoryReadersTests.cs:195`; `tests/ZeusApps.Git.Tests/RepositoryRefreshTests.cs:152`.
- Observation: both additions create a modified tracked file, record its attributes, stage it without editing it, and verify that the changed porcelain state is detected despite unchanged attributes/counts. The server-level case additionally requires a status notice. The lower-level test repeats the same policy already exercised by that stronger case.
- Proposed improvement and benefit: retain the server-level scenario and remove the approximately 21-line reader-level addition. Keep any especially useful count invariant in the retained test. This removes one repository setup and one repeated behavior check without introducing a new abstraction.
- Behavior-preservation risks: no production behavior changes. Removing the lower test alone loses its direct before/after StatusCounts equality assertion; carry that assertion into the retained test if desired. The status-notice and unchanged-attribute acceptance criteria remain covered.
- Evidence type: source observation.
- Verification / measurement plan: the retained server-level test must still observe only the status notice after staging without editing the file. No new test is requested.
- Relationship: new A4 simplification suggestion.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | A4 identity above; tasks 4.1/4.3 | Inspected measure-diffs.ps1: one commit adds 5,000 files and another changes all 5,000; measure-diffs.spec.ts times both from actual request to visible entry. docs/architecture.md records Windows medians of 238 ms added and 209 ms modified, below 1 s. The final palette build repeat recorded in findings.md reports 158 ms and 155 ms. | The requested additional measurement is verified in source and recorded evidence. The observed fixture meets its budget. The earlier hypothesis about a larger reformat is not disproved: these generated files have one line each, unlike the earlier probe's real source tree. No broad performance claim or fresh timing run is made here; PM owns disposition. |

## Assessment and limitations

Two acceptance defects need correction before this milestone is accepted: the working-tree scroll anchor does not attach after a loading render, and removing the first comparison hash loses the surviving selection. Both were reported promptly to the orchestrator. ANALYSIS-062 is a bounded test simplification suggestion.

The status fingerprint now includes the index-only transition required by the design. The measurement harness covers both requested list shapes, and recorded Windows figures meet the stated fixture budgets. The script's one-line file fixture limits what those figures establish about real multi-line reformats. The recorded highlighting, first-line and whole-file scrolling results were inspected, not independently remeasured.

The independent runtime work used Windows, headless installed Edge, the existing Release backend, a real disposable Git repository and a disposable data folder; no real window or user repository was used. Full builds, unit tests, formatting and browser suites were left to concurrent QA to avoid conflicting work. There was no AI-provider call, remote contact, macOS run, or real-Mac trial. Context7 supplied current Angular lifecycle documentation. The target identities matched, no implementation files were changed, and this report is the only persistent reviewer write. The orchestrator owns triage and finding status.
