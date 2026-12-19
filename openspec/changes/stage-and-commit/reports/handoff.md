# Handoff

For a new session in Claude Code or Codex. Read `.agents/roles/pm.md` and `.agents/workflows/openspec-delegation.md` first, then this page, [findings.md](findings.md) and [tasks.md](../tasks.md).

## Where the work is

- Worktree `D:/Code/ZeusApps.Git.6`, local branch `change/stage-and-commit`, rebased onto the local `main` (`86e57e7`) on 2026-12-19 with no conflicts. The old branch is `backup/stage-and-commit-pre-rebase`. Nothing is pushed.
- Tasks 1.1 to 3.2 and 3.4 are done and reviewed on the rebased branch. Task 3.3, the merge, waits for the user's trial.
- Overnight on 2026-12-18 to 19, the user asked for: step 6 finished up to the trial, then step 6a built on a branch from this one, then experiments for step 7 (roadmap section of that night).

## Next step

Step 6 is ready for the user's trial (gate B), as of 2026-12-19. After the rebase onto `main`, Build 17 added the raccoon to every confirmation and Build 18 tidied the docs and one test. QA 14 (completion), Analysis 16 and QA 15 found nothing open. Every finding is verified, a duplicate, dismissed or deferred, except QA-192, a WebKit-only flake that QA could not reproduce in 700 runs, which waits for the user's decision.

1. Give the user the trial: [trial-script.md](trial-script.md), with the package `artifacts/switchyard-0.1.0-2da6869-modified-win-x64` (its product code equals the committed branch; Build 18 changed only docs and tests) and the launcher `artifacts/trial-step6/Start-Switchyard.cmd` in the main checkout. Staging is tried in a sandbox clone, as the script says.
2. Bring to the trial: the choices 1–18 in the ledger, QA-192 with QA 15's options, and the command panel race (older than step 6; the PM recommends a small separate fix).
3. After the user's approval: merge into the local `main`, roadmap result, archive (task 3.3). Then rebase step 6a (`D:/Code/ZeusApps.Git.6a`) onto the new `main`.

**Copies of a worktree:** a worktree's `.git` is a file that points at the real repository. A copy that keeps it changes the real branch and the shared `.git/config` when git runs in it; QA 3 did that on 2026-12-18 and the PM repaired it (see the ledger). Every assignment must say: make copies with `git archive` or without the `.git` file, and run no git write command in a copy.

## Building on this machine

Use the SDK copy in the main checkout for the current process only: `$env:DOTNET_ROOT = 'D:\Code\ZeusApps.Git\artifacts\sdk-10.0.115'; $env:PATH = "$env:DOTNET_ROOT;$env:PATH"`. Do not change `global.json`. Keep LF endings.
