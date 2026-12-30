Ledger format: 1

# Ledger: zoom-images

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-30 08:40
- Stage: closed
- Target: the tree of the pushed branch against `61d7a12` (`main` with step 10b): `files=16 diff=9fca9754a99e untracked=0/e3b0c44298fc`
- Waiting for the user: nothing
- Next: nothing; the follow-ups are in the roadmap

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of 2026-12-29, after the release of 0.1.4
- Since (UTC): 2026-12-29 09:34
- Previous owner: Claude Code, PM session of 2026-12-26, continued in the night of 2026-12-27

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-26 | The user asked for a zoom into images, because screenshots from agents are hard to read in the preview | Roadmap step 10c |
| 2026-12-27 | While the user is away for the night: explore steps 10a, 10b and 10c and write their plans; no build | This plan; it waits for the user at gate A and is not approved by the PM |
| 2026-12-29 | The user asked to remove the leftover planning worktree first and then to revise the plans of steps 10b and 10c | The branch moved onto `main` with step 10a; the plan revised; gate A still open |
| 2026-12-29 | Gate A: the user approved the plan with every recommended choice (design decisions 1, 2 and 5), and the build of steps 10b and 10c at the same time | The build starts in the change's own worktree |
| 2026-12-29 | The user wants Shift with the key named "=" and the number pad's plus and minus to zoom too; the user has no number pad to try it | QA-004 leaves the deferred findings and is assigned to the developer |
| 2026-12-29 | Gate B: the user tried the trial package, built from `476f86f`, and said that it looks good as well, after the same words had approved push and merge of step 10b. The PM reads it as the approval of push and merge for this change too, and told the user so; the condition is that the checks pass after the move onto step 10b | Stage 6 after step 10b is on `main` |
| 2026-12-30 | The hosted check was red on its first attempt (CI-002 on Windows, CI-003 on macOS) and green on the rerun. The PM asked whether to merge with the two tests recorded as a follow-up, or to make them reliable first. The user answered yes to the merge: merge into `main`, push `main`, archive, and remove the worktree, the branch (local and remote) and the trial folder | CI-002 and CI-003 are deferred to a follow-up in the roadmap; stage 6 |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | developer | Claude Code / claude-sonnet-5-6 (role default) | none | Group 1: 1.1-1.4, 2.1-2.4 | `930f0ca` | 2026-12-29 09:39 | 2026-12-29 11:11 | done: all tasks of group 1; its checks passed on Windows | 15 changed and 9 new files; 6 pictures in `screenshots/` | none |
| 2 | qa | Claude Code / claude-sonnet-5-6 (role default) | none | Final review of the change; full .NET suite, full browser suite in Edge, the diff view in WebKit | `930f0ca`, `diff=9c74c4577091` | 2026-12-29 11:11 | 2026-12-29 11:47 | done: 2 warnings, 2 suggestions; every check passed on Windows; identity unchanged | `reports/qa-001.md`, `screenshots/qa-001-*` | QA-001 to QA-020 |
| 3 | code-analyzer | Claude Code / claude-opus-5-6, effort high (role default) | none | Final review of the change | `930f0ca`, `diff=9c74c4577091` | 2026-12-29 11:11 | 2026-12-29 11:39 | done: 1 warning, 9 suggestions; identity unchanged | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-020 |
| 4 | developer | Claude Code / claude-sonnet-5-6 (role default) | none | Fix round 1: ANALYSIS-001 with QA-002, QA-001, ANALYSIS-010 | `930f0ca`, `diff=9c74c4577091` | 2026-12-29 11:47 | 2026-12-29 12:00 | done: the three fixes; its checks passed on Windows | 5 files changed again; its own pictures taken again | none |
| 5 | qa | Claude Code / claude-sonnet-5-6 (role default) | none | Recheck of QA-001 and QA-002, with regression of the diff view | `930f0ca`, `diff=dfad680e9598` | 2026-12-29 12:00 | 2026-12-29 12:15 | done: QA-002 verified, QA-001 still fails, 2 new warnings; identity unchanged | `reports/qa-002.md`, `screenshots/qa-002-*` | QA-021 to QA-030 |
| 6 | code-analyzer | Claude Code / claude-opus-5-6, effort high (role default) | none | Recheck of ANALYSIS-001 and ANALYSIS-010 | `930f0ca`, `diff=dfad680e9598` | 2026-12-29 12:00 | 2026-12-29 12:04 | done: ANALYSIS-001 and ANALYSIS-010 verified; no new finding; identity unchanged | `reports/analysis-002.md` | ANALYSIS-021 to ANALYSIS-030 |
| 7 | developer | Claude Code / claude-sonnet-5-6 (role default) | none | Fix round 2: QA-001, QA-022, the text of QA-021 | `930f0ca`, `diff=dfad680e9598` | 2026-12-29 12:15 | 2026-12-29 13:43 | done: the three fixes; its checks passed on Windows | 8 files changed again; its own pictures taken again | none |
| 8 | qa | Claude Code / claude-sonnet-5-6 (role default) | none | Recheck of QA-001, QA-021 and QA-022, with regression of the diff view | `930f0ca`, `diff=43a7e9f529d6` | 2026-12-29 13:45 | 2026-12-29 14:34 | done: QA-001 and QA-022 verified, the text of QA-021 still wrong, 1 new warning; identity unchanged | `reports/qa-003.md`, `screenshots/qa-003-*` | QA-031 to QA-040 |
| 9 | developer | Claude Code / claude-sonnet-5-6 (role default) | none | Fix round 3 of the change: QA-031, the text of QA-021, a test for the offset | `930f0ca`, `diff=43a7e9f529d6` | 2026-12-29 14:36 | 2026-12-29 14:56 | done: QA-031 and the text of QA-021 fixed, the offset removed; its checks passed on Windows | 5 files changed again | none |
| 10 | qa | Claude Code / claude-sonnet-5-6 (role default) | none | Recheck of QA-031 and QA-021, QA-001 once more because the offset is gone; full .NET suite, full browser suite in Edge, the diff view in WebKit | `930f0ca`, `diff=a2158e62052a` | 2026-12-29 14:58 | 2026-12-29 16:18 | done: QA-031 and QA-021 verified, QA-001 and QA-022 still verified, no new finding; every check passed on Windows; identity unchanged | `reports/qa-004.md`, `screenshots/qa-004-differing-2.png` | QA-041 to QA-050, none used |
| 11 | code-analyzer | Claude Code / claude-opus-5-6, effort high (role default) | none | The code of the fix rounds after `analysis-002`: sharp pixels, the focus ring, the pointer zoom, `move()` | `930f0ca`, `diff=a2158e62052a` | 2026-12-29 16:18 | 2026-12-29 16:52 | done: 1 warning, 2 suggestions; the rest of the fix rounds is clean; identity unchanged | `reports/analysis-003.md` | ANALYSIS-031 to ANALYSIS-040 |
| 12 | developer | Claude Code / claude-sonnet-5-6 (role default) | none | Fix round: ANALYSIS-031 | `930f0ca`, `diff=a2158e62052a` | 2026-12-29 16:52 | 2026-12-29 17:24 | done: ANALYSIS-031 fixed for Edge; its checks passed on Windows; one case in WebKit at 1.25 left out | 6 files changed again | none |
| 13 | code-analyzer | Claude Code / claude-opus-5-6, effort high (role default) | none | Recheck of ANALYSIS-031 | `930f0ca`, `diff=888dba0ec9b2` | 2026-12-29 17:24 | 2026-12-29 18:02 | done: ANALYSIS-031 verified; 1 new warning on a test; identity unchanged | `reports/analysis-004.md` | ANALYSIS-041 to ANALYSIS-050 |
| 14 | developer | Claude Code / claude-sonnet-5-6 (role default) | none | Fix round: ANALYSIS-041, the wording of the WebKit limit, QA-004 | `930f0ca`, `diff=888dba0ec9b2` | 2026-12-29 18:02 | 2026-12-29 18:17 | done: the three points; its checks passed on Windows | 5 files changed | none |
| 15 | qa | Claude Code / claude-sonnet-5-6 (role default) | none | Recheck of QA-004, regression after the fix of ANALYSIS-031; full .NET suite, full browser suite in Edge, the diff view in WebKit | `930f0ca`, `diff=7595c35cd373` | 2026-12-29 18:17 | 2026-12-29 20:12 | done: QA-004 verified, QA-001, QA-022 and QA-031 still verified, no new finding; every check passed on Windows; identity unchanged | `reports/qa-005.md`, `screenshots/qa-005-shortcuts-pictures.png` | QA-051 to QA-060 |
| 16 | code-analyzer | Claude Code / claude-opus-5-6, effort high (role default) | none | Recheck of ANALYSIS-041; the two new entries of the key map | `930f0ca`, `diff=7595c35cd373` | 2026-12-29 18:17 | 2026-12-29 20:00 | done: ANALYSIS-041 verified, the key map entries sound, 1 new suggestion; identity unchanged | `reports/analysis-005.md` | ANALYSIS-051 to ANALYSIS-060 |
| 17 | developer | Claude Code / sonnet (role default) | none | Fix round: CI-001 | `61d7a12`, `diff=a81f502ca6e9` | 2026-12-29 21:12 | 2026-12-29 21:47 | done: the test's helper changed, no product change; its checks passed on Windows; the hosted cause is a hypothesis | `ui/e2e/pictures.ts` | none |
| 18 | qa | Claude Code / sonnet (role default) | none | Recheck of CI-001; the affected checks after the move onto step 10b; full .NET suite | `61d7a12`, `diff=cd6c3bb3a9df` | 2026-12-29 21:48 | 2026-12-29 23:16 | done: CI-001 verified as a correction of the test, no new finding; every check passed on Windows; identity unchanged | `reports/qa-006.md`, `screenshots/qa-006-two-pixel-state.png` | QA-061 to QA-070 |
| 19 | developer | Claude Code / sonnet (role default) | none | Fix round 2: CI-001, with the files of the hosted run | `61d7a12`, `diff=cd6c3bb3a9df` | 2026-12-29 23:55 | 2026-12-30 00:31 | done: the hosted failure made again here with the same count; a correction in the product's styles; its checks passed on Windows | `ui/src/app/layout/diff-view/raster-view.scss` | none |
| 20 | qa | Claude Code / sonnet (role default) | none | Recheck of CI-001 after round 2; the cost of the correction; the diff view in WebKit | `61d7a12`, `diff=9fca9754a99e` | 2026-12-30 00:32 | 2026-12-30 02:24 | done: CI-001 verified, 2 new suggestions; every check passed on Windows; identity unchanged | `reports/qa-007.md`, `screenshots/qa-007-400-no-graphics-card-before-above-after-below.png` | QA-071 to QA-080 |

