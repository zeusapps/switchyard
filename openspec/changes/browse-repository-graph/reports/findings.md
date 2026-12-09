# Findings: browse-repository-graph

Orchestrator-owned ledger. Preserve entries and dated history.

## Current orchestrator

- Client / version: Claude Code 2.1.340
- Session identity: session of 2026-12-09 that planned this change
- Since (UTC): 2026-12-09T11:46Z
- Previous owner: none

## Gates

| Gate | Date (UTC) | Decision |
| --- | --- | --- |
| A | 2026-12-09 | The user approved the plan, including stashes in the graph and the GitKraken column layout. Avatars postponed to after version 1 (roadmap open questions). |

## Assignments and reservations

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D1 | developer | Claude Code / claude-sonnet-5-5 | none: role default | 1.1-1.7, baseline d291fc4 (scoped paths clean: diff=e3b0c44298fc untracked=0) | none | none | returned; Windows build, 137 tests and format passed; macOS not run; target diff=e3b0c44298fc untracked=18/18a52484f05a |
| Q1 | qa | Claude Code / claude-sonnet-5-5 | none: role default | milestone review of group 1 (1.1-1.7), D1 target | `reports/qa-001.md` (no screenshots: no interface in this group) | QA-001 to QA-019 | returned; identity matched before and after; hygiene passed; 004 to 019 unused |
| A1 | code-analyzer | Claude Code / claude-opus-5-5 | none: role default | milestone review of group 1 (1.1-1.7), D1 target | `reports/analysis-001.md` (saved by the orchestrator: client refused the write) | ANALYSIS-001 to ANALYSIS-019 | returned; identity matched before and after; 010 to 019 unused |
| D2 | developer | Claude Code / claude-sonnet-5-5 | none: role default | fixes QA-001, ANALYSIS-001, ANALYSIS-002 on the D1 target | none | none | interrupted by the user's usage limit mid-fix (partial tree untracked=18/61641455c3e9); resumed in the same agent after the reset; returned: 139 tests, build and format passed on Windows; macOS not run; target untracked=18/161e8903da9b |
| Q2 | qa | Claude Code / sonnet | none: role default | fix recheck of QA-001 plus regression, D2 target | `reports/qa-002.md` | QA-020 to QA-029 | returned; identity matched; hygiene passed; no new findings; 020 to 029 unused |
| A2 | code-analyzer | Claude Code / opus | none: role default | fix recheck of ANALYSIS-001 and ANALYSIS-002 plus regression, D2 target | `reports/analysis-002.md` (saved by the orchestrator: client refused the write) | ANALYSIS-020 to ANALYSIS-029 | returned; identity matched; no new findings; 020 to 029 unused |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | [qa-001](qa-001.md), [qa-002](qa-002.md) | 1.5; commit-graph "Uncommitted changes row" | warning | yes: breaks agreed acceptance | verified | developer (D2) | [qa-002](qa-002.md) |
| QA-002 | [qa-001](qa-001.md) | 1.6; commit-graph "Select a stash" | suggestion | no | deferred | PM (group 4 assignment) | not needed |
| QA-003 | [qa-001](qa-001.md) | 1.1; repository-tabs "Not a repository" | suggestion | no | deferred | none | not needed |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 1.2; design 13 first-rows target | warning | yes: puts the agreed speed target at risk | verified | developer (D2) | [analysis-002](analysis-002.md); git/git timing in task 5.1 |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 1.1; design 2 and 6; macOS CI | warning | yes: splits the shared watcher, and macOS tests would fail | verified (Windows) | developer (D2) | [analysis-002](analysis-002.md); macOS CI at the first push (task 5.4) |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 1.4 | suggestion | no | deferred | none | not needed |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 1.2, 1.5 | suggestion | no | deferred | none | not needed |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | design 13 | suggestion | no | deferred | none | not needed |
| ANALYSIS-006 | [analysis-001](analysis-001.md) | 1.4, 4.3; design 3a and 4 | suggestion | no: design clarified, no code change | dismissed | PM | not needed |
| ANALYSIS-007 | [analysis-001](analysis-001.md) | 2.3, 4.3; design 3 | suggestion | no: design decided, built in 2.3 | dismissed | PM | not needed |
| ANALYSIS-008 | [analysis-001](analysis-001.md) | 1.1 | suggestion | no | duplicate of QA-003 | none | not needed |
| ANALYSIS-009 | [analysis-001](analysis-001.md) | 1.2, 1.4 | suggestion | no | deferred | none | not needed |

## Finding details and history

### QA-001: a one-character untracked file at the top level is not counted

