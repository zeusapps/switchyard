# Findings: bootstrap-desktop-app

Orchestrator-owned ledger. Preserve entries and dated history.

## Current orchestrator

- Client / version: Claude Code 2.1.339
- Session identity: initial project session
- Since (UTC): 2026-12-08T20:35Z
- Previous owner: none

## Assignments and reservations

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D0 | orchestrator | Claude Code / claude-opus-5-5 | the delegation rules did not exist before this task | 1.1 | none | none | returned |
| D1 | developer | Claude Code / sonnet | none: role default, run as a general-purpose agent because the role files were added during this session | 1.2-4.4 | none | none | returned; 4.3 partial |
| D2 | developer | Claude Code / sonnet | none: role default | 5.0-5.3, 6.1, 6.2, 7.1 | `screenshots/dev-*.png` | none | returned |
| D3 | developer | Claude Code / sonnet | none: role default | Photino switch (4.1-4.4), macOS window check (6.2), ANALYSIS-001, 002, 003, 004, 009, 011, 017, QA-002, 003, 005 | none | none | running |
| Q1 | qa | Claude Code / sonnet | none: role default | 1.1-4.4 at the checkpoint commit, in a separate worktree | `reports/qa-001.md` | QA-001 to QA-019 | returned; 006 to 019 unused |
| A1 | code-analyzer | Claude Code / opus | none: role default | 1.1-4.4 at the checkpoint commit, in a separate worktree | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-019 | returned; 018 and 019 unused |

## Notes

- A trial in D1 made InfiniFrame download the WebView2 installer, and probably run it. The installed runtime is unchanged: same version, with a folder date before the trial. The app now checks for the runtime first.
- Task 4.3: a drag with the real mouse and choosing a folder in the dialog were not exercised. They need the user.
- The foundation is committed as an unreviewed checkpoint on the change branch, so that reviews and D2 can run at the same time. Tasks are marked done after review.

## Summary

| ID | Source report(s) | Task / requirement | Severity | Fix in this change / rationale | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 3.1, 3.3 | critical | yes: breaks per-launch credentials | assigned | D3 | pending |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 3.1, 3.2 | warning | yes: can add a listening address or stop the start | assigned | D3 | pending |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 4.1, 4.4, 7.3 | warning | yes: confirmed in the library source and by its issue 437; switch to Photino (design decision 2) | assigned | D3 | pending |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 2.1, 6.3 | warning | yes: would fail the macOS CI run | assigned | D3 | pending |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | 4.2 | suggestion | no; step 2, with the window host | deferred | unassigned | pending |
| ANALYSIS-006 | [analysis-001](analysis-001.md) | 2.3 | suggestion | no; step 2, before tabs are stored | deferred | unassigned | pending |
| ANALYSIS-007 | [analysis-001](analysis-001.md) | 2.1 | suggestion | no; step 6, before AI clients are run | deferred | unassigned | pending |
| ANALYSIS-008 | [analysis-001](analysis-001.md) | 2.1 | suggestion | no; step 5, before hooks run | deferred | unassigned | pending |
| ANALYSIS-009 | [analysis-001](analysis-001.md) | 7.1 | suggestion | yes: the PM adopts the rule now, as it is expensive to change later | assigned | D3 | pending |
| ANALYSIS-010 | [analysis-001](analysis-001.md) | 5.0, 5.3 | suggestion | no separate fix: already required in assignment D2 | awaiting-verification | D2 | pending |
| ANALYSIS-011 | [analysis-001](analysis-001.md) | 4.4 | suggestion | yes: the design names only two options | assigned | D3 | pending |
| ANALYSIS-012 | [analysis-001](analysis-001.md) | 3.4 | suggestion | no; optional cleanup | deferred | unassigned | pending |
| ANALYSIS-013 | [analysis-001](analysis-001.md) | several | suggestion | no; optional cleanup | deferred | unassigned | pending |
| ANALYSIS-014 | [analysis-001](analysis-001.md) | several | suggestion | no; optional cleanup | deferred | unassigned | pending |
| ANALYSIS-015 | [analysis-001](analysis-001.md) | 1.3 | suggestion | no; step 2, at the next package change | deferred | unassigned | pending |
| ANALYSIS-016 | [analysis-001](analysis-001.md) | 4.1 | suggestion | recheck with Photino; milestone C trial | deferred | unassigned | pending |
| ANALYSIS-017 | [analysis-001](analysis-001.md) | 4.1 | suggestion | yes: one line, and the window host is being replaced anyway | assigned | D3 | pending |
| QA-001 | [qa-001](qa-001.md) | 3.1, 3.3 | critical | duplicate of ANALYSIS-001, found independently | duplicate | ANALYSIS-001 | pending |
| QA-002 | [qa-001](qa-001.md) | 3.1 | warning | yes: a test that fails at random makes CI unreliable | assigned | D3 | pending |
| QA-003 | [qa-001](qa-001.md) | 2.3, 4.1 | suggestion | yes: small, and the same startup code is being changed | assigned | D3 | pending |
| QA-004 | [qa-001](qa-001.md) | 2.1 | suggestion | no; the wait is a duplicate of ANALYSIS-008 (step 5); starting when already cancelled goes to step 2 | deferred | unassigned | pending |
| QA-005 | [qa-001](qa-001.md) | 4.2 | suggestion | recheck with Photino, then decide | assigned | D3 | pending |

Details of each finding are in its source report.
