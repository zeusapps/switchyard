> Saved by the orchestrator (PM). Reviewer: code-analyzer subagent, assignment A10. Client: Claude Code 2.1.341, subagent in auto permission mode. Model: claude-opus-5-5. The client refused the reviewer's own write of this file with the message "Subagents should return findings as text, not write report files. Include this content in your final response instead." The text below is the reviewer's returned report, saved verbatim.

# Analysis report: browse-repository-graph / A10 (milestone review of 4.4-4.6, recheck of ANALYSIS-082, 083, 085, 100)

## Review target

- Reviewer / role: code-analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.341 / subagent, auto mode / claude-opus-5-5
- Date: 2026-12-10T09:30Z
- Change root / assignment: `openspec/changes/browse-repository-graph` / A10 (replaces the stopped A9)
- Task and requirement references: [tasks 4.4, 4.5, 4.6](../tasks.md); [repository-sidebar](../specs/repository-sidebar/spec.md), [commit-graph](../specs/commit-graph/spec.md) (Search, Large histories), [repository-refresh](../specs/repository-refresh/spec.md); [design](../design.md) decisions 6, 7, 8, 9, 12 and 13
- Scope and relevant neighboring paths: the 32 files of the review identity under `ui/`, mainly `ui/src/app/state/` (`app.store.ts`, `with-graph.ts`, `with-search.ts`, `with-references.ts`, `with-repositories.ts`), `ui/src/app/layout/sidebar/`, `ui/src/app/layout/graph/graph-view.*`, `ui/src/app/core/` (`http.ts`, `repository-service.ts`, `api-client.ts`). Read for context, not changed in the target: `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs`, `ui/src/app/layout/workspace/`.
- Baseline commit: 41a832a
- Implementation identity (before): HEAD 373ef3e, 32 paths (26 modified, 6 untracked), tracked diff SHA-256 `1c8172ad1f761ee4952567abd85ba2257d5375bc927fec9bb16f458e53254d40`. Summary line: `head=373ef3e baseline=41a832a files=32 diff=1c8172ad1f76 untracked=6/fc80120a3796`
- Before/after identity: the same summary line after the analysis. No unexpected mutation.
- Prior reports / rechecked findings: [analysis-007](analysis-007.md) (ANALYSIS-082, 083, 085), [analysis-008](analysis-008.md) (ANALYSIS-100), [qa-008](qa-008.md) (QA-110, QA-111, QA-112, not re-reported)

## Analysis performed

All measurements ran on Windows 11 with the release build of the reviewed target (`dotnet build -c Release --no-restore` was up to date), headless Microsoft Edge through the repository's Playwright 1.64.1, and git 2.51.0.windows.2. Each backend ran with `--no-window` and a disposable `--data-dir`.

The synthetic histories were made with `git fast-import` in a disposable temp folder with isolated git configuration (empty global file, no system file). They have feature branches merged into `main` (up to 5 open at once) and 60 authors:
- `repo-80000`: 79,989 commits.
- `repo-400000`: 399,985 commits.
- `repo-refs`: a clone of `repo-80000` with 2,501 local branches (500 with an upstream), 2,503 remote branches and 1,000 tags.

