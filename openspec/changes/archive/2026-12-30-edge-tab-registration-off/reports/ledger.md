Ledger format: 1

# Ledger: edge-tab-registration-off

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-30 10:19
- Stage: Closed; merged into `main` and archived
- Target: baseline 61d7a12; identity files=4 diff=4ee9d2d7592d untracked=1/cd0d74833042, then the change commit
- Waiting for the user: nothing
- Next: nothing in this change. Filing the report stays with the user

## Current orchestrator

- Client / version: Claude Code 2.1.358 (Claude Code)
- Session identity: 77ccc316-76a4-4875-8eb6-4cf982f04190
- Since (UTC): 2026-12-29 21:49
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-29 21:49 | Asked for a change from the investigation of the same day, and gave its limits: only headless Edge on Windows; keep the test runner's list of switched-off features and do not write it into the repository; no `ignoreDefaultArgs: true`; check the browser's command line before and after; check through the project's configuration with at least 30 browser tests and the shell's GDI and USER counts before and after; the reason in a code comment; the smallest change; keep the reproduction scripts outside the temporary folder | The plan may be written. The build waits for gate A |
| 2026-12-29 21:50 | Gate A: approved the plan. Added to it: after the fix is verified locally, a report of the problem is prepared. Filing and publication stay with the user | The developer may start group 1. The PM prepares the report after the verification, outside the repository |
| 2026-12-30 07:55 | Gate B: approved the push of the branch and, after Validate passes, the merge into `main`; asked to carry on until the change is done. No trial, because no file of the app changed | The PM pushes, waits for Validate, merges, closes and archives |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dev-001 | developer | Claude Code / role default | none | 1.1 to 1.6 | 61d7a12; files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc | 2026-12-29 21:52 | 2026-12-29 22:10 | partial | evidence under reports/evidence/dev-001/ | none |
| dev-002 | developer | Claude Code / claude-sonnet-5-6 | none | 1.4, 1.6: the one spec that sets its own launch options | 61d7a12; files=3 diff=dae3257638a1 untracked=1/cd0d74833042 | 2026-12-29 22:12 | 2026-12-29 22:16 | handed off | evidence under reports/evidence/dev-002/ | none |
| qa-001 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 | none | the finished change, tasks 1.1 to 1.6 | 61d7a12; files=4 diff=3ab59bb8ad46 untracked=1/cd0d74833042 | 2026-12-29 22:17 | 2026-12-29 23:16 | handed off | reports/qa-001.md, reports/evidence/qa-001/ | QA-001 to QA-020 |
| analysis-001 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6 | none | the finished change | 61d7a12; files=4 diff=3ab59bb8ad46 untracked=1/cd0d74833042 | 2026-12-29 22:17 | 2026-12-29 22:21 | handed off | reports/analysis-001.md | ANALYSIS-001 to ANALYSIS-020 |
| dev-003 | developer | Claude Code / claude-sonnet-5-6 | none | QA-001, QA-002: one sentence of known limitations in the guide | 61d7a12; files=4 diff=3ab59bb8ad46 untracked=1/cd0d74833042 | 2026-12-29 23:20 | 2026-12-29 23:22 | handed off | docs/development.md | none |
| qa-002 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 | none | recheck of QA-001 and QA-002: the diff of the guide | 61d7a12; files=4 diff=4ee9d2d7592d untracked=1/cd0d74833042 | 2026-12-29 23:23 | 2026-12-29 23:25 | handed off | reports/qa-002.md | QA-021 to QA-030 |

## Findings

Open 0 · deferred 0 · verified 3 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | [qa-001](qa-001.md) | scenario "Another browser or system", tasks 1.2 and 1.6 | warning | yes: it touches an agreed scenario | verified | dev-003 | [qa-002](qa-002.md) |
| QA-002 | [qa-001](qa-001.md) | design D1, D2 | suggestion | no | verified | dev-003 | [qa-002](qa-002.md) |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | design D1, proposal Impact | suggestion | no: planning text only | verified | PM | the PM's own edit of design.md and proposal.md, 2026-12-29 |

