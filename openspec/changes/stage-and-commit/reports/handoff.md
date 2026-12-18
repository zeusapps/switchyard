# Handoff

For a new session in Claude Code or Codex. Read `.agents/roles/pm.md` and `.agents/workflows/openspec-delegation.md` first, then this page, [findings.md](findings.md) and [tasks.md](../tasks.md).

## Where the work is

- Worktree `D:/Code/ZeusApps.Git.6`, local branch `change/stage-and-commit`, still on step 5a's old commit `11cc17d`. Nothing is pushed.
- Steps 5 and 5a are closed and merged into the local `main` (`86e57e7`, 2026-12-18). This branch still has to be rebased onto `main`; expect conflicts in `docs/roadmaps/v1.md`, `docs/architecture.md`, the diff view and `overlays.spec.ts`, and give the resolution to a developer.
- The user asked on 2026-12-17 for steps 5a and 6 to be built overnight, with the PM approving the plans. Choices the user would notice are listed in [findings.md](findings.md) under "Choices for the user's review".
- This is the first step that writes to a repository: every test uses temporary repositories and an isolated git configuration.

| Group | Tasks | State |
| --- | --- | --- |
| 1. Writing in Core and Server | 1.1–1.4 | Done, reviewed and committed |
| 2. Interface | 2.1–2.4 | Done, reviewed and committed |
| 3. Acceptance | 3.1–3.3 | 3.1 and 3.2 done and committed on 2026-12-18 (see the completion assessment in the ledger); 3.3 waits for the user |

## Next step

The user's trial of step 5 found three older problems that are fixed here (task 3.4): the count of uncommitted changes against the lists (TRIAL-001, verified and committed), the scrollbar marks with more context (TRIAL-004) and the row of hidden lines (TRIAL-005), both verified by QA 9. Rounds 12 to 15 followed from the rechecks; Build 15 (the focus after Show all, flaky tests) is in the working commit after `549d9d6` and is **not yet rechecked**. The user asked for a break on 2026-12-18 because the machine lagged; start nothing until the user says so.

When work resumes:

1. Recheck Build 15: QA for QA-181, 191, 192, 193 and the regression it fixed in `overlays.spec.ts:130` and `:230` (one full Edge suite, WebKit for Windows on `code-diff-view` and `overlays`); the analyzer for ANALYSIS-221 and 222. Identity: `./scripts/review-identity.ps1 -Baseline 549d9d6 -Paths docs,scripts,src,tests,ui` gives `diff=d4da2b934746`. Run QA and the developer one at a time: parallel browser suites make this machine lag and tests flaky.
2. Tick task 3.4, rebase onto `main` (step 5a), build the trial package and launcher (`artifacts/trial-step6`), and write the trial script: the choices 1–18 in the ledger (staging in a sandbox clone), TRIAL-001, 004 and 005.
3. After the user's trial and approval: merge into the local `main`, roadmap result, archive. Then step 6a, file icons from Material Icon Theme (decided by the user, see the roadmap).

**Copies of a worktree:** a worktree's `.git` is a file that points at the real repository. A copy that keeps it changes the real branch and the shared `.git/config` when git runs in it; QA 3 did that on 2026-12-18 and the PM repaired it (see the ledger). Every assignment must say: make copies with `git archive` or without the `.git` file, and run no git write command in a copy.

## Building on this machine

Use the SDK copy in the main checkout for the current process only: `$env:DOTNET_ROOT = 'D:\Code\ZeusApps.Git\artifacts\sdk-10.0.115'; $env:PATH = "$env:DOTNET_ROOT;$env:PATH"`. Do not change `global.json`. Keep LF endings.
