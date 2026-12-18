# Handoff

For a new session in Claude Code or Codex. The PM keeps this page current at the end of every phase and before a long assignment. Read `.agents/roles/pm.md` and `.agents/workflows/openspec-delegation.md` first, then this page, [findings.md](findings.md) and [tasks.md](../tasks.md).

## Where the work is

- Branch `change/refine-look-and-feel`, local only. Nothing is pushed.
- One local commit for each reviewed phase. Uncommitted changes under `docs scripts src tests ui` belong to the phase that is running.

| Phase | Tasks | State |
| --- | --- | --- |
| 1. Shared look, graph and details panel | 1.1–1.4 | Done: built, reviewed, fixed, rechecked and committed |
| 2. Color themes | 2.1–2.5 | Done. Reviewed and committed in `5062d1a` |
| 3. Question, command panel and context menus | 3.1–3.5 | Done. Build 6 accepted in the local commit containing this handoff |
| 4. Mascot | 4.1–4.7 | Done. Build 9 rechecked by QA 10 and Analysis 8 and committed in the local commit containing this handoff |
| 5. Acceptance and closure | 5.1–5.4 | 5.1 and 5.2 done; 5.3 done except real input (see User trial); 5.4 waits for the user. Committed in the local commit containing this handoff |

## User trial

The user tried the command panel on 2026-12-16 and reported the next day that it looked very good.

For the user's trial of step 5, beyond the look: QA 11 could not give real keyboard and mouse input to the window, because the session was locked. These checks of task 5.3 are left for the user: Ctrl+P opens the panel and does not print, right click on a commit, a branch and a file, Shift+F10, Ctrl+W and middle click on a tab, Tab and Shift+Tab inside the dialogs, and the icon in Alt+Tab.

## Next step

On 2026-12-17 the user approved a new mascot design: home in the bottom left corner, moves in steam, and the raccoon as the app icon. [design.md](../design.md) decisions 6 and 9, the mascot spec and tasks 4.2 to 4.7 describe it. The earlier hold on animation fixes is lifted.

Phases 4 and 5 (the PM's part) are committed. Next for step 5: the user's trial, including the real-input checks under User trial, then task 5.4 after the user's approval. Step 5a `browse-unchanged-files` is finished up to the user's trial in the worktree `D:/Code/ZeusApps.Git.5a`, local branch `change/browse-unchanged-files` (commit `11cc17d`, on top of this branch's `e58ecef`). Step 6 `stage-and-commit` is finished up to the user's trial in the worktree `D:/Code/ZeusApps.Git.6`, local branch `change/stage-and-commit` (commit `14533c0`, on top of 5a); each has its own `reports/handoff.md`. The order of trials and merges is 5, then 5a, then 6.

[QA 8](qa-008.md) and [Analysis 6](analysis-006.md) reviewed Build 7. The preference, the notice and the timing passed there. The art and the places are replaced.

[QA 7](qa-007.md) and [Analysis 5](analysis-005.md) verified the fixes on Windows. The original preview in `artifacts/phase3-preview-5062d1a/` predates the fixes. Phase 5 still needs the native window trial, including Tab and Shift+Tab inside the dialogs. WebKit on Windows does not verify macOS. See [findings.md](findings.md) for evidence and deferred suggestions.

## Building on this machine

`global.json` needs SDK 10.0.115 exactly, and the installed SDK is newer. Use the copy in the ignored folder `artifacts/sdk-10.0.115`, for the current process only:

```
$env:DOTNET_ROOT = (Resolve-Path artifacts/sdk-10.0.115).Path; $env:PATH = "$env:DOTNET_ROOT;$env:PATH"
```

Do not change `global.json`, and do not build from outside the repository to avoid it.

## Rules from the user

- **Night of 2026-12-17:** finish phase 5 except the user's trial and the merge, then build steps 5a and 6 on stacked local branches. The PM approves those two plans and lists noticeable choices for the user. See the roadmap section of that date.

- Work in phases, so that it can move to Codex between them.
- Local commits only: no push, no GitHub build. Gate B asks for the merge into the local `main`.
- The user tries the result after phase 5.
