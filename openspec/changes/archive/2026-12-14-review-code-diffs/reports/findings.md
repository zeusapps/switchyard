# Findings: review-code-diffs

Orchestrator-owned ledger. Preserve entries and dated history.

## Current orchestrator

- Client / version: Codex CLI 0.177.4
- Session identity: 01a273a7-47aa-7ad2-bf93-de00a7919997
- Since (UTC): 2026-12-14 08:27
- Previous owner: Codex CLI 0.177.4, 01a26f3a-936b-76a0-92fa-78085f56c3fb, interrupted after D19. That session took over from Codex CLI 0.177.3, 01a26a6c-8dee-7ed1-85eb-89b824a8dd8c on 2026-12-13.
- Status: Gate B approved. Closed after merge and specification sync.

## Gates

| Gate | Date (UTC) | Decision |
| --- | --- | --- |
| A | 2026-12-11 | The user approved the plan as proposed, including the diff in place of the graph, Shiki for highlighting, changed-word marks, the ignore-whitespace switch, and speed measured on generated files. |
| A follow-up | 2026-12-13 | The user approved implementing 3.8–3.12. Images retain the binary summary pending a separate decision. |
| A image decision | 2026-12-13 | The user chose to add before-and-after previews for common raster images in step 3. Decision 14 and tasks 3.13–3.14 record the extension. |
| A second trial | 2026-12-13 | The user approved implementing points 1, 2, 7 and 8 as proposed. Decision 15 and tasks 3.15–3.18 record the scope. |
| A label | 2026-12-13 | The user approved placing the icon inside the label frame for all preview statuses. Reopen 3.15 for this presentation change. |
| A divider | 2026-12-13 | The user requested a divider between Before and After in side-by-side code diffs. The trial screenshot also shows horizontally scrolled text obscuring the line numbers. Task 3.19 covers both. |
| B | 2026-12-13 | The user confirmed acceptance of the Windows trial and authorized pushing the branch and merging into main once Validate passes on Windows and macOS. |
| Archive | 2026-12-14 | The user chose to sync all five specifications and archive after CI and merge. |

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

### Windows trial refinements, 2026-12-13

The scope for these identities is `ui src tests docs scripts` against 34dce542ede3d44200d15aa78cee195a97fc92e0 on Windows, Codex CLI 0.177.4.

| Assignment | Role and default model | Scope and identity | Reserved outputs and finding IDs | State |
| --- | --- | --- | --- | --- |
| D9 | developer gpt-6-luna | 3.8–3.12, head=34dce54 baseline=34dce54 files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc | none | frozen at files=14 diff=3bf064ac3b3f untracked=0/e3b0c44298fc |
| D10 | developer gpt-6-luna | 3.13 only, separate detached worktree with updated plan, scope `src tests`, head=34dce54 baseline=34dce54 files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc | none | returned files=3 diff=4bc57c1fbcd0 untracked=0/e3b0c44298fc, Windows Release and 306 .NET tests passed |
| D11 | developer gpt-6-luna | integrate D10 and implement 3.14 on D9, head=34dce54 baseline=34dce54 files=14 diff=3bf064ac3b3f untracked=0/e3b0c44298fc | none | includes mapping the image fields through ChangeEndpoints and relevant endpoint tests |
| Q7 | QA gpt-6-luna | integrated 3.8–3.14, files=23 diff=c1cdc7c74f0e untracked=1/1a1e5ff7fd24 | reports/qa-007.md, screenshots/qa-007-*.png, QA-120 to QA-139 | returned with passing hygiene and no new findings |
| A6 | code-analyzer gpt-6.1-sol high | same integrated target | reports/analysis-006.md, ANALYSIS-100 to ANALYSIS-119 | returned, 100–103 reported, 104–119 unused |
| D12 | developer gpt-6-luna | first correction of ANALYSIS-100–103 on D11 | none | returned, Windows Release, 234 unit tests, 4 focused browser tests, format and diff check passed |
| A7 | code-analyzer gpt-6.1-sol high | ANALYSIS-100–103 recheck, head=34dce54 baseline=34dce54 files=23 diff=b8a08e5bbf2f untracked=1/1a1e5ff7fd24 | reports/analysis-007.md, ANALYSIS-120 to ANALYSIS-139 | returned, four repairs confirmed, no new findings |
| Q8 | QA gpt-6-luna | D12 functional recheck and integrated interface regressions, same target | reports/qa-008.md, screenshots/qa-008-*.png, QA-140 to QA-159 | returned, four repairs confirmed, hygiene passed, no new findings |

D11 added the narrow preview test before freezing the target. Q7 and A6 use the final untracked hash above. The Windows handoff reported a locked restore, Release build, 307 .NET tests, 234 UI tests, scoped formatting, 148 browser passes and 20 opt-in skips, then five passing preview tests with the last viewport case. D9's 51 focused browser cases passed before integration. D10's three files were identical on transfer. The disposable checkout was removed.

