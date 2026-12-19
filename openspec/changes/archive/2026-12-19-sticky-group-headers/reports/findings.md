# Findings: sticky-group-headers

## Gates

- Gate A: the user asked for sticky Staged and Unstaged headers on 2026-12-19 and agreed to build them as a small step before the first beta ("yes to both"); the PM wrote this plan the same day without design file (a style change).
- Trial 1 on 2026-12-19: the user said the package looks good and saw a small gap between the pinned header and the list's border (TRIAL-001), which Build 3 fixes; the PM takes "looks good" as the merge approval once the gap is closed. Nothing is pushed.
- Gate B: after Build 4 the user re-checked the package on Windows, said it looks good now, and approved the merge into the local `main` on 2026-12-19. Nothing is pushed.

## Assignments and reservations

| Assignment | Role | Client | Model | Scope | Report | IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code | none: role default | Tasks 1.1–1.2; trial package | inline handoff | none | Received |
| Build 4 | Developer | Claude Code | none: role default | TRIAL-001 reproduced from the user's pictures, a test that fails before | inline handoff | none | Received |
| Build 3 | Developer | Claude Code | none: role default | TRIAL-001: the gap around the pinned header, at below-normal priority | inline handoff | none | Received, partial: not reproduced |
| Build 2 | Developer | Claude Code | none: role default | ANALYSIS-001, 003, 007, 008, at below-normal priority with 2 workers | inline handoff | none | Received |
| QA 1 | QA | Claude Code | none: role default | Completion; full browser suite once at 4 workers and below-normal priority; target after the PM's commit | `qa-001.md` | QA-001–020 | Stopped by the PM at the user's word before any result: the user did not want another full run and asked that no new activity start |
| Analysis 1 | Code analyzer | Claude Code | none: role default | The list's new scroll tracking and overlay header | `analysis-001.md` | ANALYSIS-001–020 (009–020 unused) | Received |

## Summary

| ID | Source | Task, requirement | Severity | Valid | Status | Fix | Verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 1.1 | warning | Yes: every scroll frame re-renders all visible rows while a header is pinned (measured, jsdom) | verified | Build 2 | Developer's fails-without-fix runs for 001 and 003; the PM read the diff; no separate review at the user's wish |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | Older code | suggestion | No: the context menu target is rebuilt per marked row; older than this step | deferred | Follow-up | Recorded |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 1.1 | warning | Yes: the mouse wheel does nothing over the pinned header (from the code) | verified | Build 2 | Developer's fails-without-fix runs for 001 and 003; the PM read the diff; no separate review at the user's wish |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 1.1 | suggestion | No: two scans of the rows per offset | deferred | Follow-up | Recorded |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | 1.1 | suggestion | No: measuring on every scroll event | deferred | Follow-up | Recorded |
| TRIAL-001 | User trial 1 | 1.1 | warning | Yes: a small gap between the pinned header and the list's border shows rows through it (likely ANALYSIS-006 at the user's display scaling) | verified | Builds 3 and 4 | Build 4's test fails on the Build 2 package and passes on Build 3's code; the PM compared the before and after corner pictures; the user re-checks |
| ANALYSIS-006 | [Analysis 1](analysis-001.md) | 1.1 | suggestion | No: a possible 1 px edge at fractional zoom; the header over macOS overlay scrollbars goes to the friend's checklist | deferred | Follow-up | Recorded |
| ANALYSIS-007 | [Analysis 1](analysis-001.md) | 1.1 | suggestion | Yes, taken: hide the pinned copy from screen readers and keep focus in the list on a click on its text | verified | Build 2 | Developer's fails-without-fix runs for 001 and 003; the PM read the diff; no separate review at the user's wish |
| ANALYSIS-008 | [Analysis 1](analysis-001.md) | 1.2 | suggestion | Yes, taken: run the behavior tests once, not per theme (fewer browser tests) | verified | Build 2 | Developer's fails-without-fix runs for 001 and 003; the PM read the diff; no separate review at the user's wish |

## Finding details and history

### Build 1

`position: sticky` cannot work because the list is virtual and drops rows out of view, so the list tracks its scroll position and draws the current group's header over the list (opaque, inside the border, left of the scrollbar), from the same template, only once the real header has scrolled away; the next header pushes it out. Keyboard reveal keeps a row clear below it. Six browser tests in `sticky-group-headers.spec.ts` (both scenarios in the list and the tree, Stage all from the pinned header, ArrowUp, light and dark). The spec example used 3 staged files, which cannot reach the top; the developer used 60 and the PM corrected the scenario. Developer checks on Windows: interface 751, format, Release build 0 warnings, the specs of every view the list appears in 188 passed, 33 skipped in Edge and in WebKit for Windows (both engines at once, 3 workers each, while the user reported the machine lagging; the PM lowered the session's test processes' priority). Package `switchyard-0.1.0-f0801a0-modified-win-x64` with `trial-step7a`, smoke run passed. The PM looked at `dev-001-list-light`: the Unstaged header with "200 files" and Stage all stays pinned over the scrolled rows. Handed off at `head=f0801a0 baseline=f0801a0 files=4 diff=e3b48c1965c7 untracked=1/f418f4807ce4`.

