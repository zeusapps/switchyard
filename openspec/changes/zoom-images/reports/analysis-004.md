# Analysis report: zoom-images / 4 (recheck of ANALYSIS-031)

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-29 18:00 UTC
- Change root / assignment: `openspec/changes/zoom-images` / run 13 of the ledger: recheck of ANALYSIS-031 only
- Task and requirement references: [tasks](../tasks.md) 1.2 and 2.1, [design](../design.md) decision 3, [code-diff-view spec](../specs/code-diff-view/spec.md)
- Scope and relevant neighboring paths: the fix in `raster-view.ts`, `raster-view.html` and `raster-view.scss`; the changed expectations in `raster-view.spec.ts` and `ui/e2e/image-zoom.spec.ts`; the zoom text of `docs/architecture.md`
- Baseline commit: `930f0ca`
- Implementation identity: `Summary: head=8a57463 baseline=930f0ca files=15 diff=888dba0ec9b2 untracked=9/9111cd7fed8d`
- Before/after identity: the same summary line before and after the recheck; no unexpected difference
- Prior reports / rechecked findings: [analysis-003.md](analysis-003.md): ANALYSIS-031

Paths without a root are under `ui/src/app/layout/diff-view/`. Line numbers are those of the reviewed working tree.

## Analysis performed

"Probe" means a temporary browser spec outside the repository. It ran the built app of this worktree, headless, with one worker, through `scripts/quiet.ps1`, on Windows only. It used a disposable data folder and repositories that it created. Where a row says "changed", the probe changed the served script on the way to the page. One run for each number.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Painted pixels, Edge | Probe: the four small pictures of analysis-003 and two mixed files, four windows, scales 1 to 2 | Table below | Exact |
| Painted pixels, WebKit for Windows | The same probe | Table below | Exact but at 1.25; the known limit is wider than described |
| A fitted picture below 100% | Probe: six files, six windows, scales 1, 1.25 and 1.5, compared with the old drawing (script changed) | 68 sides below 100%: the same place and size, smooth, no transform | As before |
| Height of the frame | The same comparison, and 240 checks after zoom in, 100%, Fit and a resize there and back | No frame changed its size, and none moved in 40 frames | Holds |
| Before the load | Read; probe that records each frame drawn | Until the load the styles place the picture, in the middle and inside its frame. A picture close to the frame's width is a little larger for one frame, as the styles always did | No finding |
| The new test cases | The painted-pixel test with the old drawing, and with only the sharp pixels removed (script changed) | Each fails at 1.25 and at 1.5, at "small.png as it opens" | They can fail |
| The changed expectations | Read; the spec with a broken reset (script changed) | ANALYSIS-041 | One is right, one is too weak |

## Findings

No critical finding. One warning, on a test only.

### ANALYSIS-041: The browser test no longer sees when the next file keeps the zoom of 100%

- Severity: warning
- Breaks agreed acceptance or safety: no. The app is right. The test is the browser proof of the scenario "Next file", which task 2.1 asks for
- Related task / requirement: 2.1; "The zoom starts fresh"
- Locations: `ui/e2e/image-zoom.spec.ts` 21-25, used at 452, 459, 463 and 233
- Observation: `fitted` now asks for no transform only when the level is not 100%. In the test of the other keys, each file is left at 100% and the next one must open fitted. If the zoom stays, the level says 100%, so `fitted` skips its check and passes. The same holds for the double click back to the fit at 233.
- Evidence: the probe changed the script so that the next file keeps the zoom. The present test passes. The same test with the old `fitted` fails, with a transform where it expects none.
- Proposed improvement and benefit: Give `fitted` its old form again, without the condition. Only the test of the icon opens a picture that fits at 100%, so only that test needs another way to open it. A few lines.
- Behavior-preservation risks: None for the product.
- Evidence type: measured result
- Verification / measurement plan: `image-zoom.spec.ts` in Edge
- Relationship: caused by the fix of ANALYSIS-031. The unit test "starts fitted again for another file" still covers the reset inside the component

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-031 | `diff=888dba0ec9b2` | Painted pixels below; each side decides on its own; sharp and by the transform at 100%, smooth and by the styles below it | **verified** (Edge on Windows) |

States compared, as "all / with differing pixels / most pixels in one state". The states are: as the preview opens, after the 100% button, after Fit, after the double click, and after a resize, each at the top and at the end of the scroll. Only sides at their actual size count.

| Scale | Edge, four small pictures | Edge, two sides of which one fits | WebKit, four small pictures | WebKit, two sides of which one fits |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 224 / 0 / 0 | 89 / 0 / 0 | 224 / 0 / 0 | 89 / 0 / 0 |
| 1.25 | 277 / 0 / 0 | 99 / 0 / 0 | 277 / 72 / 4436 | 99 / 52 / 3608 |
| 1.5 | 284 / 0 / 0 | 98 / 0 / 0 | 284 / 0 / 0 | 99 / 4 / 1 |
| 1.75 | 288 / 0 / 0 | 95 / 3 / 2 | 290 / 0 / 0 | 95 / 0 / 0 |
| 2 | 288 / 0 / 0 | 95 / 19 / 4 | 288 / 0 / 0 | 95 / 13 / 4 |

In Edge, and in WebKit at 1.5 and 2, every differing pixel is on the large side after 100% or a double click, at most 4 of several hundred thousand. QA-001 has the same rest, and QA found its cause in qa-003: the rounded corners of the frame. At analysis-003 most states of the small pictures had 10 to 30%.

**The WebKit limit is wider than described.** At 1.25 it also concerns pictures whose size comes to whole pixels: 300 by 200 after a resize (1,538 of 57,525 pixels), and 420 by 360 after a resize and at 901 by 560. So the place counts too, not only the size. At 1, 1.5, 1.75 and 2 WebKit shows no such fault. The reason for accepting the limit still holds. The sentence on WebKit in `docs/architecture.md`, the comment in `image-zoom.spec.ts` 160-161 and the known limit should say "at 1.25 it is not always exact".

## The fix

- **Simple?** Yes in its idea: one more condition for each side, and the state stays fitted, so the steps, the percentage and the reset did not change.
- **The frame's height:** it holds. While fitted, the frame gets the least height that the layout would give, so it still follows the window. While zoomed it keeps its height, as before.
- **Duplication, no new finding:** the fix adds to two deferred ones.
  - ANALYSIS-004: the place in the middle now stands twice (lines 107 and 110). The condition in line 110 is not needed: `placed(frame, size, zoom.center)` gives the same, because the center of a fitted zoom is the middle.
  - ANALYSIS-002: `LOWEST` is one more copy of a number of the styles (160 px).
- **The expectation in `raster-view.spec.ts`** is justified and stronger: it now checks the place in the middle and the sharp pixels.
- **The expectation in `image-zoom.spec.ts`** is justified for the icon only: ANALYSIS-041.

## Assessment and limitations

- ANALYSIS-031 is verified. ANALYSIS-041 is a small change of a test; the PM decides if it goes in before QA's regression.
- Not verified: a real Mac, a real screen, the cause of the WebKit fault at 1.25, a picture whose fit is a little below 100% but reads as 100% (read only: it is drawn at 100% and still fits its frame).
- Not done, because QA runs them: the full suites, the unit tests, the format check.
- Unexpected writes: none. The probes are not in the repository. `README.md`, `design.md` and `tasks.md` carry the PM's edits, which are not part of the target.
