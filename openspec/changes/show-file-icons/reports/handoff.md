# Handoff

For a new session in Claude Code or Codex. Read `.agents/roles/pm.md` and `.agents/workflows/openspec-delegation.md` first, then this page, [findings.md](findings.md) and [tasks.md](../tasks.md).

## Where the work is

- Worktree `D:/Code/ZeusApps.Git.6a`, local branch `change/show-file-icons`, on top of step 6's final commit `3128cd9` (rebased on 2026-12-19 with no conflicts; the old branch is `backup/show-file-icons-pre-rebase`). Nothing is pushed.
- Tasks 1.1 to 3.2 are done and reviewed. Task 3.3, the merge, waits for the user's trials: step 6 first, then this step.
- The user asked for this step to be built overnight on 2026-12-18 with the whole Material Icon Theme set, the PM approving the plan (roadmap, "Night of 2026-12-18").

## Next step

1. After step 6 is merged into `main`, rebase this branch onto `main` if step 6 changed after `3128cd9`, and rerun the checks if it did.
2. Give the user the trial: [trial-script.md](trial-script.md), with the package `artifacts/switchyard-0.1.0-bc09665-modified-win-x64` and the launcher `artifacts/trial-step6a/Start-Switchyard.cmd` in the main checkout. The package was built at Build 3; Builds 4 and 5 changed only docs and unit test data.
3. Bring to the trial: the choices 1–8 in the ledger, and the two older defects in the roadmap section "Small fixes found on 2026-12-19" with the PM's recommendation of one small change after this step.
4. After the user's approval: merge into the local `main`, roadmap result, archive (task 3.3).

## Building on this machine

Use the SDK copy in the main checkout for the current process only: `$env:DOTNET_ROOT = 'D:\Code\ZeusApps.Git\artifacts\sdk-10.0.115'; $env:PATH = "$env:DOTNET_ROOT;$env:PATH"`. Do not change `global.json`. Put this line in every assignment that runs the format check or a build. Run QA, developer and browser suites one at a time. Copies of a worktree are made with `git archive` or without the `.git` file, and no git write command runs in a copy.
