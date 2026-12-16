# Handoff

For a new session in Claude Code or Codex. The PM keeps this page current at the end of every phase and before a long assignment. Read `.agents/roles/pm.md` and `.agents/workflows/openspec-delegation.md` first, then this page, [findings.md](findings.md) and [tasks.md](../tasks.md).

## Where the work is

- Branch `change/refine-look-and-feel`, local only. Nothing is pushed.
- One local commit for each reviewed phase. Uncommitted changes under `docs scripts src tests ui` belong to the phase that is running.

| Phase | Tasks | State |
| --- | --- | --- |
| 1. Shared look, graph and details panel | 1.1–1.4 | Building |
| 2. Color themes | 2.1–2.5 | Not started |
| 3. Question, command panel and context menus | 3.1–3.5 | Not started |
| 4. Mascot | 4.1–4.5 | Not started |
| 5. Acceptance and closure | 5.1–5.4 | Not started |

## Next step

If no developer is running: check the uncommitted changes against tasks 1.1 to 1.4 and assign what is missing to a developer. Then run QA 1 and Analysis 1 as reserved in the ledger, triage, commit phase 1 and start phase 2.

## Rules from the user

- Work in phases, so that it can move to Codex between them.
- Local commits only: no push, no GitHub build. Gate B asks for the merge into the local `main`.
- The user tries the result after phase 5.
