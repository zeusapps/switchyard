# Analysis report: zoom-images / 1

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-29 11:30 UTC
- Change root / assignment: `openspec/changes/zoom-images` / final code analysis of the finished change
- Task and requirement references: [tasks](../tasks.md) 1.1 to 1.4 and 2.1 to 2.4, [design](../design.md) decisions 1 to 7, [code-diff-view spec](../specs/code-diff-view/spec.md)
- Scope and relevant neighboring paths: the diff of the target. Neighbors read: `keyboard/keys.ts`, `keyboard/key-hint.ts`, `overlays/context-menus.ts`, `ui/e2e/raster-image-preview.spec.ts`, "The keyboard" and the measurements in `docs/architecture.md`, the shared decisions of `docs/roadmaps/v1.md`
- Baseline commit: `930f0ca`
- Implementation identity: `Summary: head=930f0ca baseline=930f0ca files=15 diff=9c74c4577091 untracked=9/f19f55a333ec`
- Before/after identity: the same summary line before and after the analysis; no unexpected difference
- Prior reports / rechecked findings: none

Paths without a root are under `ui/src/app/layout/`. Line numbers are those of the reviewed working tree.

## Analysis performed

"Probe" means a temporary script or browser spec outside the repository. The browser probes ran the built app of this worktree, headless, with one worker, through `scripts/quiet.ps1`, on Windows. They changed styles and events only in the open page.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Keys as data | Read | The four actions are entries of `COMMANDS` and `DEFAULT_KEYS` and run through `Actions.command`. No new code compares a key, except the arrows | Holds. No finding |
| The arrows and "Go back" | Read `keys.ts` 85-89 and `raster-view.ts` 156-165 | The handler takes a single key last and skips an event that a control has used up. The picture uses up the arrow with `preventDefault` | The ordinary rule, not a special case. `keys.ts` has no new line. The listener is on the whole diff view, which the text of `docs/architecture.md` says |
| State | Read against shared decision 12 | Zoom, sizes and drag are signals of `RasterView`. No other component needs them | In the right place. A store of its own, which design decision 6 mentions, would add nothing |
| `raster-view` | Read | It injects nothing. The store reaches it only inside `app-key-hint`, as in each view with badges. `DiffView` calls its methods through `viewChild`, because a command must reach the picture | Holds. Small points in ANALYSIS-006 and 008 |
| `pointer-events: none` | Probe in Edge: six turns of Ctrl+wheel at one point | With it: 25, 33, 50, 67, 100, 150%. Without it: 25, 33, 33, 33, 33, 33% | The developer's reason is confirmed. See "Answers" |
| Size of the frame | Read; probe in Edge at three window sizes | See ANALYSIS-001 | Done |
| Dead code | Probe in Node over 24,000 cases of scale, fit and direction, and 20,000 pictures and frames | No difference with the parts removed | ANALYSIS-003, 004 |
| Guards of the drag | Probe in Edge and WebKit: four drags for each set of guards | See ANALYSIS-007 | Done |
| Performance | Read; probe of the frame interval | The `data:` address is now built once for each read of the file; before, the template built it in each check. Headless Edge draws a frame every 5.6 ms here | No finding in the code. ANALYSIS-010 for the text |
| Duplication in tests | Read | ANALYSIS-009 | Done |

## Answers to the assigned points

- **`pointer-events: none`** is the simplest way: one line of CSS. It costs nothing that the app had. The browser's own menu of a picture ("Copy image") was not available before either: `overlays/context-menus.ts` 80-85 prevents it for every element that is not a field or selected text. Dragging the picture out of the window no longer works, but a drag now moves the picture, so that has to go in any case.
- **The measurement** is presented as what it is: date, machine, headless, quiet mode, one run, no graphics processor, no memory, no macOS. One sentence says more than was measured: ANALYSIS-010.
- **The frame**: ANALYSIS-001.

## Findings

No critical finding. One warning, nine suggestions.

### ANALYSIS-001: The frame does not get the room of the diff view

