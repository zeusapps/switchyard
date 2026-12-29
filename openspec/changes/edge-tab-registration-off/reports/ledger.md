Ledger format: 1

# Ledger: edge-tab-registration-off

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-29 21:52
- Stage: 2 Build; developer run dev-001 on group 1
- Target: baseline 61d7a12; no implementation yet
- Waiting for the user: nothing
- Next: review of the finished change by QA and the code analyzer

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

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dev-001 | developer | Claude Code / role default | none | 1.1 to 1.6 | 61d7a12; files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc | 2026-12-29 21:52 | | running | evidence under reports/evidence/dev-001/ | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

No reviews have run yet.

## History

### 2026-12-29 21:49 · Plan written

- The plan follows an investigation of 2026-12-29 on Windows. Measured there: one hidden tab proxy window of the shell and +6 GDI, +3 USER objects in its process for each page opened in headless Edge under Playwright (26 proxies, +156 GDI in one recording); no growth with the feature `msWindowTabManagerPublic` switched off; Edge honors only the last `--disable-features` switch.
- The reproduction scripts and the recordings are kept outside the repository and outside the temporary folder.
- The branch is in the main checkout. Roadmap step 10d was added.

### 2026-12-29 21:52 · Gate A passed, plan revised, build started

- The proposal and the tasks now hold the report (task 2.1); the close moved to group 3. Validation in strict mode passes.
- dev-001: group 1 assigned to the developer.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none
- Acceptance: not started
- Findings: none
- Gaps not verified: macOS and WebKit are untouched by design; to be confirmed by review
- Commit: not yet committed
- OpenSpec tasks: none done