## History

### 2026-12-29 21:49 · Plan written

- The plan follows an investigation of 2026-12-29 on Windows. Measured there: one hidden tab proxy window of the shell and +6 GDI, +3 USER objects in its process for each page opened in headless Edge under Playwright (26 proxies, +156 GDI in one recording); no growth with the feature `msWindowTabManagerPublic` switched off; Edge honors only the last `--disable-features` switch.
- The reproduction scripts and the recordings are kept outside the repository and outside the temporary folder.
- The branch is in the main checkout. Roadmap step 10d was added.

### 2026-12-29 21:52 · Gate A passed, plan revised, build started

- The proposal and the tasks now hold the report (task 2.1); the close moved to group 3. Validation in strict mode passes.
- dev-001: group 1 assigned to the developer.

### 2026-12-29 23:20 · Reviews returned, triage

- qa-001: scenarios 1 and 2 hold on the full Edge suite on Windows (715 passed, 127 skipped, no tab proxy, Explorer's GDI count the same before and after). The .NET suite, the interface unit tests, the format check and the changed spec in WebKit for Windows passed.
- QA-001: a browser that the interactive mode shows after a headless start keeps the changed switch. Decision: a known limitation, as the profile says for a rare path. The delta spec got a scenario for it, and the guide gets one sentence. No code.
- QA-002: three rare values of a debug variable turn the setting off in a headless run. A suggestion; the same sentence of the guide names it, because it costs nothing more. No code.
- ANALYSIS-001: the PM corrected design D1 and the proposal's Impact.
- The proposal now gives the checked size of the suite.

### 2026-12-29 23:35 · Recheck, report, acceptance

- qa-002: QA-001 and QA-002 verified as known limitations; the hygiene check passed; no new finding.
- Task 2.1: the PM made a standalone reproduction folder and the report text outside the repository. Its three cases ran from that folder alone on Windows: headless Edge, 4 pages, +24 GDI kept; with the feature off, 0; WebKit, 0. A search found no private name in it. Nothing was filed or published.
- No trial package: the change touches no file of the app, so there is nothing to try in the window. The PM says so at gate B.
- Tasks 1.1 to 1.6 and 2.1 are checked. Task 3.1 waits for the close.

### 2026-12-30 09:35 · Pushed, checked, merged, closed

- Validate run 52707018425 on commit 4dcb118: the Windows job passed. The macOS job found no hosted runner in the first attempt and passed in the one rerun.
- `main` had moved by step 10c meanwhile. The merge had one conflict, in the roadmap table: both rows were kept. The new specs of step 10c set no launch options of their own.
- Step 10d is done in the roadmap, task 3.1 is checked, the change is archived.

### 2026-12-30 10:19 · Validate on main

- Run 52720799613 on commit 1516107, the close on `main`: the Windows job passed. The macOS job found no hosted runner in two attempts and did not run. The macOS job did pass on the branch, before the merge with step 10c; the change applies nothing on macOS.
- The merged branch is removed, locally and on the remote.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: [qa-001](qa-001.md) (identity diff=3ab59bb8ad46), [qa-002](qa-002.md) and [analysis-001](analysis-001.md); qa-002 covers the last identity, diff=4ee9d2d7592d, which differs only in the guide
- Acceptance: scenarios 1 and 2 by measurement on the full Edge suite on Windows (qa-001); scenario 3 by the resolved options and by source; scenario 4 is the known limitation
- Findings: 3 verified, none open
- Gaps not verified: macOS (no Mac; untouched by construction); a run with a visible browser and the interactive mode (no window allowed; judged from source)
- Commit: a5d7fa8, pushed with the branch at 4dcb118, merged into `main` as 23486fe; CI run 52707018425 passed on Windows and, in the rerun, on macOS
- OpenSpec tasks: all done
