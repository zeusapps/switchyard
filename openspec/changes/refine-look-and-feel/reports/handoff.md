# Handoff

For a new session in Claude Code or Codex. The PM keeps this page current at the end of every phase and before a long assignment. Read `.agents/roles/pm.md` and `.agents/workflows/openspec-delegation.md` first, then this page, [findings.md](findings.md) and [tasks.md](../tasks.md).

## Where the work is

- Branch `change/refine-look-and-feel`, local only. Nothing is pushed.
- One local commit for each reviewed phase. Uncommitted changes under `docs scripts src tests ui` belong to the phase that is running.

| Phase | Tasks | State |
| --- | --- | --- |
| 1. Shared look, graph and details panel | 1.1–1.4 | Done: built, reviewed, fixed, rechecked and committed |
| 2. Color themes | 2.1–2.5 | Built and reviewed; fix round Build 4 stopped part-way, code uncommitted |
| 3. Question, command panel and context menus | 3.1–3.5 | Not started |
| 4. Mascot | 4.1–4.5 | Not started |
| 5. Acceptance and closure | 5.1–5.4 | Not started |

## Next step

Claude Code stopped on 2026-12-16 because its limit was nearly used up. The developer was stopped in the middle of Build 4, without a report. The working tree may not build, and none of its checks have run.

- Phase 2 baseline: `27b5165a6ed5b58b872a1d8708f6aa8a04b9a9f8`. All product code of phase 2 is uncommitted in the working tree. Do not discard it.
- Reviewed state before the fixes: `files=43 diff=7887a8e0b9f5 untracked=14/a4a0aba31f68`.
- State when stopped: `Summary: head=27b5165 baseline=27b5165 files=40 diff=b0e71c744e9d untracked=12/390e17a64076`. If both are the same, Build 4 has changed nothing yet.

1. Assign Build 4 to a developer again: compare the working tree with ANALYSIS-021 to 025, 027 and QA-032 in the ledger, with their solutions in [analysis-002.md](analysis-002.md) and [qa-003.md](qa-003.md), and finish what is missing. Design decision 8 already describes the result. Leave ANALYSIS-026 for task 3.4.
2. Run the rechecks QA 4 and Analysis 3 as reserved, tick 2.1 to 2.5 and commit phase 2.
3. Start phase 3 when the user says "continue".

Open for the user, not blocking: QA-034, the empty window's color at the start. The recommendation is to judge it in the trial of phase 5.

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
