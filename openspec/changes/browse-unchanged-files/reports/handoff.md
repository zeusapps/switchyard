# Handoff

For a new session in Claude Code or Codex. Read `.agents/roles/pm.md` and `.agents/workflows/openspec-delegation.md` first, then this page, [findings.md](findings.md) and [tasks.md](../tasks.md).

## Where the work is

- Worktree `D:/Code/ZeusApps.Git.5a`, local branch `change/browse-unchanged-files`. Nothing is pushed.
- The branch starts at step 5's last commit `e58ecef` (branch `change/refine-look-and-feel`). The step's work so far is the working commit `b0e390a`, rebased from `cdb1b3c`; it is not the completion commit.
- The user asked on 2026-12-17 for steps 5a and 6 to be built overnight, with the PM approving the plans. Choices the user would notice are listed in [findings.md](findings.md) under "Choices for the user's review".

| Group | Tasks | State |
| --- | --- | --- |
| 1. Reading files of a version | 1.1–1.3 | Built and reviewed |
| 2. All files in the interface | 2.1–2.3 | Built and reviewed |
| 3. Acceptance | 3.1–3.3 | 3.1 and 3.2 done and committed; 3.3 waits for the user |

## Next step

The step is committed on its branch. Step 6 `stage-and-commit` starts in its own worktree on a branch from this one. Its plan moves from the main checkout into that worktree.

## User trial and gate B

Gate B for this step follows step 5's: the user tries All files, then approves the merge into the local `main`. Task 3.3 updates the roadmap then.

## Building on this machine

Use the SDK copy in the main checkout for the current process only: `$env:DOTNET_ROOT = 'D:\Code\ZeusApps.Git\artifacts\sdk-10.0.115'; $env:PATH = "$env:DOTNET_ROOT;$env:PATH"`. Do not change `global.json`. Keep LF endings.
