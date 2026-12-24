# Brief: rename-tabs

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.Git-worktrees\rename-tabs\openspec\changes\rename-tabs`
- Branch: `change/rename-tabs`
- Worktree: `D:\Code\ZeusApps.Git-worktrees\rename-tabs`
- Overlay: none
- Base commit: `79093f6`, the end of `change/update-any-branch` (accepted by the user; waiting for its checks). This change merges into `main` only after step 8h.

## Goal

The user gives a tab or a project a name of their own. Roadmap step 8i.

## Read first

- Profile: `D:\Code\ZeusApps.Git-worktrees\rename-tabs\.agents\profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`; `fixRounds` 2
- Models: defaults
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | Server and interface | 1.1-2.2, 3.1 | `src/ZeusApps.Git.Core/`, `src/ZeusApps.Git.Server/`, `tests/`, `ui/src/`, `ui/e2e/`, `docs/architecture.md` |

Review identity of every run, from the worktree root: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline 79093f6 -Paths src tests ui/src ui/e2e docs/architecture.md`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/`, `README.md` (the PM's)
- Any push to GitHub, any contact with GitHub

## Decisions every specialist needs

- Heavy commands go through `scripts/quiet.ps1`, one at a time, with at most 4 browser workers in this night (the user allowed 4 in place of 2).
- The server makes every label. The interface does not compute one.