- Severity: warning
- Related task / requirement: 1.2; design decision 1 ("the frame is as large as the diff view")
- Locations: `diff-view/diff-view.scss` 486-487 and 513-514; `diff-view/raster-view.scss` 100-102 and 115; `diff-view/raster-view.html` 18
- Observation: Four rules set the size of the frame.
  - Width: `.special` is at most 980 px wide, with a padding of 20 px. Before and After share that width.
  - Height: `.special` has `margin: auto`, so it is as high as its content. The content is the fitted picture, which is at most `min(42vh, 420px)` high, plus a padding of 10 px.
  - When the user zooms, line 18 of the template freezes that height.

  A wide screenshot in a narrow half gives a low frame. The room above and below it stays empty, and zooming does not use it.
- Proposed improvement and benefit: Let the preview fill the diff view. This is a change of styles only, about 12 lines:
  - `.special` with a picture: full width, `flex: 1`, no margin, a column.
  - `:host`, `.raster-previews`, `.raster-side` and `.raster-canvas`: grow with `flex: 1 0 auto`.

  The fitted picture keeps its size and stands in the middle of a larger frame. No TypeScript changes. Measured size of the After frame, in CSS pixels:

  | Window | File | Now | Filled | Area |
  | --- | --- | ---: | ---: | ---: |
  | 1440 by 900 | Before and After | 371 by 217 | 371 by 526 | 2.4 times |
  | 1440 by 900 | one side | 758 by 398 | 758 by 526 | 1.3 times |
  | 1920 by 1040 | Before and After | 461 by 268 | 611 by 666 | 3.3 times |
  | 1920 by 1040 | one side | 938 by 440 | 1238 by 666 | 2.0 times |
  | 900 by 560 | both | 318 by 188 | 318 by 188 | the same |

- A larger step, for the PM to decide: let the fitted picture also use the larger frame. Then the height limit, its copy in TypeScript (ANALYSIS-002), the frozen height and the window's height in `screen` can all go. It changes how large a preview opens, and the brief says that it opens "as today". This step was not tried.
- Behavior-preservation risks: The heading and the controls move to the top of the diff view. A small icon stands in a large frame. In a low window the diff view must still scroll. In the probe the frame at 900 by 560 did not change, so the scroll scenario keeps its room.
- Evidence type: measured result (one run, headless Edge)
- Verification / measurement plan: `image-zoom.spec.ts` and `raster-image-preview.spec.ts` in Edge and WebKit; new pictures for `screenshots/`

### ANALYSIS-002: The limit of a fitted picture stands in two places

- Severity: suggestion
- Related task / requirement: 1.2; design decision 4
- Locations: `diff-view/raster-view.ts` 35-38 and 96; `diff-view/raster-view.scss` 102 and 115
- Observation: The styles fit the picture by `min(42vh, 420px)` and a padding of 10 px. The component computes the same fit again from `HIGHEST`, `HIGHEST_OF_WINDOW` and `PADDING`. If one copy changes, the percentage is wrong and the first zoom step jumps. Nothing reports it.
- Proposed improvement and benefit: Bind the picture's largest height from the component, beside the existing binding of `max-width`, and remove the line from the styles. The rule then has one owner. The larger step in ANALYSIS-001 removes the limit instead.
- Behavior-preservation risks: The binding must apply before the picture loads, or it opens too large for one frame. The window's height is known from the start, so it can.
- Evidence type: source observation
- Verification / measurement plan: the first browser test of `image-zoom.spec.ts` compares the percentage with the drawn picture

### ANALYSIS-003: Steps and limits have parts that do nothing

- Severity: suggestion
- Related task / requirement: 1.1; design decision 3
- Locations: `diff-view/zoom.ts` 32, 52-53, 60-61; `diff-view/raster-view.ts` 221-222, 281, 285-287; `diff-view/zoom.spec.ts` 25
- Observation:
  - `smallestScale` is the fit or 25%, whichever is smaller. Every step is 25% or more, so the filter `step >= smallest` never removes a step. Only a unit test uses the function besides.
  - `next` asks for `LARGEST` before it calls `nextScale`. `nextScale` already answers `undefined` there.
  - `wheel` repeats the body of `step`, with another picture and a point.
