# Findings: bootstrap-desktop-app

Orchestrator-owned ledger. Preserve entries and dated history.

## Current orchestrator

- Client / version: Claude Code 2.1.339
- Session identity: resumed session after the token limit
- Since (UTC): 2026-12-09
- Previous owner: initial project session (same user, ended by the token limit)

## Assignments and reservations

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D0 | orchestrator | Claude Code / claude-opus-5-5 | the delegation rules did not exist before this task | 1.1 | none | none | returned |
| D1 | developer | Claude Code / sonnet | none: role default, run as a general-purpose agent because the role files were added during this session | 1.2-4.4 | none | none | returned; 4.3 partial |
| D2 | developer | Claude Code / sonnet | none: role default | 5.0-5.3, 6.1, 6.2, 7.1 | `screenshots/dev-*.png` | none | returned |
| D3 | developer | Claude Code / sonnet | none: role default | Photino switch (4.1-4.4), macOS window check (6.2), ANALYSIS-001, 002, 003, 004, 009, 011, 017, QA-002, 003, 005 | none | none | interrupted 2026-12-09 when the session ran out of tokens; partial work left uncommitted (diff 476265f07319), continued by D4 |
| D4 | developer | Claude Code / sonnet | none: role default | continues D3 from its partial tree, same scope | `screenshots/dev-d4-photino-window.png` | none | returned; Windows checks pass, macOS not run; target diff=7ea636e3b3bb untracked=2/e9e10ed09854 |
| Q2 | qa | Claude Code / sonnet | none: role default | milestone review of the D4 target (fixes, Photino host, 6.2) | `reports/qa-002.md`, `screenshots/qa-002-*.png` | QA-020 to QA-039 | returned; identity matched before and after; 022 to 039 unused |
| A2 | code-analyzer | Claude Code / opus | none: role default | milestone review of the D4 target | `reports/analysis-002.md` (saved by the orchestrator: client refused the write) | ANALYSIS-020 to ANALYSIS-039 | returned; identity matched before and after; 027 to 039 unused |
| D5 | developer | Claude Code / sonnet | none: role default | QA-020, QA-021, ANALYSIS-021, ANALYSIS-022 | none | none | returned partial: fixes done, Windows checks pass; key press only as posted window messages; macOS script parsed, not run; target diff=d30140ad25e9 untracked=2/02d481f29206 |
| Q3 | qa | Claude Code / sonnet | none: role default | fix recheck of QA-020, QA-021 plus regression, D5 target | `reports/qa-003.md` (no screenshots: capture failed on the scaled display, none needed) | QA-040 to QA-049 | returned; identity matched before and after; 040 to 049 unused |
| Q4 | qa | Claude Code / sonnet | none: role default | milestone review of tasks 5.0-5.3, 6.1, 6.2, 7.1 at 79fc2af; recheck ANALYSIS-010 | `reports/qa-004.md`, `screenshots/qa-004-*.png` | QA-050 to QA-069 | returned; no findings; identity matched; 050 to 069 unused |
| A4 | code-analyzer | Claude Code / opus | none: role default | milestone review of tasks 5.0-5.3, 6.1, 6.2, 7.1 at 79fc2af; recheck ANALYSIS-010 | `reports/analysis-004.md` (saved by the orchestrator: client refused the write) | ANALYSIS-050 to ANALYSIS-069 | returned; identity matched; 057 to 069 unused |
| D6 | developer | Claude Code / sonnet | none: role default | ANALYSIS-024, 050, 053, 054, 056; task 4.3 trial preparation | none | none | returned; Windows checks pass; trial aid Debug-only; macOS not run; target diff=768c99702975 untracked=2/78ba82ed75bf |
| Q5 | qa | Claude Code / sonnet | none: role default | recheck ANALYSIS-050 plus regression of D6 (build script, CI, trial aid, docs commands) | `reports/qa-005.md`, `screenshots/qa-005-*.png` | QA-070 to QA-079 | returned; no findings; identity matched; 070 to 079 unused |
| A5 | code-analyzer | Claude Code / opus | none: role default | recheck ANALYSIS-024, 053, 054, 056 and the trial aid structure | `reports/analysis-005.md` (saved by the orchestrator: client refused the write) | ANALYSIS-070 to ANALYSIS-079 | returned; no findings; identity matched; 070 to 079 unused |
| D7 | developer | Claude Code / sonnet | none: role default | task 4.3: record the trial results in docs/architecture.md, remove the trial aid | none | none | returned; Debug build/test rerun by the PM after closing the trial window: passed |
| Q6 | qa | Claude Code / sonnet | none: role default | light review of D7 | `reports/qa-006.md` | QA-080 to QA-089 | returned; identity matched; 081 to 089 unused |
| D8 | developer | Claude Code / sonnet | none: role default | task 7.2 docs: replace the "no CI run yet" sentences with the real first CI result | none | none | returned; format check passed; target diff=960ab4796cb7 |
| Q7 | qa | Claude Code / sonnet | none: role default | docs-tier light review of D8 and the PM's roadmap entry | `reports/qa-007.md` | QA-090 to QA-099 | returned; no findings; identity matched; the first run's macOS log was read by the PM (see the 2026-12-09 note) |
| A3 | code-analyzer | Claude Code / opus | none: role default | fix recheck of ANALYSIS-021, ANALYSIS-022, D5 target | `reports/analysis-003.md` (saved by the orchestrator: client refused the write) | ANALYSIS-040 to ANALYSIS-049 | returned; identity matched before and after; 041 to 049 unused |
| Q1 | qa | Claude Code / sonnet | none: role default | 1.1-4.4 at the checkpoint commit, in a separate worktree | `reports/qa-001.md` | QA-001 to QA-019 | returned; 006 to 019 unused |
| A1 | code-analyzer | Claude Code / opus | none: role default | 1.1-4.4 at the checkpoint commit, in a separate worktree | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-019 | returned; 018 and 019 unused |

