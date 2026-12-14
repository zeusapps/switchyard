# Analysis report: review-code-diffs / 003

## Review target

- Reviewer / role: replacement A3 / code-analyzer.
- Client / version / mode / model: Codex CLI 0.177.3 / Windows delegated session, as supplied by the orchestrator. Assignment supplied role default `gpt-6.1-sol`, high effort; independent runtime resolution of the model ID was unavailable.
- Date: 2026-12-12 13:18:36 UTC.
- Change root / assignment: `openspec/changes/review-code-diffs` / A3, replacing the interrupted review with the same reserved report and finding range.
- Task and requirement references: [tasks 3.1–3.3](../tasks.md), [design decisions 6 and 9](../design.md), [changed-files](../specs/changed-files/spec.md), [commit-graph](../specs/commit-graph/spec.md), [code-diff-view](../specs/code-diff-view/spec.md), and [D3 handoff notes](handoff-2026-12-11.md).
- Scope: UI changes/diff/graph state; selection-to-target composition; repository requests; highlighting service boundary; preferences and their small Core/Server additions; details panel; path list/tree; selectable WIP row; pure diff rows, folds and changed words. Relevant neighboring code: existing graph selection, preference preservation and component-boundary check.
- Excluded later work: opening the diff UI, Shiki implementation and highlighting acceptance, comparison controls, and working-tree refresh in tasks 3.4–3.7. No AI feature is involved.
- Baseline commit: `cf13f8cd38ef0cf9d19b8460fba2def2b063862a`.
- Reviewed HEAD: `d3a8135edf4325436dfe5bb944ed1e2df0ff62a6` plus the uncommitted D3 target identified below.
- Prior reports / rechecked findings: [handoff](handoff-2026-12-11.md) supplied the previous milestone context; no existing findings were assigned for recheck. The earlier interrupted A3 attempt wrote no report. This review resumed after a user-requested halt.
- Identity command: `pwsh -NoProfile -File scripts/review-identity.ps1 -Baseline cf13f8c -Paths ui src tests`. Sandboxed Git failed with “this operation must be run in a work tree”; the authorized escalated command succeeded. Initial, resumed-before and final outputs matched. Before and after summary: `head=d3a8135 baseline=cf13f8c files=45 diff=9064da69bca3 untracked=20/bb9029760da5`. No unexpected implementation mutation was observed.

The common before/after manifest and hashes are retained at the end of this report.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Architecture and state ownership | Read store features, composition, services and container/presentational components; `node scripts/check-boundaries.mjs` from `ui/` | Check printed “Components and shared code do not reach the backend directly.” | Passed. File list takes inputs and emits outputs; services own HTTP and worker access. |
| Selection and requests | Inspect `with-changes.ts`, `with-diff.ts`, `with-graph.ts`, `app.store.ts`, repository service and corresponding unit-test source | Per-tab cancellation, discarded aborted results, target keys, comparison state and chosen-file group identity | Responsibilities generally follow decision 9. Diff-opening and refresh acceptance remain later work. |
| Preferences and simplification | Inspect Core defaults/normalization, response/update DTOs, frontend types/store and tests | Backend retains extension data and returns all three new fields; UI also carries explicit older-answer fallbacks | Forward preservation remains intact by source inspection. ANALYSIS-041 identifies removable compatibility code. |
| Path list and tree | Inspect row construction, keyboard handlers, virtual template and fixed-row styles | Joined single-folder chains, group-specific collapse keys, chosen entries keyed by group/path, directional navigation | No additional source-level defect found for ordinary committed repositories. Actual visual/browser checks are QA's responsibility. |
| WIP entry | Inspect zero-row branches and compare scoped Git diff against baseline | `graph-view.ts:46,262`; `graph-view.html:56,61` | ANALYSIS-040: no UI access to working-tree groups before the first commit. The suppressing predicate predates D3; new WIP selection retains it. |
| Independent failure states | Inspect aggregate list state and rendering against per-part storage | `details-panel.ts:39–44`, template failed/ready cases, `groupsOf` | ANALYSIS-042: a failed part conceals a successfully read working-tree group. Source observation, no browser failure injection performed. |
| Pure row correctness | In-memory Node probe: read current TypeScript, transpile with installed TypeScript, evaluate pure exports; no probe files written | 6,084 shapes: leading/trailing context lengths 0–12, removed/added counts 0–5; both whole-file and all-fold expansion preserve unified indexes and each side's original index sequence | Passed. This is a bounded invariant probe, not the full unit suite or rendering validation. |
| File coverage and Unicode spans | Same Node stdin probe | All 5,000 generated paths appear exactly once in both expanded path/tree lists; changed-word spans for a Unicode identifier remain in bounds | Passed. No rendering-time or throughput claim. |
| Complexity/performance | Inspect tree construction, folding, pairing and token LCS | Tree rebuilt from current groups; fold/row passes linear in line count; LCS bounded per pair by 1,000-character rule | No measured regression identified. Whole-file word-mark scheduling belongs to its eventual UI call site and later speed work; no speculative benchmark framework or fix requested. |
| Review identity | Required command before and after | Common manifest/hash output below | Passed; target unchanged. |

