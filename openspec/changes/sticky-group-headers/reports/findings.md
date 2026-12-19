# Findings: sticky-group-headers

## Gates

- Gate A: the user asked for sticky Staged and Unstaged headers on 2026-12-19 and agreed to build them as a small step before the first beta ("yes to both"); the PM wrote this plan the same day without design file (a style change).
- Gate B: waits for the user's trial.

## Assignments and reservations

| Assignment | Role | Client | Model | Scope | Report | IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code | none: role default | Tasks 1.1–1.2; trial package | inline handoff | none | Received |
| QA 1 | QA | Claude Code | none: role default | Completion; full browser suite once at 4 workers and below-normal priority; target after the PM's commit | `qa-001.md` | QA-001–020 | Assigned |
| Analysis 1 | Code analyzer | Claude Code | none: role default | The list's new scroll tracking and overlay header | `analysis-001.md` | ANALYSIS-001–020 | Assigned |

## Summary

| ID | Source | Task, requirement | Severity | Valid | Status | Fix | Verification |
| --- | --- | --- | --- | --- | --- | --- | --- |

## Finding details and history

### Build 1

`position: sticky` cannot work because the list is virtual and drops rows out of view, so the list tracks its scroll position and draws the current group's header over the list (opaque, inside the border, left of the scrollbar), from the same template, only once the real header has scrolled away; the next header pushes it out. Keyboard reveal keeps a row clear below it. Six browser tests in `sticky-group-headers.spec.ts` (both scenarios in the list and the tree, Stage all from the pinned header, ArrowUp, light and dark). The spec example used 3 staged files, which cannot reach the top; the developer used 60 and the PM corrected the scenario. Developer checks on Windows: interface 751, format, Release build 0 warnings, the specs of every view the list appears in 188 passed, 33 skipped in Edge and in WebKit for Windows (both engines at once, 3 workers each, while the user reported the machine lagging; the PM lowered the session's test processes' priority). Package `switchyard-0.1.0-f0801a0-modified-win-x64` with `trial-step7a`, smoke run passed. The PM looked at `dev-001-list-light`: the Unstaged header with "200 files" and Stage all stays pinned over the scrolled rows. Handed off at `head=f0801a0 baseline=f0801a0 files=4 diff=e3b48c1965c7 untracked=1/f418f4807ce4`.

## Completion assessment

Not yet assessed.