The raw output is in [analysis-010-measurements.txt](analysis-010-measurements.txt). Most interface timings come from one run. Other agents were running their own scripts on the machine at the same time, so timings are noisy. No window was started, focused or moved. Nothing ran on macOS.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Interface unit tests | `npm test` in `ui/` | 16 files, 139 tests passed | Passed. QA ran the build, the .NET tests, the format check and the browser suite on the same identity ([qa-008](qa-008.md)), so I did not repeat them. |
| Performance: first rows (decision 13) | p1: time from `POST /api/repositories` to the first rendered row | 80k: 1.83 s. 400k: 4.23 s | Within the 2 s target on 80k. Task 5.1 measures the real `git/git` clone. |
| Performance: search (decisions 8 and 13) | p1: `GET .../search` three times per term; in the interface, Ctrl+F, `fill`, time to the count and to the first match selected and in view | API on 80k: 318-338 ms for a rare body term, author, email and hash prefix; 455-486 ms for a term in every subject (79,989 matches, 458 KB). API on 400k: 1.57-1.90 s, and 2.48-2.98 s for every row (2.6 MB). Interface, including the 250 ms typing delay: 80k count 591 ms and first match in view 611 ms; every row 733/736 ms. 400k: 1,860/1,887 ms; every row 2,660/2,664 ms. Shift+Enter to the last match on an unloaded page: 19-42 ms. | The 2 s target is met on 80k by a wide margin. Every search pays for the `git log --grep` process, including a hash prefix, because decision 8 always merges both sources. This is by design, so there is no finding. Waiting for the commit summary before the reveal adds 20-27 ms, which is negligible. |
| Performance: search tint | p2: 20 jumps to unloaded parts of the history; CDP `ScriptDuration`; rAF frame deltas | 400k: 187 ms of script with the search closed and 406 ms with a search that matches every row. p95 frame 8.8 ms becomes 20.9 ms, max 37.5 ms. `new Set(rows)` alone: 10.8 ms (400k), 1.9 ms (80k). On 80k there is no difference. | ANALYSIS-131. The earlier "about 2 ms per frame on 80k" was re-measured: about 2 ms per page arrival on 80k, not per frame. |
| Performance: refresh with the place kept | p3: list scrolled to 40 percent with a row selected, `git commit --allow-empty` from outside, every frame sampled | 80k: shown 1.24-1.30 s after the git command returned, top row and selection kept. 400k: 3.72-3.95 s, kept. On every refresh, 2-3 frames (about 17-50 ms) show placeholder rows, a different top row, and the selection mark on another row. | Meets the 3 s target on 80k. The transient frames are ANALYSIS-132. |
| Performance: sidebar with about 5,000 branches and 1,000 tags | p6 on `repo-refs`, with the QA-110 CSS (`grid-template-rows: minmax(0, 1fr)`) injected into the probe page and as built. `buildTree` was transpiled from the source and run in Node on the real references JSON (782 KB). | With the QA-110 CSS: first render 2.23 s after open (most of it is the backend's history read, because the references endpoint waits for the snapshot); 6,035 rows in the DOM; keystrokes 26-102 ms; clearing the filter 209-261 ms; one long task of 99-106 ms on each sidebar notice. `buildTree`: 98.9 ms for the full tree and 4.2 ms with a cached `Intl.Collator`, in the same order. As built: 5,607 graph rows in the DOM, and long tasks of 2.7-3.6 s on each notice. | ANALYSIS-130. The as-built numbers are a consequence of QA-110 (see Assessment). The sidebar is not virtualized. After ANALYSIS-130 the remaining cost is the DOM: an estimated 110-160 ms to show 6,035 rows (clearing the filter minus `buildTree`). That is a hypothesis, and decision 13 sets no sidebar target. |
| Keep-place races | Source (`with-graph.ts` `load`, `keepPlace`, `keeping`, `setPlace`; `graph-view.ts` effects, `restorePlace`, `writePlace`) and probes p3, p4, p5 | View writes during the lookups are ignored through `keeping`. A late `top` request replaces an earlier `reveal` (one request per tab). The selection index is stale until the lookups return. A reset that removes the top row and the selected row (400k, scrolled to row 3) keeps the scroll offset, clears the selection, and the details panel says nothing is selected. Tab switch, 15 rounds (a branch or a commit in the background tab, waits of 200 ms to 4 s before switching back): the place was kept in all 15 with a small second tab, with the QA-110 CSS, and in a later as-built run. Two earlier as-built rounds with the 6,000-entry repository as the other tab ended with the page still showing that tab, and one run stalled for minutes. | The fallback after a rebase or reset is acceptable. The windows where a scroll or a sidebar jump during the lookups is overridden are a few milliseconds long (a lookup takes 5-7 ms). ANALYSIS-132 removes them along with the transient frames. The two failed rounds are attributed to QA-110's main-thread freeze. This is a hypothesis: it was not reproduced with the layout fixed. |
| Search rerun on refresh (decision 7) | Source (`staleSearches` effect) and p3 R2 | The rerun starts as soon as the new first page is in place. On 80k the count was back ("10 matches") within 0.8 s. On 400k it still said "Searching" 0.8 s later, because each rerun is a full `git log --grep` (1.6-2.5 s). | As designed. An agent that commits often while a search is open re-runs the full search each time. That is acceptable for a rare combination. QA-112 covers the version mismatch; I see no different root cause, and QA's fix (compare `found.version` with the graph's version in `search` and `stepSearch`) is the simplest. |
| Duplication / simplification | Source | `RepositoryService.tabs()` is unused (also unused at the baseline). `NOTHING_COLLAPSED` is defined twice. `goToHash` repeats `goToIndex`, and `jumpTo` only forwards. | ANALYSIS-133. Store unit tests and browser tests overlap on the same scenarios (for example, keep place, search wrap, filter). `docs/development.md` and the tasks require both layers, so this is not a finding. |
| Architecture against design 7, 9, 12 and `docs/development.md` | Source | Per-tab `places` and `scrollRequests` in `withGraph`; search results carry their version; lookups send the version and treat 409 as stale; the filter text and collapsed state are in `withReferences`, and the collapsed state is saved through the backend per repository. Components call only store methods. HTTP is only in `core/`, with one fetch rule in `core/http.ts`. | No drift found. |
| Fit for later steps | Source against [roadmap](../../../docs/roadmaps/v1.md) steps 3 and 5 | See Assessment. | No rework needed; one known extension. |