## Findings

### ANALYSIS-040: No working-tree entry is reachable before the first commit

- Severity: warning.
- Related task / requirement: task 3.2; commit-graph “Uncommitted changes row” and “Select the row”; changed-files “Working tree changes”. Task 1.1 explicitly supports staged changes before the first commit.
- Locations: `ui/src/app/layout/graph/graph-view.ts:46` and `:262`; `ui/src/app/layout/graph/graph-view.html:56` and `:61`, at the reviewed identity.
- Observation: WIP is returned only when status has changes **and** graph row count is greater than zero. The template hides the viewport when the graph has zero commits, and keyboard handling also returns immediately. A newly initialized repository with untracked or staged files therefore offers no WIP row to select and cannot show either working-tree list. The predicate existed at the baseline, but the new selection/list implementation retains it and supplies no other entry point.
- Proposed improvement and benefit: allow a changed working tree to provide a selectable WIP item independently of the commit count; keep the no-commits explanation, and omit a HEAD connector when no HEAD exists. This exposes the already-supported staged/unstaged readers for an ordinary new-repository state.
- Behavior-preservation risks: preserve existing item offsets, clean-empty-repository behavior and the dashed connector when HEAD does exist. Do not invent a commit or change the backend's unborn-HEAD target semantics.
- Evidence type: source observation, confirmed against the baseline diff; not a browser reproduction.
- Verification / measurement plan: use a disposable repository with no commit; verify WIP mouse/keyboard selection first with an untracked file and then after staging it, and verify the corresponding groups. This checks the existing working-tree/WIP acceptance criteria.
- Relationship: new finding; underlying visibility condition is inherited from step 2 rather than newly introduced in D3.

### ANALYSIS-041: Remove the obsolete older-backend preference response fallback

- Severity: suggestion.
- Related task / requirement: task 3.1; project-facts “Scope of robustness”; newer-build preference preservation must remain supported.
- Locations: `ui/src/app/state/with-preferences.ts:71–73`; `ui/src/app/state/with-preferences.spec.ts:89–95`; neighboring fake response at `with-preferences.spec.ts:10`. Current response contract: `ui/src/app/core/api-client.ts:22` and `src/ZeusApps.Git.Server/LocalServer.cs:245–255`.
- Observation: the three new response fields are required by the frontend type and are always emitted by the bundled backend. Core defaults/normalization already handle persisted preferences that omit them. Nevertheless, the frontend repeats the defaults with three nullish fallbacks, and adds a test explicitly for an “older answer.” This supports an older development backend response rather than the required persisted-file compatibility.
- Proposed improvement and benefit: remove the three fallback operands and the seven-line older-answer test, and make the ordinary fake response satisfy the current response shape. Size: three unnecessary branches plus one small test; no new abstraction is needed.
- Behavior-preservation risks: removing this breaks only incomplete or older backend responses and matching incomplete fakes. Keep Core normalization/defaults and extension-data preservation, which serve actual persisted preferences and newer builds.
- Evidence type: source observation.
- Verification / measurement plan: inspect the current response DTO and run existing preference save/load tests if this suggestion is implemented. No additional test is needed for deleting unsupported-response behavior.
- Relationship: new finding.

### ANALYSIS-042: A failed working-tree part hides the other successfully read list