- Proposed improvement and benefit: Remove `smallestScale`, the filter and `LARGEST` with its check. Give `step` the picture and the point as optional arguments, and call it from `wheel`. About 10 lines less, and the limits stand in one function.
- Behavior-preservation risks: None found. 24,000 cases gave the same step with and without these parts.
- Evidence type: measured result for the first two points; source observation for the third
- Verification / measurement plan: `zoom.spec.ts` and `raster-view.spec.ts`

### ANALYSIS-004: The fitted picture is a case of its own in the code and in the template

- Severity: suggestion
- Related task / requirement: 1.2
- Locations: `diff-view/raster-view.ts` 98-101, 186-190; `diff-view/raster-view.html` 18, 23-27
- Observation: Lines 98-101 compute the place of a fitted picture. `placed` with the middle as its place gives the same result, as 20,000 cases showed. The template asks `zoomed() && picture(side.id)` in three bindings, with a `!` after two of them, and `zoomed() ? size(side)` in two more.
- Proposed improvement and benefit: Use `zoom.scale ?? fit` and one call of `placed`. In the template, bind one value for each side, the drawn picture while zoomed, and read the five bindings from it. About 8 lines less, and a side cannot be half zoomed.
- Behavior-preservation risks: The rounding to whole screen pixels would then also apply to the start of the first zoom, which moves the point under the pointer by at most half a pixel.
- Evidence type: measured result for `placed`; source observation for the template
- Verification / measurement plan: `raster-view.spec.ts`; the pointer test of `image-zoom.spec.ts`

### ANALYSIS-005: Two mechanisms forget a failed picture

- Severity: suggestion
- Related task / requirement: 1.2; main requirement "Raster image previews", no stale failure
- Locations: `diff-view/raster-view.ts` 77, 95, 174-180
- Observation: A failure is stored with the address of the picture, and it counts only for the same address. So another content is never seen as failed. The `linkedSignal` in line 77 also clears the failures with each file and each read. The old code had both as well. The check of `failed` in line 95 is never true: a picture that failed did not load, so it has no `natural` size with that address.
- Proposed improvement and benefit: Make `failed` a plain signal and remove the check in line 95. One mechanism stays.
- Behavior-preservation risks: The same bytes are not tried again after a second read. They fail in the same way.
- Evidence type: source observation
- Verification / measurement plan: the decode failure and refresh tests of `raster-image-preview.spec.ts`

### ANALYSIS-006: The sizes in words take three inputs and a copied style

- Severity: suggestion
- Related task / requirement: 1.2
- Locations: `diff-view/raster-view.ts` 63-66; `diff-view/diff-view.html` 250 and 252; `diff-view/diff-view.ts` 1359-1373; `diff-view/diff-view.scss` 542-544; `diff-view/raster-view.scss` 16-19
- Observation: `RasterView` gets the file, which holds both sizes, and three strings made from the same sizes. The reason is that `formatSize` is a method of `DiffView`, although it uses nothing of it. The line with the sizes has its style in both files.
- Proposed improvement and benefit: Make `formatSize` a function that both components import, and drop `oldSize` and `newSize`. The line above the pictures can stay an input.
- Behavior-preservation risks: None found.
- Evidence type: source observation
- Verification / measurement plan: `npm test`; `raster-image-preview.spec.ts` reads the sizes

### ANALYSIS-007: Five guards against one unwanted drag

- Severity: suggestion
- Related task / requirement: 1.3
- Locations: `diff-view/raster-view.html` 20 and 22; `diff-view/raster-view.scss` 96-98
- Observation: `draggable="false"`, a `dragstart` handler, a `selectstart` handler and two forms of `user-select: none` all protect the drag. The probe made four drags for each set of guards:

  | Guards | Edge | WebKit for Windows |
  | --- | --- | --- |
  | all | moves | moves |
  | without `draggable` | moves | moves |
  | without the `dragstart` handler | moves | moves |
  | without the `selectstart` handler | moves | moves, but selects text and starts drags |
  | without these three | moves | stops after the first drag |
  | only the `selectstart` handler | moves | moves |

