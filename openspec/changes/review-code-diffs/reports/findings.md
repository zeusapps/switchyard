# Findings: review-code-diffs

Orchestrator-owned ledger. Preserve entries and dated history.

## Current orchestrator

- Client / version: Codex CLI 0.177.3
- Session identity: 01a26a6c-8dee-7ed1-85eb-89b824a8dd8c
- Since (UTC): 2026-12-12 13:25
- Previous owner: Codex CLI 0.177.3, 2026-12-12 resumption from d3a8135, following [Claude's handoff](handoff-2026-12-11.md). User directed resumption at the pending first-commit fix. D3 identity unchanged.
- Status: paused at the user's request after the 2026-12-12 Windows trial. No implementation in this planning pass.

## Gates

| Gate | Date (UTC) | Decision |
| --- | --- | --- |
| A | 2026-12-11 | The user approved the plan as proposed, including the diff in place of the graph, Shiki for highlighting, changed-word marks, the ignore-whitespace switch, and speed measured on generated files. |

## Assignments and reservations

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D1 | developer | Claude Code 2.1.346 / claude-sonnet-5-5 | none: role default | 1.1-1.5, baseline 3c10a09 (scoped paths clean: diff=e3b0c44298fc untracked=0) | none | none | returned; Windows restore, build, 288 tests and scoped format passed; macOS not run; target files=20 diff=65e7c0b9410f untracked=14/65d1fb9d18b1; nine deviations accepted and recorded as design decision 12 |
| Q1 | qa | Claude Code 2.1.346 / role default | none: role default | milestone review of group 1 (1.1-1.5), D1 target | `reports/qa-001.md` (no screenshots: no interface in this group) | QA-001 to QA-019 | returned; claude-sonnet-5-5; identity matched before and after; hygiene passed; 288 tests, build and format passed on Windows; live probes on Windows; macOS not performed; no findings, 001 to 019 unused |
| A1 | code-analyzer | Claude Code 2.1.346 / role default | none: role default | milestone review of group 1 (1.1-1.5), D1 target | `reports/analysis-001.md` (saved by the orchestrator: client refused the write), `reports/analysis-001-probes.txt` | ANALYSIS-001 to ANALYSIS-019 | returned; claude-opus-5-5; identity matched before and after; build, 79 scoped tests and format passed on Windows; probes on Windows only; 006 to 019 unused |
| D2 | developer | Claude Code 2.1.346 / claude-sonnet-5-5 | none: role default | 2.1, baseline d882d12 (group 1 checkpoint; tree clean) | none | none | returned; Windows build, 298 tests and format passed; macOS not run; target files=3 diff=e4976e386300 untracked=2/96eeb6093941; no deviation from decision 10 |
| Q2 | qa | Claude Code 2.1.346 / role default | none: role default | milestone review of group 2 (2.1), D2 target | `reports/qa-002.md` | QA-020 to QA-039 | returned; claude-sonnet-5-5; identity matched before and after; hygiene passed; 298 tests, build and format passed on Windows; live headless probes on Windows; 409 on new routes and live 500 not performed; macOS not performed; QA-020 and QA-021 (suggestions), 022 to 039 unused |
| A2 | code-analyzer | Claude Code 2.1.346 / role default | none: role default | milestone review of group 2 (2.1), D2 target | `reports/analysis-002.md` (saved by the orchestrator: client refused the write), `reports/analysis-002-probes.txt` | ANALYSIS-020 to ANALYSIS-039 | returned; claude-opus-5-5; identity matched before and after; build, 11 scoped tests and format passed on Windows; probes on Windows only; ANALYSIS-020 to 023 (suggestions), 024 to 039 unused |
| D3 | developer | Claude Code 2.1.346 / claude-sonnet-5-5 | none: role default | 3.1-3.3, baseline cf13f8c (group 2 checkpoint; tree clean) | `screenshots/dev-d3-*.png` | none | returned; Windows: 210 unit, 299 .NET, 112 of 114 e2e then the failing long-message test fixed and rerun, layout drag-save timing test passed 4 of 4 on repeat; macOS not run; target files=45 diff=9064da69bca3 untracked=20/bb9029760da5; backend preference fields added (accepted); PM reviewed the eight screenshots |
| Q3 | qa | Claude Code 2.1.346 / role default | none: role default | milestone review of 3.1-3.3, D3 target | `reports/qa-003.md`, `screenshots/qa-003-*.png` | QA-040 to QA-059 | interrupted by the user's usage limit before writing anything; resumed after the reset; stopped by the PM at the user's request (weekly limit near) before writing anything; target unchanged; reservation stands for the replacement agent (see handoff-2026-12-11.md) |
| A3 | code-analyzer | Claude Code 2.1.346 / role default | none: role default | milestone review of 3.1-3.3, D3 target | `reports/analysis-003.md` | ANALYSIS-040 to ANALYSIS-059 | interrupted by the user's usage limit before writing anything; resumed after the reset; stopped by the PM at the user's request (weekly limit near) before writing anything; target unchanged; reservation stands for the replacement agent (see handoff-2026-12-11.md) |
| Q3 resumed | qa | Codex 0.177.3 / gpt-6-luna | role default | 3.1-3.3, D3 target unchanged against cf13f8c at d3a8135 | `reports/qa-003.md`, `screenshots/qa-003-*.png` | QA-040 to QA-059 | replacement for interrupted Q3, continuing its reservation per handoff |
| A3 resumed | code-analyzer | Codex 0.177.3 / gpt-6.1-sol high | role default | 3.1-3.3, same D3 target | `reports/analysis-003.md` | ANALYSIS-040 to ANALYSIS-059 | replacement for interrupted A3, continuing its reservation per handoff |

Review resumed on 2026-12-12 with the same reviewers, assignments and implementation identity after a pause for permission settings. The QA fixture wrote developer screenshot names. Only one PNG differed and the PM restored it from the index. QA will capture separate evidence in a disposable directory.

| Assignment | Role | Client / model | Override | Scope | Evidence | IDs | State |
|---|---|---|---|---|---|---|---|
| D3 fix 1 | developer | Codex 0.177.3 / gpt-6-luna | default | 3.2 at D3, cf13f8c | browser regression | ANALYSIS-040 | resumed below |
| Q4 | qa | Codex 0.177.3 / gpt-6-luna | default | 3.2 functional recheck | `reports/qa-004.md`, `screenshots/qa-004-*.png` | QA-060 to QA-079 | returned, see review history |
| D3 fix 1 resumed | developer | Codex 0.177.3 / gpt-6-luna | role default | 3.2 at D3 against cf13f8c, files=45 diff=9064da69bca3 untracked=20/bb9029760da5 | browser regression | ANALYSIS-040, duplicate QA-040 | returned, verified by Q4 |

### Interface work after 9e96639

The three developer assignments use disjoint paths. Starting identity for ui src tests is head=9e96639 baseline=9e96639 files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc. No new finding allocations for development. The milestone review uses the combined target.

| Assignment | Role and client | Scope | Evidence | State |
|---|---|---|---|---|
| D4 | developer, Codex 0.177.3 gpt-6-luna default | 3.2 opening, 3.4 main view, diff components, file list, with-diff, code-diff tests and scroll preservation for 3.7 | screenshots/dev-d4-* | returned, see review history |
| D5 | developer, Codex 0.177.3 gpt-6-luna default | 3.5 dependencies, core highlighting, theme tokens, contrast and highlighting tests | worker and browser tests, bundle sizes | returned, see review history |
| D6 | developer, Codex 0.177.3 gpt-6-luna default | 3.6 and 3.7 graph, sidebar, details, store composition and refresh, comparison and refresh tests | screenshots/dev-d6-* | returned, see review history |
| D7 | developer, Codex 0.177.3 gpt-6-luna default | 4.1 and 4.3 scripts/measure-diffs.ps1, ui/e2e/measure-diffs.spec.ts and architecture/development docs, including ANALYSIS-001 | Windows measurements | returned, started against 9e96639 ui src tests docs scripts, files=32 diff=81479651860d untracked=8/23e1db2aa687 while D4 and D6 finish on disjoint paths. Rechecked after palette change. |

D5 returned on Windows. The worker type check, UI build, 233 unit tests and two highlighting browser tests passed. At 9e96639 the main, CSS and worker bundles were 423,307, 2,378 and 199 bytes. The integrated D5 build measured 459,578, 2,882 and 190,976 bytes respectively, with 2,463,636 bytes of JS including lazy chunks. The initial download included viewer and comparison changes too. D5 scoped identity files=11 diff=be0d1ca40737 untracked=3/6114c546d2b3.

On 2026-12-12 at 18:01 UTC the user requested continuation after a usage limit interrupted D4, D6 and D7. The same assignments resumed on ui src tests docs scripts at head=9e96639 baseline=9e96639 files=32 diff=e19ea3d0d85d untracked=8/de462c570a21. Browser failures in the interrupted runs remain to be checked.

On 2026-12-12 D6 reproduced an index-only change missed by the status check. Staging a tracked edit preserves the counts, paths, lengths and timestamps. Decision 8 calls for the status output in addition to the attributes. D6 now includes the status reader and related repository refresh and reader tests for 1.4 and 3.7, including an index-only regression. Supplemental target against 9e96639 (ui src tests docs scripts) files=34 diff=37605a27da83 untracked=10/ea098313591c. The group review will cover this correction.

D6 returned on Windows with 301 .NET tests, scoped format, the Release build and all 26 scoped browser cases passing. The automated test stages a tracked edit using Git and observes the unstaged diff's no-changes message without forcing focus. The two comparison screenshots show the diverged branches. Cmd-click awaits macOS CI.

On 2026-12-12 the PM reviewed the light and dark D4 layouts and special states. The theme fallback made TypeScript keywords look like ordinary text. D5 was assigned the keyword color correction and tests in its existing scope, with permission to refresh the developer D4 captures after handoff. Starting combined target against 9e96639 files=39 diff=06208cb0bb9b untracked=10/1ef47c85d08d. D7 reported three Windows runs under all targets. Recheck on final worker build.

D4 returned on Windows. The isolated Release and interface builds, 233 interface unit tests, ten viewer browser cases and the opt-in capture passed. The PM reviewed both layouts and the binary, mode, link, submodule, line-ending and empty-file states in both themes. Recheck colors after D5.

### Combined milestone review

| Assignment | Role and client | Scope | Evidence and allocation | State |
|---|---|---|---|---|
| Q5 | QA, Codex 0.177.3 gpt-6-luna default | 1.4 correction, 3.1–3.7, 4.1 and 4.3 | reports/qa-005.md, screenshots/qa-005-*, QA-080 to QA-099 | returned, see review history |
| A4 | code-analyzer, Codex 0.177.3 gpt-6.1-sol high default | same combined target | reports/analysis-004.md, ANALYSIS-060 to ANALYSIS-079 | returned, see review history |

Q5 and A4 assigned on the combined target head=9e96639 baseline=9e96639 files=39 diff=9b821df56d2f untracked=10/69738fd96a57, paths ui src tests docs scripts. D5's revised three highlighting checks passed, and the PM inspected the corrected screenshots. D7 repeated the measurement on the final palette build on Windows. The 5,000-file lists took 158 and 155 ms. The 10,000-line C# file was shown in 241 ms and highlighted in 1,096 ms. The 100,000-line file reached its final line with no empty rows. No user trial or macOS run yet.

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 1.1, 4.1; changed-files "Large change lists" | warning | no, both generated cases met target | verified | PM | [A4](analysis-004.md), D7 measurements |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 1.1; design 12 | suggestion | no: severity gate | deferred | PM | not needed |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 1.1, 1.5; design 8, 12 | suggestion | no: severity gate | deferred | PM | not needed |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 1.2, 1.3; design 4 | suggestion | no: severity gate | deferred | PM | not needed |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | 1.1, 1.4; design 12 | suggestion | no: severity gate | deferred | PM | not needed |
| QA-020 | [qa-002](qa-002.md) | 2.1; project facts, Tests | suggestion | no: severity gate | deferred | PM | not needed |
| QA-021 | [qa-002](qa-002.md) | 2.1 | suggestion | no: severity gate; duplicate of ANALYSIS-022 in substance | deferred | PM | not needed |
| ANALYSIS-020 | [analysis-002](analysis-002.md) | 2.1; design 3, 10 | suggestion | no: severity gate | deferred | PM | not needed |
| ANALYSIS-021 | [analysis-002](analysis-002.md) | 2.1; design 1, 10 | suggestion | no: severity gate | deferred | PM | not needed |
| ANALYSIS-022 | [analysis-002](analysis-002.md) | 2.1; design 12 | suggestion | no: severity gate | deferred | PM | not needed |
| ANALYSIS-023 | [analysis-002](analysis-002.md) | 2.1 | suggestion | no: severity gate; task wording kept | deferred | PM | not needed |
| QA-040 | [qa-003](qa-003.md) | 3.2 WIP | warning | yes, see ANALYSIS-040 | duplicate | PM | verified via Q4 |
| QA-041 | [qa-003](qa-003.md) | 3.2 conflicts | suggestion | no | deferred | PM | panel polish in step 5 |
| ANALYSIS-040 | [analysis-003](analysis-003.md) | 3.2 WIP | warning | yes, inaccessible files | verified | PM | [Q4](qa-004.md) |
| ANALYSIS-041 | [analysis-003](analysis-003.md) | 3.1 preferences | suggestion | no | deferred | PM | revisit on preference changes |
| ANALYSIS-042 | [analysis-003](analysis-003.md) | 3.2 partial results | suggestion | no | deferred | PM | revisit on a partial failure |
| ANALYSIS-060 | [analysis-004](analysis-004.md) | 3.7 keeping the top line across refresh | warning | yes, position lost | verified | PM | [Q6](qa-006.md) and [A5](analysis-005.md) |
| QA-080 | [qa-005](qa-005.md) | 3.7 refresh regression | warning | yes, see ANALYSIS-060 | duplicate | PM | verified via ANALYSIS-060 |
| ANALYSIS-061 | [analysis-004](analysis-004.md) | 3.7 surviving comparison side | warning | yes, remaining selection lost | verified | PM | [Q6](qa-006.md) and [A5](analysis-005.md) |
| QA-081 | [qa-005](qa-005.md) | 3.7 comparison | warning | yes, see ANALYSIS-061 | duplicate | PM | verified via ANALYSIS-061 |
| ANALYSIS-062 | [analysis-004](analysis-004.md) | 1.4 repeated regression | suggestion | no | deferred | PM | revisit on status test consolidation |

QA-001 found nothing (qa-001.md); QA-001 to QA-019 unused. qa-002 raised QA-020 and QA-021; QA-022 to QA-039 unused.

## Finding details and history

### ANALYSIS-001: a 5,000-file modification commit spends about 0.95 s in `--numstat`

- Sources and evidence: [analysis-001](analysis-001.md), [probes](analysis-001-probes.txt)
- Required behavior: changed-files "Large change lists"; design 11 target of 1 s to the first entries
- Triage: not blocking. The cost is git process time on one machine; that the 1 s target is missed end to end is a hypothesis, and the window stays responsive while git runs. The list stays whole in group 2.
- Action / assignment: task 4.1 now measures a modification commit as well as an added one.
- Deferral: to task 4.1. Reconsider if the modification commit misses the 1 s target: then answer the list from `--raw` and send the counts afterwards (the analyzer's option b).
- User decision: not needed

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-11 | | reported | A1 | analysis-001 |
| 2026-12-11 | reported | deferred | PM | measured in 4.1; tasks.md 4.1 updated |

### ANALYSIS-002: `-C` costs 11 times as much on commits that add and modify many files

- Sources and evidence: [analysis-001](analysis-001.md)
- Triage: suggestion, so no fix round. `-C` stays (design 12).
- Deferral: reconsider if task 4.1 or the trial in 4.2 shows slow lists for commits that add and modify many files; the option is to drop `-C` from lists only.
- User decision: not needed

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-11 | | reported | A1 | analysis-001 |
| 2026-12-11 | reported | deferred | PM | severity gate |

### ANALYSIS-003: stale stat data makes every working-tree list take about 1.4 s

- Sources and evidence: [analysis-001](analysis-001.md), [probes](analysis-001-probes.txt)
- Triage: suggestion. The state is rare and clears when any other program runs `git status`.
- Deferral: a known limitation line in task 4.3 (tasks.md updated). Reconsider if the trial in 4.2 runs into it: then refresh the private copy before the list.
- User decision: not needed

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-11 | | reported | A1 | analysis-001 |
| 2026-12-11 | reported | deferred | PM | severity gate; documented in 4.3 |

### ANALYSIS-004: the diff reader reads a whole untracked file to get its mode

- Sources and evidence: [analysis-001](analysis-001.md)
- Triage: suggestion. 207 ms per GiB with a warm cache; untracked files that large are rare.
- Deferral: reconsider with 4.1's measurements or if the trial in 4.2 opens a large untracked file slowly.
- User decision: not needed

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-11 | | reported | A1 | analysis-001 |
| 2026-12-11 | reported | deferred | PM | severity gate |

### ANALYSIS-005: untracked files come from two commands

- Sources and evidence: [analysis-001](analysis-001.md)
- Triage: suggestion; about 60 to 90 ms per unstaged list.
- Deferral: reconsider with 4.1's measurements of working-tree lists.
- User decision: not needed

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-11 | | reported | A1 | analysis-001 |
| 2026-12-11 | reported | deferred | PM | severity gate |

### QA-020: the cancellation test waits a fixed 1.5 s after the cancel

- Sources and evidence: [qa-002](qa-002.md)
- Triage: suggestion. It can fail falsely on a slow machine, never pass falsely.
- Deferral: reconsider if CI fails on it (Windows or macOS); then poll until the file stops growing, bounded by a guard timeout.

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-11 | | reported | Q2 | qa-002 |
| 2026-12-11 | reported | deferred | PM | severity gate; reconsider on a red CI run |

### QA-021: a refusal message shows .NET's parameter suffix and names `path` for `oldPath`

- Sources and evidence: [qa-002](qa-002.md)
- Triage: suggestion; the interface sends only values the server gave it. Same cause as ANALYSIS-022.
- Duplicate of: ANALYSIS-022 in substance; kept as its own entry.
- Deferral: with ANALYSIS-022.

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-11 | | reported | Q2 | qa-002 |
| 2026-12-11 | reported | deferred | PM | severity gate |

### ANALYSIS-020: the DTOs copy the core records, and the enum maps fall back silently

- Sources and evidence: [analysis-002](analysis-002.md)
- Triage: suggestion. The wire is correct today.
- Deferral: reconsider when a later step adds a `ChangeKind` or `FileDiffKind` value (step 4 or 6); then make the maps fail loudly.

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-11 | | reported | A2 | analysis-002 |
| 2026-12-11 | reported | deferred | PM | severity gate |

### ANALYSIS-021: the target query fields are declared twice

- Sources and evidence: [analysis-002](analysis-002.md)
- Triage: suggestion.
- Deferral: reconsider in step 6, which adds endpoints per target.

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-11 | | reported | A2 | analysis-002 |
| 2026-12-11 | reported | deferred | PM | severity gate; step 6 |

### ANALYSIS-022: one refusal is mapped to 400 by two catches with two message rules

- Sources and evidence: [analysis-002](analysis-002.md)
- Triage: suggestion; users do not normally see either message.
- Deferral: reconsider in step 6 with ANALYSIS-021.

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-11 | | reported | A2 | analysis-002 |
| 2026-12-11 | reported | deferred | PM | severity gate; step 6 |

### ANALYSIS-023: the endpoint tests repeat reader-level and route-wide tests

- Sources and evidence: [analysis-002](analysis-002.md)
- Triage: suggestion. The tests follow task 2.1 as written and are correct; trimming them saves about 4 s of a test run. The task wording is kept.
- Deferral: reconsider if the .NET test run becomes slow enough to matter.

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-11 | | reported | A2 | analysis-002 |
| 2026-12-11 | reported | deferred | PM | severity gate; task wording kept |

### Review of 3.1–3.3 on 2026-12-12

A3 returned with the same D3 identity before and after. The service boundary check and 6,084 generated hunk shapes passed. No macOS run. See [analysis-003](analysis-003.md).

| Date | Finding | History and decision |
|---|---|---|
| 2026-12-12 | ANALYSIS-040 | Reported by A3 and assigned to D3 fix 1. Show WIP with staged or untracked changes before the first commit, preserve the empty-history message and check mouse and keyboard access. Functional recheck by QA. |
| 2026-12-12 | ANALYSIS-041 | A3 suggestion deferred. The redundant defaults do not change the current backend response. Revisit when editing preference compatibility. |
| 2026-12-12 | ANALYSIS-042 | A3 suggestion deferred. The failure is visible. Reconsider showing the successful group independently when a partial failure is seen in use. |
| 2026-12-12 | QA-040 | Q3 reported the same inaccessible WIP state as ANALYSIS-040. Duplicate, covered by the same correction and recheck. |
| 2026-12-12 | QA-041 | Q3 suggestion deferred to step 5. The conflict badge works, but the group header shows zero totals when counts are absent. |

[Q3](qa-003.md) confirmed 210 unit and 21 browser checks on Windows, with matching identities. The pristine drag-save comparison could not run without the baseline executable. Q4 must include the hygiene scan missing from Q3. The PM reviewed all eight existing D3 screenshots.

On 2026-12-12 the PM restored and built the clean detached cf13f8c checkout for the outstanding regression comparison. On Windows, the mouse drag and single save in layout.spec.ts and the labels column resize in commit-graph.spec.ts each passed three times with the baseline executable. This does not establish a cause for the original intermittent failure. The PM also reviewed the eight D3 screenshots again.

The first fix returned at head=d3a8135 baseline=cf13f8c files=46 diff=051b13637191 untracked=20/9f4730b7b6e5. WIP now has mouse and keyboard access before the first commit and no connection to a missing HEAD. On Windows the developer reported the release build, format check, 210 unit and 19 changed-files tests passed. Q4 assigned against this target for ANALYSIS-040 and regression including hygiene.

On 2026-12-12 [Q4](qa-004.md) verified ANALYSIS-040 and its duplicate QA-040. The Windows build and 46 browser checks passed, seven screenshot-only checks were skipped and the hygiene scan passed. No new findings. QA-060 to QA-079 unused. Q4's matching before and after summary identifies the fixed target. Its link to the A3 manifest covers only unchanged files. The fix changed graph-view and graph-row templates and TypeScript, and changed-files.spec.ts. The Q3 and A3 service, state and pure function checks therefore still apply to 3.1 and 3.3. The list and WIP checks for 3.2 passed. Keep 3.2 open for end-to-end file opening in 3.4.

### Integrated review on 2026-12-12

The PM ran the .NET tests on the Windows Release build (301 passed), format verification (passed) and the real window smoke test (passed, isolated data folder). The smoke test does not cover the hands-on trial.

ANALYSIS-060 was reported by A4. A delayed initial diff followed by an external deletion above the viewport left the scroll offset unchanged and moved the top new-side line from 100 to 81. Fix the subscription lifetime and verify against a completed refresh with a change that alters the row-to-line mapping.

QA-080 describes the same refresh gap as ANALYSIS-060. The original assertion could pass before the result arrived. ANALYSIS-061 was reported by A4. When the primary side disappears, the test expects nothing selected even though the remaining side should be kept. Correct the implementation and regression for both directions.

A4 returned the same target before and after review. ANALYSIS-001 is verified for both agreed generated fixtures. They do not predict the cost of reformatting thousands of larger source files. Reconsider that case if it is observed in use. ANALYSIS-062 is a suggestion to remove the lower-level status test and retain the server test. Revisit when consolidating status coverage, with no change this round.

Q5 returned on the assigned identity on 2026-12-12 with 233 unit passes, 139 browser passes and 20 opt-in skips. Hygiene passed. QA-081 duplicates ANALYSIS-061. The two acceptance defects require fixes despite green tests. The D4, D5 and D7 work is covered on this target. Cmd-click is pending macOS CI.

| Assignment | Role and client | Target | Paths and allocation | State |
|---|---|---|---|---|
| D8 | developer, Codex 0.177.3 gpt-6-luna default | first repair for ANALYSIS-060/061 at Q5 | diff-view, with-graph, app.store, refresh and comparison tests | returned, see review history |
| Q6 | QA, Codex 0.177.3 gpt-6-luna default | recheck both fixes and regression | reports/qa-006.md, screenshots/qa-006-*, QA-100 to QA-119 | returned, see review history |
| A5 | code-analyzer, Codex 0.177.3 gpt-6.1-sol high default | integrated completion review after D8 | reports/analysis-005.md, ANALYSIS-080 to ANALYSIS-099 | returned, see review history |

On 2026-12-12 D8 returned both repairs for verification. Subscription cleanup now follows the viewport, and the graph promotes a surviving second hash. The developer reported 233 UI tests, 301 .NET tests, Release build and 24 browser checks passing on Windows, with two screenshot skips. Q6 and A5 assigned to head=9e96639 baseline=9e96639 files=39 diff=ae5eb8671282 untracked=10/cdd22c6dc0e2 on ui src tests docs scripts.

On 2026-12-12 [Q6](qa-006.md) and [A5](analysis-005.md) both verified ANALYSIS-060 and ANALYSIS-061 on the D8 target with matching before and after identities. No new findings. QA-100 to QA-119 and ANALYSIS-080 to ANALYSIS-099 remain unused. Q6 references A4 for the path list. A5 records the corrected hashes for the two changed untracked files. Q6's prefix deletion holds the new-side number constant while the displayed text changes from line-48 to line-68. A5 independently observed line 100 staying in place as the offset changed from 2600 to 3094. The surviving side is selected and its summary and file list are shown in both directions. The PM accepts the repairs. The changes were confined to the viewer's scroll subscription, graph selection reconciliation and the comparison and refresh tests. The Q5 and A4 reviews of other behavior and the generated measurements still apply. The PM repeated the window smoke and the 13 viewer and highlighting browser tests on the corrected build. All passed on Windows.

## Handoff after the Windows trial, 2026-12-12

The user found the build usable and especially liked the previous and next file buttons. They reported tall rows, no overview of changes in Whole file mode, Show more below after line 39 revealing lines 442 onward, missing tree-wide controls, and images appearing as binary files. The attached GitKraken screenshot illustrates the scrollbar marks. The current fold code maps below to the end of the hidden range, which explains the jump.

The user asked to record and update the plan only because the usage limit was near. The last tested local implementation is e41324b. Its self-contained Windows package passed the window smoke test. Tasks 3.8–3.12 capture the new work. No implementation or review of those tasks has started. On resumption, clarify the open image-preview decision separately. The user has not confirmed every 4.2 trial case or approved a push or merge. Preserve earlier evidence and use new review numbers and screenshot names.

The user also reported a missing horizontal scrollbar and requested MX Master 3 thumb-wheel support. The earlier test set the scroll offset directly. It did not establish that the scrollbar was visible or that physical wheel input worked.

## Completion assessment before the trial feedback

The full Windows browser suite on the corrected D8 Release build passed again on 2026-12-12 with 139 tests passed and 20 opt-in skips. The viewer, comparison and changed-file screenshots and the generated diff benchmarks were run separately. The PM rechecked the staged content and the strict OpenSpec validator passed.

The local Windows implementation is ready for the user's read-only trial. No blocking findings remain. The agreed macOS Cmd-click check for 3.6 will run in CI after authorized push, so 3.6 stays open. The hands-on trial and its record (4.2), CI (4.4) and roadmap closure (4.5) remain. A release build and automatic smoke test do not establish that the user has tried the feature. Gate B has not been granted.