## Findings

### ANALYSIS-130: The sidebar sorts with `localeCompare` and options on every comparison, which makes each rebuild about 25 times slower than needed

- Severity: suggestion
- Related task / requirement: 4.4, 4.6; `repository-sidebar` "Sidebar filter"; `repository-refresh` "Branch or tag changed"
- Locations: `ui/src/app/layout/sidebar/sidebar-tree.ts` line 52 (`byLabel`), used at lines 71 and 90; rebuilt by `ui/src/app/layout/sidebar/sidebar.ts` line 20 (`rows`) on every new references object and every filter keystroke
- Observation:
  - `a.localeCompare(b, undefined, { sensitivity: "base", numeric: true })` sets up the comparison again on every call. `buildTree` sorts folders and leaves at every level, so a tree of about 6,000 entries makes tens of thousands of such calls.
  - Measured on the real references JSON: 98.9 ms for the full tree, 75 ms for the filter "i", and 26.5 ms for "item-1". With one module-level `Intl.Collator(undefined, { sensitivity: "base", numeric: true })` and `collator.compare`, the same inputs take 4.2 ms, 3.7 ms and 1.6 ms, and the order of all 6,035 rows is identical.
  - In the browser, each sidebar notice (a branch created from outside) caused a 99-106 ms long task, and clearing the filter took 209-261 ms. Every outside commit is a sidebar notice, because the branch moves.
- Proposed improvement and benefit: replace line 52 with a module-level collator: `const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true }); const byLabel = collator.compare;`. This is a two-line change. It saves about 95 ms of main-thread time on each notice and each keystroke at 5,000 references, and proportionally less in smaller repositories.
- Behavior-preservation risks: none for the order (checked on all 6,035 rows). `sidebar-tree.spec.ts` covers folder and leaf order.
- Evidence type: measured result (Node 24 / V8 for `buildTree`; headless Edge for the long tasks). The gain in WKWebView on macOS is not measured.
- Verification / measurement plan: `npm test`, then the p6 keystroke and notice probe described above. The long task on a sidebar notice should drop from about 100 ms to the DOM cost alone.
- Relationship: new. Virtualizing the sidebar (the CDK is already a dependency) would remove the remaining DOM cost. Raise it only if the user has repositories with thousands of references.

### ANALYSIS-131: The search tint rebuilds its set of matches on every page arrival, which costs about 11 ms per page on 400k with a common term

- Severity: suggestion
- Related task / requirement: 4.5; `commit-graph` "Large histories" (responsive while scrolling)
- Locations: `ui/src/app/layout/graph/graph-view.ts` lines 68-71 (`matches` reads `this.data()?.version`, so it depends on the whole `GraphData`, which changes with every fetched page)
- Observation:
  - `matches` builds `new Set(search.rows)` whenever `data()` changes, which is on every page that arrives, although only the search and the snapshot version matter.
  - Measured with a term in every row: `new Set` of 399,985 numbers takes 10.8 ms. Over 20 jumps the script time went from 187 ms with the search closed to 406 ms with it open. The p95 frame went from 8.8 ms to 20.9 ms, and the max from 13 ms to 37.5 ms.
  - On 80k the set takes 1.9 ms, and the sweep showed no difference.
- Proposed improvement and benefit: add `private readonly version = computed(() => this.data()?.version);` and read `this.version()` in `matches`. The set is then rebuilt only when the search or the snapshot changes. This is a one-line change that removes about 11 ms per page arrival on very large histories with common terms.
- Behavior-preservation risks: none. A `computed` that returns a number stops propagation when the value is unchanged.
- Evidence type: measured result.
- Verification / measurement plan: rerun the p2 sweep on 400k with a term in every row. Script time should be close to that with the search closed.
- Relationship: new. The same pattern in `items` (line 50, which reads `rowCount` through `data()`) predates this change and costs 0.35-1 ms per page, so it does not need a change.

