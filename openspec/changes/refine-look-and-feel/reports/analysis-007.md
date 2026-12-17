> Saved by the orchestrator from the text that the reviewer returned. Reviewer: Analysis 7, code-analyzer. Client: Claude Code 2.1.352, delegated subagent. Model: `claude-opus-5-5`. The reviewer did not attempt the write and quoted no refusal message; it stated that its client instructions forbid subagents from writing report files. The text below is unchanged.

# Analysis report: refine-look-and-feel / round 7

## Review target

- Reviewer / role: Analysis 7 / code-analyzer.
- Client / version / mode / model: Claude Code 2.1.352, delegated independent milestone review, `claude-opus-5-5`.
- Date: 2026-12-17 21:39 UTC.
- Change root / assignment: `openspec/changes/refine-look-and-feel`, Analysis 7, Build 8.
- Task and requirement references: [tasks 4.2–4.7](../tasks.md), [design decisions 6, 7 and 9](../design.md), [mascot](../specs/mascot/spec.md), [App icon](../specs/app-shell/spec.md).
- Scope and neighboring paths: the mascot store feature, drawing and layout component, sidebar strip, main view, status bar, top bar, window host and project file, their tests, and the rest of the diff. Also read: `app.store.ts`, `workspace.ts`, `with-repositories.ts`, `with-git-status.ts`, `menu-target.ts`, `docs/mascot.md`, `docs/mascot-travel.html`, `scripts/build.ps1`.
- Baseline commit and HEAD: `aacae867eee8eaddcf67d28fb8babf581da1ad45`.
- Identity command: `./scripts/review-identity.ps1 -Baseline aacae86 -Paths docs,scripts,src,tests,ui`.
- Summary line before and after: `head=aacae86 baseline=aacae86 files=50 diff=f12d69a676a8 untracked=15/6c7f550bc26d`. It matches the expected line. There were no unexpected mutations.
- Tracked diff SHA-256: `f12d69a676a89291370d803bb9fe2bac9fa62f3488b44407d1974e887124a693`.
- Manifest: 35 modified and 15 untracked files. The untracked files:

| Path | SHA-256 |
| --- | --- |
| `docs/mascot-git-poses.html` | `bb1e125053a6d7251f3c4ff1d679fe245a0935d4c9e732a8cf2938f32aaa61db` |
| `docs/mascot-travel.html` | `23847a8a8f567b0e40b244b85d5dbdab82021dd2829cf660a33b849633149808` |
| `docs/sidebar-walk.html` | `6a5eeb71efebe76a166e6df897b8f778c64ed603f0fc80dabc1855a5ca1d6b51` |
| `src/ZeusApps.Git.Desktop/Assets/switchyard.ico` | `09402a4358e8e5d353b2580f082886d84903e49ff0a7b07dfc6472fc47c11604` |
| `ui/e2e/mascot-screenshots.spec.ts` | `cc9f3119c34985caa953a076794f6b1b70814f280b44aa7a0dfee5d987f1e56f` |
| `ui/e2e/mascot.spec.ts` | `8ccdfabee32a1b68b81ac3fbe1e776d7534bf8bf89ab3443b07864c248545d22` |
| `ui/src/app/layout/mascot/mascot.html` | `5be3b68871c23892061d0228cd287a598abbd5c2a934d480ddbc8611cc1e86ed` |
| `ui/src/app/layout/mascot/mascot.scss` | `f037c266b3ff09ce0521e15ba3a5c18e468d59eafbdfa10fac5fa33577ef98c9` |
| `ui/src/app/layout/mascot/mascot.ts` | `19c303c057e39ab1410bb4466d359a6b807465c8646ab595531564e54213a686` |
| `ui/src/app/shared/mascot/mascot-art.html` | `2be3a82651762e6a564e120cb753f98a4903ac0ad262f39d5310de6b9979d8f2` |
| `ui/src/app/shared/mascot/mascot-art.scss` | `6f4f66036a6c1a266bbe97f4bcbe1458ddb0902ea7466b76c4995f145b7acde4` |
| `ui/src/app/shared/mascot/mascot-art.spec.ts` | `6b21e418be6ae550b0921fd9e6be1af81aa0cbcb9fedb02c545534d20fa53ba4` |
| `ui/src/app/shared/mascot/mascot-art.ts` | `cd6c30c882cc99966c7d79d88de90d01c2b2f057726d2700679ca6062cfe0b2a` |
| `ui/src/app/state/with-mascot.spec.ts` | `13941bdf9566a116139a75225ff3d111b5dc9008d9c2a091da67e1a87a06edb8` |
| `ui/src/app/state/with-mascot.ts` | `58edc0d6dcf25bcd9536e28f97ce16b4aa3e84d5ebe5bbee6f935e99fd681485` |

