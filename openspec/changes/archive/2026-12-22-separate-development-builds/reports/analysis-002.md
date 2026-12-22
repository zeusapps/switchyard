# Analysis report: separate-development-builds / analysis-2

Result: ANALYSIS-001, ANALYSIS-002 and ANALYSIS-004 are verified. The changed text has no regression. **No findings.**

## Review target

- Reviewer / role: analysis-2 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.355 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-22 18:46 UTC
- Change root / assignment: `openspec/changes/separate-development-builds` / analysis-2, recheck after fix round 1
- Task and requirement references: [tasks.md](../tasks.md) 1.6 and 1.7
- Scope and relevant neighboring paths: `README.md`, `docs/releases.md`, `docs/roadmaps/macos-checklist.md`, and `.agents/profile.md` (outside the identity). Read for comparison: the param blocks of `scripts/package.ps1`, `scripts/smoke-package.ps1` and `scripts/build.ps1`, and `docs/installation.md`, `docs/development.md`, `docs/architecture.md`
- Baseline commit: `9dd711b`
- Implementation identity: `head=086317c baseline=9dd711b files=30 diff=30cbe1352fca untracked=3/e6f3ea60f1a4`, with the brief's updated path list
- Before/after identity: the same summary line before and after. No unexpected change.
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md) / ANALYSIS-001, ANALYSIS-002, ANALYSIS-004

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| What changed since analysis-1 | Compared the current diff, file by file, with the diff that analysis-1 read | Inside the identity only `README.md`, `docs/releases.md` and `docs/roadmaps/macos-checklist.md` differ. In the checklist only the avatar line differs. The three untracked files have the same hashes | Confirmed. No code, script or test changed |
| Commands in the documents | Compared with the scripts' param blocks | `-AllowDirty`, `-OutputDirectory`, `-Package` and `-ExpectedKind development` exist with those names, and `development` is an allowed value | Correct by reading. Not run |
| Regression of the changed text | Compared with `package.ps1`, `RunningCopy`, `DataFolder` and the other documents | The README's rule for a release and for both folders is the same as in the code and in `docs/installation.md` | No contradiction |

## Findings

No findings.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `diff=30cbe1352fca` | `docs/releases.md:75` now passes `-ExpectedKind development`, which the script accepts. Line 7 now says that an `-AllowDirty` package is a development build, also from a clean tree, and that `-modified` appears only with uncommitted changes. `package.ps1` does the same | verified (by reading; the commands were not run) |
| ANALYSIS-002 | `diff=30cbe1352fca` | `docs/roadmaps/macos-checklist.md:162` names `ZeusApps.Git.Development`. The only other `Application Support/ZeusApps.Git` in the README, `docs/` and the profile is line 62, which correctly says that the release's folder stays unchanged | verified |
| ANALYSIS-004 | `.agents/profile.md`, working tree | Line 73 names both default folders | verified |

## Assessment and limitations

- Note for the PM, not a finding: `README.md:39` already lists step 8e as done, while `docs/roadmaps/v1.md` still says "planned". Task 2.3 makes them agree. Do it before the merge.
- ANALYSIS-003 and ANALYSIS-005 are deferred and were not rechecked.
- As assigned, no build, test, script or app was started.
- Unexpected writes: none.
