# Findings: sticky-group-headers

## Gates

- Gate A: the user asked for sticky Staged and Unstaged headers on 2026-12-19 and agreed to build them as a small step before the first beta ("yes to both"); the PM wrote this plan the same day without design file (a style change).
- Gate B: waits for the user's trial.

## Assignments and reservations

| Assignment | Role | Client | Model | Scope | Report | IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code | none: role default | Tasks 1.1–1.2; trial package | inline handoff | none | Received |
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

## Completion assessment

Not yet assessed.