- Severity: suggestion.
- Related task / requirement: task 3.2, changed-files “Working tree changes”; development convention that a failing part shows its own state and does not block the others.
- Locations: `ui/src/app/layout/details-panel/details-panel.ts:39–44`; `ui/src/app/layout/details-panel/details-panel.html:74–98`; `ui/src/app/state/with-changes.ts:62–78` and `:116`, at the reviewed identity.
- Observation: the store records staged and unstaged results separately, and `groupsOf` can return the successful part's groups. The panel instead reduces every part to one list state: any failure selects the error-only template branch. Thus an unstaged read failure hides an already successful staged list, and vice versa. A still-loading part similarly conceals a ready group.
- Proposed improvement and benefit: render available groups alongside the affected part's loading/error state. Reuse the existing per-part data rather than add another request or cache mechanism.
- Behavior-preservation risks: preserve the single-target commit failure behavior and its summary; name the affected working-tree part so an unavailable result is not mistaken for an empty group. No retry framework is proposed.
- Evidence type: source observation; no real-git partial-failure trigger or browser failure injection was performed.
- Verification / measurement plan: if implemented, inject failure for one working-tree request while the other returns files; verify that its error and the successful group's files are both visible. This checks the existing independent-part convention, not a coverage-only request.
- Relationship: new finding.

## Re-verification

None assigned; no findings were marked closed.

## Assessment and limitations

The pure row/list model and service boundaries passed proportional checks. ANALYSIS-040 is the acceptance concern for PM triage; ANALYSIS-041 and ANALYSIS-042 are suggestions. The PM owns severity adjudication and ledger status.

The conflicted-group `+0 −0` display noted in the D3 handoff is consistent with the source: null file counts become zero group totals and every group header renders totals. It is not duplicated as a new analyzer finding; QA already received it.

No build, full unit suite, browser suite, screenshot acceptance, production performance measurement or real-window trial was run by this analyzer; QA was independently running validation. macOS remains unverified. No AI-provider call, implementation edit, ledger/task edit or commit was performed. No library-specific API conclusion was needed: the independent probe exercised pure functions, and architectural judgments used repository conventions and source contracts.

## Common before/after implementation identity