## Notes

- A trial in D1 made InfiniFrame download the WebView2 installer, and probably run it. The installed runtime is unchanged: same version, with a folder date before the trial. The app now checks for the runtime first.
- Task 4.3: a drag with the real mouse and choosing a folder in the dialog were not exercised. They need the user.
- The foundation is committed as an unreviewed checkpoint on the change branch, so that reviews and D2 can run at the same time. Tasks are marked done after review.

- 2026-12-09: task 4.4's refused-token case has real-window evidence from the developer's D4 trial (token changed temporarily, exit 1 after 30 s) plus the fake-clock unit test. The PM accepts this; QA could not repeat it because the test option was removed under ANALYSIS-011.
- 2026-12-09: analysis-002 was saved by the orchestrator from the reviewer's returned text, because its client refused the write.
- 2026-12-09: analysis-003 was saved by the orchestrator from the reviewer's returned text. The client's refusal message was quoted this time and is recorded in the report header.
- 2026-12-09: the fix round is committed as checkpoint 79fc2af. Tasks 1.2, 1.3, 2.1-2.3, 3.1-3.4, 4.1, 4.2 and 4.4 are marked done on qa-001/analysis-001 plus the verified fixes in qa-002/003 and analysis-002/003. Task 4.3 waits for the user's hand trial. Tasks 5.0-5.3, 6.1, 6.2 and 7.1 have had no milestone review yet: Q4 and A4.
- 2026-12-09: the PM decided to remove the Debug-only trial aid once task 4.3's results are recorded. Step 2 will open folders through the server and the existing PickFolderAsync, so the aid is evidence, not code to keep. Milestone C tests the real features instead.
- 2026-12-09: the user approved a private repository `zeusapps/switchyard`, repointing origin away from the account's public profile repository, and pushing. The change branch was pushed; the first Validate run is 48281319751. Merge needs its own approval at gate B.
- 2026-12-09: task 4.3 hand trial by the user on Windows, Debug build with `--trial-host-features`:
  - Folder dialog: opened; the chosen path was shown; Cancel gave "(cancelled)".
  - Drag and drop from Explorer: the drop zone highlighted, and the page stayed put. A file, a folder and mixed items were listed with name, file or folder, and size; the data type was `Files`. No real path was exposed: `fullPath` was `/<name>`, `file.path` and `getFileSystemPath` were unavailable, and `webkitRelativePath` was empty.
  - Consequence: dropping a folder cannot open it as a repository through the webview. The roadmap open question was added for step 2.
- 2026-12-09: Validate 48281319751: the Windows job passed; the macOS job is still queued.
- 2026-12-09: Validate 48281319751 passed on both systems. The macOS window check really ran and was not skipped: "Window at 0,63, size 1024x674; main screen 1024x768." and "The window is on the screen and received input." ANALYSIS-040 did not occur. Validate 48283357997 on f8de5f4 also passed on both systems. Task 6.3 is done. This is a CI result, not a trial on a real Mac; milestone C keeps that trial.
- 2026-12-09: the macOS queue delay of about 10 minutes was runner start-up, not billing.
- 2026-12-09: the user approved merging into the default branch once Validate is green. Validate 48285014954 on 0783eaa: the Windows job passed. The macOS job was cancelled without running a step. GitHub reported "The job was not acquired by Runner of type hosted even after multiple attempts" and a notice about macOS arm64 capacity. This is a hosted-runner capacity failure, unrelated to the change; 0783eaa changes only docs since the green run 48283357997. Per the merge rule, the PM did not retry and asked the user.
- 2026-12-09: the user chose to merge on the evidence of Validate 48283357997, which was green on both systems for f8de5f4; 0783eaa adds only docs. The capacity failure stays recorded above.