- Proposed improvement and benefit: Keep the `selectstart` handler and remove the other four. The picture takes no pointer events, so the browser cannot drag it. In WebKit `selectstart` fires in spite of `user-select: none`, so the styles do not do what their comment says.
- Behavior-preservation risks: WebKit for Windows is not the Mac's web view. If a doubt stays, keep the `dragstart` handler too.
- Evidence type: measured result (one run in each browser)
- Verification / measurement plan: the drag test of `image-zoom.spec.ts` in Edge and WebKit

### ANALYSIS-008: The commands import their contract from a view

- Severity: suggestion
- Related task / requirement: 1.4
- Locations: `diff-view/raster-view.ts` 9-15; `overlays/actions.ts` 18 and 51-52
- Observation: `actions.ts` declares what the diff and the commit box give the commands (`DiffControls`, `CommitControls`). `PictureControls` is the third of these, and it stands in the view. So `actions.ts` imports from `raster-view.ts`, which imports `key-hint.ts`, which imports `actions.ts`. It is a type only, so nothing fails.
- Proposed improvement and benefit: Move the interface beside the other two in `actions.ts`. The direction is then the same for all three.
- Behavior-preservation risks: None.
- Evidence type: source observation
- Verification / measurement plan: the build

### ANALYSIS-009: Some behavior is tested in two layers, and one helper is there twice

- Severity: suggestion
- Related task / requirement: 1.4, 2.1; the profile's "One test per behavior"
- Locations: `diff-view/raster-view.spec.ts` 111-120 and 122-141; `ui/e2e/image-zoom.spec.ts` 155-163 and 288-297; `ui/e2e/pictures.ts` 19-21; `ui/e2e/raster-image-preview.spec.ts` 48-52
- Observation: The small picture and the key of the key file are each tested in a unit test and again in the browser, with the same steps. The plan asks for both layers, so this is no mistake of the build. `writeBytes` was already in `raster-image-preview.spec.ts`, and `pictures.ts` adds a second one.
- Proposed improvement and benefit: Keep the small picture in the browser only, where its drawn size is real. Keep the key file in the unit test only, because `keyboard-operation` owns the reading of the file. Export the existing `writeBytes` from `pictures.ts` and import it in the older spec.
- Behavior-preservation risks: None for the product. The PM decides, because design decision 7 names the key file for the browser spec.
- Evidence type: source observation
- Verification / measurement plan: the changed specs

### ANALYSIS-010: One sentence of the measurement says more than was measured

- Severity: suggestion
- Related task / requirement: 2.2
- Locations: `docs/architecture.md`, "A large picture at the largest zoom", last paragraph
- Observation: The text says that the transform "allocates no larger one", and the next sentence says that memory was not measured. The table also gives 63 ms for a step of the small picture of noise and 6 ms for the picture of 48 million pixels. So the cost does not follow the number of pixels, and the text gives no reason. The time is counted in frames, and the frame interval is missing. It was 5.6 ms in headless Edge here, not the 16.7 ms that a reader expects.
- Proposed improvement and benefit: Write that the design expects no larger picture in memory, and that this was not measured. Add the frame interval. No new measurement is needed.
- Behavior-preservation risks: None.
- Evidence type: source observation; the frame interval is a measured result
- Verification / measurement plan: read the text

## Re-verification

Not applicable: no finding was assigned for a recheck.

## Assessment and limitations

The change fits the architecture. The keys go through the one key map, the arrows use the ordinary rule, the state is in its component, and the pure functions are separate and tested. `diff-view` became smaller.

- ANALYSIS-001 is the one finding that the user sees. It is small, and it serves the goal of the change: to read a screenshot.
- ANALYSIS-003, 004, 005 and 007 remove code and are safe to do in the same fix round. ANALYSIS-002 depends on the decision in ANALYSIS-001.
- ANALYSIS-006, 008, 009 and 010 are small and can wait.
- Performance hypothesis, not a finding: a drag over a picture near the 5 MiB limit can look uneven, because a move took 63 ms without a graphics processor. The real window has one. The user's trial can show it.
- Not done, because QA runs them: the full suites, the format check, the unit tests. No real window was started. The probes ran on Windows only.
- Unexpected writes: none. The probes are not in the repository.
