# Analysis report: zoom-images / 3 (the code of fix rounds 2 and 3)

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-29 16:51 UTC
- Change root / assignment: `openspec/changes/zoom-images` / run 11 of the ledger: only the code that changed after [analysis-002.md](analysis-002.md)
- Task and requirement references: [tasks](../tasks.md) 1.1 to 1.3 and 2.1, [design](../design.md) decisions 3, 4 and 6, [code-diff-view spec](../specs/code-diff-view/spec.md)
- Scope and relevant neighboring paths: `raster-view.ts`, `raster-view.html`, `raster-view.spec.ts`, `zoom.ts`, `zoom.spec.ts`, `diff-view.scss`, `ui/e2e/image-zoom.spec.ts`, `ui/e2e/pictures.ts`, the zoom text of `docs/architecture.md`. Neighbors read: `overlays/actions.ts`, `overlays/keymap.ts`, `ui/src/styles/_controls.scss`, `ui/src/styles.scss`
- Baseline commit: `930f0ca`
- Implementation identity: `Summary: head=c4bfdbb baseline=930f0ca files=15 diff=a2158e62052a untracked=9/79f8c68835d6`
- Before/after identity: the same summary line before and after the analysis. During the analysis, `README.md`, `design.md` and `tasks.md` changed outside the reviewed paths. This role did not change them
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md), [analysis-002.md](analysis-002.md), [qa-002.md](qa-002.md), [qa-003.md](qa-003.md), [qa-004.md](qa-004.md) read. No finding was assigned for a recheck

Paths without a root are under `ui/src/app/layout/diff-view/`. Line numbers are those of the reviewed working tree.

## Analysis performed

"Probe" means a temporary browser spec outside the repository. It ran the built app of this worktree, headless, with one worker, through `scripts/quiet.ps1`, on Windows only. It used a disposable data folder and repositories that it created. Where a row says "changed", the probe changed the served script or the styles on the way to the page. One run for each number. The comparison of painted pixels is the one of `ui/e2e/pictures.ts`.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| The actual size of a picture that fits its frame | Probe in Edge: four pictures smaller than their frame, four window sizes, scales 1.25 to 2 | ANALYSIS-031 | A gap in the fix of QA-001 |
| Leftovers of removed approaches | Read; search for the measuring code and the offset | No listener for scroll, no hook after a draw, no offset, no constant without a user from these rounds. `measure` still serves the `ResizeObserver` and the load | No finding |
| Is the rounding of the place still needed? (`raster-view.ts` 103-105) | Probe: the rounding removed, two pictures, 52 states for each scale | Edge: no differing pixel with or without it at 1, 1.25 and 1.5; at 1.75 and 2 only a few pixels in both. WebKit for Windows: 0 of 52 states with it at 1.5, 2 of 52 without it; no difference at 1 and 2 | Keep it. It is not dead code. The cause of the two states was not examined |
| `move()` | Read; probe of the wheel at both edges, four window widths at 1, 1.25 and 1.5 | Because the rounding stays, the second call of `placed` is needed. It is two short calculations for each event | No finding |
| The pointer zoom | Read | ANALYSIS-032 | Suggestion |
| The ring as a border | Read; probe with the ring drawn by a pseudo-element of the parent, as the app's lists do | The border is always there: 2 px of border and 18 px of padding replace 20 px of padding, so the focus moves nothing. Width, color and place are those of the outline of the other notices. The other way was not better: at 1.75 one state had 550 differing pixels, with the border at most 3 | No finding. Forced colors are QA's check |
| Per-event paths | Read | The reads of a frame's place on each draw and scroll, which analysis-002 timed, are gone. A drag, an arrow and a plain wheel now read no layout. A step of zoom at the pointer reads one rectangle. A resize reads each frame once | No finding. Not timed again |
| One key handler and command map | Read | No new key comparison. The arrows are the control's own, as before | Holds |
| Tests | Read against qa-002 to qa-004 | The painted-pixel test and the pointer test are sound, and no assertion is weaker. One case cannot fail (ANALYSIS-033). The painted-pixel test uses only a picture larger than its frame, so it does not see ANALYSIS-031 | Done |

## Findings

No critical finding. One warning, two suggestions.

### ANALYSIS-031: A picture that fits its frame says 100% and is still blurred on a scaled screen

- Severity: warning
- Breaks agreed acceptance or safety: it breaks design decision 3 as it is written now (sharp at exactly 100%), and it is the fault of QA-001 for smaller pictures. No scenario of the spec names it: "Actual size of a large screenshot" is about a picture wider than its frame, and "A small picture" speaks of the size only. No safety effect. The PM decides if it blocks
- Related task / requirement: 1.2; design decision 3; "Zoom into image previews"; QA-001
- Locations: `raster-view.ts` 118 (`sharp`), 306-309 (`toActual`), 98-101; `raster-view.html` 17 and 23-27; the sentence on 100% in the zoom text of `docs/architecture.md`
- Observation: A picture that fits at its actual size keeps `scale: null`. Then `sharp` is false, and the styles place the picture, not the transform. So the level says 100%, but the picture is smooth and can start between two screen pixels. The 100% button and the double click do not help, because `toActual` goes back to the fit when all pictures fit at 100%. At a scale of 1.25 and 1440 by 900 this concerns each picture up to about 920 by 470 pixels with one side, and about 440 by 470 with two sides. A cropped screenshot often has this size.

  Share of differing pixels in the states where the level says 100%, in Edge:

  | Scale | 300 by 200 | 317 by 203 | 32 by 32 | 420 by 360 |
  | ---: | ---: | ---: | ---: | ---: |
  | 1.25 | 0 to 26% | 13 to 20% | 18 to 24% | 0 to 30% |
  | 1.5 | 10 to 29% | 17 to 29% | 20 to 24% | 0 to 22% |
  | 1.75 | 17 to 29% | 12 to 31% | 16 to 26% | 10 to 25% |
  | 2 | 0% | 20 to 23% | 0% | 0% |

