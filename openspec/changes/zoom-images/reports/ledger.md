Ledger format: 1

# Ledger: zoom-images

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-29 11:47
- Stage: 2. Build, fix round 1 for ANALYSIS-001 and QA-001
- Target: the dirty tree on `930f0ca`: `files=15 diff=9c74c4577091 untracked=9/f19f55a333ec`
- Waiting for the user: nothing
- Next: when the developer hands off, QA rechecks QA-001 and the code analyzer ANALYSIS-001, with the regression tests of the diff view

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

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | developer | Claude Code / claude-sonnet-5-6 (role default) | none | Group 1: 1.1-1.4, 2.1-2.4 | `930f0ca` | 2026-12-29 09:39 | 2026-12-29 11:11 | done: all tasks of group 1; its checks passed on Windows | 15 changed and 9 new files; 6 pictures in `screenshots/` | none |
| 2 | qa | Claude Code / claude-sonnet-5-6 (role default) | none | Final review of the change; full .NET suite, full browser suite in Edge, the diff view in WebKit | `930f0ca`, `diff=9c74c4577091` | 2026-12-29 11:11 | 2026-12-29 11:47 | done: 2 warnings, 2 suggestions; every check passed on Windows; identity unchanged | `reports/qa-001.md`, `screenshots/qa-001-*` | QA-001 to QA-020 |
| 3 | code-analyzer | Claude Code / claude-opus-5-6, effort high (role default) | none | Final review of the change | `930f0ca`, `diff=9c74c4577091` | 2026-12-29 11:11 | 2026-12-29 11:39 | done: 1 warning, 9 suggestions; identity unchanged | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-020 |
| 4 | developer | Claude Code / claude-sonnet-5-6 (role default) | none | Fix round 1: ANALYSIS-001 with QA-002, QA-001, ANALYSIS-010 | `930f0ca`, `diff=9c74c4577091` | 2026-12-29 11:47 | | running | implementation in the permitted paths | none |

## Findings

Open 3 · deferred 10 · verified 0 · dismissed 0 · duplicate 1

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | analysis-001 | 1.2; design decision 1 | warning | yes: the goal of the step | assigned | developer | |
| QA-001 | qa-001 | 1.2; "Zoom into image previews", actual size | warning | yes: a scenario fails at the user's screen scale | assigned | developer | |
| ANALYSIS-002 | analysis-001 | group 1 | suggestion | no | deferred | PM | |
| ANALYSIS-003 | analysis-001 | group 1 | suggestion | no | deferred | PM | |
| ANALYSIS-004 | analysis-001 | group 1 | suggestion | no | deferred | PM | |
| ANALYSIS-005 | analysis-001 | group 1 | suggestion | no | deferred | PM | |
| ANALYSIS-006 | analysis-001 | group 1 | suggestion | no | deferred | PM | |
| ANALYSIS-007 | analysis-001 | group 1 | suggestion | no | deferred | PM | |
| ANALYSIS-008 | analysis-001 | group 1 | suggestion | no | deferred | PM | |
| ANALYSIS-009 | analysis-001 | group 1 | suggestion | no | deferred | PM | |
| ANALYSIS-010 | analysis-001 | 2.2 | suggestion | no | assigned | developer | |
| QA-002 | qa-001 | 1.2; design decision 1 | warning | yes | duplicate of ANALYSIS-001 | PM | |
| QA-003 | qa-001 | 1.1; design decision 3 | suggestion | no | deferred | PM | |
| QA-004 | qa-001 | 1.4; design decision 2 | suggestion | no | deferred | PM | |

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

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none
- Acceptance: not started
- Findings: none
- Gaps not verified: everything
- Commit: plan only, not pushed, and its CI run: not run
- OpenSpec tasks: none done