- Prior reports / rechecked findings: [Analysis 6](analysis-006.md): ANALYSIS-081, 086, 087, 088 and 090.

## Analysis performed

All executions used a disposable copy of `ui/` outside the checkout, with browsers that this review started. Nothing was built or run in the checkout.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Move (question 2) | Inspection, and a unit probe: 3,000 random steps (open, close, focus, calm mode, tabs unknown, time), checked 300 times after 1.3 s of rest | 0 stuck states, 0 wrong places | No fault. Simpler form in ANALYSIS-109 |
| Cost at rest (question 3) | The real `MascotArt` alone in headless Edge 159 with GPU compositing. Processor time of the whole browser process tree, three samples per case, one trace per case | Tables in ANALYSIS-102 | Not the desktop window. QA may have loaded the machine, so medians are used |
| Gesture timer (question 4) | Inspection, trace | See the assessment | No product fault. The tests cannot fail, see ANALYSIS-105 |
| Notice (question 5) | Inspection, unit probe | One lost notice part | ANALYSIS-101 |
| Strip (question 6) | Inspection of styles, template and keyboard code | Sizes are repeated | ANALYSIS-108 |
| Icon (question 7) | Inspection of the project file, window host, build script and existing build output | See the assessment | No finding. The package was not built |
| Leftovers and tests (question 8) | Inspection, one mutation of `MascotArt` | The mutated component passes its spec | ANALYSIS-105 to 107 |
| Startup size | `ng build` in the copy | Initial total 716.33 kB raw, 165.28 kB estimated transfer | Agrees with the recorded 716.20 kB |

## Findings

### ANALYSIS-101: A notice loses "history changed" when the user leaves and returns within ten seconds

- Severity: warning
- Related task / requirement: 4.4, Notice of outside changes ("SHALL say so in text for 10 seconds, and name what changed") and the scenario "More changes after the return"
- Locations: `ui/src/app/state/with-mascot.ts:158-163`, `170`, `270`
- Observation: the caller merges a burst into the shown notice only when the window is active. On return, `focusChanged` passes the pending notice to `showNotice`, which replaces the shown one. In the unit probe:
  1. The notice "history changed" was shown.
  2. The window lost focus after 2 s.
  3. A burst of three files arrived while it was away.
  4. The window was active again 3.5 s after the notice started, and said only "3 files have uncommitted changes".

  Switching between the app and a terminal with a working agent makes this ordinary.
- Proposed improvement and benefit: merge inside `showNotice` with `shownNotice.set(mergeNotice(shownNotice(), notice))`, and call `showNotice(next)` at line 270. One place then owns the rule, with no extra lines.
- Behavior-preservation risks: none found. `mergeNotice` already ignores a notice of another tab.
- Evidence type: measured result. With the change applied in the copy, the probe showed both parts and all 9 existing store tests passed.
- Verification / measurement plan: add one departure and return to the existing unit test "combines outside changes while inactive and after the return".
- Relationship: the remaining path of ANALYSIS-083

### ANALYSIS-102: A gesture costs processor time for each frame it draws, at the full rate of the display

- Severity: suggestion
- Related task / requirement: 4.6, design decision 6 (Motion)
- Locations: `ui/src/app/shared/mascot/mascot-art.scss:34-40`; `mascot-art.ts:13-22`
- Observation: one animation forced to run all the time, 6 s per sample:

| Case | Processor time, median | `DrawFrame` events |
| --- | ---: | ---: |
| Tail, 124 px | 2146 ms | 1081 |
| Blink, 124 px | 2152 ms | 1081 |
| Lantern, 124 px | 2082 ms | 1080 |
| Tail, 216 px | 2176 ms | 1081 |
| Breath and head, 216 px | 2447 ms | 1080 |
| Drifting z, 216 px | 2366 ms | 1081 |
| Tail, 124 px, 4 steps for each part of the movement | 511 ms | 72 |

  The component with its own timer, 18.5 s per sample:

