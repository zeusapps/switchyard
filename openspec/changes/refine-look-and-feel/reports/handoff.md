# Handoff

For a new session in Claude Code or Codex. The PM keeps this page current at the end of every phase and before a long assignment. Read `.agents/roles/pm.md` and `.agents/workflows/openspec-delegation.md` first, then this page, [findings.md](findings.md) and [tasks.md](../tasks.md).

## Where the work is

- Branch `change/refine-look-and-feel`, local only. Nothing is pushed.
- One local commit for each reviewed phase. Uncommitted changes under `docs scripts src tests ui` belong to the phase that is running.

| Phase | Tasks | State |
| --- | --- | --- |
| 1. Shared look, graph and details panel | 1.1–1.4 | Done: built, reviewed, fixed, rechecked and committed |
| 2. Color themes | 2.1–2.5 | Done. All five tasks reviewed and accepted for the phase 2 commit |
| 3. Question, command panel and context menus | 3.1–3.5 | Not started |
| 4. Mascot | 4.1–4.5 | Not started |
| 5. Acceptance and closure | 5.1–5.4 | Not started |

## Next step

Start phase 3 from the local phase 2 commit. Review [the tasks](../tasks.md), decisions 3–5 and 8, the app-shell, repository-tabs, command-panel and context-menus specs, and ANALYSIS-026. Confirm the current baseline before assigning a developer. Keep working phase by phase with a local commit and a fresh handoff after each reviewed phase.

Phase 2 now includes the first empty background on startup. The user asked for that fix before acceptance. The authored theme lists and live preview are phase 3, with the on-screen check of recoloring an open diff. Windows real-window acceptance is in phase 5. macOS remains open.

## Building on this machine

`global.json` needs SDK 10.0.115 exactly, and the installed SDK is newer. Use the copy in the ignored folder `artifacts/sdk-10.0.115`, for the current process only:

```
$env:DOTNET_ROOT = (Resolve-Path artifacts/sdk-10.0.115).Path; $env:PATH = "$env:DOTNET_ROOT;$env:PATH"
```

Do not change `global.json`, and do not build from outside the repository to avoid it.

## Rules from the user

- Work in phases, so that it can move to Codex between them.
- Local commits only: no push, no GitHub build. Gate B asks for the merge into the local `main`.
- The user tries the result after phase 5.
