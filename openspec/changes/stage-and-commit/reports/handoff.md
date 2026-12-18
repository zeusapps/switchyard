# Handoff

For a new session in Claude Code or Codex. Read `.agents/roles/pm.md` and `.agents/workflows/openspec-delegation.md` first, then this page, [findings.md](findings.md) and [tasks.md](../tasks.md).

## Where the work is

- Worktree `D:/Code/ZeusApps.Git.6`, local branch `change/stage-and-commit`, starting at step 5a's last commit `11cc17d`. Nothing is pushed.
- Step 5 (`change/refine-look-and-feel`, `e58ecef`, main checkout) and step 5a (`change/browse-unchanged-files`, `11cc17d`, worktree `D:/Code/ZeusApps.Git.5a`) are committed and wait for the user's trial and gate B.
- The user asked on 2026-12-17 for steps 5a and 6 to be built overnight, with the PM approving the plans. Choices the user would notice are listed in [findings.md](findings.md) under "Choices for the user's review".
- This is the first step that writes to a repository: every test uses temporary repositories and an isolated git configuration.

| Group | Tasks | State |
| --- | --- | --- |
| 1. Writing in Core and Server | 1.1–1.4 | Done, reviewed and committed (milestone 1) |
| 2. Interface | 2.1–2.4 | Build 3 running (milestone 2), with ANALYSIS-021 to 023 |
| 3. Acceptance | 3.1–3.3 | Not started; 3.3 waits for the user |

## Next step

When Build 3 hands off: confirm its identity, look at its pictures, then QA and the code analyzer on milestone 2 (the whole interface, plus 021 to 023), triage, fix, recheck. Then group 3: acceptance and notes.

## Building on this machine

Use the SDK copy in the main checkout for the current process only: `$env:DOTNET_ROOT = 'D:\Code\ZeusApps.Git\artifacts\sdk-10.0.115'; $env:PATH = "$env:DOTNET_ROOT;$env:PATH"`. Do not change `global.json`. Keep LF endings.