### Analysis 1 and triage

[Analysis 1](analysis-001.md) matched the target. The group edges and push-out (measured on 20,002 rows), `reveal` in both directions, cleanup, ids and focus order are correct, and every browser assertion can fail. Triage by the PM on 2026-12-19: 001, 003, 007 and 008 for one small fix round, which waits for the user's go, because the user asked that no new activity start; 002, 004, 005 and 006 deferred.

### Build 2

The user said to complete the round without using all the resources. ANALYSIS-001: `sticky` has an equality, so scrolling inside a group refreshes no rows; a new unit test fails with the equality removed. ANALYSIS-003: the pinned header passes the wheel to the list (`scrollBy`, line and page modes); a browser test with `page.mouse.wheel` over it failed with the binding removed and a rebuild. ANALYSIS-007: the pinned copy is `aria-hidden` and a mousedown on it keeps focus in the list; Stage all from it still works. ANALYSIS-008: the behavior tests run once, the opacity check and picture per theme, plus a check of a header partly pushed out. Developer checks on Windows, all at below-normal priority: interface 752, format, Release build 0 warnings, `sticky-group-headers`, `changed-files*`, `stage-and-commit*`, `all-files` 110 passed, 16 skipped in Edge with 2 workers, `sticky-group-headers` 6 passed in WebKit for Windows. Package `switchyard-0.1.0-0d77476-modified-win-x64` with `trial-step7a`, smoke run passed. The PM read the diff and stopped the agent's leftover background work. The stopped QA 1 had left four pictures and an evidence folder without a report; the PM removed them as unreviewed.

### Build 3

The developer could not reproduce the gap in headless Edge or WebKit for Windows at 1.25 and 1.5 scaling: old and new corner pictures were pixel-identical in the samples taken. The pinned header was still moved onto the list's padding box with no 1 px constants (the border and radius moved to the list's host, the width taken from the content's exact rectangle); edge tests at 1.25 and 1.5 pass in Edge within 0.01 px and in WebKit within one device pixel (WebKit places the edges about 0.3 px off, before and after), but they also pass on the old code, so they guard nothing yet. Interface 752, format, `sticky-group-headers` 10 passed in each engine, `changed-files*` 20 passed in Edge, all at below-normal priority. Package `switchyard-0.1.0-07537c6-modified-win-x64`, launcher updated, smoke test passed. The user then sent two pictures (`screenshots/trial-001-gap*.png`).

### Build 4

The gap is one device pixel at the user's 150% scaling, enlarged by the zoom: the old code drew the border on the scroll viewport, which Chromium snaps to one device pixel (0.667 CSS px), while the pinned header sat 1 CSS px inside, so a row of the scrolled list showed between them. Reproduced in the packaged app's real window at 150% and in headed Edge at scales 1 to 2 with fractional panel offsets on the Build 2 package (2 to 5 of 11 offsets per scale); 0 of 11 with Build 3's placement. Headless runs missed it because emulated scaling does not snap borders and `clientTop` rounds. Build 3's code is kept; the spec's edge tests now start Chromium with `--force-device-scale-factor=1.5`, compare against the border's computed width and check the corner's pixels at two scroll offsets; they fail on the Build 2 package (0.333 px) and pass on the new code. Developer checks on Windows at below-normal priority: interface 752, format, Release build 0 warnings, `sticky-group-headers` 8 passed in Edge and in WebKit for Windows, `changed-files*` 20 passed in Edge, smoke test passed; package `switchyard-0.1.0-07537c6-modified-win-x64` overwritten, launcher unchanged. The PM compared the zoomed corners from the real window at 150%: before, a thin line with the tops of the row's letters between border and header; after, none. The user's pictures were most likely from the Build 2 package. The PM stopped the agent's leftover background work.

## Completion assessment

All tasks are complete on 2026-12-19 at `16948e5`. Every finding is verified or deferred (ANALYSIS-002, 004, 005, 006 as follow-ups). Review: Analysis 1 ran; QA 1's full run was stopped at the user's word, and the user chose the views' own specs at low priority instead, with one full run on `main` before the first beta. Checks on Windows: interface 752, format, Release build 0 warnings, the specs of the views the list appears in, in Edge, and `sticky-group-headers` in WebKit for Windows. Not verified: macOS, where the pinned header with overlay scrollbars goes to the friend's checklist.
