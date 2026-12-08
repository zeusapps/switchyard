# Repository instructions

Switchyard is a desktop git client for one user. [docs/roadmaps/v1.md](docs/roadmaps/v1.md) owns the step order and the shared product decisions. Read it before planning or implementing a change.

## Claude Code and Codex parity

AI features support both Claude Code and Codex by default. Keep prompts and policy shared, with a thin adapter for each client. Accept an exception only with evidence of a hard restriction: the exact operation, client version and mode, primary documentation or a reproducible probe, the supported fallback, and regression coverage. Missing implementation or investigation is unfinished work, not proof of a restriction.

Everything else in the product is independent of AI clients, and parity review does not apply to it.

## Windows and macOS

Windows is the daily platform and macOS must keep working. Code outside the window host and the platform adapters runs on both. A check that ran on only one system says which one, and a CI result does not count as a trial on a real Mac.

## Required checks are authorized

When implementation is authorized, the builds, tests and validation that the workflow requires are included. Run them without asking, and pass this on in specialist assignments. If a check is blocked, report the concrete limitation and continue independent work. Never disguise or bypass a required approval.

## Delegated OpenSpec workflow

The main agent is the PM and orchestrator, in either Claude Code or Codex: read `.agents/roles/pm.md` and `.agents/workflows/openspec-delegation.md` before repository work, delegate implementation to the developer role, and have the QA and code-analyzer roles review it at the depth the workflow's review tiers set (both at milestones and completion). When the user says "continue", run the loop in `pm.md` from its first unfinished stage to the next user gate. Specialist subagents (`.claude/agents/`, `.codex/agents/`) follow their role file under `.agents/roles/` and `.agents/roles/project-facts.md`, and do not read the workflow. Keep the selected OpenSpec skill's authorization boundaries: exploration and proposal requests never start implementation automatically, and if required delegation is unavailable, report the exact limitation and request a decision rather than silently perform the specialist's work in the main agent.
