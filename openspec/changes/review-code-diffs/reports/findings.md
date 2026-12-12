# Findings: review-code-diffs

Orchestrator-owned ledger. Preserve entries and dated history.

## Current orchestrator

- Client / version: Codex CLI 0.177.3
- Session identity: 01a26a6c-8dee-7ed1-85eb-89b824a8dd8c
- Since (UTC): 2026-12-12 13:25
- Previous owner: Codex CLI 0.177.3, 2026-12-12 resumption from d3a8135, following [Claude's handoff](handoff-2026-12-11.md). User directed resumption at the pending first-commit fix. D3 identity unchanged.
- Status: active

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
| D3 fix 1 | developer | Codex 0.177.3 / gpt-6-luna | default | 3.2 at D3, cf13f8c | browser regression | ANALYSIS-040 | assigned after review |
| Q4 | qa | Codex 0.177.3 / gpt-6-luna | default | 3.2 functional recheck | `reports/qa-004.md`, `screenshots/qa-004-*.png` | QA-060 to QA-079 | reserved |
| D3 fix 1 resumed | developer | Codex 0.177.3 / gpt-6-luna | role default | 3.2 at D3 against cf13f8c, files=45 diff=9064da69bca3 untracked=20/bb9029760da5 | browser regression | ANALYSIS-040, duplicate QA-040 | assigned at unchanged target |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 1.1, 4.1; changed-files "Large change lists" | warning | no: no acceptance broken yet; measured in 4.1 | deferred | PM | pending 4.1 |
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

## Completion assessment

Not started.
