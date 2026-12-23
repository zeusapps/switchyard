# Brief: explain-merge-and-rebase

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.Git-worktrees\explain-merge-and-rebase\openspec\changes\explain-merge-and-rebase`
- Branch: `change/explain-merge-and-rebase`
- Worktree: `D:\Code\ZeusApps.Git-worktrees\explain-merge-and-rebase`
- Overlay: none
- Base commit: the merge of the built step 8i, named in the ledger. This step changes the same menus. It merges into `main` only after steps 8h and 8i.

## Goal

The user sees what fast-forward, merge and rebase would do before choosing one. Roadmap step 8j.

## Read first

- Profile: `D:\Code\ZeusApps.Git-worktrees\explain-merge-and-rebase\.agents\profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`; `fixRounds` 2
- Models: defaults
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | Server and interface | 1.1-1.5, 2.1 | `src/ZeusApps.Git.Core/`, `src/ZeusApps.Git.Server/`, `tests/`, `ui/src/`, `ui/e2e/`, `docs/architecture.md` |

Review identity of every run, from the worktree root: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline <base> -Paths src tests ui/src ui/e2e docs/architecture.md`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/`, `README.md` (the PM's)
- Any push to GitHub, any contact with GitHub

## Decisions every specialist needs

- Heavy commands go through `scripts/quiet.ps1`, one at a time, with at most 4 browser workers in this night (the user allowed 4 in place of 2).
- No action changes its behavior, its name or its accessible name. The app recommends nothing.