| Case | Processor time, median (samples) | `DrawFrame` events |
| --- | ---: | ---: |
| Resting as built | 1076 ms (1076, 1013, 1157) | 566 |
| Resting, gestures set but without motion | 96 ms (100, 76, 96) | 0 |
| Resting, still | 79 ms (139, 79, 54) | 0 |
| Resting, stepped | 320 ms (320, 320, 381) | 34 |
| Napping as built | 1532 ms (1532, 1480, 1990) | 867 |
| Napping, still | 30 ms (-45, 32, 30) | 0 |
| Napping, stepped | 458 ms (458, 401, 509) | 39 |

  - **Cause.** Each drawn frame costs about 2 ms over all processes, about 80% of it in the GPU process. The two displays of this machine run at 240 and 180 Hz. One second of motion therefore costs about 350 to 400 ms.
  - **The developer's figures fit.** A sample holds about 2.3 s of motion at rest and 3.6 s in the nap, which predicts about 0.8 s and 1.4 s. The developer measured about 0.6 s and 1.2 s above still.
  - **The gap to the 121 ms of Analysis 6.** That probe used gestures of 0.2 and 0.5 s that held one position and jumped to the next. It drew 10 frames in 8.4 s. It was not a fair model of smooth gestures.
  - **What it is not.** The painted area, the choice of gesture, change detection, and work between gestures hardly matter. In the trace of the whole resting sample, script, style, layout, paint and raster together took about 20 ms. The number of compositor layers was not measured.
- Proposed improvement and benefit: give the gestures a stepped timing, for example `steps(4, end)` for each part and two steps for the blink. It is one declaration for each gesture and saved about 70% in both cases. More steps look smoother and cost about 2 ms each.
- Behavior-preservation risks: the motion looks drawn frame by frame. The user asked for smoother reactions, so the user should see it first. Leave the reactions and the steam smooth.
- Evidence type: measured result for the component alone. The same saving in the desktop window is a hypothesis.
- Verification / measurement plan: if it is adopted, repeat the developer's desktop measurement once for both poses.
- Relationship: follows ANALYSIS-081. The present figure is fine without this. Above the still mascot it is about 3.5% of one core at rest and 6% in the nap, only while the window is active. A 60 Hz display should need about a third, which is a hypothesis.

### ANALYSIS-103: The architecture notes contradict the code and themselves about the gestures

- Severity: suggestion
- Related task / requirement: 4.6, 5.2
- Locations: `docs/architecture.md`, "Mascot and outside changes", last paragraph, and "Mascot processor time", last paragraph
- Observation:
  - The first place says that a gesture starts "every 1.7 s" and lasts "0.3 to 3 s". The code and the second place have pauses of 4.5 and 6.5 s and gestures of 0.3 to 1.6 s.
  - The second place says that a gesture that is always running costs about 7% of a core. ANALYSIS-102 measured about 35%. The developer's own table also gives about 27%: 625 ms for about 2.3 s of motion.
- Proposed improvement and benefit: remove the first set of numbers and replace the 7% with the cost for each second of motion and its dependence on the display rate. A later step that adds poses relies on this figure.
- Behavior-preservation risks: none.
- Evidence type: source observation and measured result
- Verification / measurement plan: compare with `mascot-art.ts:13-22`.
- Relationship: ANALYSIS-102

### ANALYSIS-104: The steam of leaving is cut off at almost full strength

- Severity: suggestion
- Related task / requirement: 4.5, Moving in steam
- Locations: `ui/src/app/layout/mascot/mascot.scss:49-57`; `ui/src/app/state/with-mascot.ts:23-24`
- Observation: the leaving steam starts after 220 ms and lasts 800 ms, but the phase ends after 550 ms and removes it. At that moment its opacity is 0.87 and its scale 0.99, so the cloud vanishes in one frame and the lantern appears. The arriving steam is cut at an opacity of 0.11, which is hardly visible. The user's `docs/mascot-travel.html` has the same times and the same cut, so this follows the reference.
- Proposed improvement and benefit: let the leaving steam finish inside its phase, for example `puff 450ms ease-out 100ms both`. One line changes, and the cloud fades as `docs/mascot.md` describes ("billows and fades").
- Behavior-preservation risks: the cloud is faster than in the reference page. No state or timer changes.
- Evidence type: measured result for the values of the animation. The visual effect was not judged in the app.
- Verification / measurement plan: one look in both themes.
- Relationship: none

