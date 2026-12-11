# Findings: review-code-diffs

Orchestrator-owned ledger. Preserve entries and dated history.

## Current orchestrator

- Client / version: Claude Code 2.1.346
- Session identity: session of 2026-12-11 that closed step 2 and planned step 3
- Since (UTC): 2026-12-11
- Previous owner: none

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

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 1.1, 4.1; changed-files "Large change lists" | warning | no: no acceptance broken yet; measured in 4.1 | deferred | PM | pending 4.1 |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 1.1; design 12 | suggestion | no: severity gate | deferred | PM | not needed |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 1.1, 1.5; design 8, 12 | suggestion | no: severity gate | deferred | PM | not needed |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 1.2, 1.3; design 4 | suggestion | no: severity gate | deferred | PM | not needed |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | 1.1, 1.4; design 12 | suggestion | no: severity gate | deferred | PM | not needed |

QA-001 found nothing (qa-001.md); QA-001 to QA-019 unused.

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

## Completion assessment

Not started.
