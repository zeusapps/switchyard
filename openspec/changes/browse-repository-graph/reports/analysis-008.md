> Saved by the orchestrator (PM). Reviewer: code-analyzer subagent, assignment A8. Client: Claude Code 2.1.340, subagent in auto permission mode. Model: claude-opus-5-5. The client refused the reviewer's own write of this file with the message "Subagents should return findings as text, not write report files". The text below is the reviewer's returned report, saved verbatim.

# Analysis report: browse-repository-graph / A8 (fix recheck of ANALYSIS-080 and ANALYSIS-081)

## Review target

- Reviewer / role: A8 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.340 / subagent, auto mode / claude-opus-5-5
- Date: 2026-12-09T20:25Z
- Change root / assignment: `openspec/changes/browse-repository-graph` / A8 (recheck of the D8 corrections)
- Task and requirement references: 4.1, 4.3, 4.6; [design](../design.md) decisions 6, 7 and 12; [commit-graph](../specs/commit-graph/spec.md) "Uncommitted changes row"
- Scope and relevant neighboring paths: `ui/src/app/state/app.store.ts`, `with-graph.ts`, `with-references.ts`; `ui/src/app/layout/graph/graph-view.ts` and `.html` (reveal effect, column sizing, popover); `ui/src/app/layout/graph/graph-row.ts` (compact date); the new tests in `app.store.spec.ts`, `with-graph.spec.ts` and `ui/e2e/commit-graph.spec.ts` line 402
- Baseline commit: ea7da3a
- Implementation identity (before): `pwsh -NoProfile -File scripts/review-identity.ps1 -Baseline ea7da3a -Paths ui src tests` gave `head=ea7da3a baseline=ea7da3a files=46 diff=1c372c369b31 untracked=26/ef96f8b167c6`, as the assignment states.
- Before/after identity: after the analysis it gave `head=ea7da3a baseline=ea7da3a files=46 diff=1c372c369b31 untracked=26/ef96f8b167c6`. Identical. The build, unit tests and the one browser test wrote only ignored outputs.
- Prior reports / rechecked findings: [analysis-007](analysis-007.md): ANALYSIS-080, ANALYSIS-081.

## Analysis performed