### ANALYSIS-132: A refresh applies the new snapshot before it has found the place, so the list shows wrong rows for 2-3 frames, and `keeping` exists only to hide that state

- Severity: suggestion
- Related task / requirement: 4.6; design decision 7; `repository-refresh` "Selection kept"
- Locations: `ui/src/app/state/with-graph.ts` lines 200-234 (`load` patches the new graph with only page 0, then awaits `keepPlace`), lines 145-169 (`keepPlace` patches the selection and the place and requests the scroll after the lookups), line 110 (`keeping`) and lines 309-311 (`setPlace` ignores writes while keeping); `ui/src/app/layout/graph/graph-view.ts` line 170 (`ensureRows(...).then(writePlace)`) and line 184 (the scroll request)
- Observation:
  - Between the page-0 patch and the end of the lookups, the list keeps its old scroll offset over the new rows. The page at that offset is no longer cached, so those rows are placeholders. The selection mark compares the old index, so it is drawn on whatever row now has that index.
  - Measured with the list scrolled to 40 percent and a row selected, on each outside commit: 3 frames on 80k and 2 frames on 400k with placeholders, a different top row, and the selection on another row. Then the scroll request corrects it.
  - The `keeping` set and the guard in `setPlace` exist only because of this intermediate state. In that window, a user scroll or a sidebar jump (whose `reveal` request is replaced by the late `top` request) is overridden. A lookup takes 5-7 ms, so the window is short.
- Proposed improvement and benefit: in `load`, after page 0 arrives, run the two lookups and fetch the page at the found place with the new version. Then apply the graph, the selection, the place and the scroll request in one `patchState` (the scroll request in the same turn). The old rows stay on screen for that time, about one round trip. This removes the transient frames and the race windows, and `keeping` and the `setPlace` guard can be deleted. The stale-lookup restart stays as it is.
- Behavior-preservation risks: the new commit shows about 5-10 ms later. A `load` that is superseded while it waits must still be discarded (the existing generation check). The unit tests for the top-row lookup (`with-graph.spec.ts` lines 202-241) need their order of expectations adjusted.
- Evidence type: measured result (frame sampling), and source observation for the race windows.
- Verification / measurement plan: the p3 frame probe: zero frames with placeholders or another top row after the new row count appears. The existing keep-place browser tests in `repository-refresh.spec.ts` lines 169-270.
- Relationship: new. It follows the ANALYSIS-083 build and does not reopen it.

### ANALYSIS-133: Four small leftovers in the store and services

- Severity: suggestion
- Related task / requirement: 4.1, 4.4
- Locations:
  - `ui/src/app/core/repository-service.ts` lines 43-45: `tabs()` has no caller (none at the baseline either). The tab list comes only from the live connection and is sent to every new connection.
  - `ui/src/app/layout/sidebar/sidebar.ts` line 6 and `ui/src/app/state/with-references.ts` line 7: two copies of `NOTHING_COLLAPSED`.
  - `ui/src/app/state/with-graph.ts` lines 294-306: `goToHash` repeats the body of `goToIndex` after its lookup.
  - `ui/src/app/state/app.store.ts` line 177: `jumpTo` only forwards to `goToHash`.
- Observation: about 12 lines, including two copies of one rule.
- Proposed improvement and benefit:
  - delete `tabs()`;
  - export one `NOTHING_COLLAPSED` from `with-references.ts`, or let the store expose the active sidebar state;
  - have `goToHash` call `goToIndex`;
  - let the sidebar call `goToHash`, and drop `jumpTo`.
- Behavior-preservation risks: none. The browser tests read the tab list through `context.request`, not through the service.
- Evidence type: source observation.
- Verification / measurement plan: `npm test` and the build.
- Relationship: new. It continues ANALYSIS-085.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-082 | `files=32 diff=1c8172ad1f76 untracked=6/fc80120a3796` | `with-repositories.ts` `request` no longer applies the HTTP answer. `applyTabList` (live push, and every new connection) is the only path that applies the list and cleans closed tabs. The optimistic `reorder` stays as proposed. Unit tests pass. In the tab-switch probes the list followed every activation when the page was responsive. | verified |
| ANALYSIS-083 | same | `withGraph` has per-tab `places` and `scrollRequests`. The graph view writes the place from the scroll position and restores it when it is created. `SearchState.version` is kept, and `matches` and `staleSearches` use it. `lookup` sends the version, and `lookupAt` maps 409 to a restart. Measured: the place was kept over outside commits on 80k and 400k, and over 15 of 15 tab-switch rounds with a responsive page (including a commit and a branch made while the tab was in the background). | verified. The transient frames are a new suggestion (ANALYSIS-132), not a failure of this correction. |
| ANALYSIS-085 | same | `graph-row.ts`: `moreWidth`, `pad` and `icon()` are removed, with no leftover imports. `with-preferences.ts` line 67 uses `saved.labelsWidth` without the fallback. `core/http.ts` holds `send`, `readJson` and `requestJson`, and `ApiClient` and `RepositoryService` both use it. It is the only `fetch` in `ui/src/app`. | verified |
| ANALYSIS-100 | same | `app.store.ts` lines 71-77 drop the graph and the references of every tab that is not ready, whether or not they were cached. Unit test `app.store.spec.ts` line 123 passes, and QA's probe P7 showed fresh branches after a missing-then-ready cycle. | verified |

