# Handoff: build-2 (tasks 3.1-3.3)

Result: done. Base `d3f2782`. No commits, no deletions.

- 3.1 `.agents/profile.md`: template headings in order; Commands, Layout, Scope of robustness, Tests, Safety from `project-facts.md`; CMP-002, 003, 004, 005, 006, 007, 009, 011, 012, 018, the Launcher line and the gate B item are in the places the comparison names. Not copied: hygiene, review-identity (CMP-016), required checks (CMP-017). Settings are the approved JSON, no `models` key.
- 3.2 `.claude/settings.json`: `$schema` and `"outputStyle": "crew:PM"` only.
- 3.3 `AGENTS.md`: only "Delegated OpenSpec workflow" changed (three lines, with the Codex `crew-pm` line). `git diff AGENTS.md` shows one hunk, that section.
- `crew check`: no profile error. Remaining until group 4: 6 errors for the old agents (`.claude/agents/{code-analyzer,developer,qa}.md`, `.codex/agents/*.toml`), 2 errors for the old templates (`analysis-report`, `qa-report`), 2 warnings (`skillsScope: project` missing; OpenSpec skills version 1.13.1 vs CLI 2.4.1).
- Sections that hold facts the comparison told me to word: "Systems" and "Functional checks" are in Tests as CMP-006 and CMP-009 give them.
