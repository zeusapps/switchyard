# Analysis report: review-screenshots / 001

One warning and four suggestions. No finding is about data loss, the local server or another program that uses the repository.

## Review target

- Reviewer / role: Crew code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 (the version of the command on this computer) / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-31 16:15 UTC
- Change root / assignment: `openspec/changes/review-screenshots` / analysis-001
- Task and requirement references: tasks 1.1-3.2 in [tasks.md](../tasks.md), [design.md](../design.md), the [diff view spec](../specs/code-diff-view/spec.md), the [OpenSpec spec](../specs/openspec-changes/spec.md)
- Scope and relevant neighboring paths: `src`, `tests`, `ui/src`, `ui/e2e`, `docs/architecture.md`, `README.md`. Neighbors read: `state/with-openspec.ts`, `state/with-diff.ts`, `state/app.store.ts`, `openspec-list.ts`, `main-view.html`
- Baseline commit: `d58aa85`
- Implementation identity: `head=93b433a baseline=d58aa85 files=23 diff=3281915d2ff0 untracked=2/df59d7f70c35`
- Before/after identity: the summary line is the same before and after the analysis. No unexpected change.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| The room of the fit, frames with old values | Own trial on Windows in headless Edge: a copy of the built app and of the test helpers outside the repository, run through `scripts/quiet.ps1`. A probe read the layout of each frame after its layout and before its paint | See ANALYSIS-001 and ANALYSIS-002 | The measure, the observer and the layout do not chase each other: every case came to rest after at most two frames. Wrong frames are drawn on the way |
| The room at rest | Same trial, eight window widths from 960 to 1440 pixels, one and two sides | One side, and two sides next to each other: nothing to scroll, also where the bar of the picture takes two lines | Correct. Two frames one under the other scroll, as the PM accepted |
| `PictureZoom`, one state | Read `picture-zoom.ts`, the two calls in `diff-view.ts`, `openDiff`, and the loop in `main-view.html` | Each tab has its own `DiffView`. The key holds tab, comparison and file. `openDiff` empties the old diff at once, so a late answer cannot show under a new key. An event of an old picture writes the old key, and the next `open` takes over from it | No finding. `of` and `open` are both needed: `of` is right before the effect runs, and `open` covers a file without a picture |
| Computed values of the pictures | Read `raster-view.ts` | A drag or a wheel turn computes `zoom` and `pictures` again and draws only `RasterView`. `sides` with its `data:` texts is not built again, and `shown` stays equal, so the diff view and the commands do not draw | No finding |
| Rows of the OpenSpec list, computed twice | Read `previousAndNext`, `openspec-list.ts`, `with-openspec.ts`. Timed a copy of `openSpecRows` with both calls of `openSpecFileBeside` in Node on Windows | Yes, the rows are built a second time: once for each change of the open diff, the reads or the folds. Measured: 74 rows 0.01 ms, 534 rows 0.05 ms, 1,504 rows 0.34 ms; the first call took less than 1 ms | No finding. Sharing the rows would cost more code than it saves time |
| The ticket rule | Read `OpenSpecRules.cs` and its tests | The order of the rules is right. See ANALYSIS-003 | The .NET tests were not run |
| Leftovers and parts for tests only | Search for uses | Nothing new is used by a test only. See ANALYSIS-004 and ANALYSIS-005 | None |
| Windows and macOS | Read all changed code | No path, process or system call is new | Not run on macOS or in WebKit |
| Documents | Compared `README.md` and `docs/architecture.md` with the code | They agree with the code | ANALYSIS-002 would change one passage |

## Findings

### ANALYSIS-001: A picture is drawn for a frame without its limit when it opens

- Severity: warning
- Related task / requirement: 1.1, 1.2 / "The fit uses the room of the view", "The zoom stays between pictures"
- Locations: `ui/src/app/layout/diff-view/raster-view.ts:143-154` (the effect), `:194-200` (`loaded`), `:227-230` (`highest`); `ui/src/app/layout/diff-view/raster-view.scss:118-121`
- Observation: `openDiff` empties the diff, so each step to another file makes a new `RasterView`, and its `room` is null at first. The change removed the limit of the height from the styles, and `highest` gives none while `room` is null. A picture that has its size before the room is measured is therefore laid out by its width alone.
  - Trial with a picture of 1600 x 3000 in a view 796 pixels wide: 11 of 12 opens had a frame with a picture 1,384 pixels high in a view with room for 505. The view had 878 pixels to scroll, and there were no controls.
  - `loaded` also measures the frame in that state (1,404 pixels instead of 526). With the fit to the width kept, all 4 opens then had one more frame with the picture 10 pixels too low.
  - The base had the limit in the styles, so it could not draw this. It happens in the main use of this change, one key for each picture.
- Proposed improvement and benefit: call `this.measureRoom()` in the effect when the canvases come, before the first layout with a picture. This is one line. The same trial with this line had neither wrong frame in 12 opens. ANALYSIS-002 also removes the cause; only one of the two is needed.
- Behavior-preservation risks: low. The observer still measures afterwards.
- Evidence type: measured result, on Windows in headless Edge. That browser drew several hundred frames in a second. On a real screen the wrong frame shows in some of the opens only, and how often was not measured.
- Verification / measurement plan: run the unit tests and `image-zoom.spec.ts`. Then step through a folder of tall pictures in the trial package.
- Relationship: none

With a kept scale or the fit to the width, one frame with the fitted picture is left before the picture takes its zoom. The place is right, so no change is proposed for it.