### Second trial assignments, 2026-12-13

Codex CLI 0.177.4 on Windows, role defaults, baseline 34dce542ede3d44200d15aa78cee195a97fc92e0 and paths `ui src tests docs scripts`. The roadmap update is included in the new identity. All previous implementation changes are retained.

| Assignment | Role and model | Scope and identity | Reserved outputs and finding IDs | State |
| --- | --- | --- | --- | --- |
| D13 | developer gpt-6-luna | 3.15–3.18, head=34dce54 baseline=34dce54 files=24 diff=6a16ab7c3c95 untracked=1/1a1e5ff7fd24 | none | returned, Windows Release, 234 UI tests, focused browser cases, screenshot generation and format checks passed |
| Q9 | QA gpt-6-luna | 3.15–3.18, head=34dce54 baseline=34dce54 files=31 diff=d621b2e4a3c7 untracked=3/33b0b85f7733 | reports/qa-009.md, screenshots/qa-009-*.png, QA-160 to QA-179 | interrupted by usage limit before writing, reservation retired |
| A8 | code-analyzer gpt-6.1-sol high | same D13 target | reports/analysis-008.md, ANALYSIS-140 to ANALYSIS-159 | interrupted by usage limit after reporting 140 by message, no file, reservation retired |
| D14 | developer gpt-6-luna | first correction of ANALYSIS-140 on D13 | none | returned, Windows Release, 234 UI tests, 17 viewer tests, format and diff check passed |
| Q10 | QA gpt-6-luna | fresh milestone and ANALYSIS-140 recheck, head=34dce54 baseline=34dce54 files=31 diff=a15fcc2b6d63 untracked=3/33b0b85f7733 | reports/qa-010.md, screenshots/qa-010-*.png, QA-180 to QA-199 | returned, verified 140, no new findings, hygiene passed |
| A9 | code-analyzer gpt-6.1-sol high | same D14 target and recheck | reports/analysis-009.md, ANALYSIS-160 to ANALYSIS-179 | returned, verified 140, no new findings |
| D15 | developer gpt-6-luna | 3.15 label refinement on D14, head=34dce54 baseline=34dce54 files=31 diff=a15fcc2b6d63 untracked=3/33b0b85f7733 | none | returned, Windows Release, 234 unit tests, focused label test and format passed |
| Q11 | QA gpt-6-luna | 3.15 on D15, head=34dce54 baseline=34dce54 files=31 diff=af03be23164a untracked=3/33b0b85f7733 | reports/qa-011.md, screenshots/qa-011-*.png, QA-200 to QA-219 | returned, no findings, hygiene passed |
| A10 | code-analyzer gpt-6.1-sol high | same D15 target | reports/analysis-010.md, ANALYSIS-180 to ANALYSIS-199 | returned, no findings |
| D16 | developer gpt-6-luna | 3.19 on D15, head=34dce54 baseline=34dce54 files=31 diff=af03be23164a untracked=3/33b0b85f7733 | none | returned, Windows Release, 234 unit tests, 18 viewer tests, format and diff checks passed |
| Q12 | QA gpt-6-luna | 3.19, head=34dce54 baseline=34dce54 files=31 diff=5850eefcbc8b untracked=3/33b0b85f7733 | reports/qa-012.md, screenshots/qa-012-*.png, QA-220 to QA-239 | returned, no findings, hygiene passed |
| A11 | code-analyzer gpt-6.1-sol high | same D16 target | reports/analysis-011.md, ANALYSIS-200 to ANALYSIS-219 | returned, no findings |
| D17 | developer gpt-6-luna | 4.2 trial record in docs/architecture.md only, head=34dce54 baseline=34dce54 files=31 diff=5850eefcbc8b untracked=3/33b0b85f7733 | none | returned, diff check passed |
| Q13 | QA gpt-6-luna | Windows acceptance review, 3.12 and 4.2, head=34dce54 baseline=34dce54 files=31 diff=8e3953a3e19b untracked=3/33b0b85f7733 | reports/qa-013.md, QA-240 to QA-259 | returned, no findings, hygiene passed |
| A12 | code-analyzer gpt-6.1-sol high | same D17 target | reports/analysis-012.md, ANALYSIS-220 to ANALYSIS-239 | returned, no findings |

### CI corrections, 2026-12-13

Windows Codex CLI 0.177.4, role defaults. Paths `ui src tests docs scripts`. Baseline affe125d9d822d0e9cb0299b3e47a90b3bb7c40c.

