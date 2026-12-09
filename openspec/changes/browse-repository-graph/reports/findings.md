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
| D3 | developer | Claude Code / claude-sonnet-5-5 | none: role default | 2.1-2.4, baseline 31f2179 (group 1 checkpoint commit) | none | none | returned; Windows build, 179 tests and format passed; macOS not run; target diff=5432065a4972 untracked=8/840744fa8f82; two design deviations accepted (per-tab watchers, lazy first snapshot), design 6 updated |
| Q3 | qa | Claude Code / sonnet | none: role default | milestone review of group 2 (2.1-2.4), D3 target | `reports/qa-003.md` | QA-030 to QA-049 | returned; identity matched; hygiene passed; live watcher probes on Windows; 033 to 049 unused |
| A3 | code-analyzer | Claude Code / opus | none: role default | milestone review of group 2 (2.1-2.4), D3 target | `reports/analysis-003.md` (saved by the orchestrator: client refused the write) | ANALYSIS-030 to ANALYSIS-049 | returned; identity matched; 039 to 049 unused |
| D4 | developer | Claude Code / sonnet | none: role default | fixes QA-030, ANALYSIS-030, ANALYSIS-031 on the D3 target | none | none | returned; 184 tests, build and format passed on Windows; macOS not run; target diff=0c651d9159e1 untracked=8/57e180623d65 |
| Q4 | qa | Claude Code / sonnet | none: role default | fix recheck of QA-030, ANALYSIS-030, ANALYSIS-031 plus regression, D4 target | `reports/qa-004.md` | QA-050 to QA-059 | returned; identity matched; hygiene passed; no new findings; 050 to 059 unused |
| D5 | developer | Claude Code / sonnet | none: role default (new agent: the previous developer's context was nearly full) | 3.1-3.3 and the removal of the unused `BringToFront` callback (ANALYSIS-036), baseline c97f9a6 | none | none | returned; 191 tests, build, format, smoke test and second-launch script passed on Windows; macOS not run; hand parts of 3.1 and 3.3 wait for the user trial; target diff=e4980bda4222 untracked=4/40c5c6e0bf11 |
| Q5 | qa | Claude Code / sonnet | none: role default | milestone review of group 3 (3.1-3.3) and recheck of ANALYSIS-036, D5 target | `reports/qa-005.md` | QA-060 to QA-079 | returned; identity matched; hygiene passed; hand parts not performed; 061 to 079 unused |
| A5 | code-analyzer | Claude Code / opus | none: role default | milestone review of group 3 (3.1-3.3), D5 target | `reports/analysis-005.md` (saved by the orchestrator: client refused the write) | ANALYSIS-050 to ANALYSIS-069 | returned; identity matched; 055 to 069 unused |
| D6 | developer | Claude Code / sonnet | none: role default | fixes ANALYSIS-050 and ANALYSIS-052 on the D5 target | none | none | returned; 191 tests, build, format, smoke test and second-launch script passed on Windows; macOS not run; target diff=2c6d45f47c30 untracked=4/e538eba9121d |
| A6 | code-analyzer | Claude Code / opus | none: role default | fix recheck of ANALYSIS-050 and ANALYSIS-052 plus regression, D6 target | `reports/analysis-006.md` (saved by the orchestrator: client refused the write) | ANALYSIS-070 to ANALYSIS-079 | returned; identity matched; 071 to 079 unused |
| D7 | developer | Claude Code / sonnet | none: role default (new agent for the interface) | 4.1-4.3, baseline ea7da3a | `screenshots/dev-d7-*.png` | none | returned; 121 unit tests, 191 .NET tests, Playwright suite passed on Windows; macOS not run; target files=45 diff=00100229fe75 untracked=26/bae807571e66 |
| Q6 | qa | Claude Code / sonnet | none: role default | milestone review of 4.1-4.3, D7 target | `reports/qa-006.md`, `screenshots/qa-006-*.png` | QA-080 to QA-099 | returned after one usage-limit interruption; identity matched; hygiene passed; dialog, real window and macOS not performed; 085 to 099 unused |
| A7 | code-analyzer | Claude Code / opus | none: role default | milestone review of 4.1-4.3, D7 target | `reports/analysis-007.md` (saved by the orchestrator: client refused the write) | ANALYSIS-080 to ANALYSIS-099 | returned after one usage-limit interruption; identity matched; 086 to 099 unused |
| D8 | developer | Claude Code / sonnet | none: role default (resumes D7) | fixes QA-080, QA-081, QA-082, ANALYSIS-080, ANALYSIS-081 on the D7 target | `screenshots/dev-d8-*.png` | none | returned; build, 123 unit tests, 61 Playwright tests passed on Windows; target files=46 diff=1c372c369b31 untracked=26/ef96f8b167c6 |
| Q7 | qa | Claude Code / sonnet | none: role default (resumes Q6) | recheck of QA-080, QA-081, QA-082, ANALYSIS-080, ANALYSIS-081 plus regression, D8 target | `reports/qa-007.md`, `screenshots/qa-007-*.png` | QA-100 to QA-109 | returned; identity matched; hygiene passed; no new findings; 100 to 109 unused |
| A8 | code-analyzer | Claude Code / opus | none: role default (resumes A7) | recheck of ANALYSIS-080 and ANALYSIS-081 plus regression of the touched store and graph code, D8 target | `reports/analysis-008.md` | ANALYSIS-100 to ANALYSIS-109 | returned; identity matched; saved by the orchestrator: client refused the write; 101 to 109 unused |
| D9 | developer | Claude Code / sonnet | none: role default (new agent) | 4.4-4.6 with ANALYSIS-082, 083, 085, 100 and QA-031, baseline 41a832a | `screenshots/dev-d9-*.png` | none | returned; 139 unit tests, 191 .NET tests, 87 Playwright tests passed on Windows (7 screenshot tests skipped); target files=32 diff=1c8172ad1f76 untracked=6/fc80120a3796 |
| Q8 | qa | Claude Code / sonnet | none: role default (new agent) | milestone review of 4.4-4.6 and recheck of ANALYSIS-100, 082, 083, 085, D9 target | `reports/qa-008.md`, `screenshots/qa-008-*.png` | QA-110 to QA-129 | returned; identity matched; hygiene passed; e2e failed in cleanup only (QA-111); 113 to 129 unused |
| A9 | code-analyzer | Claude Code / opus | none: role default (new agent) | milestone review of 4.4-4.6 and recheck of ANALYSIS-082, 083, 085, 100, D9 target | `reports/analysis-009.md` | ANALYSIS-110 to ANALYSIS-129 | stopped by the PM at the user's request to wrap up (usage limit); no report; rerun or resume at the next session |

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
| QA-030 | [qa-003](qa-003.md) | 2.4; repository-refresh "Working tree edited" | warning | yes: edits to tracked files such as `Cargo.lock` or `yarn.lock` are missed | verified | developer (D4) | [qa-004](qa-004.md) |
| QA-031 | [qa-003](qa-003.md) | 2.4; repository-refresh "Missed notice" | suggestion | no | deferred | PM (group 4 assignment) | not needed |
| QA-032 | [qa-003](qa-003.md) | 2.3; repository-refresh "Selected commit gone" | suggestion | no | deferred | PM (group 4 assignment) | not needed |
| ANALYSIS-030 | [analysis-003](analysis-003.md) | 3.2, 4.2; repository-tabs "Folder that cannot be opened" | suggestion | yes: required behavior has no channel; missing required behavior cannot be downgraded | verified | developer (D4) | [qa-004](qa-004.md) |
| ANALYSIS-031 | [analysis-003](analysis-003.md) | 4.3; commit-graph "Local and remote branch at the same commit" | suggestion | yes: required behavior would need a guess or a cross-feature dependency in group 4 | verified | developer (D4) | [qa-004](qa-004.md) |
| ANALYSIS-032 | [analysis-003](analysis-003.md) | 2.4, 4.6 | suggestion | no | deferred | none | not needed |
| ANALYSIS-033 | [analysis-003](analysis-003.md) | 2.3, 2.4; design 13 | suggestion | no | deferred | none | not needed |
| ANALYSIS-034 | [analysis-003](analysis-003.md) | 2.3, 2.4 | suggestion | no | deferred | none | not needed |
| ANALYSIS-035 | [analysis-003](analysis-003.md) | 2.1 | suggestion | no | deferred | none | not needed |
| ANALYSIS-036 | [analysis-003](analysis-003.md) | 3.2, 3.3; design 10, 11 | suggestion | no: design simplified | verified | developer (D5) | [qa-005](qa-005.md) |
| ANALYSIS-037 | [analysis-003](analysis-003.md) | 2.3, 2.4 | suggestion | no | deferred | none | not needed |
| ANALYSIS-038 | [analysis-003](analysis-003.md) | 5.3 | suggestion | no | deferred | PM (task 5.3) | not needed |
| QA-060 | [qa-005](qa-005.md) | 3.2; app-shell "Second launch" | suggestion | no | deferred | PM (task 5.3) | not needed |
| ANALYSIS-050 | [analysis-005](analysis-005.md) | 3.2, 3.3, 5.4; app-shell "Second launch" | critical | yes: second launch would not work at all on macOS | verified (Windows; macOS by source) | developer (D6) | [analysis-006](analysis-006.md); macOS CI at the first push (task 5.4) |
| ANALYSIS-051 | [analysis-005](analysis-005.md) | 3.2; design 10 | suggestion | no | deferred | none | not needed |
| ANALYSIS-052 | [analysis-005](analysis-005.md) | 3.3; app-shell "Second launch", "Close" | warning | yes: a crash at start or a stuck process at close that blocks later launches | verified | developer (D6) | [analysis-006](analysis-006.md); real window in the user trial |
| ANALYSIS-053 | [analysis-005](analysis-005.md) | 3.3, 5.4 | suggestion | no | deferred | none | not needed |
| ANALYSIS-054 | [analysis-005](analysis-005.md) | 3.2 | suggestion | no | deferred | none | not needed |
| QA-080 | [qa-006](qa-006.md) | 4.3; commit-graph columns | warning | yes: the message column disappears in windows up to about 1040 px wide, including the minimum window | verified | developer (D8) | [qa-007](qa-007.md) |
| QA-081 | [qa-006](qa-006.md) | 4.3; commit-graph details | warning | yes: the hash wraps at the default panel width | verified | developer (D8) | [qa-007](qa-007.md) |
| QA-082 | [qa-006](qa-006.md) | 4.3; commit-graph "+N" hover | suggestion, raised by the PM to required behavior | yes: for the last rows the hover list is cut off, so not all labels can be read | verified | developer (D8) | [qa-007](qa-007.md) |
| ANALYSIS-080 | [analysis-007](analysis-007.md) | 4.3, 4.6; design 7 | warning | yes: a refresh scrolls away from the user's place and can hide a new commit | verified | developer (D8) | [qa-007](qa-007.md), [analysis-008](analysis-008.md) |
| ANALYSIS-081 | [analysis-007](analysis-007.md) | 4.1, 4.6; commit-graph WIP row | warning | yes: a background tab's WIP row stays missing after it becomes active | verified | developer (D8) | [qa-007](qa-007.md), [analysis-008](analysis-008.md) |
| ANALYSIS-082 | [analysis-007](analysis-007.md) | 4.1, 4.2 | suggestion | no | awaiting-verification (built in D9: one path for the tab list) | developer (D9) | pending: A9 |
| ANALYSIS-083 | [analysis-007](analysis-007.md) | 4.5, 4.6; design 7, 12 | suggestion | no | awaiting-verification (built in D9: per-tab place, search version) | developer (D9) | pending: A9 |
| ANALYSIS-084 | [analysis-007](analysis-007.md) | 4.2 | suggestion (decision) | no | resolved by the PM: kept and recorded in the repository-tabs spec | PM | not needed |
| ANALYSIS-085 | [analysis-007](analysis-007.md) | 4.1, 4.3 | suggestion | no | awaiting-verification (built in D9: clean-up while there) | developer (D9) | pending: A9 |
| ANALYSIS-100 | [analysis-008](analysis-008.md) | 4.1, 4.4; regression of the ANALYSIS-081 fix | suggestion | not yet; it becomes visible with the sidebar | awaiting-verification | developer (D9) | pending: Q8 and A9 |
| QA-110 | [qa-008](qa-008.md) | 4.4; app-shell layout | critical | yes: with a tall sidebar the whole shell grows past the window, the graph cannot scroll and the status bar overlaps | assigned | developer (D10) | pending |
| QA-111 | [qa-008](qa-008.md) | 4.6; required checks | warning | yes: the refresh browser tests fail in cleanup on every run, so the required suite is red | assigned | developer (D10) | pending |
| QA-112 | [qa-008](qa-008.md) | 4.5; commit-graph search | suggestion, raised by the PM to required behavior | yes: a search during a refresh can select the wrong commit | assigned | developer (D10) | pending |
| QA-083 | [qa-006](qa-006.md) | 4.3; light theme | suggestion | no | deferred | none | not needed |
| QA-084 | [qa-006](qa-006.md) | 4.3; accessibility | suggestion | no | deferred | none | not needed |
| ANALYSIS-070 | [analysis-006](analysis-006.md) | 3.2; regression of the ANALYSIS-052 fix | suggestion | no | deferred | PM (next Desktop assignment) | not needed |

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

### QA-030: tracked files ending in `.lock` are ignored by the watcher

- Sources and evidence: [qa-003](qa-003.md), probed live on Windows. The PM confirmed that `ChangeFilter.IsRelevant` drops every path ending in `.lock`, wherever it is.
- Required behavior: editing a tracked file updates the uncommitted changes row (repository-refresh "Working tree edited").
- Triage: blocking. Clear fix: apply the `.lock` rule only inside the git and common folders, and add a test.
- Action / assignment: D4 (developer). Recheck by QA.

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-09 | none | reported | PM | qa-003; source checked |
| 2026-12-09 | reported | assigned | PM | D4 |
| 2026-12-09 | assigned | verified | PM | qa-004: live watcher probe on Windows |

### QA-031 and QA-032: interface-facing details of the check and summary endpoints

- QA-031: `check` on a missing tab that is not active reopens it and makes it active. Deferred to the group 4 assignment: the interface calls `check` for the active tab only.
- QA-032: the summary of an unknown hash answers 500 with git's text. Deferred to the group 4 assignment: after a refresh the interface clears a selection whose hash is gone (lookup) before asking for a summary, and treats a failed summary as nothing selected.
- Reconsider either if group 4 cannot meet its scenarios this way.

### ANALYSIS-030 and ANALYSIS-031: channels that required behavior needs

- ANALYSIS-030: the spec requires that a folder from the command line that cannot be opened is explained in the window. Nothing could carry that message. Treated as blocking, because missing required behavior cannot be downgraded by severity. Decision (design 10): a `RepositoryOpenFailed` live message, kept and resent on connect until the interface confirms it. Assigned to D4. Recheck by QA.
- ANALYSIS-031: the spec requires joined local and remote labels. Decision (design 5): the backend joins them. Assigned to D4. Recheck by QA.

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-09 | none | assigned | PM | analysis-003; design 5 and 10 updated; D4 |
| 2026-12-09 | assigned | verified | PM | qa-004: refusal delivery on connect and confirmation; joined, split and gone-upstream labels probed on Windows |

### Deferred group 2 suggestions

- ANALYSIS-032 (status counts inside the notice), 033 (repeated reads), 034 (first load outside the check queue; a narrow race the foreground check covers, plus idle checks on unshown tabs) and 035 (restore cost): deferred. Reconsider all four after task 5.1 and the trial in 5.2. ANALYSIS-034 is reconsidered at once if a missed refresh is seen.
- ANALYSIS-036: deferred to the group 3 assignment, which removes the unused `BringToFront` callback. Design 11 is updated.
- ANALYSIS-037: deferred clean-up.
- ANALYSIS-038: a known-limitation line in `docs/architecture.md` with task 5.3.
- QA-060 (on macOS only, after the first copy was killed, two launches at the same moment can both take over): deferred as a known limitation for `docs/architecture.md` (task 5.3). It needs a crash plus a simultaneous double launch on the tester's Mac.
- ANALYSIS-036: verified in qa-005; the callback and its pass-through are gone.
- The analyzer's guidance for groups 3 and 4 (create the window host before the server or pass a late callback; resolve relative folders in Desktop; ignore notices for unknown IDs; act on notices, not on the `check` response) is carried into those assignments.

### Deferred and closed analysis suggestions

- ANALYSIS-003, 004 and 009 (small simplifications and memory): deferred under the severity gate. Reconsider if task 5.1 shows memory or time problems.
- ANALYSIS-005 (running reads in parallel): deferred. Apply only if task 5.1 misses a target after ANALYSIS-001.
- ANALYSIS-006: dismissed after a design decision. `MissingParent` stays and applies only to a stash whose base is gone; design 3a and 4 now say so. No code change is needed: the flag already means a parent outside the list, and in real data only a stash whose base is gone produces that. The duplicate layout test is left as it is.
- ANALYSIS-007: dismissed after a design decision. A page that does not start at row 0 carries the lines of the row above it (design 3); task 2.3 builds it.
- ANALYSIS-008: duplicate of QA-003, with its probe evidence kept.

### ANALYSIS-050: on macOS every launch takes over the socket

- Sources and evidence: [analysis-005](analysis-005.md), from reading the .NET 10 Unix pipe source. It is a prediction until macOS CI runs. The PM confirmed that `SingleInstance` creates the server without `FirstPipeInstance`.
- Required behavior: app-shell "Second launch" on macOS.
- Triage: blocking. Clear fix: add `PipeOptions.FirstPipeInstance` to the server only. QA-060's known limitation now applies only after this fix.
- Action / assignment: D6. Recheck by the analyzer; confirmation in macOS CI.

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-09 | none | assigned | PM | D6 |
| 2026-12-09 | assigned | awaiting-verification | developer | D6 handoff |
| 2026-12-09 | awaiting-verification | verified | PM | analysis-006 |

### ANALYSIS-052: `BringToFront` can call into a window that does not exist yet or any more

- Sources and evidence: [analysis-005](analysis-005.md), from reading the pinned Photino source. Not reproduced, because that needs a real window on the user's desktop.
- Required behavior: the app's process ends when the window closes (app-shell "Close"), and a second launch works (app-shell "Second launch").
- Triage: blocking. Small, clear fix: set the window field only once the native window exists, clear it when the loop ends, and do not wait without limit for the listener at exit.
- Action / assignment: D6. Recheck by the analyzer; the smoke test and the user's hand trial cover the real window.

| Date (UTC) | From | To | Actor | Evidence / decision |
| --- | --- | --- | --- | --- |
| 2026-12-09 | none | assigned | PM | D6 |
| 2026-12-09 | assigned | awaiting-verification | developer | D6 handoff |
| 2026-12-09 | awaiting-verification | verified | PM | analysis-006 |

### Deferred group 3 suggestions

- ANALYSIS-051 (keep one pipe for the owner's lifetime): deferred under the severity gate. Reconsider if the trial or macOS CI shows dropped launches.
- ANALYSIS-053 (the CI script repeats an xUnit test): deferred. The script stays, because it prints the app's log in CI, which helps on macOS where there is no other trial.
- ANALYSIS-054 (checks against senders that are not Switchyard): deferred clean-up.
- ANALYSIS-070 (at exit, a hand-over in progress can leave a re-created pipe; on macOS the next start is about 3 s slower): deferred under the severity gate. It is one line, so it goes into the next assignment that touches Desktop, which is likely after the user trial.
- The analyzer's hint for the 3.3 hand trial goes into the trial steps: try both a shortcut and a terminal, because Windows may only flash the taskbar button for a launch from a terminal.

## Notes

- 2026-12-09: analysis-002 found that `for-each-ref` with the upstream atoms takes about 750 ms on a generated repository with 7,282 branches. git/git and the user's repositories have few branches, so no finding was raised. Task 5.1 reports the reference read separately, so this shows up if it matters.
- 2026-12-09: QA noted in qa-002 that a raw 0x1f character inside a commit message shifts that row's fields. Real messages practically never contain it, so no finding was raised.
- 2026-12-09: group 1 accepted on Windows. QA-001 and ANALYSIS-001 are verified. ANALYSIS-002 is verified on Windows and waits for macOS CI. Tasks 1.1-1.7 are checked.

- 2026-12-09: QA observed in qa-003 that a generated 800,000-commit history took 8.2 s to the first page and about 2.5 GB of memory. That is ten times the target size, and the design sets no target for it. Task 5.1 must report memory for git/git.

- 2026-12-09: group 2 accepted on Windows. QA-030, ANALYSIS-030 and ANALYSIS-031 are verified. Tasks 2.1-2.4 are checked. File watching on macOS waits for CI.

- 2026-12-09: group 3 accepted on Windows apart from its hand parts. Task 3.2 is checked. 3.1 (real dialog) and 3.3 (window to the front on Windows, and macOS CI) stay open until the user trial and the first push.

- 2026-12-09: the PM looked at the four D7 screenshots. The layout matches decision 5. One visual point goes to QA: the full hash in the details panel wraps and leaves two characters on the next line. The PM accepted the developer's reading that zero counts are left out of the WIP row, and made the commit-graph scenario "Changes present" say so.

- 2026-12-09: the PM viewed qa-006's minimum-window and error-tab screenshots. The message column is indeed missing at the minimum window. QA-082 is raised to required behavior because the spec's hover must list all labels. QA-083 (light-theme lane contrast) and QA-084 (accessible names) are deferred under the severity gate and reconsidered after the user trial. The fix round waits for A7 so the developer gets one batch.

- 2026-12-09: ANALYSIS-084 decided by the PM: tab reorder by drag and by Ctrl+Shift+Page Up/Down, and middle-click close, stay. They fit the backend-owned order, and the bundle size does not matter for a local app. The repository-tabs spec now records them (requirement text, Close scenario, new Reorder scenario). ANALYSIS-082, 083 and 085 are not fix-round items; they go into the 4.4-4.6 assignment as groundwork, because 4.5 and 4.6 build on that state.

- 2026-12-09: the PM viewed the D8 screenshots at the minimum window and the "+N" popover on the last row. At 800x500 the message column is about 130 px and readable; the labels column shrinks to chips. The popover flips above the chip and stays inside the window. Accepted for recheck.

- 2026-12-09: 4.1-4.3 accepted on Windows after one fix round (Q7, A8). Tasks 4.1, 4.2 and 4.3 are checked. Not verified: macOS and WebKit, the real window, Cmd shortcuts. ANALYSIS-100 goes into D9 because the sidebar makes it visible.

- 2026-12-09: the PM viewed the D9 sidebar, filter and search screenshots in both themes. Sections, folders, ahead and behind counts, the gone badge, the missing worktree and the search count all look right. The developer's additions (a refresh-failure banner, the worktree count including the main worktree, the remote count as matching branches) are accepted as within the specs.

- 2026-12-09: the PM viewed qa-008's tall-sidebar screenshot: the graph and sidebar run under the status bar, confirming QA-110. QA-112 is raised to required behavior, because search must take the user to a matching commit. The fix round waits for A9. The PM removed QA's disposable folder `D:\qa8tmp` after checking it held only test caches and test repositories. About 80 leftover `switchyard-e2e-repos-*` folders in the system temp folder come from the failing test cleanup (QA-111); they are removed after A9 finishes, because A9 may be using the temp folder.

- 2026-12-09, handoff at the user's request (usage limit near). The full handoff for a fresh session is [handoff-2026-12-09.md](handoff-2026-12-09.md). State for the next session:
  - Committed checkpoints: groups 1-3 and tasks 4.1-4.3 (last `41a832a`). Nothing is pushed.
  - Uncommitted: D9's implementation of 4.4-4.6 and the groundwork findings (identity `head=41a832a baseline=41a832a files=32 diff=1c8172ad1f76 untracked=6/fc80120a3796`), plus this ledger, qa-008 and screenshots.
  - A9 was stopped mid-run without a report; no Switchyard process was left running. Next session: rerun A9 on the D9 target (or resume it), then send QA-110, QA-111, QA-112 and any blocking A9 findings to the developer as D10, then recheck with QA (qa-009) and the analyzer, tick 4.4-4.6 and commit.
  - Leftover `switchyard-e2e-repos-*` folders in the system temp folder: remove them after QA-111 is fixed.
  - Then group 5: 5.1 git/git measurement, 5.2 user hand trial, 5.3 docs with the known limitations, 5.4 push and CI on both systems (needs user approval), 5.5 roadmap.

## Completion assessment

Not started.
