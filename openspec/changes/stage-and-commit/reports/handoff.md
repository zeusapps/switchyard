# Handoff

For a new session in Claude Code or Codex. Read `.agents/roles/pm.md` and `.agents/workflows/openspec-delegation.md` first, then this page, [findings.md](findings.md) and [tasks.md](../tasks.md).

## Where the work is

- Worktree `D:/Code/ZeusApps.Git.6`, local branch `change/stage-and-commit`, starting at step 5a's last commit `11cc17d`. Nothing is pushed.
- Step 5 (`change/refine-look-and-feel`, `e58ecef`, main checkout) and step 5a (`change/browse-unchanged-files`, `11cc17d`, worktree `D:/Code/ZeusApps.Git.5a`) are committed and wait for the user's trial and gate B.
- The user asked on 2026-12-17 for steps 5a and 6 to be built overnight, with the PM approving the plans. Choices the user would notice are listed in [findings.md](findings.md) under "Choices for the user's review".
- This is the first step that writes to a repository: every test uses temporary repositories and an isolated git configuration.

| Group | Tasks | State |
| --- | --- | --- |
| 1. Writing in Core and Server | 1.1–1.4 | Done, reviewed and committed |
| 2. Interface | 2.1–2.4 | Done, reviewed and committed |
| 3. Acceptance | 3.1–3.3 | 3.1 and 3.2 done and committed on 2026-12-18 (see the completion assessment in the ledger); 3.3 waits for the user |

## Next step

Step 6 is complete up to the user's trial. Nothing is open in the ledger. The order of trials and merges is step 5, then 5a, then 6, each after the user's approval (gate B); merging means a local merge into `main` without a push, then the roadmap result and the archive of the change.

Decisions waiting for the user (bring each with the recommendation):
- ANALYSIS-094: the rule for later steps says writes return at once and report over the live connection; step 6's writes answer in their own request and are recorded as an exception in `docs/architecture.md`. Recommendation: amend the rule to "quick local writes answer in their request; network commands and long work report over the live connection".
- The copy rule below belongs in `.agents/roles/project-facts.md`. Recommendation: add it.
- The choices in the ledger under "Choices for the user's review" (1–18) and ANALYSIS-036 item 3.

**Copies of a worktree:** a worktree's `.git` is a file that points at the real repository. A copy that keeps it changes the real branch and the shared `.git/config` when git runs in it; QA 3 did that on 2026-12-18 and the PM repaired it (see the ledger). Every assignment must say: make copies with `git archive` or without the `.git` file, and run no git write command in a copy.

For the user: `D:/qa-tmp-6x` (caches left by QA 2, about 2 MB) can be deleted by hand; a safety check blocked both QA's and the PM's removal.

## Building on this machine

Use the SDK copy in the main checkout for the current process only: `$env:DOTNET_ROOT = 'D:\Code\ZeusApps.Git\artifacts\sdk-10.0.115'; $env:PATH = "$env:DOTNET_ROOT;$env:PATH"`. Do not change `global.json`. Keep LF endings.
