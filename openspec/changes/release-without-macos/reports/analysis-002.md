# Analysis report: release-without-macos / 2 (recheck, light)

Result: ANALYSIS-002 is fixed. No new findings.

## Review target

- Reviewer / role: Analysis 2 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 (from the ledger, not observed again) / subagent, reads only / claude-opus-5-6
- Date: 2026-12-30 23:15 UTC
- Change root / assignment: `openspec/changes/release-without-macos` / Analysis 2
- Task and requirement references: task 1.4 of [tasks.md](../tasks.md), as the commit list names it; "Publishing from a tag" in [the spec delta](../specs/release-publishing/spec.md)
- Scope: the changed sentence in `docs/development.md` and the changed line in `docs/roadmaps/macos-checklist.md`, compared with `.github/workflows/validate.yml` and `.github/workflows/release.yml`
- Baseline commit: `3a953b5`
- Identity before: `head=da0179f baseline=3a953b5 files=5 diff=184e7081e21a untracked=0/e3b0c44298fc`
- Identity after: `head=da0179f baseline=3a953b5 files=5 diff=184e7081e21a untracked=0/e3b0c44298fc`. Same as before, and as expected
- The four files of Analysis 1 are unchanged: their own identity still has `files=4 diff=1fe772485d1f`
- `docs/roadmaps/macos-checklist.md` is not in the identity paths. Its edit was read at `da0179f`, with no uncommitted change
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md) / ANALYSIS-002. ANALYSIS-001 was dismissed by the PM and not rechecked

## Analysis performed

| Area | Method | Outcome |
| --- | --- | --- |
| The two corrected places | Read the diff from `3a953b5` and compared it with the triggers and the conditions of the two workflows | Both are true |
| Regression | Read the sentences around each edit; searched the four documents for "every push" and "workflow_call" | No contradiction and no harmful repetition |
| Build, tests, a run on GitHub | Not performed: read-only review | |

## Findings

**No findings.** No ID from `ANALYSIS-011` to `ANALYSIS-015` is used.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-002 | `docs/development.md:452` | The sentence on the call now says that only the Windows job runs for a version tag. This agrees with the condition on the `macos` job and with the only caller, `release.yml`, which starts on tags `v*` | fixed |
| ANALYSIS-002 | `docs/roadmaps/macos-checklist.md:51` | "On every push to a branch" agrees with the push trigger. The words "block like every other check there" now speak of branches only. The new last sentence agrees with the two conditions | fixed |

The checklist now also says that a release does not wait for the macOS job. `docs/releases.md` says the same. This is not a finding: the older words of that line on blocking checks need the limit beside them.

## Assessment and limitations

- Verdict: accept.
- Not verified: the path of a version tag on GitHub, until the next tag (D2). This is the same limit as in Analysis 1.
- No unexpected writes. No decision is needed.
