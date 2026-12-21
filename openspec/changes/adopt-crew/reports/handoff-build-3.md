# Handoff: build-3 (tasks 4.1, 4.2)

Result: done.

- 4.1: 17 local workflow files deleted after each hash matched both the manifest and the copy in `before-crew/`. Empty folders removed (`.agents/roles`, `.agents/templates`, `.agents/workflows`, `.claude/agents`, `.claude/output-styles`, `.codex/agents`, `.codex`). `docs/development.md` line 3 now links `[AGENTS.md](../AGENTS.md)`.
- Link search outside `openspec/changes/`: one hit, `docs/roadmaps/v1.md:230` (names `project-facts.md`, the PM's). Line 388 names `~/.codex/AGENTS.md`, not a removed file. No other hit.
- 4.2: `skillsScope: project` added to `openspec/config.yaml`. `openspec update --dry-run` planned only repository paths. `openspec update` ran (1.13.1 to 2.4.1): `.claude/commands/opsx/` removed (12 files); `openspec update --dry-run --json` lists no change; the seven Crew skills exist in `.claude/skills/` and `.agents/skills/`. New: `openspec/` skill folders in both places (the starter skill, with 3 references). A snapshot of the home folder skills, agents and codex folders (outside `synced`) was identical before and after.
- `crew check`: "crew check: no problems."
- `openspec validate adopt-crew --strict`: valid.
- Not run: dotnet build, tests, browser suite (no product file changes).
- Identity start: head=d3f2782 baseline=d3f2782 files=3 diff=939426ee7674 untracked=1/31c5059fc7fc
- Identity end: head=d3f2782 baseline=d3f2782 files=67 diff=1230b554b0e6 untracked=9/857478a36729
