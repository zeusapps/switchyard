# Findings: follow-up-macos-trial

## Current orchestrator

- Client: Claude Code, PM session of 2026-12-19. Since: 2026-12-19. Previous owner: none.

## Gates

- Gate A: on 2026-12-19 the user asked the PM to review pull request #1 against the project's standards, then decided: "let's merge as is, and you correct everything as follow up". The PM merged PR #1 on GitHub with a merge commit (no Validate run: GitHub builds stay off by the user's decision of 2026-12-16) and wrote this plan. The PM takes the user's instruction to correct everything as the approval of this plan, whose scope is the review the user read, plus the Mac problems the trial found.

## Assignments and reservations

| Assignment | Role | Client | Model | Scope | Report | IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |

## Summary

| ID | Source | Task, requirement | Severity | Valid | Status | Fix | Verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PR1 QA-001 | [PR #1 QA 1](../../archive/2026-12-19-run-on-macos/reports/qa-001.md) | 2.3 | suggestion | Yes: the script computes `osx-x64` on an Intel Mac, which the project does not restore | assigned | Task 2.3 | Open |
| PR1 QA-002 | PR #1 QA 1 | 2.3 | suggestion | To confirm: the minimum macOS in the bundle may be below what .NET 10 supports | assigned | Task 2.3 | Open |
| PR1 QA-003 | PR #1 QA 1 | 2.3 | suggestion | Yes: `--install` deletes the installed app before copying, and checks for a running app only after the build | assigned | Task 2.3 | Open |
| PR1 QA-004 | PR #1 QA 1 | 2.5 | warning | Yes: a .NET test fails on macOS (`/var` and `/private/var`); macOS must keep working | assigned | Task 2.5 | Open |
| PR1 QA-005 | PR #1 QA 1 | 2.4 | suggestion | Yes: a native string is not freed, and an icon failure would skip window placement | assigned | Task 2.4 | Open |
| PR1 QA-006 | PR #1 QA 1 | 2.1 | suggestion | Yes, and not fixed: the PR's ledger says fixed, but commit `4dfa165` changed another README paragraph; the Status paragraph is unchanged | reported | Task 2.1 | The PM read the commit |
| PM-001 | The PM's review of PR #1 | 3 | warning | Yes: after signing in, Draft stays off until a restart (seen on the Mac; the interface never looks again) | assigned | Task group 3 | Open |
| PM-002 | The PM's review of PR #1 | 4 | warning | Yes: on macOS the app menu reads "Quit switchyard" and there is no Edit menu | assigned | Task 4.1 | Mac only |
| PM-003 | The PM's review of PR #1 | 2.2 | warning | Yes: `npm ci` fails on a Mac from the committed lock file | assigned | Task 2.2 | Open |
| PM-004 | The PM's review of PR #1 | 5.2, 5.3 | warning | Yes: PR #1's Windows code paths were not run, and its code was not analyzed | assigned | Tasks 5.2, 5.3 | Open |

## Finding details and history

### Review of PR #1 (2026-12-19)

The PM read PR #1 against the project's standards: no OpenSpec plan (only reports, in a folder outside the archive that `openspec list` showed as an open change with no tasks); QA only, no code analysis; no Windows run; a ledger state outside the workflow ("fixed, awaiting verification") for a fix that is incomplete; 23 commits with a merge of `main` into the branch. The code itself is sound. The user merged it as is on 2026-12-19. The PM moved the folder to `archive/2026-12-19-run-on-macos/` with a proposal recorded afterwards, left its reports unchanged, and carried its findings here under the prefix PR1. PR1 QA-004 is raised to warning here, because macOS must keep working and the suite is required.