| Assignment | Role and model | Scope and identity | Reserved outputs and finding IDs | State |
| --- | --- | --- | --- | --- |
| D18 | developer gpt-6-luna | CI-001, 1.2 and 4.4, head=affe125 baseline=affe125 files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc | none | returned round 1, seven focused tests, format and diff checks passed |
| Q14 | QA gpt-6-luna | CI-001 completion review, head=affe125 baseline=affe125 files=2 diff=4946dc6700d9 untracked=0/e3b0c44298fc | reports/qa-014.md, QA-260 to QA-279 | returned, 36 tests and hygiene passed |
| A13 | code-analyzer gpt-6.1-sol high | same D18 target | reports/analysis-013.md, ANALYSIS-240 to ANALYSIS-259 | returned, correction verified in source |
| D19 | developer gpt-6-luna | CI-002 and CI-003 round 1, 3.2, 3.7, 3.12 and 4.4, head=573d7df baseline=573d7df files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc | none | returned, Release, 20 .NET tests, format and diff checks passed |
| D19 follow-up | developer gpt-6-luna | CI-004 round 1, 4.4 initial graph read, head=573d7df baseline=573d7df files=4 diff=5b7e2bf0e5ec untracked=0/e3b0c44298fc | none | returned, three affected tests passed in Edge and WebKit on Windows |
| Q15 | QA gpt-6-luna | CI-002 through CI-004, head=573d7df baseline=573d7df files=6 diff=06563394b888 untracked=0/e3b0c44298fc | reports/qa-015.md, QA-280 to QA-299 | interrupted, reservation retired |
| A14 | code-analyzer gpt-6.1-sol high | same D19 completion target | reports/analysis-014.md, ANALYSIS-260 to ANALYSIS-279 | interrupted, reservation retired |
| Q16 | QA gpt-6-luna | CI-002 through CI-004, unchanged D19 target as Q15 | reports/qa-016.md, QA-300 to QA-319 | returned, CI-003/004 passed, CI-002 browser case needs Q17 |
| A15 | code-analyzer gpt-6.1-sol high | same D19 completion target | reports/analysis-015.md, ANALYSIS-280 to ANALYSIS-299 | returned, no new findings |
| Q17 | QA gpt-6-luna | same D19 target, CI-002 exact changed-files case | reports/qa-017.md, QA-320 to QA-339 | returned, exact WIP case passed, hygiene passed |
| D20 | developer gpt-6-luna | CI-005 round 1, 3.7 and 4.4, head=4021726 baseline=4021726 files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc | none | returned, 11 endpoint tests and format passed |
| Q18 | QA gpt-6-luna | CI-005 harness, head=4021726 baseline=4021726 files=1 diff=456970628e56 untracked=0/e3b0c44298fc | reports/qa-018.md, QA-340 to QA-359 | returned, 11/11 plus three exact repeats, hygiene passed |
| D21 | developer gpt-6-luna | CI-003 round 2, 3.12 and 4.4, head=9c0fe44 baseline=9c0fe44 files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc | none | returned, four passes per engine, 234 unit tests |
| Q19 | QA gpt-6-luna | CI-003 round 2 harness, head=9c0fe44 baseline=9c0fe44 files=1 diff=ab4bdcd8b9a4 untracked=0/e3b0c44298fc | reports/qa-019.md, QA-360 to QA-379 | returned, both engines passed, hygiene passed |
| D22 | developer gpt-6-luna | 4.5 roadmap, head=413d8a4 baseline=413d8a4 files=1 diff=2fc5efa0b4e9 untracked=0/e3b0c44298fc | none | returned, roadmap and metrics recorded |
| Q20 | QA gpt-6-luna | 4.5 docs, head=413d8a4 baseline=413d8a4 files=1 diff=0379216b5209 untracked=0/e3b0c44298fc | reports/qa-020.md, QA-380 to QA-399 | returned, 4.5 passed, QA-380 warning |
| D23 | developer gpt-6-luna | QA-380 round 1, same roadmap target as Q20 | none | returned, clarified WorkLog reference |
| Q21 | QA gpt-6-luna | QA-380 recheck, head=413d8a4 baseline=413d8a4 files=1 diff=23d0d25688cd untracked=0/e3b0c44298fc | reports/qa-021.md, QA-400 to QA-419 | returned, QA-380 verified, hygiene passed |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CI-001 | Validate 49144591498 macOS | 1.2, 4.4 rooted paths | warning | yes, failed required CI | verified | PM | Q14, A13 and 309 macOS tests passed on 573d7df |
| CI-002 | Validate 49145439293 macOS | 3.2, 3.7 and 4.4 WIP refresh | warning | yes, failed required CI | verified | PM | passed on macOS 49246588567 |
| CI-003 | Validate 49145439293 macOS | 3.12 and 4.4 split scroll | warning | yes, failed required CI | verified | PM | Q19 and macOS WebKit 49249699157 |
| CI-004 | Validate 49145439293 Windows | 4.4 initial graph read | warning | yes, failed required CI | verified | PM | Windows 49246588567, two-stash check passed |
| CI-005 | Validate 49245365395 macOS | 3.7 and 4.4, stale graph version | warning | yes, failed required CI | verified | PM | passed on macOS 49246588567 |
| CI-006 | Validate 49246588567 Windows | 4.4 browser startup | warning | yes, failed required CI | verified | PM | Windows 49249699157 passed with no recurrence |
| QA-380 | [Q20](qa-020.md) | Step 4 roadmap note | warning | yes, keep user decision unambiguous | verified | PM | Q21, D23 round 1 |
| ANALYSIS-140 | A8 message and PM browser run | 3.18 horizontal reach | warning | yes, text clipped | verified | PM | [Q10](qa-010.md) and [A9](analysis-009.md), D14 round 1 |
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
| ANALYSIS-100 | [A6](analysis-006.md) | 3.10 repeated expansion | warning | yes, hidden lines remain | verified | PM | [Q8](qa-008.md) and [A7](analysis-007.md), D12 round 1 |
| ANALYSIS-101 | [A6](analysis-006.md) | 3.12 resized thumb | warning | yes, wrong drag range | verified | PM | [Q8](qa-008.md) and [A7](analysis-007.md), D12 round 1 |
| ANALYSIS-102 | [A6](analysis-006.md) | 3.12 Unicode width | warning | yes, clipped tail | verified | PM | [Q8](qa-008.md) and [A7](analysis-007.md), D12 round 1 |
| ANALYSIS-103 | [A6](analysis-006.md) | 3.12 wheel events | warning | yes, duplicate movement | verified | PM | [Q8](qa-008.md) and [A7](analysis-007.md), D12 round 1 |