## Completion assessment

- Tasks: all of them are checked. Task 4.3 rests on the user's hand trial on Windows. Task 6.3 rests on Validate 48281319751 and 48283357997, which were green on Windows and macOS hosted runners.
- Reviews: QA 001-007 and analysis 001-005 cover every task group. Every gated finding is verified. Suggestions are deferred with destinations, or dismissed with rationale.
- Not verified: a hand trial on a real Mac, planned for milestone C; a real missing git, simulated only; Command+Q on macOS (ANALYSIS-016, milestone C).
- Merged commit: 0783eaa plus the closing commit, fast-forwarded onto the default branch. Last fully green Validate: 48283357997.

## Summary

| ID | Source report(s) | Task / requirement | Severity | Fix in this change / rationale | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 3.1, 3.3 | critical | yes: breaks per-launch credentials | verified | D4 | verified: qa-002 and analysis-002, Windows |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 3.1, 3.2 | warning | yes: can add a listening address or stop the start | verified | D4 | verified: qa-002 and analysis-002 |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 4.1, 4.4, 7.3 | warning | yes: confirmed in the library source and by its issue 437; switch to Photino (design decision 2) | verified | D4 | verified on Windows (qa-002, analysis-002); macOS input not run |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 2.1, 6.3 | warning | yes: would fail the macOS CI run | verified | D4 | verified by reading and on Windows; macOS not run |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | 4.2 | suggestion | no; step 2, with the window host | deferred | unassigned | pending |
| ANALYSIS-006 | [analysis-001](analysis-001.md) | 2.3 | suggestion | no; step 2, before tabs are stored | deferred | unassigned | pending |
| ANALYSIS-007 | [analysis-001](analysis-001.md) | 2.1 | suggestion | no; step 6, before AI clients are run | deferred | unassigned | pending |
| ANALYSIS-008 | [analysis-001](analysis-001.md) | 2.1 | suggestion | no; step 5, before hooks run | deferred | unassigned | pending |
| ANALYSIS-009 | [analysis-001](analysis-001.md) | 7.1 | suggestion | yes: the PM adopts the rule now, as it is expensive to change later | verified | D4 | verified: analysis-002 |
| ANALYSIS-010 | [analysis-001](analysis-001.md) | 5.0, 5.3 | suggestion | no separate fix: already required in assignment D2 | verified | D2 | verified: qa-004 and analysis-004 |
| ANALYSIS-011 | [analysis-001](analysis-001.md) | 4.4 | suggestion | yes: the design names only two options | verified | D4 | verified: qa-002 and analysis-002 |
| ANALYSIS-012 | [analysis-001](analysis-001.md) | 3.4 | suggestion | no; optional cleanup | deferred | unassigned | pending |
| ANALYSIS-013 | [analysis-001](analysis-001.md) | several | suggestion | no; optional cleanup | deferred | unassigned | pending |
| ANALYSIS-014 | [analysis-001](analysis-001.md) | several | suggestion | no; optional cleanup | deferred | unassigned | pending |
| ANALYSIS-015 | [analysis-001](analysis-001.md) | 1.3 | suggestion | no; step 2, at the next package change | deferred | unassigned | pending |
| ANALYSIS-016 | [analysis-001](analysis-001.md) | 4.1 | suggestion | recheck with Photino; milestone C trial | deferred | unassigned | pending |
| ANALYSIS-017 | [analysis-001](analysis-001.md) | 4.1 | suggestion | yes: one line, and the window host is being replaced anyway | verified | D4 | verified by source and build only |
| QA-001 | [qa-001](qa-001.md) | 3.1, 3.3 | critical | duplicate of ANALYSIS-001, found independently | duplicate | ANALYSIS-001 | pending |
| QA-002 | [qa-001](qa-001.md) | 3.1 | warning | yes: a test that fails at random makes CI unreliable | verified | D4 | verified: qa-002, 6 runs |
| QA-003 | [qa-001](qa-001.md) | 2.3, 4.1 | suggestion | yes: small, and the same startup code is being changed | verified | D4 | verified: qa-002 |
| QA-004 | [qa-001](qa-001.md) | 2.1 | suggestion | no; the wait is a duplicate of ANALYSIS-008 (step 5); starting when already cancelled goes to step 2 | deferred | unassigned | pending |
| QA-005 | [qa-001](qa-001.md) | 4.2 | suggestion | recheck with Photino, then decide | verified | D4 | verified: qa-002, real window at 150 percent |