## Findings

Open 0 · deferred 16 · verified 10 · dismissed 0 · duplicate 1

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CI-001 | Validate run 52606710406 | 2.1; "Zoom into image previews", actual size | warning | yes: a red CI run, and the scenario of sharp pixels | verified | PM | qa-007; Validate run 52662575764, where the test passed on Windows |
| CI-002 | Validate run 52662575764, Windows | `code-diff-view.spec.ts:941`, a test of an earlier step | warning | no: the user merges with it as a follow-up | deferred | PM | |
| CI-003 | Validate run 52662575764, macOS | `changed-files.spec.ts:275`, a test of an earlier step | warning | no: the user merges with it as a follow-up | deferred | PM | |
| ANALYSIS-001 | analysis-001 | 1.2; design decision 1 | warning | yes: the goal of the step | verified | PM | analysis-002 |
| QA-001 | qa-001 | 1.2; "Zoom into image previews", actual size | warning | yes: a scenario fails at the user's screen scale | verified | PM | qa-003, qa-004 |
| QA-022 | qa-002 | 1.3; "Zoom at the pointer" | warning | yes: a scenario fails | verified | PM | qa-003 |
| QA-031 | qa-003 | 1.3; design risk on the wheel; "Move inside a zoomed preview" | warning | yes: the wheel stops scrolling the diff view | verified | PM | qa-004 |
| QA-021 | qa-002 | 1.2; the text on the fitted picture | warning | no | verified | PM | qa-004 |
| ANALYSIS-002 | analysis-001 | group 1 | suggestion | no | deferred | PM | |
| ANALYSIS-003 | analysis-001 | group 1 | suggestion | no | deferred | PM | |
| ANALYSIS-004 | analysis-001 | group 1 | suggestion | no | deferred | PM | |
| ANALYSIS-005 | analysis-001 | group 1 | suggestion | no | deferred | PM | |
| ANALYSIS-006 | analysis-001 | group 1 | suggestion | no | deferred | PM | |
| ANALYSIS-007 | analysis-001 | group 1 | suggestion | no | deferred | PM | |
| ANALYSIS-008 | analysis-001 | group 1 | suggestion | no | deferred | PM | |
| ANALYSIS-009 | analysis-001 | group 1 | suggestion | no | deferred | PM | |
| ANALYSIS-010 | analysis-001 | 2.2 | suggestion | no | verified | PM | analysis-002 |
| QA-002 | qa-001 | 1.2; design decision 1 | warning | yes | duplicate of ANALYSIS-001, verified | PM | qa-002 |
| ANALYSIS-031 | analysis-003 | 1.2; design decision 3; "Zoom into image previews" | warning | yes: the fault of QA-001 for pictures that fit their frame | verified | PM | analysis-004 |
| ANALYSIS-041 | analysis-004 | 2.1; "Zoom is reset for another file" | warning | yes: a test was weakened and no longer guards the reset | verified | PM | analysis-005 |
| ANALYSIS-032 | analysis-003 | 1.3 | suggestion | no | deferred | PM | |
| ANALYSIS-033 | analysis-003 | 2.1 | suggestion | no | deferred | PM | |
| QA-003 | qa-001 | 1.1; design decision 3 | suggestion | no | deferred | PM | |
| QA-004 | qa-001 | 1.4; design decision 2 | suggestion | no | verified | PM | qa-005 |
| ANALYSIS-051 | analysis-005 | 1.4 | suggestion | no | deferred | PM | |
| QA-071 | qa-007 | 2.1; sharp pixels above 200% | suggestion | no: only without a graphics card | deferred | PM | |
| QA-072 | qa-007 | 1.2; `docs/architecture.md` | suggestion | no | deferred | PM | |