QA-001 found nothing (qa-001.md); QA-001 to QA-019 unused. qa-002 raised QA-020 and QA-021; QA-022 to QA-039 unused.

## Finding details and history

### CI-004 — Reading the first graph in the stash check

2026-12-13. Windows passed all 309 .NET and 234 UI unit tests and 154 browser checks with 20 skips. One test failed. The two-stash check asserted the row count before the graph loaded. The screenshot still showed the loading message. In the trace, status took over eight seconds and graph and references were still pending at teardown. Investigate initial loading and check the two stash rows after graph readiness. Keep the existing count, order, and timing requirements for the feature.

### CI-002 and CI-003 — WebKit refresh and scroll

2026-12-13. [Validate 49145439293](https://github.com/zeusapps/switchyard/actions/runs/49145439293) on `573d7dfbc72da3fbac9af434c79df6ba00303ab1` passed all 309 macOS .NET and 234 UI unit tests. CI-001 verified. In WebKit, 153 passed, 20 skipped and two failed. The WIP row remained after the fixture's commit. The split scroll assertion observed x=250 instead of x=150 after resetting the rail and applying horizontal input. D19 round 1 investigates both traces and corrects the causes, retaining both checks.

### CI-001 — Windows absolute paths on macOS

D18 added a host-independent check for both drive-rooted forms, an additional invalid case and a valid nested relative path. Seven focused tests passed on Windows. Awaiting independent verification and macOS CI.

2026-12-13. Validate 49144591498 failed the Windows drive path case of `A_path_that_is_empty_rooted_or_leaves_the_repository_is_refused` on macOS. The other 306 .NET tests passed. The host's rooted-path check alone does not detect this form on Unix. D18 round 1 should preserve the existing rejection on both systems without excluding ordinary relative names. Keep the failing test enabled.

### ANALYSIS-140 — Whole file hides the right end of long lines

2026-12-13. A8 reported this by message before its interruption. The new 18 px sibling strip narrows the viewport while the rail still spans the parent. At maximum offset in the split view, the text ended at 1321.8 px and the pane at 1307 px. The unified view also obscured the end under the native gutter. The PM's full Windows suite independently reproduced this in the existing horizontal scrolling case (153 passed, 20 skipped, one failure). The startup smoke test, 307 .NET tests and 100,000-line package probe passed. D14 must restore horizontal reach in both layouts with marks on and off, retaining the separate strip and accounting for the visible code area. A fresh milestone review must cover all four changes and recheck this issue.

### Windows follow-up review, 2026-12-13

The PM ran the Windows Release measurement three times on the D11 build in a separate output directory. Both 5,000-file lists appeared within 238 ms. The 10,000-line C# diff took a median 259 ms to first line and 1,129 ms to highlighting. The 100,000-line file showed its first line in a median 349 ms and reached line 100,000 each time with zero empty rows at settled stops. The median full scroll was 26.2 seconds. Browser tests and this generated repository do not exercise physical mouse or trackpad hardware.

A6 reported three reproducible defects before its report was complete. Repeated context expansion can stall on the last hidden lines. The Windows thumb retains an old width after resize. A line with wide characters can remain clipped when a different line has more characters. All three affect the requested interactions and require correction.

[A6](analysis-006.md) also measured a 100 px wheel movement producing 200 px movement in split mode, due to handlers at two levels. The PM accepted ANALYSIS-100–103 as blocking the approved Windows follow-up. D12 must preserve directional expansion until fully open, derive thumb travel from current dimensions, reach the visually widest line, and apply wheel deltas once from either pane. Each repair needs independent regression checks. No change of scope or user decision is required.

[Q7](qa-007.md) and A6 recorded matching before and after identities for D11. Q7 passed the Windows Release build, 307 .NET tests, 234 UI tests, 62 focused browser tests, three separate screenshot checks, format and content hygiene. No new QA finding. The PM reviewed the light and dark raster comparisons, tree controls and whole-file overview in unified and split views. The previews distinguish both versions and transparency in both themes. Twenty-pixel lines keep their line numbers and code readable. The image reads and preview behavior including add/delete, decode failure, refresh and swap have evidence for 3.13–3.14. The compact rows have evidence for 3.8. The next check should include marker resets and keyboard tree operations with staged and unstaged groups.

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

## Windows follow-up verification, 2026-12-13

D12 corrected the four A6 findings by retaining the original fold length, measuring rail width on resize, taking the widest measured text across lines and routing wheel input through the viewport once. [A7](analysis-007.md) independently verified all four on D12. Alternating above and below opened the full 34-line and 100-line gaps in both layouts. The thumb followed resize before wheel input, wide character tails fit both views, and 100 px of horizontal input produced 100 px of movement. A working tree edit that shortened the widest line also reduced the offset correctly.

The PM ran the full Windows browser suite on D12 with 150 passing and 20 skipped. The self-contained Windows package passed the real-window startup smoke check. One fresh measurement of the package reached line 100,000 with no blank visible rows at settled stops. The 5,000-file lists took 301 and 333 ms to show the first entry. The 10,000-line file showed its first line in 377 ms and finished highlighting in 1.26 seconds. This trial build uses the pinned SDK from a local ignored directory. No machine setting was changed.

[Q8](qa-008.md) and [A7](analysis-007.md) have matching before and after identities for the D12 target. Q8 passed 35 focused browser cases with one opt-in skip and confirmed the thumb reaches both ends before wheel input in both layouts. Switching files, ignoring whitespace and leaving Whole file clear obsolete marks. Keyboard commands across staged and unstaged trees keep the diff open. The PM repeated the 307 .NET tests successfully. ANALYSIS-100–103 moved from assigned through awaiting verification to verified in the first round, with no new findings. Q7 and A6 remain applicable to image, tree and server code unchanged by D12. D12 affected the diff viewer and its browser regressions. The final full suite covers those changes and the unchanged preview behavior together.

The change is at 20 of 25 tasks. Code and automated checks for 3.12 are in place. A physical MX Master 3 trial and macOS trackpad verification are outstanding. Task 3.6 still needs the macOS Cmd-click check. The user trial and its record (4.2), CI (4.4) and roadmap closure (4.5) remain. Keep the existing trial feedback from 2026-12-12. Verify remaining cases with the user before recording them as passed. The local package is under `artifacts/review-code-diffs-trial-20261213/`. The follow-up is uncommitted on `change/review-code-diffs` at 34dce54. No push or merge was authorized.

## Second Windows trial feedback, 2026-12-13

The user supplied nine observations and allowed work to be split across stages. The [roadmap](../../../../../docs/roadmaps/v1.md) records each point. Proposed for the current reading experience are matching file status badges (1), collapsible details with space reserved for files (2), a full-width single preview (7) and a separate vertical change strip beside the drag thumb (8). The user confirmed the marks appear but reported the visual overlap in the real window. The prior browser checks did not establish that the marks would stay clear of a visible native thumb. Keep this as an open trial issue for the next design revision.

The long-message example has a 22-line message, one co-author and 14 changed files. Only read-only Git inspection was used for the example. Reproduce the layout with synthetic data. Co-author badges, tab-close confirmation and application context menus fit step 5. Worktree tab groups fit step 9. Browsing unchanged files needs a separate scope decision before milestone A.

This feedback does not confirm the physical horizontal thumb wheel, all the other trial cases or approval to publish. The product and test files still match the reviewed D12 build. The roadmap changed after that review.

### Resumption checkpoint

The user approved points 1, 2, 7 and 8. The revised proposal, decision 15, commit-graph and code-diff-view specifications, and tasks 3.15–3.18 passed strict validation. D13 is the only developer on the primary checkout. Keep earlier edits and the untracked files. On resumption, check the D13 handoff and current identity before assigning milestone reviews. The previous trial package predates these refinements. No push or merge is approved.

### Second trial implementation and review, 2026-12-13

D14 adjusted the horizontal range for the difference between the rail and the visible code area. ANALYSIS-140 moved to awaiting verification and then verified in one round. [Q10](qa-010.md) and [A9](analysis-009.md) independently confirmed the correction with matching identities before and after. The last character of the widest line remained reachable across both layouts and themes, with Whole file on and off. A9 enabled visible native scrollbars in Edge and dragged the vertical thumb in both layouts. The separate 18 px marks stayed fixed outside the track.

The PM reviewed the [badges](../screenshots/qa-010-status-badges.png), [collapsed](../screenshots/qa-010-details-collapsed.png) and [expanded](../screenshots/qa-010-details-expanded.png) panels, [added](../screenshots/qa-010-raster-added.png) and [deleted](../screenshots/qa-010-raster-deleted.png) images and [overview](../screenshots/qa-010-overview-strip.png). Q10 and A9 verified the long-message layout, independent scrolling, retention of the selected file and list position, and single-side sizing. Q7 and Q8 still cover unchanged image reads, endpoint mapping and earlier fixes. The full D14 suite exercised those paths again.

Windows validation passed with 307 .NET tests, 234 UI tests, 154 browser passes and 20 skips, formatting and startup smoke on the self-contained package. During concurrent tests the first 5,000-file list took 1.67 seconds, above the one-second target. After the suite finished, three runs on the same package took 202–235 ms for additions and 170–232 ms for modifications. Median time to the first line of the 10,000-line file was 334 ms and highlighting finished in 1.18 seconds. Every run reached line 100,000 with no blank visible rows at settled stops.

Tasks 3.15–3.18 are complete. The trial package is under `artifacts/review-code-diffs-d14/`. Use that package for the next trial. The local branch still has the uncommitted changes. Remaining tasks are 3.6 and 3.12 for platform and hardware evidence, 4.2 for the hands-on Windows review and its record, 4.4 for CI and 4.5 for roadmap closure. No push, merge or archive is authorized.

### Preview label refinement, 2026-12-13

The user approved putting the badge inside the status label. D15 moved the frame styling to the existing shared container and extended the browser test. [Q11](qa-011.md) and [A10](analysis-010.md) recorded matching before and after identities and no findings. The PM inspected the [light](../screenshots/qa-011-added-light.png) and [dark](../screenshots/qa-011-added-dark.png) captures and accepted 3.15. The new Windows package in `artifacts/review-code-diffs-d15/` passed startup and 22 viewer and raster tests with one opt-in skip. The other D14 results still cover the unchanged implementation outside the status frame. The hands-on Windows trial, physical input and macOS checks remain open.

### Side-by-side divider, 2026-12-13

D16 added a one-pixel divider at the shared edge and clipped horizontally scrolled code to its text column in both layouts. The PM reviewed the [dark](../screenshots/qa-012-panes-final-dark.png) and [light](../screenshots/qa-012-panes-final-light.png) captures. [Q12](qa-012.md) and [A11](analysis-011.md) verified the divider, fixed gutters, scrolling, selection and copy behavior on Windows. The temporary QA probe was removed and both before and after identities matched the integrated D16 target. No new findings. Changes were confined to the diff template, styles and viewer browser suite. Earlier reviews cover unaffected behavior.

The self-contained build in `artifacts/review-code-diffs-d16/` passed startup, 41 browser checks with one opt-in screenshot skip, and the 100,000-line probe with no empty rows at settled stops. The PM accepts 3.19. The remaining five tasks still require the Windows trial record, hardware, macOS, CI and roadmap closure. Nothing was pushed or merged.

### Windows trial feedback, 2026-12-13

The user confirmed that horizontal scrolling works in response to the MX Master 3 thumb wheel question and reported that their tests were good. This is an overall Windows trial result. The user did not itemize the cases. No Mac trial or authorization to push or merge was reported.

D17 recorded the result in [architecture](../../../../../docs/architecture.md). [Q13](qa-013.md) and [A12](analysis-012.md) verified the record with matching before and after identities and no findings. The D16 and D17 checks of `ui src tests scripts` both returned `head=34dce54 baseline=34dce54 files=29 diff=3211ebc8b833 untracked=3/33b0b85f7733`. Only the trial note changed in the implementation scope, so the preceding product reviews, Windows tests and package results still apply.

The PM reviewed the trial screenshots and the final captures above. Q13 received only the latest text response. No further screenshots are needed. Keep 4.2 open for confirmation of manual coverage. The Windows input check for 3.12 is satisfied. Tasks 3.6, 3.12 and 4.4 await Validate on Windows and macOS, including WebKit comparison and horizontal and diagonal wheel checks. The real Mac trial is scheduled for milestone C. No open blocking findings. Step 3 stays in progress until closure, including 4.5.

## Completion assessment, 2026-12-13

The user accepted the Windows trial as a whole at Gate B. This closes 4.2 with the trial record and screenshot review above. No individual manual results are inferred. The reviewed implementation was pushed as `affe125d9d822d0e9cb0299b3e47a90b3bb7c40c`. [Validate 49144591498](https://github.com/zeusapps/switchyard/actions/runs/49144591498) targets that commit.

The macOS test failure led to D18. [Q14](qa-014.md) verified all 36 file diff reader cases on Windows and [A13](analysis-013.md) reviewed both separators and preservation of existing guards. Before and after identities matched. The remaining product and UI checks from D17 still apply because only the file diff reader's path validation and its test class changed. Require a new Validate run on the corrected commit before merge.

Validate 49145439293 passed all six comparison scenarios on macOS WebKit, including Command-click in the graph and sidebar. The earlier Windows checks and both theme captures complete 3.6. Both platforms passed the .NET and UI unit suites. Three browser failures held the merge.

In the WIP trace the graph displayed the new commit but the notification included only graph and sidebar. Initial reads can observe the old HEAD and the new clean status. D19 sends a status notification on a HEAD change and added a regression that controls when the reads finish. Other worktrees and unrelated branches retain their existing notifications. The split scroll trace showed the rail at zero while code still had its previous offset. The test now waits for the rendered translation before measuring the 100 px movement. The stash scenario waits for the first successful graph response before checking count and order. The developer ran 20 refresh tests and all three affected browser checks with Edge and WebKit on Windows.

## Verification on resumption, 2026-12-14

The prior session ended during reviewer assignment. The six-file implementation still matched D19. Q15 and A14 produced no reports, so their reservations were retired. The PM rechecked the dark split-view capture from Q12. D19 changes notifications and test synchronization only. The reviewed UI, file readers and performance measurements from the earlier rounds still apply.

| Area | Requirements / scenarios | Implementation and evidence |
| --- | --- | --- |
| Changed files | 9 / 20 | ChangeReader.cs:8, with-changes.ts:65, FileList at file-list.ts:20. Q1–Q4, changed-files.spec.ts, measured lists in architecture.md. |
| Code diff | 13 / 37 | FileDiffReader.cs:20 and 248, with-diff.ts, diff-rows.ts:23–165, changed-words.ts:37, highlighter.ts:21, diff-view.ts:32. Q5–Q14, code-diff-view, highlighting and raster-image-preview suites. Check the wheel scenario again in macOS CI. |
| Comparison | 3 / 9 | with-graph.ts:346–387, commit-comparison.spec.ts, six passing macOS WebKit cases on the preceding run. |
| Graph | 2 / 9 | details-panel.ts:17, with-graph.ts:83, commit-graph and changed-files suites. Recheck the clean working tree transition. |
| Refresh | 2 / 8 | RepositoryTab.cs:208–224, with-diff.ts:86, diff-view.ts:244, RepositoryRefreshTests and repository-refresh.spec.ts. Recheck the initial read during an external commit. |

All 29 requirements have implementation and test evidence across 83 scenarios. The design still uses the installed Git, private index copies, separate readers, store features, virtual rows and a worker for highlighting. No additional design divergence was identified. Tasks 3.12 and 4.4 require the corrected platform run. Task 4.5 follows a successful run. A physical Mac trial remains scheduled for milestone C.

Q16's outside commit test checks the graph. The original CI-002 browser failure was the clean working tree case at changed-files.spec.ts:414. Retain the Q16 backend and graph regression evidence, and require Q17 for the exact browser case. This is a coverage correction on unchanged D19.

[Q16](qa-016.md), [Q17](qa-017.md) and [A15](analysis-015.md) returned unchanged D19 identities and no new findings. Q16 passed 20 refresh tests and 47 Edge checks with eight opt-in skips. The exact CI-002 case passed in Edge and WebKit in Q17. Together the reports cover all three failed scenarios in both engines on Windows. The analyzer verified that status invalidation is limited to the affected worktree on HEAD movement and both synchronization changes retain their original assertions. Hygiene passed. The PM accepts the corrections for a fresh Validate run.

### CI-005 — Stale snapshot after an outside commit

[Validate 49245365395](https://github.com/zeusapps/switchyard/actions/runs/49245365395) ran on 4021726b676f95bd3174b0e0f6c7c96723aee476. The macOS .NET job passed 309 cases and failed RepositoryGraphEndpointTests.cs:118. The old version request correctly returned a conflict but reported version 3 instead of 2. Investigate how status notifications and the real watcher interact with the test. Preserve the stale request, current version, row count and successful current read assertions. Windows was still running.

The graph endpoint test drives refresh explicitly through the check endpoint. In addition, the OS watcher could request a check while Git was writing, and the graph's first read independently queues a check of its baseline. If the branch and HEAD reads straddle the commit, an intermediate snapshot can be followed by another refresh. D20 uses the existing fake source and waits for that initial check to finish before the commit. The resulting endpoint checks still require versions 1 and 2, the conflict response, both row counts and a successful current read. The rebuilt class passed all eleven cases on Windows. The harness review excludes the PM's Step 4 roadmap notes.

[Q18](qa-018.md) independently verified all eleven endpoint tests on Windows and repeated the stale snapshot test three times. The expected conflict, current version and both row counts remain intact. The implementation identity matched before and after. Hygiene passed and no finding was raised. Q16, Q17 and A15 still cover the unchanged product and browser tests. The macOS failure stopped the prior run before browser tests. Windows had passed unit tests and was running browser tests at review time. A new run must cover both platforms.

### CI-003 — Second check, 2026-12-14

[Validate 49246588567](https://github.com/zeusapps/switchyard/actions/runs/49246588567) on 9c0fe44bcc388b78f932e4d41d33193292414867 passed macOS unit tests including the stale graph endpoint case, the WIP scenario and the earlier code translation assertion. WebKit passed 154 cases, skipped 20 and failed the same scrolling scenario later at code-diff-view.spec.ts:799. After the diagonal gesture moved the viewport down 30 pixels, the first mounted virtual row was above the viewport. The trace places the next wheel gesture at (380, 115), in the toolbar. The screenshot shows the diff viewport starting at y=135. The rail correctly stayed at 300. For round two, send real input inside the visible old pane and ensure the tail under test is on screen while checking its reach. Retain the Windows drag and independent vertical checks.

D21 scrolls vertically to bring the changed row into the viewport. The Windows drag ends partway across the track so that both the drag and the next wheel gesture have to move the rail. The check verifies the right edge of the long token and the text's vertical bounds. The developer reported four passes per engine on Windows and 234 passing unit tests.

[Q19](qa-019.md) repeated the exact case in Edge and WebKit on Windows. The horizontal input from each pane, diagonal gesture, drag, right edge and independent vertical scroll checks all passed. Before and after identities matched and the hygiene check passed. No new findings. Only the test changed, so A15's product analysis and the other Q16–Q18 checks remain applicable.

### CI-006 — Browser could not load the app script

Windows on 9c0fe44 passed the two-stash check, both unit suites and 154 browser tests with 20 skips. One highlighting case timed out before it could select a commit. Its trace shows the page and stylesheet loads succeeded, but Edge reported ERR_NO_BUFFER_SPACE for the main JavaScript request after 3 ms. No graph request followed. This is separate from application highlighting behavior. The PM requested a decision on treating this as a runner failure pending the full Validate run required for the macOS test change. No automatic retry or weakened assertion.

The user chose to use the new full run for the macOS correction and investigate the Windows loading failure further if it recurs. [Validate 49249699157](https://github.com/zeusapps/switchyard/actions/runs/49249699157) targets 413d8a4aa00c8969c74114d78adefb64accd8083.

The macOS job passed all 310 .NET tests, the interface unit suite, 155 browser tests with 20 skips, window and input checks and the second launch. The exact scrolling scenario passed, including horizontal and diagonal wheel input. Both Command-click comparisons and the WIP reset passed. With the Windows thumb wheel trial and Q19, this completes 3.12. Physical Mac input remains for milestone C.

## Completion assessment, 2026-12-14

[Validate 49249699157](https://github.com/zeusapps/switchyard/actions/runs/49249699157) passed on 413d8a4aa00c8969c74114d78adefb64accd8083. Both Windows and macOS passed 310 .NET tests, 234 interface unit tests, 155 browser tests with 20 skips, and their respective desktop checks. The Windows highlighting case passed unchanged. The loading error did not recur. The stash, WIP, scrolling and comparison scenarios all passed on both platforms. This closes 4.4. All blocking findings are verified. The optional follow-ups remain in the summary above. Main advanced by fast-forward from 7ade9c5 to the tested commit.

### QA-380 — Removed passages in the roadmap

Q20 verified the Step 3 metrics and closure. The collapsed-source sentence describes WorkLog, but calling it the starting point can obscure which behavior carries into Switchyard. Keep only the block-marking reference and make rendered in-place removals explicit.

[Q21](qa-021.md) verified the clarified roadmap and the unchanged completion details. The PM accepts 4.5. All 30 tasks are complete. All 29 requirements across five capabilities matched on a second comparison after sync, and all ten main specs passed validation. There are no outstanding blocking findings.