## Assessment and limitations

- **Verdict for this milestone (code analysis):** nothing blocking from this analysis. All four rechecked findings are verified. The four new findings are suggestions. ANALYSIS-130 and ANALYSIS-131 are one-line or two-line changes with measured gains and fit well into D10. ANALYSIS-132 is a contained rework of `load` that also deletes code. ANALYSIS-133 is cleanup. The milestone stays not ready because of QA-110, QA-111 and QA-112, which are already assigned.
- **QA-110, additional evidence (not re-reported):** with 5,000 branches the as-built layout is much worse than the screenshots suggest. The sidebar was 144,987 px high, the graph viewport grew with it and rendered 5,607 graph rows, and every sidebar notice blocked the main thread for 2.7-3.6 s. In that state, one probe run stalled for minutes, and two tab-switch rounds ended with the page still showing the other tab. Both effects disappeared with the one-line grid fix that QA proposed, injected into the probe page. QA's recheck of QA-110 should include a repository with thousands of references and a tab switch.
- **Decision 13:** on the 80k synthetic history, first rows took 1.8 s, a message search took 0.33 s (0.6 s in the interface with the typing delay), and an outside commit was shown in 1.2-1.3 s. All three are within target. On 400k (no target): 4.2 s, 1.6-1.9 s and 3.7-3.9 s. These are synthetic histories; task 5.1 still measures the real `git/git` clone.
- **Fit for the next steps:** the brief calls step 3 "staging and committing". In the [roadmap](../../../docs/roadmaps/v1.md), step 3 is `review-code-diffs` and staging is step 5 (`stage-and-commit`). I checked both. The store layout (one feature per concern, everything keyed by repository ID, a central `applyChange` for notices, places in the store) needs no rework:
  - A diff view that replaces the graph in the main view keeps the graph's place, because the place is in the store and is restored when the view is created again.
  - Working-tree file lists fit a new feature next to `statuses`, reloaded by the existing `status` notice.
  - The app's own writes in step 5 arrive as ordinary notices, and keep-place already handles them.
  - One known extension: `Selection` is `{ hash, index }`, and the uncommitted-changes row cannot be selected (`graph-view.ts` ignores index -1). Steps 3 and 5 need that row, and step 3's comparison needs a second commit, so `Selection` will become a small union. `keepPlace` and the search stepping read `selection.hash` and `selection.index` and must handle the new case. This is an extension, not a rework.
- **macOS:** nothing was run on macOS or WebKit. Ctrl+F and Cmd+F go through `isMac()`. The `Intl.Collator` gain (ANALYSIS-130) is expected in JavaScriptCore too, but that is not measured. `restorePlace` counts frames, not time, so throttled frames in a hidden WKWebView only delay it. Watcher latency on macOS (FSEvents) will change the refresh times, which are not measured there.
- **Not performed:** the real window; the `git/git` clone; WebKit; a full browser suite run (QA ran it on this identity); format verification (no code was written).
- **Writes:**
  - [analysis-010-measurements.txt](analysis-010-measurements.txt) was written.
  - The write of this report was refused by the client ("Subagents should return findings as text, not write report files. Include this content in your final response instead."), so the orchestrator saves it.
  - Measurement scripts, the synthetic repositories, the browser profiles and the backends' data folders were in one disposable temp folder with the `switchyard-a10-` prefix, deleted at the end.
  - Every backend I started was stopped. Another project's headless browser that was running on the machine was left alone.
- **Identity after the analysis:** `head=373ef3e baseline=41a832a files=32 diff=1c8172ad1f76 untracked=6/fc80120a3796`, identical to the line before.