| QA-020 | [qa-002](qa-002.md) | 6.2 | warning | yes: the macOS check passes without evidence, so 6.2 gives none for design decision 6 | verified | D5 | verified: qa-003 by reading; macOS not run |
| ANALYSIS-020 | [analysis-002](analysis-002.md) | 6.2 | warning | duplicate of QA-020, found independently | duplicate | QA-020 | pending |
| QA-021 | [qa-002](qa-002.md) | 6.2 | suggestion | yes, raised by the PM: a lost early key press would fail the macOS CI run that task 6.3 must pass; same flow as QA-020 | verified | D5 | verified: qa-003, spec test and real key press and click trials on Windows; macOS not run |
| ANALYSIS-023 | [analysis-002](analysis-002.md) | 6.2 | suggestion | duplicate of QA-021 | duplicate | QA-021 | pending |
| ANALYSIS-021 | [analysis-002](analysis-002.md) | 6.2 | suggestion | yes, raised by the PM: a Finder refusal fails the macOS CI run that task 6.3 must pass; same script | verified | D5 | verified by reading: analysis-003; macOS not run |
| ANALYSIS-022 | [analysis-002](analysis-002.md) | 6.2 | suggestion | yes, raised by the PM: without it the check may pass while real input is lost, which defeats 6.2; removes code | verified | D5 | verified by reading: analysis-003; macOS not run |
| ANALYSIS-024 | [analysis-002](analysis-002.md) | 7.1 | suggestion | yes: task 7.1 requires the docs to be correct | verified | D6 | verified: analysis-005; design decision 5 corrected by the PM |
| ANALYSIS-025 | [analysis-002](analysis-002.md) | 4.2 | suggestion | no; hypothesis. Reconsider if a start by hand with a saved maximized placement shows the window moving | deferred | unassigned | pending |
| ANALYSIS-026 | [analysis-002](analysis-002.md) | 4.4 | suggestion | no; optional cleanup | deferred | unassigned | pending |
| ANALYSIS-040 | [analysis-003](analysis-003.md) | 6.2, 6.3 | suggestion | no change now: possible false failure, not a false pass. Reconsider if the first macOS CI run fails with "did not report any input"; fallback is one unscored focus click | deferred | task 6.3 | pending |
| ANALYSIS-050 | [analysis-004](analysis-004.md) | 5.3 | suggestion | yes, raised by the PM: after a reconnect the app tells the user "Git was still not found" for a check they did not ask for, which misstates the app-shell git detection behavior | verified | D6 | verified: qa-005 (spec fails on old code; browser trial with simulated missing git) |
| ANALYSIS-051 | [analysis-004](analysis-004.md) | 5.0 | suggestion | no; optional cleanup | deferred | unassigned | pending |
| ANALYSIS-052 | [analysis-004](analysis-004.md) | 5.0-5.3 | suggestion | no; optional cleanup | deferred | unassigned | pending |
| ANALYSIS-053 | [analysis-004](analysis-004.md) | 6.2, 6.3 | suggestion | user decided 2026-12-09: CI on every branch push, no separate pull_request trigger; also drop workflow_call and the macOS format step | verified | D6 | verified: analysis-005 and qa-005 |
| ANALYSIS-054 | [analysis-004](analysis-004.md) | 6.1 | suggestion | user decided 2026-12-09: remove from development builds, move to step 12 (roadmap updated) | verified | D6 | verified: analysis-005 and qa-005 |
| ANALYSIS-055 | [analysis-004](analysis-004.md) | 1.3 | suggestion | no; low value, hypothesis unchecked | deferred | unassigned | pending |
| ANALYSIS-056 | [analysis-004](analysis-004.md) | 7.1, 7.2 | suggestion | yes: task 7.1 requires the docs to be correct; with ANALYSIS-024 | verified | D6 | verified: analysis-005; 7.2 updates the macOS sentences after the first CI run |
| QA-080 | [qa-006](qa-006.md) | 4.3 | suggestion | no: the three details are in the user's pasted trial output (types: Files; webkitRelativePath empty) and the PM ran the trial from the Debug build | dismissed | PM | n/a |

Details of each finding are in its source report.
