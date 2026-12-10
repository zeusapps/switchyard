# Findings: browse-repository-graph

Orchestrator-owned ledger. Preserve entries and dated history.

## Current orchestrator

- Client / version: Claude Code
- Session identity: session of 2026-12-10 that resumed from the 2026-12-09 handoff
- Since (UTC): 2026-12-10
- Previous owner: Claude Code 2.1.340 session of 2026-12-09 that planned this change (finished; see `handoff-2026-12-09.md`)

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
| A10 | code-analyzer | Claude Code / opus | none: role default (new agent; replaces the stopped A9, whose report name analysis-009 and IDs ANALYSIS-110 to 129 are retired unused) | milestone review of 4.4-4.6 and recheck of ANALYSIS-082, 083, 085, 100, D9 target (baseline 41a832a, files=32 diff=1c8172ad1f76 untracked=6/fc80120a3796) | `reports/analysis-010.md`, `reports/analysis-010-measurements.txt` | ANALYSIS-130 to ANALYSIS-149 | returned; identity matched before and after; report saved by the orchestrator: client refused the write; measurements file written by the analyzer; nothing blocking; 134 to 149 unused |
| D10 | developer | Claude Code / sonnet | none: role default (new agent: D9 belonged to the previous session) | fixes QA-110, QA-111, QA-112 on the D9 target, baseline 41a832a; then removal of leftover `switchyard-e2e-repos-*` temp folders | `screenshots/dev-d10-*.png` | none | returned; build, 140 unit tests, browser suite twice (89 passed, 9 screenshot-only skipped, no cleanup errors) passed on Windows; .NET tests not run (no .NET change); macOS not run; 96 leftover temp folders removed; target files=34 diff=c25c11ea96e8 untracked=6/f0abf7f73608 |
| Q9 | qa | Claude Code / sonnet | none: role default (new agent) | fix recheck of QA-110, QA-111, QA-112 plus regression, D10 target (baseline 41a832a). Fix tier: all three are functional, so QA alone; no analyzer recheck | `reports/qa-009.md`, `screenshots/qa-009-*.png` | QA-130 to QA-149 | returned; identity matched before and after (one temporary CSS revert undone byte for byte); hygiene passed; all three verified; no new findings; 130 to 149 unused |
| D11 | developer | Claude Code / sonnet | none: role default (new agent) | 5.1 measurement script and git/git measurement, 5.3 docs, baseline b121611 (group 4 checkpoint; scoped paths clean) | none | none | returned; git/git clone (about 86,600 commits) measured on Windows in release, then deleted; docs written; format passed; macOS not run; target files=3 diff=bc71e7e4ab26 untracked=1/6ba24b2f8278 |
| A11 | code-analyzer | Claude Code / opus | none: role default (new agent) | bounded investigation for task 5.6: where the backend snapshot memory, the interface row cache and the first-read and refresh time go on git/git; concrete changes with expected savings and a proposed memory budget. Target: D11 tree (baseline b121611) | `reports/analysis-011.md` (saved by the orchestrator: client refused the write; the appendix stays in the report) | ANALYSIS-150 to ANALYSIS-169 | returned; identity identical before and after at files=4 diff=0ae4ea8fd13d untracked=1/6ba24b2f8278: the fourth file is `docs/roadmaps/v1.md`, the PM's own roadmap note written after D11 (not docs/development.md as the analyzer guessed); D11's numbers confirmed within 3 percent; 156 to 169 unused |
| D12 | developer | Claude Code / sonnet | none: role default (new agent) | task 5.6: ANALYSIS-151, 150, 152, 153 (without shortening the preview); the interface measuring script; re-measure; update the D11 docs numbers. Baseline b121611; identity paths `scripts docs/architecture.md docs/development.md ui src tests` (the roadmap is a PM edit) | none | none | returned; all budgets met on git/git (first rows 1.50 s, outside commit 1.69 s, backend 184 MB after the read and 297 MB at the end, interface heap 81 MB); 209 .NET, 141 unit and the browser suite passed on Windows; format passed; one unidentified .NET test failed once and not in 18 reruns; macOS not run; GC fallback not used; stopped by the PM after hand-back because it reported leftover background work; target files=25 diff=88843b846fe3 untracked=6/0420f4388720 |
| Q10 | qa | Claude Code / sonnet | none: role default (new agent) | milestone review of group 5 so far: 5.1 and 5.3 (D11 script and docs) and 5.6 (D12), recheck of ANALYSIS-150 to 153 behavior, D12 target (baseline b121611, same paths) | `reports/qa-010.md`, `screenshots/qa-010-*.png` | QA-150 to QA-169 | returned; identity matched; hygiene passed; all D12 numbers confirmed independently on git/git (first rows 1.29 s interface, backend 179 MB after the read and 295-297 MB at the end, heap 81 MB); graph identical to the baseline build on a 371-commit fixture in both themes; one finding (QA-150); 151 to 169 unused |
| A12 | code-analyzer | Claude Code / opus | none: role default (new agent) | milestone review of 5.6 and recheck of ANALYSIS-150 to 153, D12 target | `reports/analysis-012.md` (saved by the orchestrator: client refused the write; evidence in its appendix) | ANALYSIS-170 to ANALYSIS-189 | returned; identity matched; ANALYSIS-150 to 153 verified; required checks passed in a temp copy of the tree; 174 to 189 unused |
| D13 | developer | Claude Code / sonnet | none: role default (new agent) | fixes QA-150 and ANALYSIS-170, and the "64 KB chunks" phrase in docs/architecture.md (task 5.3 accuracy), on the D12 target | none | none | returned; 211 .NET tests passed 10 full runs in a row, the flaky test 100 times in isolation, the browser suite passed, format passed, Windows only; outside the stated ownership it made `ProcessRunner` unsealed with a virtual `RunStreamingAsync` as a test seam (accepted by the PM: the alternative is a platform-specific fake git) and changed the refresh test helpers to wait for the post-read check; it wrongly called two of the three new identity files not its own (the manifest shows all three are D13's); target files=28 diff=6148cc1d81d6 untracked=7/9316ae515c5c |
| Q11 | qa | Claude Code / sonnet | none: role default (new agent) | fix recheck of ANALYSIS-170 and QA-150 plus regression, D13 target. Fix tier: both functional, QA alone | `reports/qa-011.md` | QA-170 to QA-189 | returned; identity matched; hygiene passed; ANALYSIS-170 and QA-150 verified; no new findings; 170 to 189 unused |
| D14 | developer | Claude Code / sonnet | none: role default (new agent) | fixes TRIAL-001 to TRIAL-005 from the user trial, and the trial results in docs/architecture.md (task 5.2), baseline 690dfd8 | `screenshots/dev-d14-*.png` | none | returned; build, 217 .NET tests, 141 unit tests and the browser suite (96 passed) passed on Windows; format passed; TRIAL-001 not reproducible headless (the old handler worked there): hardened with a capture-phase listener and physical-key matching, root cause unconfirmed until the user retries in the real window; its screenshot run regenerated older screenshots, which it restored or removed (the PM confirmed no tracked file changed or was lost); target files=10 diff=6a2e44eb404f untracked=0/e3b0c44298fc |
| Q12 | qa | Claude Code / sonnet | none: role default (new agent) | fix recheck of TRIAL-001 to TRIAL-005 (TRIAL-001 headless only) plus regression, D14 target | `reports/qa-012.md`, `screenshots/qa-012-*.png` | QA-190 to QA-209 | returned; identity matched; hygiene passed; TRIAL-002 to 005 verified headless and through the built exe with `--no-window`; TRIAL-001 verified headless only; one finding (QA-190); 191 to 209 unused |
| D15 | developer | Claude Code / sonnet | none: role default (new agent) | task 5.7, TRIAL-006: rounded corners where a line changes column, baseline bbbcfd3 | `screenshots/dev-d15-*.png` | none | returned; 146 unit tests and the browser suite (107 passed) passed on Windows; format passed; macOS not run; also changed "roadmap step 9" to "step 10" in docs/architecture.md at the PM's request; the PM viewed the octopus and page-boundary screenshots and accepted the look; target files=8 diff=b0f6c1dee3c1 untracked=0/e3b0c44298fc |
| Q13 | qa | Claude Code / sonnet | none: role default (new agent) | completion review: task 5.7 (TRIAL-006) plus regression of the whole change, D15 target (baseline bbbcfd3) | `reports/qa-013.md`, `screenshots/qa-013-*.png` | QA-210 to QA-229 | returned; identity matched; hygiene passed over the change root, docs and all screenshots; build, 217 .NET, 146 unit and the browser suite (107) passed on Windows; rounded corners correct at 1440 and 800x500 in both themes, including a 10-parent octopus and branch starts at the page boundary; the page-end shape is wrong for about one frame next to a loading row and never once scrolling stops; one finding (QA-210); 211 to 229 unused |
| A13 | code-analyzer | Claude Code / opus | none: role default (new agent) | completion review: task 5.7 and the D13 to D15 changes since A12 (baseline 690dfd8 for D14, bbbcfd3 for D15) | `reports/analysis-013.md` (saved by the orchestrator: client refused the write), `reports/analysis-013-probes.txt`, `screenshots/analysis-013-left-line-and-label.png` | ANALYSIS-190 to ANALYSIS-209 | returned; identity matched; the rounded-corner rules proven complete against the layout (0 failures in 180,710 random rows); D13 seam accepted; five suggestions; 195 to 209 unused |
| D16 | developer | Claude Code / sonnet | none: role default (new agent) | ANALYSIS-190 and ANALYSIS-192 on the D15 target (baseline bbbcfd3) | none | none | returned; stopped by the PM after it reported waiting on its own finished work; .NET 220 and unit 149 passed; the browser suite reported 97 passed and 12 skipped against 107 and 1 in Q13, and the new browser test was not seen by name; the format -Verify exit code was not captured; target files=15 diff=70088e388446 untracked=1/d4b17da8eb05 |
| Q14 | qa | Claude Code / sonnet | none: role default (new agent) | fix verification of ANALYSIS-190 and 192, and the browser-suite count, on the D16 target | `reports/qa-014.md` | QA-230 to QA-249 | returned (partial); identity matched; ANALYSIS-190 and 192 verified on Windows (synthetic key events, real backend); .NET 220, unit 149, format -Verify exit 0; browser suite 109 tests, failed in 2 of 2 full runs by an EPERM in sandbox cleanup (QA-230); the developer's 97/12 is explained by the 11 screenshot-mode tests that skip without `SWITCHYARD_SCREENSHOT_DIR` (Q13 ran with it set) plus the measuring test; the new test ran and passed |
| D17 | developer | Claude Code / sonnet | none: role default (new agent) | QA-230 (with QA-190 and the empty `switchyard-e2e-repos-*` folders): e2e sandbox cleanup on Windows, on the D16 target | none | none | returned; teardown order was already right; sandbox now created lazily (no more empty folders from spec discovery) and every e2e removal uses one bounded retry of about 10 s that still throws; no backend leak confirmed (a closed tab releases its watcher and git processes 43 to 237 ms after the DELETE returns); 3 plain runs 97/12/0 and 2 screenshot-mode runs 108/1/0, after one screenshot-mode failure with the earlier 5 s retry; removed 104 leftover `switchyard-e2e-repos-*` folders (98 empty, 6 holding the specs' own repositories); target files=17 diff=8b21f9d4469d untracked=1/d4b17da8eb05 |
| D18 | developer | Claude Code / sonnet | none: role default (new agent) | QA-250 and CI-001 on 9af1ed3 | none | none | returned (partial); holder not caught (a diagnostic hook never fired in 9 runs); `ProcessRunner` now waits up to 5 s for a cancelled process to exit, so a killed git no longer holds its working folder when the caller returns; `Sandbox.root` is the long canonical path (`realpathSync.native`), untested against an 8.3 name because the machine has none; 3 screenshot-mode runs 108/1/0 and 3 plain runs 97/12/0; .NET 220 in 3 of 3 runs; no new .NET test (a first attempt was flaky and was reverted); target files=2 diff=dc23107186f3 |
| A14 | code-analyzer | Claude Code / opus | none: role default (new agent) | fix review of D18 (`ProcessRunner` cancel wait, sandbox path), baseline 9af1ed3; runs while CI checks the pushed fix | `reports/analysis-014.md` (saved by the orchestrator: client refused the write), `reports/analysis-014-probes.txt` | ANALYSIS-210 to ANALYSIS-229 | returned; identity matched; Node 24.13.0 `rmSync` does not retry EPERM at all, so `removeFolder` never retried (ANALYSIS-210); the D18 wait is correct but misses the failing paths and only waits for the git wrapper (ANALYSIS-211); the sandbox path change is enough for the 8.3 failures and probably for macOS; 212 to 229 unused |
| D19 | developer | Claude Code / sonnet | none: role default (new agent) | ANALYSIS-210 and ANALYSIS-211 on 1ec0e5f | none | none | returned; `removeFolder` uses the async `rm` (10 retries, linear 100 ms steps, about 5.5 s, then throws) and every caller awaits it, `measure-graph` included; a probe holding a folder for 1.5 s was removed after 1527 ms; the D18 wait is removed; 3 plain runs 97/12/0 and 2 screenshot-mode runs 108/1/0; leftover folders 0 before and after; .NET 220, npm 149, format -Verify exit 0; target files=9 diff=0f2c46d02f42 |
| A15 | code-analyzer | Claude Code / opus | none: role default (new agent) | recheck of ANALYSIS-210 and ANALYSIS-211 on the D19 commit; runs while CI checks it | `reports/analysis-015.md` (saved by the orchestrator: client refused the write), `reports/analysis-015-probes.txt` | ANALYSIS-230 to ANALYSIS-249 | returned; identity matched; ANALYSIS-210 and 211 verified (every removal awaited, the retry runs for about 5.5 s and then throws, `ProcessRunner` back to its 9af1ed3 form); one plain browser run 97/12/0; no new findings |
| D20 | developer | Claude Code / sonnet | none: role default (new agent) | CI-002 on 3ede123: two macOS .NET failures and one Windows browser failure | none | none | returned; (1) refresh test bug: its git helper used the `/var` spelling while git reports `/private/var`, so `.git/index.lock` looked like a working-tree change; the product filter is right; (2) product bug: `RestoreAsync` looked for the active tab after opening had replaced each tab's path with git's top folder, so on macOS (and on Windows for a remembered subfolder or a linked path) the first tab became active; now matched by the saved spelling, with a new Windows-runnable test that fails without the fix; (3) `repository-tabs.spec.ts:202` pressed Ctrl+Shift+Tab twice without waiting for the first switch to come back from the backend; macOS fixes reasoned, not run; .NET 221 in 3 of 3 runs, npm 149, 3 plain browser runs 97/12/0, format -Verify exit 0 (PM ran it); target files=4 diff=c97206d37877 |
| Q16 | qa | Claude Code / sonnet | none: role default (new agent) | fix verification of CI-002 on the D20 commit; runs while CI checks it | `reports/qa-016.md` | QA-270 to QA-289 | returned; identity matched; no findings; .NET 221, npm 149, 2 plain browser runs 97/12/0, `repository-tabs.spec.ts` 100 of 100 with `--repeat-each=5`, format -Verify exit 0; the new restore test fails with the 3ede123 `RepositoryManager.cs` and passes with the fix; the macOS claims hold by reading (watch roots and the filter both use git's spelling); macOS not run |
| D21 | developer | Claude Code / sonnet | none: role default (new agent) | CI-003: sweep the browser suite for races against the app, reproduced under load, on 27189c9 | none | none | returned; under CDP CPU throttling (rate 4 and 6) the old suite failed `repository-tabs.spec.ts:115` and `:151`; the two CI failures did not reproduce and were fixed from the code and logs; about 40 races fixed in 8 e2e files (waits for the visible result of each action, `expect.poll` and `toPass` for reads and measurements, two fixed sleeps removed, no assertion removed); after: rate 6 97/12/0, rate 6 with 6 CPU-burn processes 97/12/0, 3 plain runs 97/12/0; npm 149, format -Verify exit 0; an opt-in `SWITCHYARD_E2E_CPU_THROTTLE` fixture kept in `ui/e2e/app.ts`; no app bug found; target files=8 diff=1932d6bdaff7 |
| Q17 | qa | Claude Code / sonnet | none: role default (new agent) | fix verification of CI-003 on the D21 commit; runs while CI checks it | `reports/qa-017.md` | QA-290 to QA-309 | returned; identity matched; no findings; 2 plain runs 97/12/0 and one run with `SWITCHYARD_E2E_CPU_THROTTLE=6` 97/12/0; no assertion removed, weakened or made unable to fail; the five kept sleeps are justified; the fixture is a no-op unless set and harmless in WebKit; npm 149, format -Verify exit 0; notes: new `toPass` calls have no explicit timeout, so a real failure reports after the 60 s test timeout |
| Q15 | qa | Claude Code / sonnet | none: role default (new agent) | fix verification of QA-230, QA-190 and the leftover folders on the D17 target | `reports/qa-015.md` | QA-250 to QA-269 | returned; identity matched; the required suite (no screenshot variable) passed 3 of 3 with no leftover folders, and `--list` creates none; screenshot mode failed 2 of 3 with EPERM after the full 10 s retry (QA-250); no error swallowed, no assertion lost; `measure-graph.spec.ts` still has its own `rmSync` retry; npm 149 and format -Verify exit 0; QA-251 on the tab-release delay |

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
| ANALYSIS-082 | [analysis-007](analysis-007.md) | 4.1, 4.2 | suggestion | no | verified | developer (D9) | [analysis-010](analysis-010.md) |
| ANALYSIS-083 | [analysis-007](analysis-007.md) | 4.5, 4.6; design 7, 12 | suggestion | no | verified | developer (D9) | [analysis-010](analysis-010.md): place kept on 80k and 400k and over 15 tab-switch rounds |
| ANALYSIS-084 | [analysis-007](analysis-007.md) | 4.2 | suggestion (decision) | no | resolved by the PM: kept and recorded in the repository-tabs spec | PM | not needed |
| ANALYSIS-085 | [analysis-007](analysis-007.md) | 4.1, 4.3 | suggestion | no | verified | developer (D9) | [analysis-010](analysis-010.md) |
| ANALYSIS-100 | [analysis-008](analysis-008.md) | 4.1, 4.4; regression of the ANALYSIS-081 fix | suggestion | not yet; it becomes visible with the sidebar | verified | developer (D9) | [qa-008](qa-008.md) probe P7; [analysis-010](analysis-010.md) |
| QA-110 | [qa-008](qa-008.md) | 4.4; app-shell layout | critical | yes: with a tall sidebar the whole shell grows past the window, the graph cannot scroll and the status bar overlaps | verified | developer (D10) | [qa-009](qa-009.md) |
| QA-111 | [qa-008](qa-008.md) | 4.6; required checks | warning | yes: the refresh browser tests fail in cleanup on every run, so the required suite is red | verified | developer (D10) | [qa-009](qa-009.md) |
| QA-112 | [qa-008](qa-008.md) | 4.5; commit-graph search | suggestion, raised by the PM to required behavior | yes: a search during a refresh can select the wrong commit | verified | developer (D10) | [qa-009](qa-009.md) |
| ANALYSIS-130 | [analysis-010](analysis-010.md) | 4.4, 4.6; sidebar filter and refresh | suggestion | no: decision 13 sets no sidebar target; measured on a synthetic 6,000-reference repository | deferred: reconsider after 5.1 or on user request (two-line change, about 95 ms saved per rebuild at 5,000 references) | none | not needed |
| ANALYSIS-131 | [analysis-010](analysis-010.md) | 4.5; commit-graph "Large histories" | suggestion | no: no difference on 80k; matters only at 400k with a term in every row | deferred: reconsider after 5.1 or on user request (one-line change) | none | not needed |
| ANALYSIS-132 | [analysis-010](analysis-010.md) | 4.6; design 7 | suggestion | no: 2-3 transient frames per refresh, place ends correct | deferred: reconsider after the user trial; it deletes `keeping` | none | not needed |
| ANALYSIS-133 | [analysis-010](analysis-010.md) | 4.1, 4.4 | suggestion | no | deferred: clean-up for the next assignment that touches these files | none | not needed |
| ANALYSIS-150 | [analysis-011](analysis-011.md) | 4.3, 5.6; decisions 4, 13 | warning | yes: part of task 5.6, needed for the memory budget | verified | developer (D12) | [analysis-012](analysis-012.md); budgets independently measured in [qa-010](qa-010.md) |
| ANALYSIS-151 | [analysis-011](analysis-011.md) | 5.6; decisions 6, 9, 13 | warning | yes: part of task 5.6, gives first rows headroom | verified | developer (D12) | [analysis-012](analysis-012.md); budgets independently measured in [qa-010](qa-010.md) |
| ANALYSIS-152 | [analysis-011](analysis-011.md) | 5.6; decision 13 | warning | yes: part of task 5.6, needed for the memory budget | verified | developer (D12) | [analysis-012](analysis-012.md); budgets independently measured in [qa-010](qa-010.md) |
| ANALYSIS-153 | [analysis-011](analysis-011.md) | 5.6; decisions 3, 13 | suggestion | yes: included in task 5.6 by the PM (part of the analyzer's round to the budget); preview length stays 200 | verified | developer (D12) | [analysis-012](analysis-012.md); budgets independently measured in [qa-010](qa-010.md) |
| ANALYSIS-154 | [analysis-011](analysis-011.md) | 5.6; decisions 12, 13 | suggestion | no: the budget is met on git/git without it | deferred: reconsider for histories far above 100,000 commits or if the interface budget is missed | none | not needed |
| ANALYSIS-155 | [analysis-011](analysis-011.md) | 5.6; decisions 7, 12 | suggestion | no: no structural change; early release of the old snapshot rejected (changes agreed behavior) | dismissed as a change; the aggressive-GC fallback is allowed only after the developer reports a missed budget to the PM | PM | not needed |
| QA-150 | [qa-010](qa-010.md) | 5.4; required checks | warning | yes: the required .NET suite fails about once in 10 to 40 runs, which would make CI red at random | verified | developer (D13) | [qa-011](qa-011.md) |
| ANALYSIS-170 | [analysis-012](analysis-012.md) | 4.6, 5.6; decisions 6, 7; repository-refresh | warning | yes: an outside commit during a tab's first read is never shown, and other programs using the repository always matter (pre-existing, also in b121611) | verified | developer (D13) | [qa-011](qa-011.md) |
| ANALYSIS-171 | [analysis-012](analysis-012.md) | 5.6; decision 13 | suggestion | no: every budget is met | deferred: `GIT_FLUSH=0` for about -100 ms per read; reconsider if speed matters after the trial. Its doc phrase correction goes to D13 as 5.3 accuracy | none | not needed |
| ANALYSIS-172 | [analysis-012](analysis-012.md) | 5.6 | suggestion | no | deferred: clean-up of the old read path for the next assignment that touches Core repository reads | none | not needed |
| ANALYSIS-173 | [analysis-012](analysis-012.md) | 5.6 | suggestion | no: commit messages of tens of MB do not occur in practice | deferred: a rare path under the scope of robustness | none | not needed |
| TRIAL-001 | user trial 2026-12-10 (Windows, real window) | 3.1, 4.2; repository-tabs "Open a repository" (Ctrl+O) | warning | yes: a specified shortcut does nothing | verified (Windows, real window) | developer (D14) | [qa-012](qa-012.md) headless; the user's retry in the real window on 2026-12-10 |
| TRIAL-002 | user trial 2026-12-10 (Windows, real window) | 4.3; commit-graph "Select a commit" (details show the full message) | warning | yes: a long message or many parents cannot be read, because the details panel does not scroll | verified (Windows) | developer (D14) | [qa-012](qa-012.md) |
| TRIAL-003 | user trial 2026-12-10 (Windows, real window) | 4.4; repository-sidebar "Choose a worktree" | warning | yes: after its tab is closed, choosing the worktree in the sidebar does not open it again | verified (Windows) | developer (D14) | [qa-012](qa-012.md) |
| TRIAL-004 | user trial 2026-12-10 (Windows, real window) | 4.2; tab bar layout | suggestion, raised by the PM: visible in the main layout | yes: the + (open repository) button is misaligned with the tabs | verified (Windows) | developer (D14) | [qa-012](qa-012.md) |
| TRIAL-005 | user trial 2026-12-10 (Windows, real window) | 3.2; `switchyard <folder>` | warning | yes: a quoted folder path ending in a backslash (as PowerShell completion writes it) reaches the app with a trailing quote and is reported as missing | verified (Windows) | developer (D14) | [qa-012](qa-012.md) |
| TRIAL-006 | user trial 2026-12-10 (Windows, real window) | 4.3; commit-graph drawing | suggestion (user wish) | yes: approved by the user on 2026-12-10 as task 5.7 | verified (Windows) | developer (D15) | [qa-013](qa-013.md), [analysis-013](analysis-013.md); the PM viewed the octopus and page-boundary screenshots |
| QA-190 | [qa-012](qa-012.md) | test harness | warning | no: only the optional screenshot mode (`SWITCHYARD_SCREENSHOT_DIR`) fails, with EPERM when `repository-tabs.spec.ts` removes its sandbox; the required suite and CI do not set that variable and pass | superseded by QA-250 | developer (D17) | [qa-015](qa-015.md) |
| QA-210 | [qa-013](qa-013.md) | roadmap renumbering | suggestion | no | verified: fixed by the PM in proposal.md ("Steps 3 to 11" to "Steps 3 to 12"), a planning artifact | PM | the PM's edit, checked against the roadmap |
| ANALYSIS-190 | [analysis-013](analysis-013.md) | TRIAL-001; repository-tabs shortcuts; commit-graph search (Ctrl+F) | suggestion, raised by the PM to required behavior | yes: Ctrl+F still matches only the character, so it fails on the non-Latin layout that TRIAL-001 points to, and the D14 rule makes Ctrl/Cmd+Z close the tab on AZERTY, even in text boxes | verified (Windows) | developer (D16) | [qa-014](qa-014.md) |
| ANALYSIS-191 | [analysis-013](analysis-013.md) | 5.7; decision 5 | suggestion (visual) | awaiting the user: a line that leaves its node to the left runs along the row under the label's join line | awaiting-user-decision | PM | pending |
| ANALYSIS-192 | [analysis-013](analysis-013.md) | TRIAL-005; 3.2 | suggestion, raised by the PM to required behavior | yes: the TRIAL-005 fix exists for quoted paths, and a quoted drive root opens the wrong folder (the current folder of that drive) while its doc comment promises the root | verified (Windows) | developer (D16) | [qa-014](qa-014.md) |
| QA-230 | [qa-014](qa-014.md) | required checks; test harness | warning | yes: the required browser suite failed in 2 of 2 full runs on Windows with EPERM while removing a sandbox (`repository-tabs.spec.ts` removal of a repo during the test, and `Sandbox.dispose`); a red Windows CI run would block the change | verified (Windows, required suite) | developer (D17) | [qa-015](qa-015.md): 3 of 3 plain runs green, plus 3 of 3 by the developer |
| QA-250 | [qa-015](qa-015.md) | test harness (optional screenshot mode) | warning, raised to required by CI-001 | the same EPERM hit the plain suite on a clean CI runner (`repository-tabs.spec.ts:267` after `stop`, and the sandbox dispose); before that: the required suite and CI do not set `SWITCHYARD_SCREENSHOT_DIR`; yes before merge if the holder is a Switchyard or git process, because that would be a product leak | assigned: find the process that holds the sandbox after the backend exits, before the merge | developer (D18, D19) | [analysis-015](analysis-015.md); CI run 48655431764 had no 8.3 or cleanup failure |
| QA-251 | [qa-015](qa-015.md) | repository tabs | suggestion | no: a tab's handles are gone within a quarter second, long before a person can delete the folder | dismissed as a finding; folded into D17-NOTE with the check that no git child process outlives the app | none | not needed |
| CI-001 | Validate run 48638639668 on 9af1ed3 (Windows job failed, macOS cancelled) | required checks; browser tests | critical | yes: CI is red | verified | developer (D18, D19) | [analysis-015](analysis-015.md); CI run 48655431764 had no 8.3 or cleanup failure |
| CI-002 | Validate run 48655431764 on 3ede123 (macOS ran for the first time) | required checks | critical | yes: CI is red on both systems | verified: Windows (Q16, `:202` passed in CI run 48660667001) and macOS (both tests passed in CI run 48670779127) | developer (D20) | [qa-016](qa-016.md) |
| CI-003 | Validate run 48660667001 on 27189c9 (Windows failed; macOS got no runner again) | required checks; browser tests | critical | yes: CI is red | verified: Windows CI green in run 48670779127 | developer (D21) | [qa-017](qa-017.md) |
| CI-004 | Validate run 48670779127 on dfc24e5 (Windows green; macOS .NET 220 of 221) | required checks; single instance (3.3) | critical | yes: CI is red on macOS | open: for the next session; `SingleInstanceTests.A_broken_or_partial_message_is_ignored_and_the_next_one_is_served` threw `EndOfStreamException` at `SendRaw` line 175 (`ReadExactlyAsync` of the owner's 4-byte greeting) on one of the connections after a broken message; it passed on macOS in run 48655431764, so it is intermittent; the open question is whether the macOS owner (Unix socket) closes a new connection while it is still handling a broken one, which would be a product bug in the hand-over, or the test races the listener | none | pending |
| D21-NOTE | D21 handback | test harness; docs | suggestion | no | deferred: document `SWITCHYARD_E2E_CPU_THROTTLE` in `docs/development.md` with the next developer assignment that touches docs; the PM keeps the fixture and declines a CI retry for now, so a flaky test stays red and visible | none | not needed |
| D20-NOTE | D20 handback | repository-tabs (restore) | suggestion | no: a duplicate saved in another spelling could open twice at restart; very fast Ctrl+Tab presses can start from the old tab | deferred: both are edge cases no person hits by hand; revisit with step 9 (worktrees), which reworks tab identity | none | not needed |
| ANALYSIS-210 | [analysis-014](analysis-014.md) | CI-001; required checks | warning | yes: it is the measured cause of the red CI run | verified (Windows) | developer (D19) | [analysis-015](analysis-015.md); CI run 48655431764 has no cleanup failure |
| ANALYSIS-211 | [analysis-014](analysis-014.md) | CI-001 | suggestion | no | verified | developer (D19) | [analysis-015](analysis-015.md); CI run 48655431764 has no cleanup failure |
| D17-NOTE | D17 handback | test harness; repository tabs | suggestion | no: no lasting hold was found | deferred: whether `RepositoryTab.Dispose` should wait for the git processes it kills to exit, and that no git child process outlives the app (QA-251); D18 checks the second part for QA-250 | none | not needed |
| ANALYSIS-193 | [analysis-013](analysis-013.md) | TRIAL-005 | suggestion | no | deferred: next assignment touching Desktop startup | none | not needed |
| ANALYSIS-194 | [analysis-013](analysis-013.md) | TRIAL-003; 4.4 | suggestion | no | deferred: remove `WorktreeDto.TabId` with step 9 (worktrees), which reworks this area | none | not needed |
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

- 2026-12-10: a new session took over the ledger from the 2026-12-09 handoff and confirmed the D9 target identity unchanged (`files=32 diff=1c8172ad1f76 untracked=6/fc80120a3796`). The stopped A9's allocation (analysis-009, ANALYSIS-110 to 129) is retired unused; A10 replaced it.
- 2026-12-10: A10 triage. ANALYSIS-082, 083, 085 and 100 verified. ANALYSIS-130 to 133 are suggestions and deferred under the severity gate; 130 and 131 are offered to the user as cheap additions to D10. A10 measured QA-110's real cost with 5,000 branches (main-thread freezes of 2.7-3.6 s on each sidebar notice), so QA's recheck must use a repository with thousands of references and a tab switch. On the 80k synthetic history all three decision 13 targets were met (first rows 1.8 s, search 0.6 s in the interface, outside commit shown in 1.3 s), Windows only. The analyzer noted that the roadmap's step 3 is reviewing diffs and staging is step 5; it found no rework needed for either, only that `Selection` will need to cover the uncommitted row and a second commit. D10 assigned with QA-110, QA-111 and QA-112.
- 2026-12-10: Q9 verified QA-110, QA-111 and QA-112 on Windows. The new layout tests fail on the old CSS and pass on the fix. With 6,000 references the shell stays in the window at 1440x900 and 800x500, the graph keeps about one viewport of rows, and the longest task is 210 ms. The full browser suite passes with no cleanup errors, and the search-during-refresh probe selects the right commit. The PM viewed the D10 screenshots and the Q9 1440x900 light and 800x500 dark screenshots. D10 and Q9 screenshots are in `screenshots/` at the change root (the workflow's layout); earlier rounds used `reports/screenshots/`. Both stay where their reports link them.
- 2026-12-10: Q9 observations, deferred without IDs: (1) each browser suite run leaves 5 empty `switchyard-e2e-repos-*` folders, because each spec creates its `Sandbox` at module level and Playwright's discovery load never disposes them; harmless, fix at the next harness assignment (create the sandbox in `beforeAll`). (2) A commit clicked during the short hold while a search waits for the graph's snapshot is replaced by the search's first match; reconsider after the user trial.
- 2026-12-10: 4.4-4.6 accepted on Windows after one fix round (D10, Q9; A10 found nothing blocking). Tasks 4.4, 4.5 and 4.6 are checked. Not verified: macOS and WebKit, the real window. Group 4 is complete.
- 2026-12-10: D11 measured git/git on Windows (developer's numbers, not yet independently checked). Backend first page 1.84 s median; interface first rows 1.99 s median, range 1.97-2.00 s, one run 3 ms over the 2 s target. Search shown 0.91 s. Outside commit shown 2.47 s; with three worktree tabs about 3.1 s. Scrolling: no empty rows after stopping. Memory, for which the design sets no target: backend snapshot about 520 MB (peak about 1 GB during a refresh, 2.7 GB with three worktree tabs); interface heap 286 MB, about 3.3 KB per row. First rows has no headroom, and memory is far above the estimate. Taken to the user as a decision before the trial: a bounded speed and memory round now, or accept and plan it as later roadmap work.
- 2026-12-10: the user chose the speed and memory round before the trial. Task 5.6 added; decision 13 notes the memory result and that the budget comes from the analyzer's investigation; sharing one snapshot between worktree tabs is noted for roadmap step 8. `openspec validate --strict` passed. A11 investigates first, then one developer round implements its recommendations together with parallel git checks.
- 2026-12-10: A11 triage by the PM. The memory budget (300 MB after the first read, 500 MB during and after a refresh, 100 MB interface heap) and the interface probe's start and end points are recorded in decision 13. The preview stays at 200 characters. Page eviction (154) is deferred. Early release of the old snapshot is rejected, because it would drop agreed refresh behavior; the aggressive GC is a fallback only after a reported miss. D12 builds 151, 150, 152 and 153 in that order.
- 2026-12-10: the PM compared qa-010's baseline and new screenshots at the page boundary in dark: identical apart from the version line. QA-150 is a race in an existing test (`LocalServerAccessTests`, one receive call can get the handshake and the first push together); not product code, but it would make CI fail at random, so it is gated.
- 2026-12-10: A12 verified ANALYSIS-150 to 153 and found ANALYSIS-170 (pre-existing: a change during the first read is never reported). Gated with QA-150 into D13. The recheck is fix tier: QA alone, since both are functional.
- 2026-12-10: Q11 verified ANALYSIS-170 (a commit or working-tree change during a first read now gives one notice, 11 of 11 runs; no change gives none) and QA-150 (100 of 100 isolated, 10 of 10 full runs). Observation: on a 250,000-commit synthetic history the notice for a change made during the first read comes 2.7-3.0 s after the commit, because the post-read check reads the history again; decision 13's 3 s target is for git/git, and before the fix the notice never came, so no finding. The PM confirmed the corrected Snapshot text in docs/architecture.md. Tasks 5.1, 5.3 and 5.6 are checked. Not verified: macOS. Next: gate B (user trial 5.2, then push approval for 5.4).
- 2026-12-10, user trial (gate B, task 5.2) on Windows in the real window with the user's own repositories, with build 690dfd8 and a disposable data folder. Passed: the folder dialog (choose and cancel; closes the hand part of 3.1), graph and scrolling, sidebar and worktree tabs, search, live refresh from a terminal, tabs with reorder and restore after restart, second launch to the front from a shortcut and from a terminal with a folder (closes the Windows hand part of 3.3), a plain folder reported as not a repository, and a separate data folder running separately. Problems: TRIAL-001 to 005, fixed in D14. Wishes: TRIAL-006 (rounded line corners) waits for the user. The details panel needs visual accents (the user: "all the information reads together"); this, a command panel for search and a look-and-feel change with an animated mascot are recorded in the roadmap for later changes, as the user said look and feel gets its own change.
- 2026-12-10: Q12 verified TRIAL-002 to 005 on Windows (headless, and the built exe with `--no-window` for the folder argument and its second-launch handoff). TRIAL-001 passes headless, but the old handler also passed there, so it stays open until the user retries Ctrl+O in the real window. The PM viewed the dev-d14 tab bar and the qa-012 details panel screenshots (an eight-parent merge scrolled to its last parent). QA noted that matching the physical key also fires Ctrl+O on the O position of other layouts such as Dvorak; accepted for now: the shortcut also matches the character, and a non-Latin layout is the more likely case; reconsider if the user reports it. QA-190 deferred (screenshot mode only).
- 2026-12-10: the user retried Ctrl+O with build bbbcfd3 in the real window: it works, so TRIAL-001 is verified. The user approved TRIAL-006 (rounded corners, task 5.7, decision 5 updated), placing the look-and-feel change after step 4, and pushing once 5.7 is done. Merge waits for a green Validate run and the user's word.
- 2026-12-10: push decision: the required browser suite is green in 6 of 6 runs after D17 (3 by the developer, 3 by QA), and every other required check passed on Windows. QA-250 (screenshot mode only, not part of CI) does not block the push, which the user approved once 5.7 was done. D18 looks for the holder while CI runs; any fix lands as a follow-up commit before the merge. ANALYSIS-191 (left-going line under the label join line) is put to the user with a recommendation to keep it for now.
- 2026-12-10: first push `9af1ed3`; Validate run 48638639668 failed on Windows (93 passed, 12 skipped, 4 failed; macOS cancelled by the failure). Two failures: `repository-tabs.spec.ts:45` and `:133` expect paths under `os.tmpdir()`, which is an 8.3 short name on the runner (`RUNNER~1`), while the app shows the long canonical path; these tests never ran in CI before this first push. Two failures: EPERM in `:267` after `stop` and in the sandbox dispose (QA-250). Both sent to D18 as CI-001; the merge waits for a green run on both systems.
- 2026-12-10: D18's fix is committed and pushed before its review, because only CI has the 8.3 temp path and a clean runner, so CI is the evidence the fix needs. A14 reviews it at the same time. The merge waits for both: a green run and an accepted review.
- 2026-12-10: A14 withdraws the premise of QA-250 and QA-251: no folder was ever held for 10 s, because `rmSync` in Node 24.13.0 does not retry EPERM at all. The EPERM failures were short holds that a working retry would have absorbed. QA-250 now waits on ANALYSIS-210 (D19); the git-child concern in D17-NOTE keeps its deferral, with no evidence behind it.
- 2026-12-10: Validate run 48648430209 on `1ec0e5f`: Windows 96 passed, 12 skipped, 1 failed (EPERM on a sandbox root in dispose, as ANALYSIS-210 predicts); the 8.3 path failures are gone. macOS was cancelled in both runs, but not because of Windows: GitHub never assigned a runner ("The job was not acquired by Runner of type hosted even after multiple attempts"; "Due to capacity constraints, jobs targeting macOS arm64 runners may experience longer queue times"), and the job gave up after 15 minutes with no steps. No macOS result exists yet for this change; if the next run hits the same capacity limit, the PM reruns the macOS job alone.
- 2026-12-10: Validate run 48655431764 on `3ede123`: the first macOS result for this change. macOS .NET tests: 218 passed, 2 failed (`RepositoryRefreshTests.Lock_files_and_object_files_do_not_even_start_a_check`, expected 0 checks, got 1; `RepositoryTabsTests.Remembered_tabs_open_again_at_start_with_a_missing_folder_and_a_git_error_as_states_of_their_own`, a different tab id). Windows browser tests: 96 passed, 12 skipped, 1 failed (`repository-tabs.spec.ts:202` Ctrl+Tab and Ctrl+Shift+Tab switching, expected switch-c, got switch-a); it passed in every earlier local and CI run. No 8.3 or cleanup failure. Recorded as CI-002 and sent to D20. The QA-250/QA-251 "held for more than 10 s" premise is withdrawn (A14, confirmed by A15).
- 2026-12-10: Validate run 48660667001 on `27189c9`: Windows browser tests 95 passed, 12 skipped, 2 failed, both tests that passed in every earlier run (`commit-graph.spec.ts:371` read a bounding box of null; `sidebar.spec.ts:239` Enter chose the spike worktree instead of `main`). macOS again got no runner (no steps, cancelled after 15 minutes). Each CI run has shown a different race in the browser suite on the slower Windows runner, so the next developer round sweeps the suite under load rather than fixing one test per run. D21 starts after Q16, so the two do not change `ui/e2e` at the same time.
- 2026-12-11: Validate run 48670779127 on `dfc24e5`: **Windows green for the first time** (every step, browser suite included). macOS got a runner and ran everything: the two CI-002 tests passed, and the .NET suite failed 1 of 221 (CI-004, single instance). The browser suite on macOS did not run because the .NET step failed first. The user ended the day after this run; CI-004 is the first item of the next session.
- 2026-12-10: roadmap: `refine-look-and-feel` inserted as step 5 (details-panel accents, command panel, mascot); the later steps move up by one (stage-and-commit is now 6, worktrees 9, drag and drop 10, packaging 13). The proposal and design references are updated. `docs/architecture.md` still says "roadmap step 9" for dragging inside the app; it goes to the developer with task 5.7, because the PM does not edit implementation docs.

## Completion assessment

Not started.