### ANALYSIS-105: The tests for "no motion in calm mode or in the background" cannot fail

- Severity: suggestion
- Related task / requirement: 4.6
- Locations: `ui/src/app/shared/mascot/mascot-art.spec.ts:40-44`; `ui/e2e/mascot.spec.ts:364-365`, `395-396`
- Observation:
  - The unit test advances 20 s in one jump and looks once. At 20 s a running timer would be in a pause too. With the calm and background guard removed from `MascotArt`, all three tests of the file still passed.
  - The two browser tests wait 3.5 s of real time and then check that no gesture is set. A running timer would be in its 4.5 s pause at that moment, and the assertion also repeats until it passes.
  - The product code is correct by inspection (`mascot-art.ts:45-62`).
- Proposed improvement and benefit: in the unit test, advance to 1,200 ms, where the first gesture would start, and check there. Remove both browser waits, because the unit test then covers the rule. That saves 7 s in each run.
- Behavior-preservation risks: none in the product.
- Evidence type: measured result for the unit test (mutation in the copy). Source observation for the browser tests.
- Verification / measurement plan: repeat the mutation once. It must fail.
- Relationship: task 4.6 asks for browser tests of these rules. The class `still`, the count of endless animations and the paused state remain checked there.

### ANALYSIS-106: The place on the rail is tested several times

- Severity: suggestion
- Related task / requirement: 4.3, project facts ("One test per behavior")
- Locations: `ui/e2e/mascot.spec.ts:169-182`, `446-499`
- Observation: the rail test runs in light and in dark, although no size depends on the theme. Each run reloads at the widths 180 and 480, which the test at line 169 does as well. A third test repeats the check after an arrival and in calm mode.
- Proposed improvement and benefit: keep one rail test without the loop over themes and move the two width checks into it. The tests at lines 169 and 486 go away, about 35 lines and three browser runs.
- Behavior-preservation risks: none in the product. The scenarios "On the rail" and "Resized sidebar" keep their evidence.
- Evidence type: source observation
- Verification / measurement plan: run the remaining test.
- Relationship: none

### ANALYSIS-107: The screenshot spec is worth keeping, but its pictures of reactions depend on luck

- Severity: suggestion
- Related task / requirement: 4.2
- Locations: `ui/e2e/mascot-screenshots.spec.ts:101-128`, `175-186`
- Observation: three other opt-in screenshot specs exist, and steps 8 and 10 will need the pose sheet again. The pictures taken in motion use fixed waits after a polled check. The ear is raised only until about 470 ms after the start. Polling, copying the drawing and a wait of 250 ms can pass that moment. This probably explains the pictures without a raised ear that the PM noticed. The close-ups of the rail repeat what `mascot.spec.ts` now measures.
- Proposed improvement and benefit: keep the spec. Before a picture in motion, pause the page's animations and set their `currentTime`, for example to 250 ms, instead of waiting. Remove the close-up test (12 lines) once the phase is accepted.
- Behavior-preservation risks: none in the product.
- Evidence type: source observation. The explanation of the pictures is a hypothesis.
- Verification / measurement plan: take the ear perk picture once in each theme.
- Relationship: none

### ANALYSIS-108: The figure's width and feet are written in two style sheets

- Severity: suggestion
- Related task / requirement: 4.3, Mascot home
- Locations: `ui/src/app/layout/sidebar/sidebar.scss:181-215`; `ui/src/app/layout/mascot/mascot.scss:8`
- Observation: the width of 124 px is set in `mascot.scss` and repeated in the offset `124px * 17 / 520` in `sidebar.scss`. `--rail-top: 14px` repeats the rail's own 11 px plus 3 px. Changing one value alone makes the raccoon float again, which the user already saw once.
- Proposed improvement and benefit: in `sidebar.scss` use `inset-block-end: var(--rail-top)` with `translate: 0 calc(100% * 17 / 440)`, which depends only on the drawing. Place the rail at `calc(var(--rail-top) - 3px)`. Each size then stands in one place.
- Behavior-preservation risks: the result is the same by calculation (4.05 px).
- Evidence type: source observation. The replacement was not run.
- Verification / measurement plan: the existing rail test, which compares the drawing with the rail and repeats no offset.
- Relationship: none