### ANALYSIS-002: The styles can give the frame its height, so the room needs no measure

- Severity: suggestion
- Related task / requirement: 1.1, design decision 2 / "The fit uses the room of the view"
- Locations: `ui/src/app/layout/diff-view/raster-view.ts:93`, `:95`, `:226-230`, `:242-249`, `:323-338`; `ui/src/app/layout/diff-view/raster-view.html:19`, `:26`; `ui/src/app/layout/diff-view/raster-view.scss:98-104`
- Observation: the frame already takes the free height of the view. Only a picture in the layout can make it higher, and most of the new code guards against that: the measure from the view with borders, padding and scroll place, the search for the parent `.special`, the limit of the picture and the least height of the frame. The measure also comes one frame late. In the trial, each step that made the window lower gave one frame with 19 pixels to scroll. A scroll bar that takes room would show in that frame; this is a hypothesis, because the headless browser shows none.
- Proposed improvement and benefit: let the picture have no effect on the height of its frame: `contain: size` and one row and column of `minmax(0, 1fr)` on `.raster-canvas`, and `max-height: 100%` on a picture that is not zoomed. The room is then the measured height of the frame. `measureRoom`, `view`, `host`, `highest`, `leastHeight`, two bindings and the observer of the view go, about 30 lines. In the trial the sizes at rest were the same within one pixel, no open had a wrong frame, and a lower window had nothing to scroll in any frame.
- Behavior-preservation risks: two frames one under the other shared the height (220 pixels each instead of 489). The accepted behavior is the full height for each, so the narrow layout needs its own height rule in the styles. Design decision 2 says that the room is measured on the view; its goal holds, but its words and one passage of `docs/architecture.md` change.
- Evidence type: measured result for one side and for two sides next to each other; the narrow layout is not solved in the trial. The trial changed the built script and added the styles in the page.
- Verification / measurement plan: `image-zoom.spec.ts` in Edge and WebKit, with one check of the narrow layout.
- Relationship: replaces the fix of ANALYSIS-001 when it is taken

### ANALYSIS-003: The ticket rule has a second copy of "a whole part"

- Severity: suggestion
- Related task / requirement: 2.2 / "The current change by its ticket"
- Locations: `src/ZeusApps.Git.Core/Repositories/OpenSpecRules.cs:125-152`
- Observation: `HoldsPart` already says whether a text holds a name as a whole part, without case. `OfTicket` does the same a second way: it reads the tickets of every change name by the expression and compares them through a set.
- Proposed improvement and benefit: keep the expression for the folder and the branch only, and ask `HoldsPart` for the names: `names.Where(name => Ticket().Matches(text).Any(ticket => HoldsPart(name, ticket.Value))).ToList()`. `Tickets`, the set and the check for an empty set go, about 4 lines, and one rule decides for both kinds of names.
- Behavior-preservation risks: low. A ticket is two whole parts, so both ways find the same names. The parameter `branch` of `HoldsPart` would need a general name.
- Evidence type: source observation
- Verification / measurement plan: the existing cases of `OpenSpecRulesTests` cover it.
- Relationship: none

### ANALYSIS-004: Two leftovers of the old limit and the old frame height

- Severity: suggestion
- Related task / requirement: 1.1
- Locations: `ui/src/app/layout/diff-view/raster-view.scss:132`; `ui/src/app/layout/diff-view/raster-view.ts:342`
- Observation: `max-height: none` for a zoomed picture undid the limit that this change removed from the styles. The binding gives no height to a zoomed picture, so the line does nothing now. The comment in `measure` says that a zoomed picture keeps the measured height of its frame; the frame now gets its height from the fit (`leastHeight`).
- Proposed improvement and benefit: remove the line and correct the comment. Two lines.
- Behavior-preservation risks: none for the present code. With ANALYSIS-002 the line in the styles may be needed again, so decide on that one first.
- Evidence type: source observation
- Verification / measurement plan: `image-zoom.spec.ts` after the next change of these files.
- Relationship: none

### ANALYSIS-005: The new key test checks the clashes a second time

- Severity: suggestion
- Related task / requirement: 1.3
- Locations: `ui/src/app/layout/overlays/keymap.spec.ts:33-39`
- Observation: the test for the key `2` also runs `keyMapProblems` on both layouts and both systems. The tests at lines 13-15 (default layout) and 26-30 (left-hand layout) already do that for all keys, so they fail for a clash of `2` too.
- Proposed improvement and benefit: remove the `keyMapProblems` line from the new test and "without a clash" from its name. One test then has one behavior, as the profile asks.
- Behavior-preservation risks: none
- Evidence type: source observation
- Verification / measurement plan: `npm test`
- Relationship: none

## Re-verification

Not applicable: no finding to recheck.

## Assessment and limitations

- The structure fits the change: the pure functions stay in `zoom.ts`, the state that outlives a picture is one small class, and the OpenSpec neighbors use the rows that the list uses.
- Recommended: fix ANALYSIS-001, either by its one line or by ANALYSIS-002. The others can wait for the next change of these files.
- Decision for the PM: ANALYSIS-002 changes the words of design decision 2.
- Not performed: the full suites, the .NET tests, the interface unit tests, WebKit, macOS, the real window. One test in the four trial runs stopped at its time limit, probably because the trial used the same repository name twice; it was corrected and run again.
- QA ran its checks on the same computer during the trial, so the times and the number of frames are rough.
- The trial copy is deleted, and no process of it is left. The only write in the worktree is this report.
