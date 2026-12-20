# Analysis report: drag-and-drop-merge / Analysis 3 (milestone, interface and final fix round)

## Review target

- Reviewer / role: code-analyzer subagent of the PM session / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, subagent, auto mode / claude-opus-5-5
- Date: 2026-12-20T03:20Z
- Change root / assignment: `openspec/changes/drag-and-drop-merge` / Analysis 3
- Task and requirement references: tasks 2.1–2.4 in [tasks.md](../tasks.md); design decisions 1, 2, 7 and 8 in [design.md](../design.md); [branch-integration](../specs/branch-integration/spec.md), [merge-progress](../specs/merge-progress/spec.md), [changed-files](../specs/changed-files/spec.md), [context-menus](../specs/context-menus/spec.md), [mascot](../specs/mascot/spec.md); the final fix round (ANALYSIS-041, ANALYSIS-042, PM-002, PM-003) in [findings.md](findings.md)
- Scope and relevant neighboring paths: `ui/src/app/layout/branch-drag/*`, `ui/src/app/layout/operation-bar/*`, `ui/src/app/state/with-integration.ts`, the step 10 changes in `layout/overlays/{actions,ref-actions,overlays}.ts`, `overlays.html`, `layout/file-list/*`, `layout/details-panel/{commit-box,details-panel}.*`, `layout/main-view/*`, `layout/sidebar/sidebar.html`, `layout/graph/{graph-row,graph-view}.html`, `shared/mascot/mascot-art.*`, `state/{with-mascot,with-sync,with-overlay,toolbar-state,app.store}.ts`, `core/repository-{service,types}.ts`, `styles.scss`; the browser specs and helpers `ui/e2e/{integration.ts,drag-and-drop*.spec.ts,integrate.spec.ts,merge-progress.spec.ts,mascot-merge.spec.ts}` and the three older specs they changed. Backend of the final round: `WriteRefusedException.cs`, `WriteEndpoints.cs`, `IntegrationRunner.cs` (mark resolved), `OpenInEditorTests.cs`, `OperationFinishTests.cs`, `IntegrationEndpointTests.cs`. Neighbors read: `state/with-ref-writes.ts`, `shared/resize-handle/resize-handle.ts`, `layout/diff-view/diff-view.ts` (pointer capture), `src/main.ts` and `ui/package.json` (change detection), `docs/roadmaps/v1.md` decision 12, `docs/development.md`, `docs/architecture.md` (store feature limit), `EditorOpenPolicy.Check`.
- Baseline commit: `1b9f3a7`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline 1b9f3a7 -Paths src tests ui` gave HEAD `1b9f3a7`, 52 modified and 29 untracked files; `Summary: head=1b9f3a7 baseline=1b9f3a7 files=81 diff=a54a9328571a untracked=29/3bc4bf83f6ad` (matches the assignment)
- Before/after identity: the same command after the analysis printed the same summary line. No unexpected mutation.
- Prior reports / rechecked findings: [Analysis 1](analysis-001.md), [Analysis 2](analysis-002.md); rechecked ANALYSIS-041 and ANALYSIS-042.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Decision 12: components, state, services | Read every new and changed interface file | The drag state stays in `BranchDrag`, as design decision 1 says, and the drop calls one method (`RefActions.drop`). Shared state is in `withIntegration`. HTTP is only in `RepositoryService`. `OperationBar` and `MainView` are containers that read the store. `FileList` stays presentational and only emits `conflictAct` | Matches decision 12 |
| Store feature limit | Counted the arguments of `signalStore` in `app.store.ts:39-548` | 15 at the top level, as before this change. `withIntegration` joins the existing `referencesAndSync` composite as its fourth member, and it takes `setNotice` from `withSync` | Within the limit. The note at `docs/architecture.md:366` still names three members; task 3.2 covers that update |
| Change detection during a drag | `src/main.ts` and `package.json` have no `zone.js`, so Angular 21 runs zoneless. Read `branch-drag.ts` | The document listeners and `requestAnimationFrame` do not start change detection. Only the `ghost` signal changes on a move, and it marks only the OnPush `BranchDrag` view | No concern |
| Cost per frame of a drag | Read `mark()` and `tick()` | Each call runs `querySelectorAll("[data-drop-branch]")`, sets an attribute on each result (a no-op when the value is already set) and calls `elementFromPoint` once. The graph is virtualized, so its labels in the DOM are bounded. The sidebar holds every branch. `mark()` runs on every pointer move and again in every frame | Not measured. Build 2 tried it with CPU throttling. The second call per frame is ANALYSIS-062 |
| Pointer events: capture, cancel, cleanup | Read `branch-drag.ts:32-157` and every other `setPointerCapture` in `ui/src` | Capture goes to `documentElement` at the drag start and is released in `finish()`. Escape, `pointercancel`, `lostpointercapture` and the window's `blur` cancel the drag. The animation frame is cancelled and the marks are removed. One click after the drop is swallowed by a capture listener, which a `setTimeout` removes. The only other capture users are the resize handle and the diff view's horizontal drag. Neither element carries `data-drag-branch`, so their `lostpointercapture` can only cancel a drag that does not exist | Correct, except that the `blur` listener is never removed (ANALYSIS-061) |
| Duplication with step 8 | Compared `with-integration.ts` with `with-ref-writes.ts`, and `ref-actions.ts` with its step 8 part | The questions reuse step 8's `askConfirmation`. Pull and merge or rebase reuse `RefActions.start`, and checkout reuses step 8's endpoint on the backend. The wrapper "clear the notice, try, keep git's words as the notice" is written four more times in `withIntegration`. `errorText` now has five copies | ANALYSIS-063 |
| Integration entry points | Read `Actions.dropEntries`, `branchIntegration`, `addGitActions`, `RefActions.integrate/integrateWithHead/pullRebase`, and the effect at `overlays.ts:63-78` | One title function (`integrationTitle`). The direction rule (rebase swaps source and target) appears in `addGitActions` and in `integrateWithHead`; `branchIntegration` holds it in its two reads. The branch menu reads both directions when it opens, as context-menus "where those can run" requires. The command panel lists every pair and reads when one is chosen | Mentioned only: the direction rule is a two-line copy |
| Mark resolved, from the backend to the dialog | Traced `IntegrationRunner.ResolveAsync/HasMarkers` → `WriteEndpoints.Guarded` → `RepositoryService.markResolved` → `withIntegration.markResolved` → `Actions.markResolved` | See ANALYSIS-041 in the re-verification | Verified |
| PM-002 | Read `commit-box.ts:8-12`, its spec, and `stage-and-commit-commit.spec.ts` | A merge or rebase now points to Continue in the bar. Cherry-pick and revert keep "comes in a later version". The commit box still learns about the operation from `commitStates` (`commit/state`), and the bar learns from `operations`. Both are reloaded after each status refresh, so they agree | Structure fine. Two reads of one fact are mentioned only, because `commit/state` also carries the prepared message |
| Mascot | Read the `with-mascot.ts` diff, `mascot-art.ts/html` and the new unit tests | The conflict pose outranks the problem pose and blocks reactions. The green signal comes from one effect that compares the last count of the same tab, so switching tabs or aborting plays nothing. `face()` reuses the problem face for the conflict pose | No finding |
| Browser specs and helpers | Listed every test title of the four new specs. Read the overlapping bodies, the helpers in `integration.ts`, and `grep waitForTimeout` | The specs use local repositories and a local bare remote, and they stub `open-in-editor` (`stubEditor`). Three fixed waits remain: `mascot-merge.spec.ts:63` (2500 ms) and `:87` (1500 ms), which check that something does not happen, and `drag-and-drop-screenshots.spec.ts:73`, which only runs when the screenshot folder is set. The suite already uses this pattern in 17 other specs | Overlaps are in ANALYSIS-064. The fixed waits are not raised |
| Final round backend | Read the `WriteRefusedException.cs` and `WriteEndpoints.cs` diffs, `IntegrationRunner.cs:275-327`, and the three test files. Checked file times: after Analysis 2 only these six backend files changed | `MayForce` is set on both refusals that may be forced, and `Markers` on the marker refusal only. One `when (e.MayForce)` catch writes `markers` and `mayForce: true` | Correct. The class comment of `ConflictMarkersError` (`repository-service.ts:51`) still names only markers. That is wording, not a defect |
| Builds and tests | Not run | QA 3 runs the builds and the browser suite on this target at the same time | Not performed, by assignment |

## Findings

### ANALYSIS-061: The drag layer never removes its window `blur` listener

- Severity: suggestion
- Related task / requirement: 2.1; design decision 1
- Locations: `ui/src/app/layout/branch-drag/branch-drag.ts:44`
- Observation: every document listener goes through `listen`, which registers a removal with `DestroyRef`. The `window` `blur` listener is added on its own and never removed. In the app this costs nothing, because `<app-branch-drag />` lives as long as the root. Any test bed or later host that creates and destroys the component leaves a listener behind, and that listener calls `cancel()` on a destroyed instance. The assignment asked for this check, and it is the only cleanup that is missing.
- Proposed improvement and benefit: keep the handler in a constant and add `inject(DestroyRef).onDestroy(() => window.removeEventListener("blur", onBlur))`. Another way is to give `listen` a target parameter. This is a change of about two lines, and then every listener follows one rule.
- Behavior-preservation risks: none.
- Evidence type: source observation
- Verification / measurement plan: inspection. The existing drag specs do not change.
- Relationship: none

### ANALYSIS-062: The drop targets are marked twice in each frame

- Severity: suggestion
- Related task / requirement: 2.1; design decision 1 (edge scrolling); performance during a drag
- Locations: `ui/src/app/layout/branch-drag/branch-drag.ts:70` (`move`), `:110` (`tick`)
- Observation: `tick()` runs in every animation frame while a drag lasts. It reads the latest `this.pointer` and calls `mark()`. `move()` stores the same pointer and calls `mark()` again. Chromium aligns pointer moves to frames, so each frame does the marking work twice: two `querySelectorAll` over every drop target, two attribute passes and two `elementFromPoint` calls. With many branches in the sidebar, which is not virtualized, this doubles the part of a frame's work that grows with the number of branches.
- Proposed improvement and benefit: remove the `this.mark()` call from `move()`. `move()` keeps updating `pointer` and `ghost`, `tick()` keeps marking, and `up()` keeps its own `mark()` before it reads the target. That is one line less, one place that marks, and half the DOM work per frame.
- Behavior-preservation risks: the highlight can follow the pointer up to one frame later, about 16 ms. The drop target is not affected, because `up()` marks again.
- Evidence type: performance hypothesis from the source. Nothing was measured.
- Verification / measurement plan: the drag specs, especially "highlights the one under the pointer" and the edge-scroll spec. If wanted, a single Performance panel recording of a drag over a sidebar with 1,000 branches, before and after. No benchmark is to be added.
- Relationship: none

### ANALYSIS-063: "Keep git's words as the tab's notice" is written six times

- Severity: suggestion
- Related task / requirement: 2.2, 2.3; `docs/development.md` (one feature per concern); step 8's `withRefWrites`
- Locations: `ui/src/app/state/with-integration.ts:22`, `:63-76` (`run`), `:88-97` (`readIntegration`), `:114-127` (`markResolved`), `:130-138` (`openInEditor`); `ui/src/app/state/with-ref-writes.ts:11`, `:40-52` (`write`), `:78-87` (`readLostCommits`); `errorText` also at `with-sync.ts:55`, `with-drafts.ts:46` and `with-writes.ts:100`
- Observation: six methods follow the same rule: clear the tab's notice, run the request, and on an error log it and set `{ kind: "message", text: errorText(error) }`. Four of them were added in this change, next to step 8's two. `run` and `write` also set a busy flag, and `markResolved` treats `ConflictMarkersError` differently. `errorText` is the same line in five files. If the rule changes, for example to show a refusal elsewhere or to treat an aborted request differently, six places have to change together.
- Proposed improvement and benefit: one helper in `state/`, next to `keyed.ts`. For example, `noticeOnError(store, id, work)` returns the result or null, and sets the notice on an error. `errorText` would be exported once. With it, `readIntegration` and `openInEditor` become one line each, and `run` keeps only its busy flag and the operation read. Roughly 25 lines go away across the two features. Step 8's two methods can move to it in the same edit or be left as they are.
- Behavior-preservation risks: `markResolved` must keep catching `ConflictMarkersError` before the helper sees it. `readStashFiles` and `checkRefName` set no notice on purpose, so they stay outside the helper.
- Evidence type: source observation
- Verification / measurement plan: `with-integration.spec.ts` and `with-ref-writes` unit tests unchanged and passing.
- Relationship: none. This is a copy of one rule, not a new mechanism.

### ANALYSIS-064: Several tests and helpers check the same behaviour twice

- Severity: suggestion
- Related task / requirement: 1.4, 2.1–2.4; project facts "Tests" ("One test per behavior. Do not test the same policy again through another layer.")
- Locations and observation:
  - `ui/e2e/drag-and-drop.spec.ts:139-143` ("names the branch that is checked out first when the target is not checked out") builds the same `diverged` repository and the same drag as `ui/e2e/integrate.spec.ts:38-46` ("checks the target out first and says so, then merges there"). The latter clicks the exact title "Merge main into feature (feature will be checked out first)". The rebase title without the suffix comes from the same line of `Actions.dropEntries` that the `dm-three` test already covers.
  - `ui/e2e/integrate.spec.ts:115-122` ("a merge that stops on conflicts is not an error: the bar takes over") runs the same `conflicting` merge as `ui/e2e/merge-progress.spec.ts:48-65`. It asserts the same bar text and count, and adds only "no repo notice".
  - `tests/ZeusApps.Git.Tests/OperationFinishTests.cs:58` (`A_conflicted_file_that_cannot_be_read_is_a_refusal_with_the_reason`) asserts the message, `Markers == false` and `MayForce == true`. `IntegrationEndpointTests.cs:99`, which was added in the final round, sets up the same held or unreadable file and asserts the same three facts on the wire. It also covers the endpoint's mapping, which only it covers.
  - `ui/e2e/mascot-merge.spec.ts:45-55` (no lever in calm mode), `:91-97` (conflict pose still with reduced motion) and `:99-106` (conflict pose still in calm mode) test the shared `still()` policy. `with-mascot.spec.ts` covers it for these poses ("plays nothing … in calm mode", "holds the pose still … in an inactive window"), and the browser specs of earlier steps cover the step from `still()` to the `still` class. The spec's mascot scenarios are only Merge, Conflicts and the last resolution, and Abort. The earlier steps' mascot specs repeat calm mode in the same way, so this is the established pattern; the PM decides.
  - Helpers: the same `entryOf` is defined in `merge-progress.spec.ts:11`, `mascot-merge.spec.ts:11` and `drag-and-drop-screenshots.spec.ts:17`. "Merge `feature` into `main` from the drop menu" is written as `startMerge` (`merge-progress.spec.ts:19`), as `mergeInApp` (`mascot-merge.spec.ts:13`) and inline in the screenshot spec. `integration.ts` exists to hold these.
- Proposed improvement and benefit: remove the `drag-and-drop.spec.ts:139` test. Move the "no repo notice" assertion into `merge-progress.spec.ts:48` and remove `integrate.spec.ts:115`. Remove the Core test of the unreadable file and keep the endpoint test. Keep at most one of the three calm or reduced-motion mascot tests. Move `entryOf` and `mergeInApp` into `integration.ts`. That is two to four fewer browser tests, each of which opens a repository and drags, one fewer .NET test, and about 10 lines of helpers less.
- Behavior-preservation risks: none for the product. Removing the Core test leaves the unreadable path covered only through HTTP, which is the contract the interface relies on.
- Evidence type: source observation
- Verification / measurement plan: the remaining specs pass. Map each spec scenario to a remaining test in task 3.1.
- Relationship: in the spirit of ANALYSIS-009 (group 1)

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-041 | `files=81 diff=a54a9328571a untracked=29/3bc4bf83f6ad` | Backend: `IntegrationRunner.cs:290` sets `{ Markers = true, MayForce = true }`, and `:324` sets `{ MayForce = true }` for an unreadable file. `WriteEndpoints.cs:96-99` writes `{ error, markers, mayForce: true }` for any refusal that may be forced. Interface: `repository-service.ts:276-284` throws `ConflictMarkersError(message, markers)` only on `body.mayForce`. `with-integration.ts:120` passes `markers` on. `actions.ts:147-150` takes the title from `markers` and, for an unreadable file, shows the backend's sentence. `grep "could not be read\|startsWith("` over `ui/src` finds no match of the sentence. Tests: `OperationFinishTests.cs:72-73,163-164`, `IntegrationEndpointTests.cs:90-91,125-126`, `repository-service.spec.ts:28-36` and `actions.spec.ts:141` assert the flag, not the words | verified, end to end. The duplicate Core test is in ANALYSIS-064 |
| ANALYSIS-042 | same | `OpenInEditorTests.cs:131` now passes `".GIT/config"` with `EditorPlatform.MacOS`. `/` separates folders on both hosts, so `EditorOpenPolicy.Check` splits it into `.GIT` and `config` and stops at the case-insensitive `.git` rule (`EditorOpenPolicy.cs:83-86`) before the conflicted check. The backslash case is kept for Windows only, behind `OperatingSystem.IsWindows()` (`:133-136`). The `:` assertions name `EditorPlatform.Windows` and refuse before any path rule that depends on the host | verified by reading the source. It was not run on a Mac; the macOS CI job is the check |

## Assessment and limitations

The interface of step 10 follows decision 12 and design decisions 1, 7 and 8:

- The drag is pointer events with capture and cancels on Escape, `pointercancel`, a lost capture and a window blur.
- Drag state is local to `BranchDrag`. Shared state is one store feature that stays within the feature limit, and HTTP is only in the service.
- The drop menu, the branch menus and the command panel share one title function and one run path (`RefActions.integrate`).
- The mascot's new poses fit into the existing priority and the `still()` policy.

The final round closes ANALYSIS-041 with a flag from end to end and ANALYSIS-042 with a path that does not depend on the host. Its backend edits are small and correct.

The four findings are all suggestions, in this order:

1. ANALYSIS-064: fewer duplicate tests.
2. ANALYSIS-062: one marking per frame.
3. ANALYSIS-061: the missing listener removal.
4. ANALYSIS-063: one helper for the notice rule.

None of them blocks the trial.

Mentioned only, and not raised:

- `plural` now has a third copy (`operation-bar.ts:5`).
- `Actions.openHolder` casts to `Worktree` and spells out the `WorktreeHolder` type inline. A `Pick<Worktree, "path" | "tabId">` parameter on `worktree()` would remove both.
- The direction rule for rebase is copied twice.
- The commit box and the bar read "in progress" from two endpoints.
- The old comment on `ConflictMarkersError`.
- The working-copy files of the target have CRLF line endings, against `.editorconfig`. `.gitattributes` (`eol=lf`) normalises them on commit, and unchanged files show the same mix, so this has no effect on the committed result.

Limitations:

- No build, unit test or browser test was run, because QA 3 runs them on this target at the same time.
- No performance was measured. ANALYSIS-062 is a hypothesis.
- Nothing ran on macOS.
- No snapshot of the Analysis 2 tree exists. The final round's backend scope was established from file times and the diff against the baseline.

Unexpected writes: none. The only file written in the change is this report.