Windows 11 only: a Release build, `switchyard --no-window` with a new disposable `--data-dir` for each run, headless Microsoft Edge (Playwright 1.64.1), and git 2.51.0.windows.2. The histories were generated with `git fast-import` in a disposable folder with isolated git configuration (the same A7 generator), and deleted afterwards. They are not git/git. No window was started, and no process was left running.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Required checks | `dotnet build -c Release --no-restore`; `npm test` in `ui/`; `npx playwright test e2e/commit-graph.spec.ts -g "outside commit at the top"` | Build: 0 warnings, and the bundle is newer than the last source edit. Boundary script passed. 15 files, 123 tests passed. The new browser test passed (6.2 s). | Passed (Windows). The full browser suite is QA's assignment. |
| ANALYSIS-080 probe | A7's probe: 2,000 commits, select index 150 with the keyboard, scroll to the top, commit from outside. Extended to read `aria-activedescendant` before and after, then press ArrowDown. 3 runs. | See Re-verification | Verified. |
| ANALYSIS-081 probe | A7's probe: two small repositories, B active, a file changed in A, A activated 3 s later. 2 runs. | See Re-verification | Verified. |
| Read counters (`statusReads`, references `reads`) | Source: every place that calls `loadStatus` or `loadReferences`, and every drop; sequences traced by hand | See Re-verification and ANALYSIS-100 | The counters are correct. The change to `loadActive` opens one reload gap: ANALYSIS-100. |
| Column sizing and popover cost | 80k history: wheel (400 frames of 120 px) and scroll-bar drag (90 frames each way), at 1440 px (A7's width, 2 runs) and at 700 px, where the labels give way and the date is compact (2 runs). A `MutationObserver` counted changes of the column template during the wheel scroll. Source of the new `computed` chain. | 1440 px: wheel p95 11.5-13.6 ms, script 559-651 ms. Drag down p95 12.9-13.7 ms, settled after 25-28 ms. Drag up p50 14.9-34.1 ms, p95 30.1-40.8 ms. 700 px: wheel p95 10.4-10.9 ms, script 449-477 ms. Drag down p95 12.2 ms, settled after 19-21 ms. Drag up p50 28 ms, p95 34-38 ms. The column template changed 0 times during the scroll at both widths. Per row, the only addition is the `compactDate` input, which chooses one of two formatters. Popover position is computed only while it is open. | No added cost per frame or per row could be measured. The runs of the new code bracket A7's figures (wheel script 429-432 ms, drag up p50 24 ms), and their spread comes from a desktop that is in use. The sizing `computed` values are O(1) and change only when the width or the widest visible lane changes, which was already the trigger for `graphColumn`. Limitation: this history has a constant 4 lanes, so the path where a lane change reflows the labels column was not exercised. |

## Findings

### ANALYSIS-100: A tab that comes back from missing or error keeps its old references, because `loadActive` no longer reloads them with the graph

- Severity: suggestion
- Related task / requirement: 4.1; a regression of the ANALYSIS-081 correction (D8); [repository-tabs](../specs/repository-tabs/spec.md) "Folder gone"; groundwork for the sidebar (4.4)
- Locations: `ui/src/app/state/app.store.ts` line 51 (a tab that is no longer ready gets only `dropGraph`, and only when its graph is cached) and lines 33-38 (`loadActive` loads each part only when it is missing); `ui/src/app/state/with-graph.ts` line 231 (`dropGraph` drops the graph and the status, not the references)
- Observation:
  - Before D8, `loadActive` read all three parts whenever the graph was missing.
  - Now it reads only the missing parts, but the not-ready path in `applyTabList` drops the graph and status and keeps the references.
  - Sequence:
    1. A ready tab with its references loaded.
    2. The folder disappears, and the tab becomes `missing` (graph and status dropped, references kept).
    3. The folder is back, the tab becomes `ready`, and `loadActive` reads the graph and the status.
    4. The references from before the outage stay until the next `sidebar` notice.
  - The same happens when the graph was already dropped by a background notice: the `store.graphs()[tab.id]` condition then skips even `dropGraph`.
  - Nothing shows references yet. The sidebar (4.4) would show the old branches after such a return, on a rare path.
- Proposed improvement and benefit: in `applyTabList`, drop every part of a tab that is not ready: `dropGraph` and `dropReferences`, without the condition on a cached graph. That is one line, and it restores the pre-D8 behaviour for this path.
- Behavior-preservation risks: none. A tab that is not ready shows no data.
- Evidence type: source observation. It was not reproduced, because nothing renders references before 4.4.
- Verification / measurement plan: a store unit test: references loaded, then a tab list with the tab `missing`, then `ready`; `references` is requested again.
- Relationship: regression of the ANALYSIS-081 correction.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-080 | files=46 diff=1c372c369b31 untracked=26/ef96f8b167c6 | (1) Source: the reveal effect (`graph-view.ts` lines 149-159) reads only `computed(() => selection()?.hash)` and takes the index with `untracked`. (2) A7's probe, 3 runs: after the outside commit (snapshot after 989-1,051 ms), `scrollTop` stayed at 0 and the new commit's row was in the document. Before the fix, it moved to 3,140 and the row was not there. (3) `aria-activedescendant` named the same row before and after, so the selection kept its hash. The next ArrowDown selected the following commit and revealed it (`scrollTop` 3,166, selected row visible), so keyboard reveal still works with the index that `keepSelection` updated. (4) The developer's new browser test passed. | Verified. No regression found in the reveal for keyboard, parent and stash selection. On a tab switch it still reveals the selection once, as before. |
| ANALYSIS-081 | same | (1) Source: `loadActive` loads graph, status and references each when missing. (2) A7's probe, 2 runs: after a background change in A and activating A, the WIP row was shown. The backend reported `modified: 1`. Before the fix it was not shown within 5 s. (3) Read counters traced by hand:<br>- Drop, then load, then a late answer from the earlier load: the counter ends at the later load, so the late answer is thrown away and the later one is kept.<br>- A load in flight, then the user switches tabs and a background notice drops the part: the in-flight answer is thrown away, and the next activation reloads it because the part is missing.<br>- Two overlapping loads on the active tab: only the newer answer is kept.<br>- Closing a tab bumps both counters (`forgetGraph`, `dropReferences`), so a late answer no longer adds an entry back.<br>- Drops happen only for inactive, closed or not-ready tabs. Each of those is read again through `loadActive` when it becomes active and ready, so no valid answer is lost without a later reload.<br>- One gap remains, outside the counters: ANALYSIS-100.<br>(4) The unit tests in `app.store.spec.ts` line 81 and `with-graph.spec.ts` lines 173 and 185 passed. | Verified, with the regression ANALYSIS-100. |

## Assessment and limitations

- **Corrections:** both are confirmed by the same measured probes that found them.
- **Read counters:** they have no gap where a valid answer is thrown away and nothing reads it again. The per-part `loadActive` does introduce one small regression: references survive a tab's missing-to-ready return (ANALYSIS-100, one line, not yet visible).
- **Column sizing and popover:** they add no measurable cost per frame or per row. A history whose visible lane count changes while scrolling was not measured.
- **Not performed:**
  - the full browser suite;
  - macOS;
  - git/git;
  - the real window, because the desktop is in use.

  As the assignment asked, this recheck raises no new suggestions.
