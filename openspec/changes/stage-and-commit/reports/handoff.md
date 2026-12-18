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
| 2. Interface | 2.1–2.4 | Built by Build 3, reviewed by QA 2 and Analysis 3; Builds 3 and 4 done and verified by Analysis 4; Build 5 fixing ANALYSIS-051 to 055 (uncommitted); QA 4 and Analysis 5 next |
| 3. Acceptance | 3.1–3.3 | 3.2 (notes) in Build 6; then 3.1 by QA with a completion analysis; 3.3 waits for the user |

## Next step

When Build 6 hands off: confirm its identity against `a57cb19`, look at its `dev-006-*` pictures, then the completion review: QA (task 3.1: full suites, WebKit for the step's specs, scenario map, pictures of the working tree view, line choice and the commit box in both themes, and the rechecks of QA-023, 061, 062 and the new focus test) and the code analyzer (the whole change `11cc17d..`, ANALYSIS-071, 072 and the notes of task 3.2 against the code). Then triage, the completion commit, and the morning summary for the user.

**Copies of a worktree:** a worktree's `.git` is a file that points at the real repository. A copy that keeps it changes the real branch and the shared `.git/config` when git runs in it; QA 3 did that on 2026-12-18 and the PM repaired it (see the ledger). Every assignment must say: make copies with `git archive` or without the `.git` file, and run no git write command in a copy.

For the user: `D:/qa-tmp-6x` (caches left by QA 2, about 2 MB) can be deleted by hand; a safety check blocked both QA's and the PM's removal.

## Building on this machine

Use the SDK copy in the main checkout for the current process only: `$env:DOTNET_ROOT = 'D:\Code\ZeusApps.Git\artifacts\sdk-10.0.115'; $env:PATH = "$env:DOTNET_ROOT;$env:PATH"`. Do not change `global.json`. Keep LF endings.