- Sources and evidence: [qa-001](qa-001.md). The PM confirmed in `StatusReader.Parse` that records shorter than 4 characters are skipped, and `? z` has 3.
- Required behavior: an untracked file counts as added, so the WIP row and the watcher's status check see it.
- Triage: blocking. It is a clear in-scope fix: skip only empty fields, and add a test.
- Action / assignment: D2 (developer), with ANALYSIS-001 and ANALYSIS-002. Recheck by QA.

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-09 | none | reported | PM | qa-001; source checked |
| 2026-12-09 | reported | assigned | PM | D2 |
| 2026-12-09 | assigned | awaiting-verification | developer | D2: skips only empty fields; new one-character test |
| 2026-12-09 | awaiting-verification | verified | PM | qa-002: probes with one- to three-character names, renames and deletions passed on Windows; identity 18/161e8903da9b |

### QA-002: the stash summary returns the hidden parents

- Sources and evidence: [qa-001](qa-001.md)
- Triage: a suggestion, so no fix round. The group 4 assignment must take a stash's base commit from its graph row, not from `ReadSummaryAsync`'s parents.
- Deferral: to the group 4 developer assignment (task 4.3). Reconsider if the server group needs it earlier.

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-09 | none | deferred | PM | severity gate; carried into the 4.3 assignment |

### QA-003: a localized git shows its own message instead of "not a git repository"

- Sources and evidence: [qa-001](qa-001.md)
- Triage: a suggestion, so no fix round. The user's git prints English, and git's own message is still shown, so nothing is lost.
- Deferral: recorded as a known limitation for `docs/architecture.md` (task 5.3). Reconsider if the app is used with a translated git.

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-09 | none | deferred | PM | severity gate; known limitation |

### ANALYSIS-001: the history parse allocates about 15 times its input

- Sources and evidence: [analysis-001](analysis-001.md), measured on a generated 80,000-commit history on Windows
- Required behavior: design 13, first rows within 2 s. The refresh alone took 1.8-2.1 s there.
- Triage: blocking. The span-based parse is a bounded, in-scope fix with a measured prototype.
- Action / assignment: D2. Recheck by the analyzer. Task 5.1 measures on git/git.

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-09 | none | assigned | PM | D2 |
| 2026-12-09 | assigned | awaiting-verification | developer | D2 handoff |
| 2026-12-09 | awaiting-verification | verified | PM | analysis-002 |

### ANALYSIS-002: two spellings of the repository key

- Sources and evidence: [analysis-001](analysis-001.md), reproduced through a junction on Windows; the macOS test failure is predicted
- Required behavior: one key per repository (design 2 and 6), and macOS CI passing (task 5.4)
- Triage: blocking. Clear fix: `--path-format=absolute` before `--git-common-dir`.
- Action / assignment: D2. Recheck by the analyzer, plus the macOS CI run at the first push.

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-09 | none | assigned | PM | D2 |
| 2026-12-09 | assigned | awaiting-verification | developer | D2 handoff |
| 2026-12-09 | awaiting-verification | verified | PM | analysis-002 |

### Deferred and closed analysis suggestions

- ANALYSIS-003, 004 and 009 (small simplifications and memory): deferred under the severity gate. Reconsider if task 5.1 shows memory or time problems.
- ANALYSIS-005 (running reads in parallel): deferred. Apply only if task 5.1 misses a target after ANALYSIS-001.
- ANALYSIS-006: dismissed after a design decision. `MissingParent` stays and applies only to a stash whose base is gone; design 3a and 4 now say so. No code change is needed: the flag already means a parent outside the list, and in real data only a stash whose base is gone produces that. The duplicate layout test is left as it is.
- ANALYSIS-007: dismissed after a design decision. A page that does not start at row 0 carries the lines of the row above it (design 3); task 2.3 builds it.
- ANALYSIS-008: duplicate of QA-003, with its probe evidence kept.

## Notes

- 2026-12-09: analysis-002 found that `for-each-ref` with the upstream atoms takes about 750 ms on a generated repository with 7,282 branches. git/git and the user's repositories have few branches, so no finding was raised. Task 5.1 reports the reference read separately, so this shows up if it matters.
- 2026-12-09: QA noted in qa-002 that a raw 0x1f character inside a commit message shifts that row's fields. Real messages practically never contain it, so no finding was raised.
- 2026-12-09: group 1 accepted on Windows. QA-001 and ANALYSIS-001 are verified. ANALYSIS-002 is verified on Windows and waits for macOS CI. Tasks 1.1-1.7 are checked.

## Completion assessment

Not started.
