# Handoff

For a new session in Claude Code or Codex. Read `.agents/roles/pm.md` and `.agents/workflows/openspec-delegation.md` first, then this page, [findings.md](findings.md) and [tasks.md](../tasks.md).

## Where the work is

- Worktree `D:/Code/ZeusApps.Git.5a`, local branch `change/browse-unchanged-files`. Nothing is pushed.
- Step 5 is closed and merged into the local `main` (`07aa7ec`, 2026-12-18). This branch was rebased onto it: the step's work is `a612556` and its trial script `68fb089`.
- The user asked on 2026-12-17 for steps 5a and 6 to be built overnight, with the PM approving the plans. Choices the user would notice are listed in [findings.md](findings.md) under "Choices for the user's review".

| Group | Tasks | State |
| --- | --- | --- |
| 1. Reading files of a version | 1.1–1.3 | Built and reviewed |
| 2. All files in the interface | 2.1–2.3 | Built and reviewed |
| 3. Acceptance | 3.1–3.3 | 3.1 and 3.2 done and committed; 3.3 waits for the user |

## Next step

The user's trial. The Windows package of `a612556` is `artifacts/switchyard-0.1.0-a612556-win-x64` in the main checkout, started by `artifacts/trial-step5a/Start-Switchyard.cmd` with its own preferences folder; it started and served its page with a scratch data folder. The script is [trial-script.md](trial-script.md): step 5's two trial changes, the ten choices made in the user's place, and the mode switch during a preview (step 5's QA-182). Record the user's results as TRIAL-nnn rows in [findings.md](findings.md). Step 6 `stage-and-commit` in `D:/Code/ZeusApps.Git.6` is rebased onto this branch after its own last fixes.

## User trial and gate B

Gate B for this step follows step 5's: the user tries All files, then approves the merge into the local `main`. Task 3.3 updates the roadmap then.

## Building on this machine

Use the SDK copy in the main checkout for the current process only: `$env:DOTNET_ROOT = 'D:\Code\ZeusApps.Git\artifacts\sdk-10.0.115'; $env:PATH = "$env:DOTNET_ROOT;$env:PATH"`. Do not change `global.json`. Keep LF endings.
