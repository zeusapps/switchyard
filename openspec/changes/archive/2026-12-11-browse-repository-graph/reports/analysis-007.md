> Saved by the orchestrator (PM). Reviewer: code-analyzer subagent, assignment A7. Client: Claude Code 2.1.340, subagent in auto permission mode. Model: claude-opus-5-5. The client refused the reviewer's own write of this file with the message "Subagents should return findings as text, not write report files". The text below is the reviewer's returned report, saved verbatim. The reviewer was interrupted once by the usage limit and resumed.

# Analysis report: browse-repository-graph / A7 (milestone review of tasks 4.1-4.3)

## Review target

- Reviewer / role: A7 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.340 / subagent, auto mode / claude-opus-5-5
- Date: 2026-12-09T20:00Z
- Change root / assignment: `openspec/changes/browse-repository-graph` / A7 (developer assignment D7)
- Task and requirement references: tasks 4.1-4.3; [design](../design.md) decisions 3, 3a, 5, 7, 12 and 13; [repository-tabs](../specs/repository-tabs/spec.md); [commit-graph](../specs/commit-graph/spec.md); groundwork for 4.4-4.6 ([repository-refresh](../specs/repository-refresh/spec.md))
- Scope and relevant neighboring paths:
  - in scope: `ui/src/app/core/repository-service.ts`, `repository-types.ts`, `live-connection.ts`; `ui/src/app/state/app.store.ts`, `with-repositories.ts`, `with-references.ts`, `with-graph.ts`, `with-search.ts`, `keyed.ts`, `fake-repository-service.ts`; `ui/src/app/layout/graph/*`, `tab-bar/*`, `main-view/*`, `details-panel/*`; `ui/src/app/shared/platform.ts`; `ui/scripts/check-boundaries.mjs`; `ui/e2e/app.ts`, `repository.ts`, `repository-tabs.spec.ts`, `commit-graph.spec.ts`; `ui/package.json`
  - neighbors read: `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs` (close, activate, graph, lookup), `RepositoryManager.CloseAsync`, `src/ZeusApps.Git.Core/Preferences.cs`; installed `@angular/cdk` 21.2.14 `scrolling.mjs` (viewport resize handling)
  - documentation: Angular CDK v21.2.14 API through the repository documentation workflow (`ctx7`); `docs/architecture.md`, `docs/development.md`
- Baseline commit: ea7da3a
- Implementation identity (before): `pwsh -NoProfile -File scripts/review-identity.ps1 -Baseline ea7da3a -Paths ui src tests` gave `head=ea7da3a baseline=ea7da3a files=45 diff=00100229fe75 untracked=26/bae807571e66`, as the assignment states. It was checked again after the usage-limit interruption, with the same result.
- Before/after identity: after the analysis the same command gave `head=ea7da3a baseline=ea7da3a files=45 diff=00100229fe75 untracked=26/bae807571e66`. Identical. The release build and `npm test` rewrote only ignored outputs. The stats build went to a disposable folder outside the repository.
- Prior reports / rechecked findings: [analysis-003](analysis-003.md), [analysis-005](analysis-005.md), [analysis-006](analysis-006.md). No rechecks were assigned.

## Analysis performed

All measurements ran on Windows 11 only: a Release build, `switchyard --no-window` with a new disposable `--data-dir` for each run, headless Microsoft Edge through Playwright 1.64.1 with a 1440 by 900 viewport, and git 2.51.0.windows.2. The histories were generated with `git fast-import` in a disposable folder, with isolated git configuration (`GIT_CONFIG_GLOBAL` set to an empty file and `GIT_CONFIG_NOSYSTEM=1`):

- the main line plus up to three topic branches that merge back, giving 4 graph columns;
- six authors;
- bodies on 70% of the commits;
- a tag every 5,000 commits.

