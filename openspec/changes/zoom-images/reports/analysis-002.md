# Analysis report: zoom-images / 2 (recheck of fix round 1)

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-29 (UTC), after run 4 of the ledger
- Change root / assignment: `openspec/changes/zoom-images` / recheck of ANALYSIS-001 and ANALYSIS-010
- Task and requirement references: [tasks](../tasks.md) 1.2 and 2.2, [design](../design.md) decision 1
- Scope and relevant neighboring paths: the corrected styles in `diff-view.scss` and `raster-view.scss`, the measuring code in `raster-view.ts`, the new scale test in `ui/e2e/image-zoom.spec.ts`, the record in `docs/architecture.md`
- Baseline commit: `930f0ca`
- Implementation identity: `Summary: head=ceecb68 baseline=930f0ca files=15 diff=dfad680e9598 untracked=9/f8809f158d2b`
- Before/after identity: the same summary line before and after the recheck; no unexpected difference
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md): ANALYSIS-001, ANALYSIS-010. [qa-001.md](qa-001.md) read for QA-001

Paths without a root are under `ui/src/app/layout/diff-view/`. Line numbers are those of the reviewed working tree.

## Analysis performed

"Probe" means a temporary browser spec outside the repository. It ran the built app of this worktree in headless Edge on Windows, with one worker, through `scripts/quiet.ps1`. One run for each number.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Size of the frame | Probe at three window sizes, fitted and at 100% | Table below | As in the first report |
| No new logic for the frame | Read; the hash of `raster-view.html` is the same as in the first review | One rule with six lines in `diff-view.scss`; `flex` on four elements in `raster-view.scss` | Styles only |
| Stable height | Probe at the scales 1, 1.1, 1.25, 1.5 and 1.75, in two low windows and in one of 1440 by 900 | The frame's height did not change in 60 frames or after 10 moves. No error in the console | The measuring after each draw starts no loop |
| Measuring: is it needed? | Probe: the picture placed by `left` and `top` with no transform and no measuring, compared pixel by pixel with the file, at 1440 by 900 | Wrong pixels at the scales 1.1, 1.25, 1.5 and 1.75: 20%, 13%, 0% and 11%. With the developer's code: 0% at each of them | The simpler way that I tried does not work |
| Measuring: what does it cost? | Probe at the scales 1 and 1.25: time of each read of a frame's place | See "The measuring code" | Measured, not a hypothesis. Only the reads were timed, not the whole frame |
| The record | Read `docs/architecture.md` against the first review's measurement | See the re-verification | Done |

Size of the After frame, in CSS pixels. The frame has the same size fitted and at 100%:

| Window | File | Before the fix | Now |
| --- | --- | ---: | ---: |
| 1440 by 900 | Before and After | 371 by 217 | 371 by 526 |
| 1440 by 900 | one side | 758 by 398 | 758 by 526 |
| 1920 by 1040 | Before and After | 461 by 268 | 611 by 666 |
| 1920 by 1040 | one side | 938 by 440 | 1238 by 666 |
| 900 by 560 | both | 318 by 188 | 318 by 188; the diff view still scrolls |

## Findings

**No findings.** No ID of the range ANALYSIS-021 to ANALYSIS-030 is used.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `diff=dfad680e9598` | Each size of the frame is the one that the first review's probe showed. The fix is styles only | verified |
| ANALYSIS-010 | `diff=dfad680e9598` | The text now says that the design expects no larger picture, and that this was not measured. It gives the frame interval of 5.6 ms, which the first review measured. It also says that the run was made with the old, smaller frame | verified |

## The measuring code (QA-001)

- **Is it the simplest way?** Yes, as far as I found. The place of the frame on the screen has a fraction, and only a measurement gives it. The one simpler way that I tried left wrong pixels.
- **What triggers it?** Each draw of the app, each scroll in the window and each resize, but only while a picture preview is open. The listener and the hook go with the component.
- **What does it cost?** Very little:

  | 60 steps (arrows: 30) | Reads | Time of all reads |
  | --- | ---: | ---: |
  | Move by the arrows, scale 1.25 | 62 | 5.5 ms |
  | Drag, scale 1.25 | 128 | 7.9 ms |
  | Scroll of the diff view, scale 1 | 118 | 1.2 ms |
  | Scroll of the diff view, scale 1.25 | 236 | 6.6 ms |
  | Scroll of the changed files list, scale 1.25 | 236 | 2.2 ms |

  That is about 0.2 ms or less for one step. At a scale of 1.25 a scroll of the diff view also places the zoomed picture again, once for each step. At a scale of 1 it does not.

## Assessment and limitations

- Both findings are verified. Nothing else of the first report is in this round.
- For the PM, no finding: the fitted picture follows the same rule as before, but in a diff view wider than 980 px it opens larger when there are two sides, because the width has no cap now. At 1920 by 1040 it is 591 px wide; before, the frame of 461 px allowed 441 px. The comment in `diff-view.scss` says that a fitted picture "keeps its size", which is true only up to that width. The requirement "Raster image previews" still holds.
- For a later cleanup, no finding: the calls of `measure` in `loaded` (182-183) and of `measureAll` in `measureScreen` (196) look unnecessary now, because both also cause a draw, which measures. This is from reading only.
- Not done, because QA does it: the regression specs, and the behavior of QA-001 after a scroll and in low windows. The comparison of pixels in this report is for 1440 by 900 only.
- Not measured: the cost near the 5 MiB limit with the larger frame. macOS and WebKit were not tried.
- Unexpected writes: none. The probes are not in the repository.