- Proposed improvement and benefit: Draw a side whose fit is 1 in the same way as a zoomed one: by the transform, with sharp pixels. The state can stay `null`, so the fit, the percentage and the steps do not change. The decision must be for each side, because with two sides one can fit at 100% and the other not. The deferred ANALYSIS-004 (one value for each side in the template) is the natural place for it.
- What does not work: sharp pixels alone. With only `image-rendering: pixelated` on these pictures, up to 11% of the pixels still differ, because the browser rounds the size of the box.
- What works: with `toActual` changed to always use the scale 1, the 100% button showed these four pictures through the transform. No pixel differed in 57 or 58 states at each of 1.25, 1.5, 1.75 and 2. That change of one line is the smallest fix, but the preview would still open blurred with the text 100%. The full proposal was not built.
- Behavior-preservation risks: The frame must keep its height when the picture leaves the layout, as it does for a zoomed one. Before the picture is loaded, the styles must still place it. `raster-view.spec.ts` 116 and 107 expect no transform for a fitted picture, and `fitted` in `image-zoom.spec.ts` does too; the first one changes with this fix.
- Evidence type: measured result
- Verification / measurement plan: add a small picture, fitted, to the existing painted-pixel test at 1.25 and 1.5. Then `image-zoom.spec.ts` and `raster-image-preview.spec.ts` in Edge and WebKit
- Relationship: the same requirement as QA-001; not found by its rechecks, which used pictures larger than the frame

### ANALYSIS-032: The pointer zoom computes the share twice, through a picture that is not drawn

- Severity: suggestion
- Breaks agreed acceptance or safety: no
- Related task / requirement: 1.3; QA-022
- Locations: `raster-view.ts` 296-304 and 312-316; `zoom.ts` 84-90
- Observation: Keeping the first share is needed, and the state for it is small. The way to pass it on is indirect. `zoomByWheel` computes the share under the pointer, with its own copy of the clamp and of the formula of `zoomAt`. It then builds a false `drawn` whose corner is moved so that `zoomAt` computes the same share again. The local name `within` also means something else than `within` in `zoom.ts`.
- Proposed improvement and benefit: Split `zoomAt` in two pure functions: the share of the picture under a point, and the place for a share at a point. `zoomByWheel` takes the held share or the first function, and both callers use the second. The formula then stands once, and no false picture is needed. A few lines less.
- Behavior-preservation risks: Low. The numbers are the same up to the rounding of the machine. The deferred ANALYSIS-003 proposed that `wheel` calls `step`; that part no longer fits as written, because the wheel now holds a share.
- Evidence type: source observation
- Verification / measurement plan: `zoom.spec.ts` and the pointer test of `image-zoom.spec.ts`

### ANALYSIS-033: One case of the wheel test at the edge cannot fail

- Severity: suggestion
- Breaks agreed acceptance or safety: no
- Related task / requirement: 2.1; QA-031; the profile's "One test per behavior"
- Locations: `ui/e2e/image-zoom.spec.ts` 268-302
- Observation: QA showed in qa-004 that the case at 1.25 also passes with the old comparison: without the offset, the rounding there moves a place by at most 0.4 px, and the old limit was 0.5. Only the case at scale 1 guards the fix. The comment above the loop gives the same reason for both.
- Proposed improvement and benefit: Remove the case at 1.25, and with it the loop over the scales. One browser test less, about 9 seconds in the probe's similar run.
- Behavior-preservation risks: None. The case at scale 1 stays.
- Evidence type: QA's measured result, and source observation
- Verification / measurement plan: the remaining test

## Re-verification

Not applicable: no finding was assigned for a recheck.

## Assessment and limitations

- The fix rounds fit the architecture and removed more than they left. The measuring code and the offset are gone with no rest. The per-event paths do less than at analysis-002.
- ANALYSIS-031 is the one finding that the user sees. It needs a decision before gate B. If the PM defers it, the sentence on 100% in `docs/architecture.md` and design decision 3 must say that a fitted picture is not covered.
- ANALYSIS-032 and 033 can wait.
- Not made worse by the fix rounds: ANALYSIS-002 and ANALYSIS-004 to 009. For ANALYSIS-003 see ANALYSIS-032.
- Not verified: a real Mac, a real screen, the cost of the per-event paths in numbers, the cost near 5 MiB. ANALYSIS-031 was measured in Edge only, not in WebKit.
- Not done, because QA ran them on this target: the full suites, the unit tests, the format check.
- Unexpected writes: none by this role. The probes are not in the repository.