They were deleted after the analysis. **They are not git/git, and none of these figures is the task 5.1 measurement.** No window was started.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Required checks | `dotnet build -c Release --no-restore`; `npm test` in `ui/` | Build: 0 warnings. Boundary script: passed. 15 files, 121 tests passed | Passed (Windows). Browser tests not run: QA's assignment. |
| Performance: first rows, 80,000 commits | (1) Open by path, then time to the first rendered commit row, in-page (`MutationObserver` plus resource timing), 3 runs. (2) The same without the interface, from Node. | (1) Open answered at 94-167 ms. Page 0 arrived at 1,287-1,610 ms. The first row appeared 15-20 ms after page 0. (2) Open 127 ms; first page 1,155 ms. | 1.3-1.6 s, under the 2 s target on this history. The interface's share is about 20 ms, so the backend's history read dominates (see the 400k row). The status request is not blocked by the snapshot read (answered at 131-240 ms). |
| Performance: first rows, 400,000 commits | Same, from Node | Backend only: first page 5,573-5,836 ms; later pages 5-9 ms; 150 KB per page of 200 rows | Grows with the history and is outside the target (design Non-Goals). No finding. |
| Performance: scrolling | In-page loop that sets `scrollTop` once per animation frame, with CDP `Performance.getMetrics` deltas. Wheel-like: 400 frames of 120 px. Scroll-bar drag: 90 frames from top to bottom, then back. "Settle" is the time until no visible row is a placeholder. 80k, 2 runs; 400k, 1 run. | 80k: wheel p50 5.6 ms, p95 9.6-10.1 ms, max 16 ms, 1.1 ms script per frame. Drag down: p95 11-12 ms, settled after 16-22 ms, 116-117 page requests. Drag up over cached pages: p50 24 ms, p95 32-33 ms, max 40 ms, about 10 ms script per frame. 400k: drag up p50 31 ms, p95 44 ms, max 57 ms (3 frames over 50 ms), settled at once. | Meets decision 13's scrolling target on both sizes: no empty row once scrolling stops. The slowest case is a jump where every row is replaced by a cached row with full content, at about 0.4-0.5 ms per row. The page requests that a drag passes over are not cancelled, but they still settle in tens of milliseconds because a page costs 1-9 ms in the backend. No finding. |
| Performance: rendering cost and change detection | Source; CDP CPU profile of 200 page steps with almost no cached pages and with 1,800 cached pages (400k); bundle positions mapped back to the source | `graph-view.html` calls `viewFor(index)`, which builds a new `RowView` object for each row on every check of the graph view. So every visible row recomputes its `computed` values (labels, date format, initials) when a page arrives, the range changes, the selection moves or the "+N" popover opens. Profile: the row's date `computed` took 53 ms per 200 steps and the `items` array rebuild (one number per row, rebuilt on every page arrival) took 42-44 ms per 200 steps, about 0.2 ms each. 100 arrow-key presses: about 3.5 ms script each (80k and 400k). | Real, but small in measurement. Cost per step did not grow with the cache: 200 steps took 2.4 s with about 1,800 cached pages against 4.0 s near the start. No finding. Should task 5.1 miss the scrolling target, the first two changes to try are a `rowCount` `computed` for `items` and a `RowView` cache per page. |
| Performance: canvas label measurement | Source `label-fit.ts` | One canvas context per session. Widths are cached by text (cleared above 5,000 entries), and only rows with labels measure. The canvas font matches the chip's CSS font (`600 11px system-ui, ...`). | Cached; not visible in the profile. No finding. |
| Performance: page cache and memory | A sweep that visits all 2,001 pages of the 400k history; heap after a forced GC (CDP). Close probe: open the 400k tab, cache 300 pages, close it through the interface, 4 times. | 400k: heap went from 9 MB to 157 MB with every page cached, about 370 B per row. 80k after the drags: 26 MB. The cache keeps every page with no eviction. A new snapshot replaces the cache with page 0 only (`load` in `with-graph.ts` lines 130-159). Close: heap went 35 MB to 6 MB, 4 of 4 times. | About 30 MB for an 80k history that is scrolled end to end, which is acceptable. No eviction is needed at the target size. Cleanup on close worked in every run (see ANALYSIS-082 for the untested order). |
| Performance: CDK `ResizeObserver` plus `checkViewportSize` | Source of `@angular/cdk` 21.2.14 `scrolling.mjs`; CDK API documentation (v21.2.14: "Update the viewport dimensions and re-render") | The viewport measures itself only at start and on window resize (`ViewportRuler.change`). The graph starts with `display: none` (`graph-view.scss` lines 49-51). The open-message banner above it changes its height without a window resize. | Justified: the documented call is the right tool, and the observer also supplies the width that the 40% graph limit needs. No finding. |
| State design: per-tab keying, races and stale versions | Source; refresh probes with two small repositories and the 400k history | Graph pages are keyed by repository ID with a generation number for each load. A late page for a closed or reloaded tab is thrown away (`fetchPage`, `load`). A 409 stale answer reloads page 0. An answer for an inactive tab is kept for that tab, which is correct. `loadStatus`, `loadReferences` and `loadSummary` have no generation check (see ANALYSIS-081). Outside commit with the tab active: 1.4 s on a small repository, 1.91-1.93 s on 80k, 6.6-8.7 s on 400k. | ANALYSIS-080, ANALYSIS-081, ANALYSIS-082. On the 80k history the refresh meets the 3 s target. |
| State design: selection across snapshots | Probe: 2,000 commits, select row 150 by keyboard, scroll to the top, make an outside commit | See ANALYSIS-080 | ANALYSIS-080. |
| State design: groundwork for 4.4-4.6 | Source against design decisions 7 and 12 | The store has no top visible hash, the graph view is recreated on every tab switch, search results drop their version, and the lookup sends no version | ANALYSIS-083. |
| Duplication / simplification | Source | Two ways to apply a tab list. `RepositoryService` repeats `ApiClient`'s fetch helper. Unused members in `graph-row.ts`. A fallback for a preference the backend always sends. | ANALYSIS-082, ANALYSIS-085. |
| Geometry | Source `graph-geometry.ts`, `graph-row.html` | Each row draws its outgoing lines and the incoming lines of the row above (using the page's `linesAbove`), and its 26 px SVG clips each to its half. The connection between two rows is therefore drawn twice and the halves meet at the border. 62 rows had 425-464 `path` elements. | This is the simplest form that needs no overflow between rows, and it is cheap in measurement. No finding. |
| Boundary script | Source `ui/scripts/check-boundaries.mjs` (30 lines), `package.json` | Text patterns over `.ts` files outside `core/` and `state/`; runs before `ng test` in `npm test`, so it also runs in CI. The repository has no ESLint. | Worth keeping. ESLint's `no-restricted-imports` would need ESLint and angular-eslint as new dependencies for one rule. Limitations: a comment naming `LiveConnection` would fail it, and an indirect import through another file would pass. Both are acceptable. No finding. |
| E2E fixture builders | Source `e2e/app.ts`, `e2e/repository.ts`, spec helpers | `Sandbox` and `Repo` isolate git configuration on every call. `createLongHistory` uses `fast-import`. The demo repository takes about 40 git processes. The specs' local helpers (`open`, `row`, `tabs`) are one-liners. | No meaningful duplication. No finding. |
| Extra behaviour: tab drag, keyboard reorder and middle-click close | Source; esbuild stats of an `ng build --stats-json` into a disposable folder | See ANALYSIS-084 | ANALYSIS-084. |
| Architecture drift | `docs/architecture.md` "Interface", `docs/development.md` "Interface" | Components do not reach the backend (the script and `grep` agree). `GraphView` is a container that injects the store, and `GraphRow` uses only inputs and outputs. HTTP lives in `core/`. Drift: `docs/architecture.md` still lists only the step 1 features and `ApiClient` (task 5.3 is planned to update it). `graph-view` and `graph-row` share `layout/graph/` instead of each having a folder (`development.md`: "Every component has its own folder"). | The folder rule is cosmetic and causes no defect, so it is not raised as a finding. Task 5.3 must add `RepositoryService`, the four features and `layout/graph` to the architecture. |
| Platform | Source `shared/platform.ts`, `tab-bar.ts` | Cmd on macOS for O and W. Ctrl+Tab on both systems, as the spec says. | Nothing Windows-only. macOS not run. |
| Parity | n/a | No AI feature in scope | Not applicable. |

## Findings

### ANALYSIS-080: A new snapshot scrolls the graph to the selected row and away from the place the user was looking at

- Severity: warning
- Related task / requirement: 4.3 (selection), 4.6; [design](../design.md) decision 7; [repository-refresh](../specs/repository-refresh/spec.md) (an outside commit is shown)
- Locations: `ui/src/app/layout/graph/graph-view.ts` lines 119-124 (the effect that reveals the selection); `ui/src/app/state/with-graph.ts` lines 87-99 (`keepSelection` writes a new `{hash, index}` after every load)
- Observation:
  - The reveal effect runs whenever the selection object changes. After every snapshot, `keepSelection` looks up the selected hash and writes a new selection object. When a commit was added above, the index also changes.
  - So the effect scrolls to the selected row on every refresh, wherever the user had scrolled.
  - Measured with a 2,000-commit history: select the row at index 150 with the keyboard, scroll to the top, commit from outside. 843 ms later the snapshot arrived. `scrollTop` moved from 0 to 3,140, and the new commit's row was no longer in the document.
  - The same cause made the first 400k refresh probe fail. Its refresh came after a keyboard phase. The commit never appeared at the top within 30 s, although the same probe without the keyboard phase showed it in 7.1 s.
  - Decision 7 asks the opposite: the top row stays the same commit.
- Proposed improvement and benefit:
  - Reveal only when the selected hash changes, not when its index is refreshed. For example, the effect can read a `computed(() => selection()?.hash)` and take the index with `untracked`. Another way is to reveal explicitly from `keydown` and from `selectHash`.
  - This removes a conflict that 4.6 would otherwise have to work around. Keyboard selection and "go to parent" keep their reveal, because both change the hash.
- Behavior-preservation risks: when the graph view is recreated on a tab switch, the effect also runs once and scrolls to the selection. Decide whether that should stay (see ANALYSIS-083). The keyboard, parent and stash e2e tests cover the reveal.
- Evidence type: measured result (Windows, headless Edge).
- Verification / measurement plan: the probe above, as a Playwright test in 4.6. Select a row below the fold, scroll to the top, commit from outside: the new commit is visible, and the selection keeps its hash.
- Relationship: new.

### ANALYSIS-081: A status or sidebar notice for a tab in the background is dropped and not read again when the tab becomes active

- Severity: warning
- Related task / requirement: 4.1 (`applyChange`), 4.6; [design](../design.md) decision 6 ("for an inactive tab only when it becomes active"); [commit-graph](../specs/commit-graph/spec.md) "Uncommitted changes row"
- Locations: `ui/src/app/state/app.store.ts` lines 33-39 (`loadActive` returns early when the graph is cached) and 67-74 (`dropStatus` and `dropReferences` for an inactive tab); `ui/src/app/state/with-graph.ts` lines 199-205; `ui/src/app/state/with-references.ts` lines 16-22
- Observation:
  - `applyChange` drops the status or the references of a background tab. `loadActive` reloads only when the tab's graph is missing.
  - A notice that names only `status` or only `sidebar` therefore leaves the graph cached, and nothing reads the dropped part again.
  - Measured with two small repositories: tab B active, a file changed in A, A activated 3 s later. The backend reported `{"modified":1,"hasChanges":true}`, but no WIP row appeared within 5 s. The same change with A active showed the WIP row in 836 ms.
  - The references follow the same path and will show the same problem in the sidebar (4.4).
  - Two smaller gaps sit next to this:
    - `loadStatus` and `loadReferences` have no generation check. A late answer for a closed tab adds a small entry back, and two overlapping loads can end with the older answer.
    - `refresh()` after a reconnect reads only the active tab. Background tabs keep what they had before the outage.
- Proposed improvement and benefit:
  - Make `loadActive` load each missing part on its own: graph, status and references. It already runs on every tab list.
  - Optionally drop the background tabs' parts in `refresh()`, or record the reconnect case as a one-line known limitation.
  - This is about 5 changed lines, and the WIP row and the sidebar become correct after a background change.
- Behavior-preservation risks: activation may then read the status or references once more than now, which is harmless. Unit tests for `applyChange` would need a case with a cached graph.
- Evidence type: measured result (Windows, headless Edge) for the WIP row. The references part and the late-answer race come from the source.
- Verification / measurement plan: a store unit test with a fake service: an inactive tab with a cached graph gets a `status` notice and is activated, and `status` is requested. A Playwright check in 4.6 can do the same with two repositories.
- Relationship: new.

### ANALYSIS-082: The tab list is applied by two paths, and the HTTP answer path skips the cleanup of closed tabs

- Severity: suggestion
- Related task / requirement: 4.1, 4.2; [design](../design.md) decisions 1 and 12
- Locations: `ui/src/app/state/with-repositories.ts` lines 38-44 (`request` applies the answer with `apply`), lines 79-103 (activate, close, reorder, neighbour, move); `ui/src/app/state/app.store.ts` lines 41-54 (`applyTabList` compares the new list with `store.tabs()` to find closed tabs); `src/ZeusApps.Git.Server/Repositories/RepositoryManager.cs` lines 267-289 (the push is awaited before the answer)
- Observation:
  - Every tab action applies the list twice: once from its HTTP answer through `apply`, and once from the `RepositoriesChanged` push through `applyTabList`.
  - Only the second path drops a closed tab's graph, status, selection, summary, references and search, and loads the newly active tab.
  - If the browser handles the answer before the push, `store.tabs()` already lacks the closed tab. `applyTabList` then finds nothing to clean, and the closed tab's cached pages stay in memory until the app restarts. That is up to about 370 B per cached row, so about 30 MB for an 80k history scrolled end to end.
  - The backend sends the push before it answers, but the WebSocket frame and the HTTP response travel on separate connections, so the order in the browser is not guaranteed. In the probe, closing through the interface freed the heap 4 of 4 times (35 MB to 6 MB), so the push came first in every run.
- Proposed improvement and benefit: keep one path:
  - either do not apply the answers and let the push update the list (decision 1 already says the backend pushes after every change);
  - or let `apply` do the cleanup by comparing against the previous list.

  The first removes `request`'s `apply` and leaves one mechanism. The optimistic reorder in `reorder` stays as it is.
- Behavior-preservation risks: without the answer, a tab action shows its result only when the push arrives. While the live connection is down, nothing changes until it returns, and the status bar already shows the loss. The `with-repositories` unit tests that expect the answer to apply would change.
- Evidence type: source observation. The leak is a hypothesis: the risky order was not observed in 4 runs.
- Verification / measurement plan: a store unit test that applies the answer before the push and checks that `graphs` no longer holds the closed ID.
- Relationship: new.

### ANALYSIS-083: The store lacks the per-tab place that decisions 7 and 12 describe, and search results drop their snapshot version

- Severity: suggestion
- Related task / requirement: 4.3, 4.5, 4.6; [design](../design.md) decisions 7, 8 and 12 (`withGraph` holds "top visible hash")
- Locations: `ui/src/app/state/with-graph.ts` (no top-visible state); `ui/src/app/layout/main-view/main-view.html` line 20 (`@for (shown of [tab]; track shown.id)` recreates the graph view for each tab); `ui/src/app/state/with-search.ts` lines 6-13 and 35 (`result.version` is not kept); `ui/src/app/core/repository-service.ts` lines 81-84 (`lookup` sends no `version`, although the endpoint accepts one)
- Observation:
  - Switching tabs shows the cached rows at once, but the new graph view starts at the top. It then jumps to the selection through the reveal effect, if there is one. The place in the history is not part of the per-tab state.
  - Decision 7's keep-place needs exactly that state: the top visible hash and index for each tab.
  - Search results keep row indices without the snapshot version they belong to. 4.5 and 4.6 must run the search again on a new snapshot and ignore indices from an older one.
  - `keepSelection`'s lookup can answer from a snapshot newer than the page 0 just loaded. That case corrects itself with the next notice.
- Proposed improvement and benefit: before 4.5 and 4.6 build on these features:
  - add `places: Record<id, {hash, index}>` to `withGraph`, written from the rendered range (the first visible row) and read when the graph view is created and after `load`;
  - keep `version` in `SearchState`;
  - pass the graph version to `lookup` and treat a 409 like a page's.

  One state then serves both tab switching and refresh, and 4.6 needs no second mechanism.
- Behavior-preservation risks: none for the current scenarios. Restoring the place on a tab switch is new behavior, and the spec neither requires nor forbids it, so the PM decides whether to include it.
- Evidence type: source observation.
- Verification / measurement plan: the 4.6 Playwright scenarios. One store unit test that a page loaded after a reload with a remembered place requests that place's page.
- Relationship: related to ANALYSIS-080, which must be resolved first.

### ANALYSIS-084: Tab drag reorder, keyboard reorder and middle-click close go beyond the spec; drag reorder adds 55.8 kB

- Severity: suggestion (decision for the PM)
- Related task / requirement: 4.2; [repository-tabs](../specs/repository-tabs/spec.md) "Repository tabs" (switch and close only); task 2.1 (the backend reorder endpoint)
- Locations:
  - `ui/src/app/layout/tab-bar/tab-bar.ts` lines 1, 11, 46-58 and 73-76;
  - `ui/src/app/layout/tab-bar/tab-bar.html` lines 4, 8 and 15;
  - `ui/src/app/layout/tab-bar/tab-bar.scss` lines 134-151;
  - `ui/src/app/state/with-repositories.ts` lines 82-104 (`reorder` with an optimistic update, `moveActive`);
  - `ui/e2e/repository-tabs.spec.ts` line 196;
  - the `reorder` and `moveActive` unit tests in `with-repositories.spec.ts`.
- Observation:
  - The spec has no reordering and no middle-click. The backend owns the order (decision 1) and has the reorder endpoint from task 2.1, so reordering is consistent with the model, but no requirement or scenario records it.
  - Measured cost: `@angular/cdk/drag-drop` adds 55,795 bytes of minified code, 15% of the 369 kB main bundle. `scrolling` adds 21 kB. The bundle comes from the local server, so its load time does not matter. The cost is mostly code to keep:
    - about 45 lines in the component and the store;
    - 3 CSS rules;
    - an optimistic update that must agree with the backend;
    - one e2e test and two unit tests.
  - Middle-click close is 6 lines.
- Proposed improvement and benefit: either record reordering by drag and by Ctrl+Shift+Page Up/Down, and middle-click close, in the repository-tabs spec, so that they are reviewed and kept on purpose; or remove drag reorder and its dependency on `drag-drop`. Keyboard reorder could stay, because it needs no new module. Middle-click close is cheap either way.
- Behavior-preservation risks: removing it drops one e2e test and the optimistic update. The tab order stays remembered by the backend either way.
- Evidence type: measured result (esbuild stats of a production build) and source observation.
- Verification / measurement plan: after removal, the `drag-drop.mjs` entry disappears from `ng build --stats-json`.
- Relationship: new.

### ANALYSIS-085: Small leftovers and one repeated helper

- Severity: suggestion
- Related task / requirement: 4.1, 4.3
- Locations:
  - `ui/src/app/layout/graph/graph-row.ts`: line 77 (`moreWidth`), line 98 (`pad`) and lines 112-114 (`icon()`, which returns its argument). None is used by the template.
  - `ui/src/app/state/with-preferences.ts` line 67: `saved.labelsWidth ?? DEFAULT_LABELS_WIDTH`. The backend always sends `LabelsWidth` with its own default (`src/ZeusApps.Git.Core/Preferences.cs` line 38, `PreferencesStore.cs` line 86), and the interface ships inside the same build.
  - `ui/src/app/core/repository-service.ts` lines 107-124 (`get`, `send`, `read`) repeat `ui/src/app/core/api-client.ts` lines 51-55 (`send`), with the same `cache: "no-store"` and the same error text.
- Observation: about 10 lines that nothing uses, a guard for a backend that cannot occur, and two copies of one fetch rule.
- Proposed improvement and benefit: delete the three members and the `??` fallback. Move one `request<T>(path, init)` function into `core/` for both services. This makes the code shorter, and the fetch rule lives in one place.
- Behavior-preservation risks: none. `openDialog` and `graphPage` keep their own status handling around the shared call.
- Evidence type: source observation.
- Verification / measurement plan: `npm test` and the build.
- Relationship: new.

## Re-verification

None assigned.

## Assessment and limitations

- **Scope covered:** the whole of 4.1-4.3 named in the assignment:
  - the service, the four features and their composition;
  - the live-connection handlers;
  - the tab bar, the main view, the graph view and row, and the details panel;
  - the boundary script and the e2e fixtures.
- **Performance against decision 13**, on generated histories only:
  - At 80,000 commits, first rows took 1.3-1.6 s, scrolling left no empty rows (settled within 22 ms), and a refresh took 1.9 s. All three are under the targets.
  - At 400,000 commits, the backend's history read takes 5.6-5.8 s and a refresh 6.6-8.7 s. That size is outside the target.
  - The interface's share of the first rows is about 20 ms, and its scrolling cost is small and does not grow with the cache.
  - The real figures are task 5.1 on git/git.
  - Memory grows by about 370 B per cached row with no eviction. That is acceptable at the target size and worth noting in 5.1.
- **Findings:**
  - ANALYSIS-080 (refresh scrolls to the selection) and ANALYSIS-081 (lost background status) are measured defects in behavior that 4.6 is meant to build on. Both have small fixes, and fixing them before 4.6 avoids a rewrite there.
  - ANALYSIS-082 and ANALYSIS-083 shape the state for 4.5 and 4.6.
  - ANALYSIS-084 needs a PM decision.
  - ANALYSIS-085 is clean-up.
- **Not performed:**
  - The browser tests, which are QA's assignment.
  - Any macOS run.
  - git/git.
  - The real window: the desktop is in use.
  - The answer-before-push order in ANALYSIS-082 was not forced. It is a hypothesis, and it did not occur in 4 runs.
- **Unexpected writes:** none in the target. Disposable repositories, data folders and the stats build were in a temporary folder outside the repository and were deleted. Every backend process started by the probes was stopped through its standard input. No `switchyard` process was left running.
