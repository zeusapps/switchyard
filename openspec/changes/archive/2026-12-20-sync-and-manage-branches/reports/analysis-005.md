# Analysis report: sync-and-manage-branches / Analysis 5 (review of trial fixes TRIAL-001 to TRIAL-003)

## Review target

- Reviewer / role: Analysis 5 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, subagent spawned by the PM session, auto mode; model `claude-opus-5-5` (role default)
- Date: 2026-12-20T08:28Z to about 09:20Z (UTC)
- Change root / assignment: `openspec/changes/sync-and-manage-branches`, assignment "Analysis 5" in [findings.md](findings.md)
- Task and requirement references: TRIAL-001 (Uncommitted changes row joins the checked-out commit; the user's design), TRIAL-002 (focus border cut off and too bold), TRIAL-003 (toolbar as tall as the Filter section) in [findings.md](findings.md); Build 8 handoff row
- Scope and relevant neighboring paths: `src/ZeusApps.Git.Core/Repositories/GraphLayout.cs`, `RepositorySnapshot.cs`, `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs`, `tests/ZeusApps.Git.Tests/GraphLayoutTests.cs`, `ui/src/app/core/repository-types.ts`, `ui/src/app/state/with-graph.ts`, `ui/src/app/layout/graph/graph-view.{ts,html,scss}`, `file-list/file-list.scss`, `diff-view/diff-view.scss`, `repo-toolbar/repo-toolbar.scss`, `sidebar/sidebar.scss`, `ui/src/styles/_controls.scss`, `ui/e2e/branches.spec.ts`, `ui/e2e/commit-graph.spec.ts`. Read as neighbors: `OpenRepository.cs` (snapshot build), `GitClient.cs` (log order), `repo-toolbar.html`, `diff-view.html`, earlier layout measurements in `openspec/changes/archive/2026-12-11-browse-repository-graph/reports/analysis-001.md` and `analysis-011.md`
- Baseline commit: `4d17283`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline 4d17283 -Paths src tests ui` → 16 modified files, tracked diff SHA-256 `3bfdad72c6f5…`, no untracked files; `Summary: head=4d17283 baseline=4d17283 files=16 diff=3bfdad72c6f5 untracked=0/e3b0c44298fc` (matches the assignment)
- Before/after identity: after the analysis the same command printed `Summary: head=4d17283 baseline=4d17283 files=16 diff=3bfdad72c6f5 untracked=0/e3b0c44298fc`. No unexpected mutation.
- Prior reports / rechecked findings: [analysis-004.md](analysis-004.md); no rechecks assigned

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Correctness of the free-HEAD-lane layout | Line-by-line Python port of `GraphLayout.Compute` ([analysis-005-probe/layout_probe.py](analysis-005-probe/layout_probe.py)) that reproduces the five new C# test expectations; 3,000 random histories (merges, stashes, branch tips) and every commit of this repository (167 HEAD positions) as HEAD | No node and no line in HEAD's lane above HEAD apart from the bend in the row before it; HEAD in its usual column; every line ends in a node or a line of the next row; the color of every row equals the usual layout's (color allocation does not depend on columns); HEAD at the top or missing gives the usual layout. 0 failures ([results](analysis-005-probe/results.txt), items 1 and 5) | Correct for merges, stashes (base is HEAD), HEAD as a tip, detached HEAD (same hash path) and unborn HEAD (null). Lines that cross HEAD's lane occur (a merge whose node is left of HEAD's lane); they are unavoidable for that shape and do not hide the connection |
| Lane reuse below HEAD | Same port; compared the usual and the free-lane rows at and below HEAD | On this repository 11 of 167 HEAD positions differ all the way to the root (one extra column with an empty lane). On a synthetic 100,000-row history of short feature branches, only the rows above HEAD differ (one page) | ANALYSIS-121 |
| Duplication with `Compute` | Inspection | Not a copy: one loop with `head` and `headColumn` parameters. The price is a `Reserved` sentinel, the HEAD-row branch (repeats the `columnOf.Remove` branch), `intoHead` at three line sites, `rightOfHead`, a linear search for HEAD's index and a `from` parameter on `FirstFree` | Parameterized correctly. A smaller design exists (ANALYSIS-122); part of the added code is dead (ANALYSIS-123) |
| Dead rule | Port with the right-of-HEAD placement rule switched off ([layout_variant.py](analysis-005-probe/layout_variant.py), [cmp_variant.py](analysis-005-probe/cmp_variant.py)) | 24,000 random histories (16,679 with HEAD's column above 0) and all 167 HEAD positions of this repository: 0 layouts differ; the five test expectations hold | ANALYSIS-123 |
| Cost and memory | Inspection; earlier measurements (`Compute` 25–60 ms after the packed-lines work, archive `analysis-011.md`); synthetic probe ([big_probe.py](analysis-005-probe/big_probe.py)) | The lazy pass runs on the first page request of every snapshot whose HEAD is not the top row, whether or not there are changes, and stores a full second `LayoutRow[]` with its own line arrays, also for rows equal to the usual ones | ANALYSIS-124 (hypothesis on size; not measured in C#) |
| Thread safety of the lazy value | Inspection | `Lazy<T>` with `ExecutionAndPublication`: concurrent page requests wait for one computation; the closure reads only fields set before it (`indexByHash`, `references`, `rows`, `layout`). An exception would be cached, which is acceptable for a pure function | No issue |
| Paging consistency | Inspection of `GetWipPage`, `Page`, `rowAt` | A page without `wipLayout` equals the usual rows and its row above is equal too, so `linesAbove` agrees; `rowAt` takes `nextColumn` from the next page's own layout, which is equal when that page sent none. Start at 0 gives `wipLinesAbove = null`, read as `[]`. The extra check of row `start + count` is not needed | Consistent. Redundant check in ANALYSIS-125 |
| Interface choice between layouts | Inspection of `graph-view.ts` (`wip`, `viewFor`, `highest`, `wipColumn`) and `with-graph.ts` | Both layouts sit in each cached page, so the view switches on the status signal without a new snapshot or request. `wipColumn` always reads the free-lane layout, where HEAD keeps its usual column, so it is right in both states. `columnCount` (the usual width) is stored but not read by the view, so the wider free-lane layout cannot be clipped by it | No issue |
| TRIAL-002 focus ring | Inspection of the three lists | The graph moved its ring to an `::after` box shadow on a wrapper because the viewport's outline was painted over at the top. The file list and diff view keep a 1 px outline on the viewport; the file list also draws an opaque pinned group header (`.sticky-clip`, `z-index: 1`) over the viewport's top edge | ANALYSIS-126 (hypothesis; no browser run, QA owns it) |
| TRIAL-003 bar height | Inspection of `_controls.scss`, `repo-toolbar.scss`, `sidebar.scss` | `--bar-height` = 24 + 2 × 8 + 1 = 41 px, border included. Toolbar: `min-height` 41, padding 4 + 4, border 1, so buttons of `41 − 1 − 8` = 32 px fill it exactly; the filter is a fixed 41 px with its 24 px input centred. The button's `calc` repeats the toolbar's padding and border, so changing either breaks the match, but the e2e test catches that | No finding; noted only |
| Tests | Inspection | Five unit tests, one per behavior; two e2e tests. The toolbar e2e checks the bottom edges and then the heights, which is the same fact twice given equal tops; minor, not raised | No finding |
| Builds and browser runs | Not run | QA 6 runs the builds and the browser suite in parallel; the assignment asked to avoid them | Not performed by design |

## Findings

### ANALYSIS-121: Lanes moved right above HEAD stay right below it, leaving an empty lane down to the root

- Severity: suggestion
- Related task / requirement: TRIAL-001
- Locations: `src/ZeusApps.Git.Core/Repositories/GraphLayout.cs:99-103`, `172-180` at the reviewed identity
- Observation: with uncommitted changes, every lane that is open at HEAD's column or to the right of it above HEAD is placed one column further right, and a lane never changes column. At HEAD's row the chain bends into HEAD's lane and its old column becomes free, but a long-lived lane that was pushed right stays there until its commit. On this repository's own history, with HEAD at rows 18–22 or 37 (a main-line commit with a parallel lane above it), all 168 rows differ: from HEAD down to the root the graph is one column wider, with an empty lane where the pushed lane used to be (row 100: usual node in column 1, free-lane node in column 2 with columns 0 and 1 empty). 11 of 167 HEAD positions behave like this. With short feature branches (synthetic 100,000 rows), only the rows above HEAD differ. Every page then also carries a second layout.
- Proposed improvement and benefit: either accept it as a one-line known limitation, or take ANALYSIS-122, which keeps the rows at and below HEAD exactly as usual. A third option, a compaction step at HEAD's row that bends lanes back left, adds rules to the loop and is not recommended.
- Behavior-preservation risks: none for the decision to accept. ANALYSIS-122 changes what lanes right of HEAD do at HEAD's row (see there).
- Evidence type: measured result (Python port of the reviewed algorithm; [results](analysis-005-probe/results.txt) item 2); not observed in the app
- Verification / measurement plan: open a disposable copy of a repository with a long-lived parallel branch, check out a main-line commit below the other branch's tip, change a file, and scroll to the bottom of the graph
- Relationship: new; resolved by ANALYSIS-122 if taken

### ANALYSIS-122: The free-lane rows can be derived from the usual layout, which removes the second layout pass

- Severity: suggestion (decision for the PM, with the user if the look changes)
- Related task / requirement: TRIAL-001
- Locations: `GraphLayout.cs:60-192` (the `head`/`headColumn` parameterization), `RepositorySnapshot.cs:12, 35-49, 77-108`, `RepositoryEndpoints.cs:43-45, 277, 296-298`, `ui/src/app/core/repository-types.ts:91-96`, `ui/src/app/state/with-graph.ts:14-16, 72-89, 115`
- Observation: the probe shows that, above HEAD, the free-lane layout leaves every column left of HEAD's lane `h` as in the usual layout (ANALYSIS-123 explains why), and moves everything else right. A pure transform of the usual rows gives a layout that meets the user's decision exactly: for rows above HEAD, every column `c >= h` (node, line start, line end) becomes `c + 1`, except that the lines of the row just above HEAD keep their usual end columns; HEAD's row and every row below are the usual rows. Lines that ended in HEAD end in column `h`, so the chain bends into HEAD's lane; nothing else sits in `h` above HEAD. 4,000 random histories and all 167 HEAD positions of this repository pass the same invariants as the current code, with no difference below HEAD ([transform_probe.py](analysis-005-probe/transform_probe.py), results item 5).
- Proposed improvement and benefit: apply the shift in `rowAt` (or the row view) when `wip` is true, with `h` = the usual column of HEAD's row; the page could carry that one number (`snapshot.Layout.Rows[HeadRow].Column`) so the shift does not wait for HEAD's page. This removes the `Reserved` sentinel, `intoHead`, `rightOfHead`, the HEAD search and `FirstFree`'s `from` in `GraphLayout` (about 45 lines), `ComputeWithFreeHeadLane`, the lazy second pass, `WipLayout`, `GetWipPage` and `Same` in the snapshot (about 45 lines), the two DTO and cache fields, and the layout branches in `rowAt`. It also removes ANALYSIS-121, ANALYSIS-124 and ANALYSIS-125. The five unit tests move to an interface unit test of the shift (one per behavior); the e2e test stays.
- Behavior-preservation risks: the look changes in one place. Lanes right of HEAD now step one column left in the row above HEAD (all at once) instead of staying right; with the current code they stay right and the freed column is reused later or never. Rows above HEAD can still have a line crossing HEAD's lane, as now. Colors are unchanged in both designs. The user saw and approved the current look on a simple history, so the step should be shown to them on a history with a parallel lane before choosing.
- Evidence type: measured result for the invariants (Python port); the line counts are estimates from the diff
- Verification / measurement plan: interface unit tests for the shift (above, at and below HEAD; HEAD at the top; HEAD missing); the existing e2e test for TRIAL-001 unchanged; one screenshot of a history with a parallel lane for the user
- Relationship: new; supersedes ANALYSIS-121, 124 and 125 if taken

### ANALYSIS-123: The right-of-HEAD placement rule never changes the layout for the only caller

- Severity: suggestion
- Related task / requirement: TRIAL-001
- Locations: `GraphLayout.cs:172-176` (`rightOfHead`, `!(rightOfHead && column <= headColumn)`, `FirstFree(lanes, rightOfHead ? headColumn + 1 : 0)`), `194-205` (`from` parameter)
- Observation: `RepositorySnapshot` always passes HEAD's usual column as `headColumn`. Above HEAD, the free-lane pass then makes the same choices as the usual pass for every column left of `h` (the reserved lane only takes the place that HEAD's own lane takes in the usual pass), so a child of HEAD is never left of `h`, and `FirstFree` from 0 never returns a column left of `h` for HEAD's lane. With the rule switched off, 24,000 random histories (16,679 with `h > 0`) and all 167 HEAD positions of this repository give identical layouts, and the five unit tests still hold ([results](analysis-005-probe/results.txt) item 4). The rule only matters for a `headColumn` that is not HEAD's usual column, which no caller passes.
- Proposed improvement and benefit: drop the rule and `FirstFree`'s `from` (about 10 lines); keep the `intoHead` bend. The doc comment's "commits above HEAD are laid out in lanes to the right of it" stays true. Moot if ANALYSIS-122 is taken.
- Behavior-preservation risks: a future caller passing another column would get lanes for HEAD left of its lane (bending right into it). None today.
- Evidence type: measured result (Python port), with the reasoning above; not a formal proof
- Verification / measurement plan: run the five `GraphLayoutTests` free-lane tests and the TRIAL-001 e2e test after removal
- Relationship: new

### ANALYSIS-124: The second layout is computed and kept for every snapshot with HEAD below the top, with or without changes

- Severity: suggestion
- Related task / requirement: TRIAL-001
- Locations: `RepositorySnapshot.cs:35-49`, `86`; `RepositoryEndpoints.cs:277`
- Observation: `Page` calls `GetWipPage` for every page, so the first page request of each snapshot runs the full second pass whenever HEAD is not row 0. That is common with a clean tree too: a newer stash, or any branch or remote branch ahead of HEAD (after a fetch, or another agent's commit), and each refresh makes a new snapshot. The result is a second array of `LayoutRow` objects with their own line arrays for every row, even where a row equals the usual one, which in the synthetic history is all but the top page. Earlier measurements put `Compute` at 25–60 ms on the large test history; the memory is roughly the size of the usual layout again (an estimate of about 100 bytes a row for a narrow history, so tens of MB on 400,000 rows).
- Proposed improvement and benefit: if ANALYSIS-122 is not taken, in the lazy factory store `layoutArray[i]` in place of `wip[i]` when the two are equal (a few lines), so only the rows that differ use memory, and `Same` can start with a reference check. Computing only while there are changes would need the status on the server side and lose the instant switch, so it is not recommended.
- Behavior-preservation risks: none; equal rows are interchangeable.
- Evidence type: performance hypothesis (time from earlier reports; memory estimated, not measured)
- Verification / measurement plan: one allocation measurement of the lazy pass on the large disposable test history, before and after, with HEAD placed a few rows below the top
- Relationship: new; moot if ANALYSIS-122 is taken

### ANALYSIS-125: Leftovers around the second layout: an unused property, a redundant boundary check and a repeated HEAD search

- Severity: suggestion
- Related task / requirement: TRIAL-001
- Locations: `RepositorySnapshot.cs:77-81` (`WipLayout`), `99` (the `start + count` check); `GraphLayout.cs:86-97`; `RepositorySnapshot.cs:37` and `68`
- Observation: the public `WipLayout` property has no caller (the endpoint uses `GetWipPage`; the test helper of the same name is unrelated). `GetWipPage` also compares the row after the page, but `rowAt` reads that row from the next page's own data, which is equal whenever that page sent no free-lane layout, so the check only makes some pages send a layout they do not need. `Compute` searches the nodes for HEAD's hash, although the only caller already holds the index (`HeadRow`), and then compares hashes at the lines that bend into HEAD.
- Proposed improvement and benefit: remove the property and the third condition (about 6 lines); pass HEAD's index in place of its hash. Moot if ANALYSIS-122 is taken.
- Behavior-preservation risks: none found; the paging check in "Analysis performed" covers the boundary.
- Evidence type: source observation
- Verification / measurement plan: build and the existing tests; no new test
- Relationship: new

### ANALYSIS-126: The focus-ring fix for the graph is a second mechanism; the file list probably keeps the cut-off edge

- Severity: suggestion
- Related task / requirement: TRIAL-002
- Locations: `ui/src/app/layout/graph/graph-view.scss:69-94`; `ui/src/app/layout/file-list/file-list.scss:13-22`, `290-304` (`.sticky-clip`, `position: absolute; top: 0; z-index: 1`, opaque `.sticky-row`); `ui/src/app/layout/diff-view/diff-view.scss:694-697`
- Observation: the graph now draws its ring as an inset box shadow on an `::after` above a new wrapper, because, as its comment says, the viewport's own outline is painted over by the rows at the top. The file list and the diff view, also `cdk-virtual-scroll-viewport`s with the same transformed content wrapper, only went from a 2 px to a 1 px outline. In the file list, the pinned group header is an opaque, positioned layer on the top edge of the viewport, so the top of its ring is most likely hidden whenever a group header is pinned, which is the TRIAL-002 symptom. Selected rows (`.marked`, `.chosen`) have opaque backgrounds too. Two ways of drawing the same ring now exist.
- Proposed improvement and benefit: one mixin in `_controls.scss` (the wrapper or host `::after` with `inset 0 0 0 1px var(--accent)` under `:has(> …:focus-visible)` or `:host(:focus-within)`), used by the graph, the file list and the diff view. The ring then looks the same in all three and cannot be covered.
- Behavior-preservation risks: the file list's host already has a border and `overflow: hidden`; the `::after` must sit inside the host's padding box and above the sticky header (`z-index` 2).
- Evidence type: source observation; the covered edge is a hypothesis (no browser run here)
- Verification / measurement plan: QA: keyboard-focus the file list in a grouped view with a pinned header and with the first row selected, and take a light and a dark screenshot of the top edge; the same for the diff view
- Relationship: new

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| none assigned | — | — | — |

## Assessment and limitations

- TRIAL-001 is implemented correctly: on every history the probe produced, the lane of HEAD is free above HEAD, the chain bends into it in the row before HEAD, colors are those of the usual layout, and the page boundaries and the switch between layouts in the interface are consistent. The lazy value is thread-safe. The concerns are structural: a pass and a wire format that a column shift of the usual rows could replace (ANALYSIS-122), with the visible side effect of an extra empty lane below HEAD on some histories (ANALYSIS-121), dead placement code (ANALYSIS-123), and memory and payload on every snapshot with HEAD below the top (ANALYSIS-124, 125). ANALYSIS-122 needs a decision because it changes how lanes right of HEAD look at HEAD's row.
- TRIAL-002 is fixed in the graph; the file list likely still shows the old symptom (ANALYSIS-126, a hypothesis for QA to confirm). TRIAL-003 is consistent: both bars are 41 px with the border, and the buttons fill the toolbar.
- The algorithm was examined through a Python port, which reproduces the five C# test expectations; it is not the C# code itself. Timings from the port are not used. No .NET build, unit test or browser run was made (QA 6 runs them concurrently). Only read-only `git log` ran on this repository; no app and no test ran against any other repository. Platform: Windows only.
- Writes: this report and [analysis-005-probe/](analysis-005-probe/) (five probe scripts and `results.txt`, no personal paths). Scratch copies stayed in the session's temporary folder. No other files changed.
- Unused IDs: ANALYSIS-127 to ANALYSIS-140.
