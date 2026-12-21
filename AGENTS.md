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

- The main agent is Crew's PM. In Claude Code the repository's `.claude/settings.json` selects the PM output style (`crew:PM`). In Codex, the main agent is the PM and uses the `crew-pm` skill before the first repository work.
- The project facts for specialists are in `.agents/profile.md`.
- The specialists are Crew's roles: `crew:developer`, `crew:qa` and `crew:code-analyzer` in Claude Code, and the `crew-*` roles in Codex.
