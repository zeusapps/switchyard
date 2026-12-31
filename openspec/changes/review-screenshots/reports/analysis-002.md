# Analysis report: review-screenshots / 002

ANALYSIS-001 is verified by reading: the fix removes its cause. There are no new findings.

## Review target

- Reviewer / role: Crew code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 (the version of the command on this computer) / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-31 17:39 UTC
- Change root / assignment: `openspec/changes/review-screenshots` / analysis-002
- Task and requirement references: task 1.1 in [tasks.md](../tasks.md), design decision 2 in [design.md](../design.md), "The fit uses the room of the view" in the [diff view spec](../specs/code-diff-view/spec.md)
- Scope and relevant neighboring paths: the call of `measureRoom()` in the effect of `ui/src/app/layout/diff-view/raster-view.ts`, and the new test in `ui/e2e/image-zoom.spec.ts`. Neighbors read: `raster-view.html`, `raster-view.scss`, `diff-view.html`, `diff-view.scss`, `raster-view.spec.ts`, `state/with-diff.ts`, `main-view.html`, `ui/e2e/pictures.ts`, and the installed Angular 21.2.25
- Baseline commit: `d58aa85`
- Implementation identity: `head=93b433a baseline=d58aa85 files=23 diff=21e312c71a8b untracked=2/df59d7f70c35`
- Before/after identity: the summary line is the same before and after the recheck, and it is the assigned one. No unexpected change.
- Prior reports / rechecked findings: [analysis-001](analysis-001.md) / ANALYSIS-001

## Analysis performed

This recheck is by reading only. Each result below is a source observation, unless the row says something else.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| When the effect runs | Read `raster-view.ts:143-156` and the change detection of the installed Angular (`runEffectsInView`, `detectChangesInViewWhileDirty`, `synchronizeOnce`) | The first run comes before the template has made a frame, so it finds none and does nothing. The template then makes the frames, the query changes, and the effect runs again in the same synchronous pass. The new room makes the template run once more, also before the pass ends | The limit is on the picture before the browser can paint it. The `load` event is a later task |
| A picture whose size is known at once | Read `measureRoom` | The measure forces a layout in which the picture can still be without a limit. The room comes from the height of the view and the top of the first frame. The picture changes neither: it is below that top, and the view only scrolls | The room is right in that case too, and nothing of that layout is painted |
| Signals that the effect reads | Read `measureRoom` and `view` | `measureRoom` reads `canvases`, which the effect reads already. It writes `room` and does not read it. `view` reads no signal | No new dependency. A measure does not run the effect again, so the observer is not made again. An equal room changes nothing |
| No `ResizeObserver` | Read the order in the effect, and the setup of `raster-view.spec.ts` | The call is before the check for the observer | The room is now measured there too. Before the fix only `loaded` did it |
| First frames later than the component | Read the effect, `measureRoom` and the `@for` | Without a frame `measureRoom` returns. When the first frame comes, the query changes and the effect measures | Correct. The normal open takes this path too |
| The same frames with new data | Read the `@for` (it tracks the side) and `openDiff` | The frames stay, so the effect does not run, and the room of the last measure stays. Another file empties the diff and makes a new component | Correct |
| A view that is not shown | Read `main-view.html` | Only the active tab has a `DiffView`, and it is not hidden by a class | The room is not measured on a hidden view |
| The second defect of ANALYSIS-001, a frame measured too high in `loaded` | Read `loaded` and `highest` | `loaded` measures the frame when the limit is already on the picture | The cause is gone too |
| Layout work for each open | Read the calls that force a layout | One more forced layout when the frames come, for one side and for two. The browser needs a layout for this frame anyway; the new limit then changes only the pictures and what depends on them | Hypothesis: too small to notice. Not measured. A drag, a wheel turn and a zoom do not run the effect |
| The new test: does it catch the defect | Read `image-zoom.spec.ts:603-640` | The probe runs in each frame after the layout and before the paint. The observer of the app writes only signals, and Angular draws them later, so the probe reads what is painted. Without the limit both pictures are far above the view: about 1,384 and 930 pixels in a view of 663 | Yes. The wrong frame is a race and does not come in each open, but the test has 12 opens. In the trial of analysis-001, 11 of 12 opens had it |
| The new test: can it fail by chance | Same | With the fix each picture has a limit of at least 20 pixels below the room, and the room is smaller than the view, so no timing gives a frame that is too high. The count of frames is safe: a click waits for two frames in which its target does not move, and a loaded picture is in view then. One frame for each click already gives 18 readings, and the test asks for more than 12 | Not likely to be flaky. The browser suite was not run here |

Evidence of the developer, not of this recheck: the new test failed without the line, with a picture of 1,383.75 pixels in a view of 663. It passed 5 of 5 runs with the line.

## Findings

**No findings.** No ID from ANALYSIS-031 to ANALYSIS-060 is used.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `head=93b433a baseline=d58aa85 files=23 diff=21e312c71a8b untracked=2/df59d7f70c35` | Source observation: the room is known and the limit is on the picture before the first paint with a picture. The trial of analysis-001 measured the same line in 12 opens, with neither wrong frame | verified |

## Assessment and limitations

- The fix is one call and its comment. The line numbers of the rest of the file moved by these two lines only. The earlier target is not committed, so the two targets could not be compared directly.
- Known limit, not caused by the fix: the room is first measured without the zoom controls. In a view so narrow that the controls take a second line, one frame can have a picture that is too high by that line. The observer corrects it. A view of the usual width does not have this, so no change is proposed.
- The test compares with the height of the whole view, not with the smaller room of the frame. It catches a missing limit. It does not catch an error of some pixels.
- Not checked: no build, test or browser ran in this recheck. WebKit and macOS were not tried, and it is not known whether WebKit shows the old defect. The real window was not looked at. The time of the extra layout was not measured.
- ANALYSIS-002 to ANALYSIS-005 are deferred and were not reviewed again.
- The only write in the worktree is this report.
