# Analysis report: show-agents-in-worktrees / Analysis 2

ANALYSIS-001 is met. There are no new findings.

## Review target

- Reviewer / role: Analysis 2 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 (from `claude --version`) / subagent, auto mode / `claude-opus-5-6`
- Date: 2026-12-26 19:20 UTC
- Change root / assignment: `openspec/changes/show-agents-in-worktrees` / Analysis 2, the recheck of ANALYSIS-001
- Task and requirement references: task 1.5 in [tasks.md](../tasks.md); decisions 5 and 6 and the risks in [design.md](../design.md); "The badge stays current without load" in [spec.md](../specs/agent-sessions/spec.md)
- Scope: `src/ZeusApps.Git.Core/Agents/AgentSessionReader.cs`, `ui/src/app/state/with-agents.ts`, their tests, the section "Agent sessions on a worktree" in `docs/architecture.md`. Neighbors: `ProcessRunner.cs`, `AgentEndpoints.cs`, `LocalServer.cs`, the two questions in `ui/src/app/layout/overlays`
- Baseline commit: `31e5b52`
- Implementation identity before: `head=e50ce43 baseline=31e5b52 files=45 diff=944eea922258 untracked=18/68f91dd9475d`
- Identity after: the same line. No unexpected change
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md) / ANALYSIS-001

This recheck is by reading only. No build, test or probe was run. The user's `bell-tower` was not run. The source of Bell Tower's launcher was read at `a9b9163`.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| The pace | Source | `AGENT_READ_PACE_MS = 60_000` in `with-agents.ts:8` is the only pace in the product code. The timer starts with the focus and stops without it | Met |
| The limit | Source | `AgentSessionReader.Limit` is 10 seconds (`AgentSessionReader.cs:21`), the only place in the product code | Met |
| The tests | Source | The unit test of the pace uses the constant and fake timers. The test of a hung command uses `Limit` and an injected clock. The browser test `agent-sessions.spec.ts:138` has its own `60_000`, but it moves the page's clock and repeats the step, so it does not wait and does not depend on the exact number | Met. The 30 s in `AgentSessionReaderTests.cs` only stop a hung test |
| The text on the cost | Read `docs/architecture.md:205-231` | "Time of one read" says that the real time is not measured, that the command starts a launcher and then the program, and that it runs git reads for each session's folder. It says that the 100 ms are the stand-in's only. It also names the app's own `git worktree list` for each open project | Met |
| Old numbers | Search in `docs/architecture.md`, the change's code and its tests | No sentence gives 30 seconds for the pace or 3 seconds for the limit. "The answer is kept for 3 seconds" (line 224) is another number, `AgentSessionReader.Keep`, and it is right | Met |
| No action waits | Source | Remove worktree and Discard all start the read with `void` and open their question at once. The line comes when the list does. Nothing else in the interface uses the read | Met |
| The process is ended | Source | At the limit `ProcessRunner` ends the program and everything it started. Bell Tower's launcher waits for its program, so the program and its git reads are still in that tree | Met by source. The test with the stand-in checks one process, not a launcher with a child |
| Closing the app during a hung read | Source | The host waits at most 3 seconds for open requests, as before the fix. Then `Dispose` of the reader ends the process. So the longer limit does not make closing slower | Met by source |

## Findings

**No findings.** `ANALYSIS-021` to `ANALYSIS-025` are not used.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `head=e50ce43 baseline=31e5b52 files=45 diff=944eea922258 untracked=18/68f91dd9475d` | Both constants, their tests, the text in `docs/architecture.md`, and the path of a hung command, all by reading | verified |

## Notes (not findings)

- **The picture component.** Yes, the badge reuses it as the note in Analysis 1 proposed. `AgentMark` stands in `layout/` and draws `app-person-picture` with a constant `pictureFor`, a name, size 16 and no email. So it asks the backend nothing and does not follow the setting for author pictures. `AGENT_PICTURES` moved to `core/agent-sessions.ts`, and the history imports it from there. One addition: the CSS variable `--agent-glyph-padding` makes the glyph larger in the badge. Its default is the old 18%, so the history keeps its look.
- **The roadmap.** `docs/roadmaps/v1.md:548` still says "if the 30 seconds bother". That file is the PM's.

## Assessment and limitations

The fix does what the finding asked for and adds no mechanism: two constants and one paragraph.

The real time of `bell-tower list` is still not known. With 10 seconds, a list with many session folders fits, by the git reads measured in Analysis 1 (150 to 190 ms for each folder). This stays a hypothesis for the whole command. The user's one timing at the trial confirms or changes both numbers.

Not done: tests (QA runs them), macOS, the real window. No file besides this report was written. No decision is needed.