```text
HEAD: d3a8135edf4325436dfe5bb944ed1e2df0ff62a6
Baseline: cf13f8cd38ef0cf9d19b8460fba2def2b063862a
Paths: src tests ui
Manifest (A added, M modified, D deleted, ? untracked):
  ? ui/e2e/changed-files-screenshots.spec.ts
  ? ui/e2e/changed-files.spec.ts
  ? ui/src/app/core/highlight.worker.ts
  ? ui/src/app/core/highlighter.spec.ts
  ? ui/src/app/core/highlighter.ts
  ? ui/src/app/core/highlighting.ts
  ? ui/src/app/layout/diff-view/changed-words.spec.ts
  ? ui/src/app/layout/diff-view/changed-words.ts
  ? ui/src/app/layout/diff-view/diff-rows.spec.ts
  ? ui/src/app/layout/diff-view/diff-rows.ts
  ? ui/src/app/layout/file-list/file-list.html
  ? ui/src/app/layout/file-list/file-list.scss
  ? ui/src/app/layout/file-list/file-list.ts
  ? ui/src/app/layout/file-list/file-rows.spec.ts
  ? ui/src/app/layout/file-list/file-rows.ts
  ? ui/src/app/state/with-changes.spec.ts
  ? ui/src/app/state/with-changes.ts
  ? ui/src/app/state/with-diff.spec.ts
  ? ui/src/app/state/with-diff.ts
  ? ui/tsconfig.worker.json
  M src/ZeusApps.Git.Core/Preferences.cs
  M src/ZeusApps.Git.Core/PreferencesStore.cs
  M src/ZeusApps.Git.Server/LocalServer.cs
  M tests/ZeusApps.Git.Tests/RepositoryTabsTests.cs
  M ui/angular.json
  M ui/e2e/app.ts
  M ui/e2e/commit-graph.spec.ts
  M ui/scripts/check-boundaries.mjs
  M ui/src/app/core/api-client.ts
  M ui/src/app/core/repository-service.spec.ts
  M ui/src/app/core/repository-service.ts
  M ui/src/app/core/repository-types.ts
  M ui/src/app/layout/details-panel/details-panel.html
  M ui/src/app/layout/details-panel/details-panel.scss
  M ui/src/app/layout/details-panel/details-panel.ts
  M ui/src/app/layout/graph/graph-row.ts
  M ui/src/app/layout/graph/graph-view.html
  M ui/src/app/layout/graph/graph-view.ts
  M ui/src/app/state/app.store.spec.ts
  M ui/src/app/state/app.store.ts
  M ui/src/app/state/fake-repository-service.ts
  M ui/src/app/state/with-graph.spec.ts
  M ui/src/app/state/with-graph.ts
  M ui/src/app/state/with-preferences.spec.ts
  M ui/src/app/state/with-preferences.ts
Tracked diff SHA-256: 9064da69bca3cb2535a101f9e236e3a55ac513be273f3e05ceebcc86c8699ac5
Untracked file SHA-256:
  303ce31c039b8ba8eb3a1b2ef3b362c02089fbf2af9a92fff442c45050038b79  ui/e2e/changed-files-screenshots.spec.ts
  0452288353ebed934839cdfceb3a6bae059a4e7c95b7168dace1748858c60613  ui/e2e/changed-files.spec.ts
  607cd3f7249e6735039a8cfceef0d63e4722c3c2d152fbe16e3b7007047384b5  ui/src/app/core/highlight.worker.ts
  bcc314ceda1c5387fcf82ac7fe4ca476de330c2f21d4abe2c87021ec832585d4  ui/src/app/core/highlighter.spec.ts
  241ce3883d25508b7732a3bd9ded0ad2eb8f8959a728677d7a14dce4cffef38e  ui/src/app/core/highlighter.ts
  bee2d301b3b8a71faec3b8347626b071791f153a726fbbb6e6295d37dab062be  ui/src/app/core/highlighting.ts
  1cb3b45080c90e5473514df0a62832ba914bc7905f2e3743525f087f07b32376  ui/src/app/layout/diff-view/changed-words.spec.ts
  e0009302156825006fead8e63c25d01ae17568256989b0926502b1c8ece47720  ui/src/app/layout/diff-view/changed-words.ts
  b3d7bce6205dc5a570c0dfc7e2328fa3728f1f00647b41002b270fd772a7e88a  ui/src/app/layout/diff-view/diff-rows.spec.ts
  da898eec00c604e9d2e9346f2af2664fa6d44064eccdb66d4baa664cc6e8b2bb  ui/src/app/layout/diff-view/diff-rows.ts
  4b7154af83fe6587c14adbc4d4aad739a665e1d9b7d3fd2e2e7ad93da11b29a3  ui/src/app/layout/file-list/file-list.html
  6158327f400b7ed20fd10b95581fa22112e4e942ff880b4bf13399dd41e8a044  ui/src/app/layout/file-list/file-list.scss
  c9cf117605e3f0a5ea69ad8385c0a878776dcb80599ebba78bc272ff6e1076d2  ui/src/app/layout/file-list/file-list.ts
  256b313a4426164ab1fee6de83f4c6f32d1f2a9c81f4b46fc6d3cf88ef2c7987  ui/src/app/layout/file-list/file-rows.spec.ts
  3863685e7f41a5f5e9b71348e3f315305f6c1cb579ca781d841b8beee60ab0ab  ui/src/app/layout/file-list/file-rows.ts
  30d46979761a626cf1d664638329759f962c1e1736e0b173f60e2c13abc82d7a  ui/src/app/state/with-changes.spec.ts
  b83bf5ff0f71a6ca122deb970370fcc28e6ae697dfd4e6572798745fcb23f39c  ui/src/app/state/with-changes.ts
  b0586041a9da6e53ebe4995cf1bba25633504d6215e1a304cc937f7273be4fe4  ui/src/app/state/with-diff.spec.ts
  bd755fa21ef8418418225edd2d080e516e31afd35e59630bb2c41e1f2bf2b4e8  ui/src/app/state/with-diff.ts
  20a0343b0de1c4eda1a85e9e6fe6b477085cf788ebcad83a895a18b3cdf31bc7  ui/tsconfig.worker.json
Summary: head=d3a8135 baseline=cf13f8c files=45 diff=9064da69bca3 untracked=20/bb9029760da5
```