### ANALYSIS-109: Two small second mechanisms

- Severity: suggestion
- Related task / requirement: 4.5, 4.6
- Locations: `ui/src/app/state/with-mascot.ts:200-215`; `ui/src/app/shared/mascot/mascot-art.scss:55-57`
- Observation:
  - `follow` always clears the timer, so it must restart an arrival that is already going to the right place.
  - The drawing has its own rule for reduced motion, but the store already turns reduced motion into `still`, which sets `animation: none`.
- Proposed improvement and benefit: return early with `if (!instant && current.place === target && current.phase !== "leaving") return;` before the timer is cleared, and drop that branch. Remove the media rule (3 lines) and its mention in `docs/architecture.md`.
- Behavior-preservation risks: none found.
- Evidence type: measured result for `follow`: all 9 store tests and the random probe passed in the copy. Source observation for the media rule.
- Verification / measurement plan: the existing tests.
- Relationship: none

## Re-verification

Corrected target: the identity above.

| Finding ID | Independent evidence | Outcome |
| --- | --- | --- |
| ANALYSIS-081 | No endless animation at rest. The trace shows no frames between gestures. Both poses are measured and recorded in the architecture notes. The nap costs about 45% of the processor time that Analysis 6 measured, in more than twice the time | verified; the rest is optional, see ANALYSIS-102 and 103 |
| ANALYSIS-086 | The cropped head and sizes are gone. The magnifier is drawn once and the cap once as a template. The store can reach every remaining pose | verified |
| ANALYSIS-087 | There is no `@defer`. The production build has one initial total of 716.33 kB | verified |
| ANALYSIS-088 | The button is in `layout/mascot` and takes its place as an input. Three uses remain without guards on the place. `MascotArt` in `shared` has inputs only. `docs/architecture.md` lists both | verified |
| ANALYSIS-090 | `until`, `remaining` and `runTimer` are gone. A reaction ends when the window becomes inactive | verified |

## Assessment and limitations

1. **Move (question 2).** It cannot get stuck in any sequence I tried: quick close and open, lost focus, calm mode during a move, or tabs unknown. Two raccoons are not possible, because the component shows him only where the single `place` value says. The wanted place is computed and the shown place is stored, each once. Destroy clears the timer. The steps are needed, and only ANALYSIS-109 makes them shorter.
2. **Gesture timer (question 4).** It is cleared when the window is hidden or inactive, in calm mode, with reduced motion, in another pose and on destroy. Each gesture causes two small updates of the drawing. Gestures without motion cost about the same as a still mascot.
3. **Notice and shrug (question 5).**
   - The merge rule is right and small, but one path does not use it (ANALYSIS-101).
   - The memory of the last shrug is not cleaned up when a tab closes. Tab IDs are random and never used again, so the cost is one short text for each closed tab with an empty search. I do not recommend code for it.
   - The same text searched again later in the same tab does not shrug. The architecture notes say so.
4. **Strip (question 6).** The rule is simple: the list takes the rest, the strip has a fixed height, and one container rule hides it. The sidebar has no virtual scrolling. Its keyboard code uses `scrollIntoView` inside the list, which is now shorter, so the last entry stays reachable. The graph's virtual list is not affected.
5. **Icon (question 7).** One `.ico` is in the repository. The build puts it into the program file and copies it beside the program, because the window library reads a file. The project item has the setting that publishing also follows. The Windows condition is in the right place, the window host. The page and the top bar share one SVG. Nothing is stored more often than needed.
6. **Leftovers (question 8).** I found none of Build 7 or of the first placement in the product code. The lantern is drawn twice, in the hand and on the track, about 14 lines. Sharing it would need another component, so I do not recommend it.

Recommendation: fix ANALYSIS-101 before the phase is accepted, and correct the notes of ANALYSIS-103 with it. The other findings are optional. ANALYSIS-105 is the cheapest of them and makes the evidence for task 4.6 real.

Not performed: suites in the checkout, the desktop window, a package build, the compositor layers, and anything on macOS. The browser tests were judged by reading. ANALYSIS-082 to 085 and QA-096 belong to QA.

Decision needed: whether the user wants to see stepped gestures (ANALYSIS-102).
