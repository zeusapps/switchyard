# Findings: run-on-macos

Orchestrator-owned ledger. Preserve entries and dated history across rechecks, resumption and archive.

## Current orchestrator

- Client: Claude Code. Since: 2026-12-19. Previous owner: none.

## Summary

| ID | Source | Task or requirement | Severity | Blocking | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | [QA 1](qa-001.md) | build script, RID list | suggestion | no | deferred | PM | not yet checked against the script line |
| QA-002 | [QA 1](qa-001.md) | `LSMinimumSystemVersion` | suggestion | no | deferred | PM | to confirm against the .NET 10 supported-OS table |
| QA-003 | [QA 1](qa-001.md) | `--install` order | suggestion | no | deferred | PM | confirmed in the script (lines 84-88) |
| QA-004 | [QA 1](qa-001.md) | `DraftRunnerTests` `/var` path | suggestion | no | deferred | PM | fails on `main` too; a fix already used in 2026-12-11 is a candidate |
| QA-005 | [QA 1](qa-001.md) | native string, icon call | suggestion | no | deferred | PM | not yet checked |
| QA-006 | [QA 1](qa-001.md) | stale comment and README sentence | suggestion | no | fixed, awaiting verification | Developer | commit 4dfa165; QA recheck pending |

## History

- 2026-12-19: QA 1 (`qa-001.md`) reviewed the macOS delta of PR #1 at baseline `origin/main` and head `0e2337b`. Result: 0 critical, 0 warning, 6 suggestion. Only the report was written by QA; no repository file was changed. `scripts/review-identity.ps1` was not run (PowerShell missing); before and after identity recorded with `git rev-parse HEAD` and `git status`.
- 2026-12-19: the developer fixed QA-006 (`4dfa165`). Verification by an independent QA recheck is still open.
- All suggestions are deferred, because the severity gate gives a fix round only to critical findings and warnings.
