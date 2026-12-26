# Analysis report: protect-linked-folders / Analysis 3

## Review target

- Reviewer / role: Analysis 3 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 (from `claude --version`) / subagent, auto mode / `claude-opus-5-6`
- Date: 2026-12-26 16:50 UTC
- Change root / assignment: `openspec/changes/protect-linked-folders` / Analysis 3, second recheck of ANALYSIS-005
- Task and requirement references: tasks 1.2 and 1.7 in [tasks.md](../tasks.md); the first goals and decision 3 of [design.md](../design.md); the last requirement of [spec.md](../specs/linked-folder-protection/spec.md)
- Scope: points 1 and 2 of Analysis 2, in `src/ZeusApps.Git.Core/Repositories/LinkGuard.cs`, `docs/architecture.md`, the spec and the design
- Baseline commit: `9272daf`
- Implementation identity before: `head=f634488 baseline=9272daf files=7 diff=2d94c8b8b28c untracked=0/e3b0c44298fc`
- Identity after: the same line. No unexpected change
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md), [analysis-002.md](analysis-002.md) / ANALYSIS-005
- Out of scope: the message lines of task 2.4, which QA checked

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Corrected text | Read the named places against points 1 and 2 of Analysis 2 | See "Re-verification" | Both points are met |
| Behavior | `git diff -- src/ZeusApps.Git.Core/Repositories/LinkGuard.cs` | Outside `LinkMessage`, the diff has comment lines only. The git calls and the looks are the same | No change of behavior from this finding |

## Findings

**No findings.** No ID of the range 026 to 030 is used.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-005, point 1 | identity above | `LinkGuard.cs:8-9` and `docs/architecture.md:588` say that `diff-files` reads the size and the time, and seldom the content, as `git status` does on every refresh, and that nothing there is changed. The comment at `LinkGuard.cs:31-33` names the size and the time and makes no promise about content. `spec.md:99` says that the git commands MAY read committed files behind a junction and that nothing SHALL change anything there | verified |
| ANALYSIS-005, point 2 | identity above | `design.md:27` says "The app's own looks never list a folder of the disk and never go through a link." This agrees with the goal at `design.md:16` | verified |

None of these places still promises that git reads no content behind a junction. The four texts agree with each other.

## Assessment and limitations

- ANALYSIS-005 is met in full. The orchestrator closes it.
- The basis for "seldom their content" is the reading of git's source in Analysis 2. It was not read again and not measured.
- Not performed: tests, a build and a probe, as assigned.
- Decisions needed: none.