## History

### 2026-12-27 01:20 · Plan written

- The PM read the preview's template and the main spec `code-diff-view`: the picture's data is in the page in full, so the zoom needs no backend work; the existing requirement keeps the fit as the start.
- The plan adds five requirements to `code-diff-view`. `openspec validate --strict` passes.
- A visible check does not apply by the profile's rule: the change touches neither the window host, the startup nor the packaging. Ctrl with the wheel is the one place where the two window hosts may differ; the design names it as a risk.
- Three choices are the user's: zoom in place or in an overlay; how it is operated; whether the zoom is remembered.

### 2026-12-29 09:34 · Plan revised after step 10a

- The PM took the change over from the planning session of 2026-12-27, whose temporary worktree was clean and is removed. The branch was moved onto `main` at `47f322d` (version 0.1.4), with no conflict.
- Step 10a changed what the plan stood on: every key is an entry of one key map and runs a command, buttons show key hints, the user's key file changes keys, and a picture in the diff view takes the focus with the diff's keys, where Left goes back.
- Revised: the four zoom actions are commands of the diff with default keys in the key map (decision 2, still the user's choice); the controls show their keys; the arrows move a picture that is larger than its frame, and Left goes back from one that fits; a task for the commands and one for the README's key list; the brief's base commit. The requirement for the keyboard is reworded and has two scenarios more.
- `openspec validate --strict` passes. The three choices for the user are unchanged; decision 2 now also holds what Left does.

### 2026-12-29 09:39 · Gate A passed, build assigned

- The user approved the plan with the recommended choices.
- Worktree: a folder `zoom-images` in the project's worktrees folder beside the repository, on `change/zoom-images`. Step 10b is built at the same time in the main checkout. Both changes add entries to `actions.ts`, `keymap.ts` and "The keyboard" of `docs/architecture.md`: the change that merges second is moved onto the result, and its affected checks run again.
- One developer run for the whole change, as the brief's one group says. Reviews come at the end, by the profile's setting.

### 2026-12-29 11:11 · Build handed off, final review assigned

- The developer's identity line matches the PM's own run of the command.
- The developer's checks on Windows: the build, 1,284 interface unit tests, the format check, the new spec in Edge and in WebKit, and 168 browser tests of the diff view and the keyboard in Edge.
- Measured by the developer in headless Edge, one run, at 800%: a picture of 5.2 MB takes a median of 63 ms for a zoom step and for a move by an arrow.
- Points that the PM gave the reviewers to judge: a zoomed picture stays in the frame of the fitted picture, about 370 by 217 pixels with Before and After side by side in a window of 1,440 by 900, where design decision 1 says that the frame is as large as the diff view; the actual size is one screen pixel for each pixel of the picture, so a small icon is smaller than before on a scaled screen; the pictures take no pointer events now, so a right click no longer has the picture as its target; with two pictures of different sizes the shown percentage of the fit is After's; a resize of the window while zoomed keeps the frame's height until Fit.
- No visible check applies: the window host, the startup and the packaging are not touched. Ctrl with the wheel in the real window stays for the user's trial.

### 2026-12-29 11:39 · Analysis 1 triaged

- ANALYSIS-001, to fix: the frame of a zoomed picture does not get the room of the diff view. Its width is capped, its height follows the fitted picture, and the zoom keeps that height. Design decision 1 says that the frame is as large as the diff view, and the step's goal is to read a screenshot. The analyzer's probe with changed styles only: After's frame at 1,440 by 900 grew from 371 by 217 to 371 by 526, and at 1,920 by 1,040 from 461 by 268 to 611 by 666. The fix is the styles only; the preview still opens fitted as today, because the requirement "Raster image previews" does not change. The fix waits for QA's run on the same target.
- ANALYSIS-002 to 010 are suggestions and are deferred by the severity gate: two copies of the fit limit, dead parts in the steps, a separate case for the fitted picture, two mechanisms for a failed picture, small points of 006, 008 and 009, drag guards with no effect, and one claim about memory in the record of the measurement (010). ANALYSIS-010 goes into the fix round, because a record must not claim what was not measured.
- The analyzer's answers to the PM's points: the arrows win over "Go back" by the key handler's ordinary rule; the zoom state is in the right place; `raster-view` does not use the store; pictures without pointer events are the simplest way to keep Ctrl with the wheel and cost nothing, because the app already blocked the browser's menu of a picture.

### 2026-12-29 11:47 · QA 1 triaged, fix round 1 assigned

- QA's checks on Windows, all through the quiet runs: the build; the .NET suite, 1,259 passed; the interface unit tests, 1,284 passed; the full browser suite in Edge with two workers, 712 passed and 127 skipped; five specs in WebKit for Windows, 79 passed and 1 skipped; the format check. The hygiene check has no hit; the PM searched both reports again and read the new text.
- QA-001, to fix: at a screen scale of 1.25 and of 1.5 the picture at its actual size is blurred, because the frame starts between two screen pixels and the rounding covers only the place inside the frame. At 1 and at 2 it is exact. The scenario "Actual size of a large screenshot" fails there, and the user's screen is scaled. Sharpness was not checked in WebKit.
- QA-002 is the same matter as ANALYSIS-001 and is its duplicate. QA measured 3.9% of a picture of 1,920 by 1,080 in view at the actual size with two sides at 1,440 by 900.
- QA-003, deferred: some steps of the zoom show two sizes. QA-004, deferred: the plus of the number pad and Shift with `=` do not zoom in; the PM tells the user at gate B, because two more entries of the key map would add them.
- The PM's points 2 to 5 of the handoff need no finding. For the trial script: on a scaled screen a small picture opens smaller than before.
- Fix round 1 goes to the developer of the build: ANALYSIS-001 by styles only, QA-001, and the sentence of ANALYSIS-010.

### 2026-12-29 12:00 · Fix round 1 handed off, rechecks assigned

- The developer's identity line matches the PM's own run of the command.
- ANALYSIS-001 with QA-002: styles only. The developer's sizes of the frame at a scale of 1: at 1,440 by 900, two sides 371 by 526 each and one side 758 by 526; at 1,920 by 1,080, two sides 611 by 706 and one side 1,238 by 706.
- QA-001 needed code: the frame's place is measured after each draw, scroll and resize. A new test at the scales 1.25 and 1.5 fails without the fix.
- Three tests of `image-zoom.spec.ts` changed their expected steps, because the frame is larger and a side that fits stays in the middle longer. The reviewers check that nothing was weakened.
- Named by the developer: a zoomed frame does not get lower when the window does, until Fit, which shows more now; the measurement with the 5 MiB picture was not repeated.
- QA rechecks QA-001 and QA-002, the code analyzer ANALYSIS-001 and ANALYSIS-010. The full .NET suite and the WebKit run come once more on the last target before the trial package.

### 2026-12-29 12:04 · Analysis 2: both findings verified

- ANALYSIS-001 verified by the analyzer's own probe: the fix is styles only, and each frame has the size of the first probe. ANALYSIS-010 verified: the record claims only what was measured and says that the run used the smaller frame.
- The measuring code for QA-001 is the simplest way that the analyzer found; its reads take about 0.2 ms or less for each step of a drag, an arrow or a scroll (measured, one run, Edge on Windows).
- Seen by the analyzer, no finding: in a diff view wider than 980 pixels a fitted picture with two sides now opens larger, 591 pixels wide in place of 441 at 1,920 by 1,040. The PM accepts it: the requirement "Raster image previews" still holds, and a larger fitted picture serves the step's goal. The user sees it in the trial.
- Not measured: the cost near 5 MiB with the larger frame.

### 2026-12-29 12:15 · QA 2 triaged, fix round 2 assigned

- QA-002 verified by QA's own measurement: with two sides 371 by 526 at 1,440 by 900 and 611 by 706 at 1,920 by 1,080; 9.4% and 20.8% of a picture of 1,920 by 1,080 are in view at the actual size.
- QA-001 failed its recheck and is assigned again; this is its second and last round. In Edge at 1.25 and 1.5 the picture is still blurred when the diff view scrolls, also in a window of 1,280 by 720 at 1.5 right after the actual size is chosen. It is exact at 1 and 2 and where the view does not scroll. The developer's test read layout rectangles, which cannot show the fault; the new test compares painted pixels in a view that scrolls. In WebKit the After side is blurred at 1.25 and 1.5 too; a Mac's screens have the scales 1 and 2, so WebKit is not part of the fix's acceptance.
- QA-022, new, caused by the first fix, to fix: Ctrl with the wheel from the fit no longer keeps the detail under the pointer (192 pixels off at 100% in QA's trial), and one assertion of the pointer's test was weakened. The scenario "Zoom at the pointer" fails.
- QA-021, new: with two sides in a diff view wider than 980 pixels the fitted picture opens larger than before. The PM keeps the larger picture, as recorded after analysis 2; the developer corrects the comment in the styles and the text in `docs/architecture.md`, which say that the size is kept.
- The PM searched both new reports for private details and read the new text; no hit.

### 2026-12-29 13:45 · Fix round 2 handed off, recheck assigned

- The developer names two causes of QA-001: smooth sampling of a frame that starts between screen pixels, and the focus ring of the diff view drawn as an outline, with which Edge sampled the whole scrolled view again. The fix: sharp pixels at 100% with an offset of one eighth of a pixel, and the ring drawn as a border. The frame measuring of round 1 is removed.
- The developer's own comparison of painted pixels in Edge, 57 states for each scale: no pixel differs at 1, 1.25 and 1.5; 2 of 41.8 million differ at 1.75 and 77 of 51.4 million at 2, which the developer did not examine. The new test of painted pixels fails on the code of round 1 and passes now, also in WebKit on Windows. These are the developer's claims; QA checks them.
- QA-022: the developer did more than QA's proposed correction, because an edge can still move the picture off the point: further wheel turns at the same pointer keep the first share. The pointer's assertion is restored and extended.
- QA-021: the comment in the styles and the text in `docs/architecture.md` corrected.
- The developer's checks on Windows: build, 1,285 unit tests, format, `image-zoom.spec.ts` 13 each in Edge and WebKit, the diff specs in Edge 81 passed and 1 skipped. Only one sentence of the documentation changed after them.
- For the PM before gate B: design decision 3 says sharp pixels above 200%; the code is now also sharp at exactly 100%. The planning text is corrected when the recheck passes. The measurement with the 5 MiB picture was not repeated.
- The PM confirmed the identity line with the script.

### 2026-12-29 14:36 · QA 3 triaged, a further fix round assigned

- QA-001 verified by QA's own comparison of painted pixels in Edge on Windows: no pixel differs at the screen scales 1, 1.25 and 1.5 in 172 states each, also in the window that failed before. At 1.75 and 2 the 51 and 155 differing pixels are the rounded lower corners of the frame over the picture; a user does not see them as a fault. The new test fails when the sharp pixels are removed.
- QA-022 verified: where no edge forces the picture, the detail stays within 0.68 pixel of the pointer; no assertion is weaker than before fix round 1.
- The focus ring drawn as a border looks right in the light and dark themes and with forced colours.
- QA-031, new, to fix: at a zoomed picture's upper or lower edge the plain wheel is often taken and nothing scrolls (at scale 1, lower edge, 30 of 41 window widths in QA's trial). QA names the cause in `move()` of `raster-view.ts`: the new place, not rounded, is compared with the drawn place, which is rounded. It comes from the rounding that the fixes of QA-001 use.
- QA-021, text only, second and last round: the sentence that one side opens as before is wrong for a wide picture with one side. The right rule: in a diff view wider than 980 pixels a fitted picture whose size the width limits opens larger.
- Named by QA, no finding: no test notices when only the offset of one eighth of a pixel is removed. The PM asks the developer for such a test in this round, or for a reason why the offset is not needed.
- Not verified: a real Mac, a real screen, the cost near 5 MiB.
- The PM read the report for private details; no hit.

### 2026-12-29 14:58 · Fix round handed off, recheck assigned

- QA-031: `move()` now compares the new place with the old place before rounding, with a limit of 0.01 pixel, so that small turns of a touchpad still move the picture. The developer says that only the wheel uses the answer: arrows and Left go by "larger than its frame", and a drag takes the same move. A new browser spec at the scales 1 and 1.25 failed on the old code and passes now.
- The offset of one eighth of a pixel is removed as not needed. The developer's comparison of painted pixels without it, Edge, 170 states for each scale: no pixel differs at 1, 1.25 and 1.5; 22 at 1.75 and 240 at 2, at most 2 and 4 in one state. Because the code of QA-001 changed again, QA compares the painted pixels once more.
- QA-021: `docs/architecture.md` and the comment in the styles give the rule that QA named.
- The developer's checks on Windows: build, 1,285 unit tests, format, `image-zoom.spec.ts` in WebKit 15 passed, the zoom, diff and keyboard specs in Edge 122 passed and 1 skipped.
- Named by the developer, no new test: a slow drag at an edge, and Left at the left edge.
- The PM confirmed the identity line with the script. This recheck also runs the full .NET suite, the full browser suite in Edge and the diff view in WebKit, as the last checks before acceptance.

### 2026-12-29 16:18 · QA 4: every rechecked finding verified

- QA-031 verified by QA's own trial on Windows: at 41 window widths and the scales 1, 1.25 and 1.5 the diff view scrolls on at both edges; inside the picture the wheel moves the picture and not the view. The new spec guards the fix through its case at scale 1; the case at 1.25 cannot fail on this code.
- QA-001 still verified without the offset: no painted pixel differs at 1, 1.25 and 1.5; at 1.75 and 2 only the rounded corners of the frame. QA-022 still verified: at most 0.55 pixel where no edge forces the picture.
- QA-021 verified. QA's note: the list after the rule holds for landscape pictures; the rule before it is right for every picture. The PM leaves the text.
- Arrows, Left, Escape and a drag at the edges behave as the specs say (QA's trial, scales 1 and 1.5). No spec covers a slow drag at an edge or Left at the left edge; QA's trial covers both once.
- Last full checks on this target, Windows: build with 0 warnings, the full .NET suite 1,259 passed, 1,285 unit tests of the interface, format, the full browser suite in Edge 716 passed and 127 skipped, the diff view specs in WebKit 83 passed and 1 skipped.
- Not verified: a real Mac, a real screen, a real touchpad, the cost near 5 MiB.
- The code analyzer last read the code before fix rounds 2 and 3, which changed `raster-view.ts` and `zoom.ts` again. The PM assigns it a short pass over that code, so that the final review of the `review` setting covers the last target.
- The PM read the report for private details; no hit.

### 2026-12-29 16:52 · Analysis 3 triaged, a fix round assigned

- The analyzer finds the code of fix rounds 2 and 3 clean: no leftover of the measuring code or of the offset, the border ring moves nothing, the paths for each event do less than before, no assertion is weaker. The rounding of the place stays: without it 2 of 52 states differ in WebKit for Windows at 1.5.
- ANALYSIS-031, to fix: a picture that fits its frame at its actual size shows 100%, but it is drawn smooth and by the styles, so on a scaled screen 10 to 30% of its pixels differ in most states (measured in Edge at 1.25 to 1.75, four small pictures). The 100% button does not help. The PM treats it as blocking, for the reason of QA-001: the user's screen is scaled, and a cropped screenshot often has such a size. It is the first round for this finding. The fix decides for each side, as the analyzer proposes.
- ANALYSIS-032 (the pointer zoom computes the share twice) and ANALYSIS-033 (the case at 1.25 of the wheel test cannot fail) are suggestions and deferred by the severity gate.
- While the analyzer ran, the PM marked tasks 1.1 to 2.4 and 2.6 done, added the keys to the README and one sentence to design decision 3 (sharp pixels also at exactly 100%); none of these files is in the review target. They are committed with the acceptance.
- Not verified by the analyzer: ANALYSIS-031 in WebKit, a real Mac, a real screen.
- The PM read the report for private details; no hit.

### 2026-12-29 17:24 · The fix of ANALYSIS-031 handed off, recheck assigned

- The developer draws a side that fits at its actual size by the transform with sharp pixels, each side on its own; the state stays fitted. Its comparison of painted pixels in Edge, small, mixed and large pictures at the scales 1 to 2: no pixel differs, but 16 of 19.4 million in the large states at 2. Two new cases of the painted test, a small picture with one side and two sides of which one fits, failed on the old code.
- Changed expectations, named by the developer: the small picture of `raster-view.spec.ts` now has a transform; `fitted` of `image-zoom.spec.ts` asks for none only below 100%. The reviewers check that nothing was weakened.
- Left open by the developer: in WebKit for Windows at 1.25 a picture whose size is not a whole number of screen pixels still differs (317 by 203: 1,220 pixels), and the spec leaves that case out. Sizing the box directly makes WebKit exact and breaks Edge. The PM accepts it, as for QA-001: a Mac's screens have the scales 1 and 2, where WebKit shows no difference, and the Windows app does not use WebKit. It goes into the known limits.
- The developer's checks on Windows: build, 1,285 unit tests, format, `image-zoom.spec.ts` in WebKit 15 passed, the zoom, diff and keyboard specs in Edge 122 passed and 1 skipped.
- The PM confirmed the identity line with the script.

### 2026-12-29 18:02 · Analysis 4 triaged, the user's answer on the keys, a fix round assigned

- ANALYSIS-031 verified by the analyzer's own probe in Edge on Windows, scales 1 to 2: no pixel differs in 1,361 states of four small pictures; with two sides of which one fits, 22 of 476 states differ by at most 4 pixels, all on the large side at 1.75 and 2. The fix is the simple way, the frame keeps its height, and nothing changed below 100%.
- ANALYSIS-041, new, to fix: `fitted` of `image-zoom.spec.ts` skips its check at 100%, so the test that the next file opens fitted passes also when the zoom stays; the analyzer proved it by breaking the reset. The app is right and a unit test still covers the reset. The PM fixes it, because no test is weakened by a fix.
- The limit in WebKit for Windows at 1.25 is wider than the developer described: it also concerns pictures of a whole size in some windows and after a resize. At 1, 1.5, 1.75 and 2 there is no such fault, so the PM's reason to accept it holds. The developer corrects the wording in `docs/architecture.md` and in the spec's comment.
- The user answered the open question on QA-004: Shift with the key named "=" and the number pad's plus and minus zoom too. The user has no number pad, so only tests cover those two keys.
- The PM read the report for private details; no hit.

### 2026-12-29 18:17 · The fix round handed off, rechecks assigned

- QA-004: the key map has two more default entries for zoom in, Shift with the key named "=" and the number pad's plus. The pad's plus types "+", which is the key map's separator, so it has the name `NumpadAdd`, shown as "Num +" and accepted in the key file; the developer says that it matched no key before, so no other command changes. The pad's minus already read as "-"; only tests were added. `keys.ts` did not change. The buttons still show "=" and "-".
- ANALYSIS-041: `fitted` has its old form and the icon is opened by a click. The developer broke the reset so that the next file keeps the zoom: the restored check failed and the loosened one passed; the break is removed.
- The wording of the WebKit limit is corrected in `docs/architecture.md` and in the spec's comment.
- The developer's checks on Windows: build, 1,290 unit tests, format, `image-zoom.spec.ts` in WebKit 15 passed, the zoom, diff and keyboard specs in Edge 137 passed and 1 skipped.
- Not verified by the developer: a real number pad, a layout that types "+" on another key.
- The PM confirmed the identity line with the script; the target has 16 files now, because `keymap.spec.ts` changed.

### 2026-12-29 20:12 · Last rechecks triaged, the change accepted

- ANALYSIS-041 verified by the analyzer: with the zoom kept for the next file, the test now fails at the restored check. The wording of the WebKit limit is true to its measurement.
- The key map, by the analyzer: over 15,328 made key events on both systems no existing key resolves in another way; only the number pad's plus gets a name, and its old name matched nothing. `NumpadAdd` is an ordinary named key for parsing, keycaps, the key file, `keyMapProblems` and the shortcuts screen. ANALYSIS-051, a suggestion: the name is set by a condition in `strokeOf`, while `keyName` of `platform.ts` owns the key names. Deferred.
- QA-004 verified by QA's own trial on Windows: the new keys zoom only while a picture is shown and the diff or a zoom button has the focus; text fields type them; text diffs ignore them; the shortcuts screen lists them; a key file changes or removes them, and a clash is reported.
- Regression by QA: small pictures at the right place and size in 180 side checks; painted pixels exact in Edge at 1, 1.25 and 1.5; QA-001, QA-022 and QA-031 still hold. In this run WebKit did not show the known limit at any scale.
- Last full checks on this target, Windows, by QA: build, the full .NET suite 1,259 passed, 1,290 unit tests of the interface, format, the full browser suite in Edge 716 passed and 127 skipped, the diff specs in WebKit 83 passed and 1 skipped.
- Acceptance by the PM: every task has evidence; the PM looked at the developer's pictures of the fitted picture, the actual size and the detail. PM tasks 2.5 and 2.6 are done: the roadmap's row, and the keys in the README. Design decision 3 has one added sentence, on sharp pixels at exactly 100%; the user sees it at gate B.
- Both changes touch `overlays/actions.ts`, `overlays/keymap.ts` and "The keyboard" of `docs/architecture.md`. Step 10b merges first; this branch is then moved onto `main`, and the unit tests, the format check and the keyboard and zoom specs run again on the result before the trial package.
- Not verified: a real Mac, the real window, a real screen, touchpad and number pad, a layout that types "+" on another key, the cost near 5 MiB with the larger frame.
- The PM read both reports for private details; no hit.

### 2026-12-29 21:12 · Step 10b is on `main`; the branch moved onto it; CI-001 assigned

- Step 10b is merged into `main` and archived (`61d7a12`). An earlier merge of its branch into this one (`9800cd5`) was pushed at 20:25. `main` is now merged into this branch as `a14978c`; the one conflict was the roadmap's table, where the row of step 10b comes from `main` and the row of step 10c from this branch. The target against `main` has the same 16 files.
- Validate run 52606710406 on `9800cd5`: the macOS job got no runner. The Windows job failed in one browser test of 730, in Edge: `image-zoom.spec.ts`, "at a screen scale of 1.5 the actual size is painted pixel for pixel in a diff view that scrolls", at the check "after a scroll of the diff view", with 30,710 differing pixels after 15 seconds. The case at 1.25 passed. QA's last run of this test here passed, before the merge of step 10b.
- CI-001, a warning that blocks: a red run is a finding of the change, and the test guards the scenario of sharp pixels at the actual size. Not known yet: whether the merge of step 10b changed the layout that the test stands on, whether the hosted machine paints in another way, or whether the product has a fault. Assigned to the developer as a bounded investigation with a fix. Fix round 1 of this finding.
- The user's approval at gate B had the condition that the checks pass after the move onto step 10b. It does not hold yet, so no merge.

### 2026-12-29 21:48 · The fix of CI-001 handed off, recheck assigned

- The developer could not make the test fail at the usual layout here (1.25 and 1.5, five runs each). With small shifts of the layout by fractions of a pixel at 1.5 the unchanged test failed at the same check, with about 70,500 differing pixels, and with 1 pixel in two other cases.
- Cause, by the developer's measurement: in the large failures the picture was painted exactly, two screen pixels lower than the layout said; the helper looked only one pixel around. Over 600 more states every one had an exact place within one pixel across and two up or one down. The failures of 1 pixel were at the rounded bottom corner of the side's card.
- Change, in `ui/e2e/pictures.ts` only: the helper `painted` looks two pixels around and stops at an exact place, and compares only above the card's rounded corners. The expected count stays 0. No product change.
- With the product broken the test still fails: a picture scaled by 1.001, and smooth painting with a shift of 0.3 px. With the old focus ring put back it passes, with the new helper and with the old one, so at today's layout the test does not guard that earlier fault.
- Hypotheses that are not proven: that the browser rounds the scrolled layers each on its own, and that the hosted failure has this cause; its count was 30,710, and no picture of it is at hand.
- The developer's checks on Windows: build, the two scale tests five times each 10 passed, `image-zoom.spec.ts` in Edge 15 passed and in WebKit 15 passed, format.
- The PM confirmed the identity line with the script; one file differs from the earlier target.

### 2026-12-29 23:20 · CI-001 verified by QA, the branch pushed

- QA made the failure again at scale 1.5 with a shift of 0.625 px: the old helper counts 67,518 differing pixels, the new one 0; the picture is painted exactly, two screen pixels from where the layout says. QA's own breaks still fail the new helper in that state: a picture scaled by 1.001 and by 0.999, and smooth painting with a shift of 0.3 px.
- What the user sees there, by QA's picture and measurement and by the PM's look at the picture: nothing. The whole card is painted off its rectangle together with the picture; no gap and no cut row.
- The rows beside the rounded corners are under 2% of the compared pixels; the test compares 19,257 to 455,676 pixels, far above its floor of 3,000. A fault only in those rows would not be seen.
- After the move onto step 10b, Windows, by QA: build, the two scale tests five times each 10 passed, the zoom, diff, keyboard and side panel specs in Edge 88 passed and 1 skipped, 1,327 unit tests of the interface, format, the full .NET suite 1,260 passed, hygiene with no hit. QA's own trial of the zoom with collapsed panels, at scales 1 and 1.5: the fit, the actual size, and both sides together behave as the specs say.
- Not run after the move: the full browser suite here (the hosted check runs it; on the merged content it had 729 of 730) and WebKit (only a test helper changed; the developer ran the zoom spec in it, 15 passed).
- Not proven: that the hosted failure had this cause; QA did not get its count of 30,710 either. The next hosted run is the evidence. One break of QA's, the CSS property `scale` at 1.001, was not caught, because the compared pixels were still the source's pixels one to one.
- A weak place of the test, older than this fix: with the old focus ring put back it passes, so at today's layout it does not guard the fault of ANALYSIS-031. Goes to the follow-ups.
- The PM read the new report and the helper's new text for private details; no hit. The condition of gate B, passing checks after the move, holds for the checks on this computer; the hosted run is still to come.

### 2026-12-29 23:55 · The hosted check failed again; CI-001 open again, fix round 2

- Validate run 52635125040 on `7c01b48`: the macOS job passed, with the full browser suite in WebKit. The Windows job failed in the same test at the same check with the same count, 30,710 differing pixels; 729 passed. The same count in two runs says that the hosted machine does this every time, and that the first correction did not meet its cause. The developer's and QA's hypothesis is disproved. The wider search of the helper stays: QA showed a real state that needs it.
- Fix round 1 of CI-001 failed. The finding is `reported` again and assigned for round 2, the last by the profile's `fixRounds`.
- This time the PM took the files that the run kept, into a temporary folder outside the repository: the picture at the failure, the page's state and the trace of the failed test. In the picture the After side looks sharp to the eye; the hosted machine has another git version and may paint without a graphics card and with other fonts.

### 2026-12-30 00:32 · Fix round 2 of CI-001 handed off, recheck assigned

- What the 30,710 pixels are, from the hosted run's files: the trace holds the hosted source pictures; every screen row of the failure picture equals a row of the source exactly, but from one screen row on the rows stand one further, so one row of the picture is painted twice. Nothing is blended. The count is the text pixels on one side of that seam.
- Made again here: Edge started without the graphics card fails the unchanged test at 1.5 with the same 30,710 and passes at 1.25, with the same scroll place and height as in the hosted trace. With the graphics card the count is 0. So it is a fault of the product on a computer that paints without a graphics card, not a fault of the comparison.
- Cause, by the developer's probes: without the graphics card the placed picture is painted into the layer of the scrolling diff view and gets the doubled row; a content height of 881 px failed at every scroll place and 882 px passed. Hypothesis, not confirmed: the seam is where two of the tiles that the browser paints in meet.
- Change: `raster-view.scss` gives a placed picture with sharp pixels (100%, and above 200%) a layer of its own, by `will-change: transform`. Over five screen scales, three window sizes and several scroll places 85 of 85 states were exact with and without the graphics card; before, 3 of 85 failed without it. `backface-visibility` was tried and rejected: it failed 34 of 85. The helper's change of round 1 stays; the tests did not change.
- The developer's checks on Windows: build, the two scale tests five times each 10 passed, the same without the graphics card 10 passed, `image-zoom.spec.ts` in Edge 15 passed with and without the graphics card and in WebKit 15 passed, `code-diff-view.spec.ts` 26 passed and 1 skipped, 1,327 unit tests, format.
- Not verified by the developer: the hosted run, the real window, macOS, memory and speed with a very large picture at 800%. On a computer with a graphics card no test here catches this fault; only a run without one, as the hosted check, guards it.
- The PM's concerns for the recheck: the user's computer has a graphics card, so the fault never showed there, while the correction changes how the picture is painted there too. QA measures what the layer costs with a large picture and looks at the sharp steps.
- The PM confirmed the identity line with the script.

### 2026-12-30 02:30 · CI-001 verified by QA after round 2, the branch pushed

- QA, on Windows: without the graphics card the build without the correction fails the test at 1.5 in 5 of 5 runs with 30,710 pixels, and the corrected one passes 10 of 10. "Without the correction" was the corrected build with the style taken back by an injected rule, not a build of its own.
- With the graphics card, which is how the user's computer paints: 100% and the sharp steps are exact at the screen scales 1 to 2; the one difference is a truer top row of the picture. Moves and zoom steps are clean at scale 1; at 1.5 QA could judge only still pictures. The fitted picture and the smooth steps are not reached by the rule.
- QA-071, a suggestion: without the graphics card at 1.5, some states at 400% and 800% that were exact are now off by one screen pixel in one block (6 of 16 and 3 of 8), while 600% got better (16 of 16 before, 6 of 16 now) and 300% is as often wrong as before with less of the picture. It does not happen with the graphics card. Deferred by the severity gate, as a known limit: painting without a graphics card is a case the user does not have.
- QA-072, a suggestion: with two pictures of 4000 by 3000 at a sharp step the graphics process holds about 35 to 95 MB more; the times of a zoom step and a move did not change. `docs/architecture.md` does not say so, and its sentence that headless Edge draws without the graphics processor differs from what QA saw. Deferred; a sentence for the architecture text goes to the follow-ups. The PM accepts the memory as routine: it is held only while a large picture is shown with sharp pixels.
- QA's checks: build, `image-zoom.spec.ts` and `code-diff-view.spec.ts` in Edge and in WebKit for Windows, 41 passed and 1 skipped in each, 1,327 unit tests, format, hygiene with no hit. The full .NET suite is carried forward from `qa-006` (1,260 passed): since then one style file changed, which no .NET test reads. The full browser suite runs in the hosted check.
- Not verified: the hosted run, the real window, a real screen, a real Mac, the screen scales 1.25, 1.75 and 2 without the graphics card, frames in motion at 1.5.
- The PM looked at QA's picture of the seam and read the report and the new style comment for private details; no hit.

### 2026-12-30 03:05 · The hosted check: CI-001 holds; two other tests failed, one on each system

- Validate run 52662575764 on `ea95bd1`, first attempt. The zoom test of CI-001 passed on Windows, so the cause of round 2 was the hosted one. CI-001 stays verified.
- CI-002, Windows, Edge: `code-diff-view.spec.ts:941`, "after Show all on the last run of a file the focus stays in the list and Tab does not move the view up". The wait for the view to stand at its end did not come true in 15 seconds. 729 passed.
- CI-003, macOS, WebKit: `changed-files.spec.ts:275`, "in the tree the arrow keys fold and unfold folders and move between a folder and its files". After Left on a file the folder did not get the cursor in 15 seconds. 724 passed.
- Both tests are of earlier steps. Both passed in the two hosted runs before on this branch, on `main` with step 10b, and CI-002's spec passed here in Edge and in WebKit on this very target (`qa-007`). Between the last run and this one the branch got one style rule, for a zoomed picture, which neither test shows. So the PM reads both as tests that do not hold on a slow machine, not as faults of this change; this is a reading, not proven. The change does touch the diff view's files, so CI-002 is the less certain of the two.
- The run's kept files are in a temporary folder outside the repository. The PM started one rerun of the failed jobs, as evidence only: a second failure of the same test would say that it is not chance. The run was red, so a green rerun does not by itself allow the merge: the user decides.

### 2026-12-30 03:47 · The rerun passed on both systems

- The second attempt of Validate run 52662575764 on `ea95bd1` passed on Windows and on macOS, with the full browser suite on both and the same code. So CI-002 and CI-003 each failed once and passed once: tests that do not hold on the hosted machines, by this evidence. The cause of each is not looked for yet.
- The user's rule since step 8d: a browser test that fails once fails Validate. So the PM does not merge on the green rerun alone and asks the user, with the recommendation to merge and to give the two tests a follow-up.

### 2026-12-30 07:56 · The user approved the merge

- The user answered yes to the merge with CI-002 and CI-003 recorded as a follow-up. Both are deferred; their cause is still not looked for.
- Not approved and not asked: a release.

### 2026-12-30 07:57 · Merged and archived

- Merged into `main` as `d4f941a`, in a temporary worktree, because another session works in the main checkout.
- Archived as `2026-12-30-zoom-images`. The five requirements of the change are added to the main spec `code-diff-view`.
- The roadmap has the row and the completion note of step 10c with the follow-ups; the Mac checklist has the step's items.

### 2026-12-30 08:40 · Pushed, the hosted check on `main` passed, cleaned up

- `main` pushed with the closing commit `2d79a90`. Validate run 52707347841 on it passed on Windows and on macOS at the first attempt, with the full browser suite on both; CI-002 and CI-003 did not show.
- Removed: the change's worktree, its branch local and remote, the trial folder and the kept files of the hosted runs.
- No release was asked for or made.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| QA-003 | With two sizes, a zoom step goes by one side and moves the other the wrong way | [the roadmap](../../../../../docs/roadmaps/v1.md), the completion note of step 10c |
| ANALYSIS-002 to ANALYSIS-009, ANALYSIS-032, ANALYSIS-033, ANALYSIS-051 | Suggestions on the code's structure and tests | [the roadmap](../../../../../docs/roadmaps/v1.md), the completion note of step 10c |
| Test | The scale tests pass with the old focus ring put back, so they do not guard the fault of ANALYSIS-031 at today's layout; a picture enlarged by the CSS property `scale` at 1.001 is not caught | [the roadmap](../../../../../docs/roadmaps/v1.md), the completion note of step 10c |
| QA-071 | Without a graphics card at the screen scale 1.5 some sharp steps (300% to 800%) have one block that is one screen pixel narrower | [the roadmap](../../../../../docs/roadmaps/v1.md), the completion note of step 10c |
| QA-072 | The picture's own layer holds about 35 to 95 MB more graphics memory with two large pictures; a sentence for `docs/architecture.md`, and its sentence on headless Edge and the graphics processor to check | [the roadmap](../../../../../docs/roadmaps/v1.md), the completion note of step 10c |
| Measurement | The cost of the largest zoom with a picture near 5 MiB in the larger frame | [the roadmap](../../../../../docs/roadmaps/v1.md), the completion note of step 10c |
| CI-002, CI-003 | Two browser tests of earlier steps that each failed once in the hosted check and passed in the rerun: find the cause and make them reliable | [the roadmap](../../../../../docs/roadmaps/v1.md), the completion note of step 10c |

## Completion

- Current reports: `qa-007.md` for the fix of CI-001; `qa-006.md` for the checks after the move onto step 10b; `qa-005.md` and `analysis-005.md` for the rest
- Acceptance: accepted by the PM on 2026-12-29; gate B passed on 2026-12-29, with the condition of passing checks after the move onto step 10b
- Findings: 10 verified, 1 duplicate, 16 deferred: 14 suggestions, and CI-002 and CI-003 by the user's decision
- Gaps not verified: a real Mac, the real window, a real screen, touchpad and number pad, the cost near 5 MiB with the larger frame, the cause of CI-002 and CI-003
- Commit: the merge `d4f941a` in `main`. CI run of the branch: Validate run 52662575764 on `ea95bd1`, red on the first attempt (CI-002, CI-003), green on the rerun on Windows and macOS. CI run on `main`: Validate run 52707347841 on `2d79a90`, passed on both systems
- Trial package: built from `476f86f` as a development build into a temporary folder; removed at the close
- OpenSpec tasks: all 10 done
