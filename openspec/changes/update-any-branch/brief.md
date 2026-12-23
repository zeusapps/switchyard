# Brief: update-any-branch

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.Git-worktrees\update-any-branch\openspec\changes\update-any-branch`
- Branch: `change/update-any-branch`
- Worktree: `D:\Code\ZeusApps.Git-worktrees\update-any-branch`
- Overlay: none
- Base commit: `bd593f1`: `main` at `b2e1d1d` with the plan of this change and the branch of step 9 merged in (allowed by the user, because step 9 waits for its checks). This change merges into `main` only after step 9.

## Goal

The user updates and pushes any branch without checking it out. Roadmap step 8h.

## Read first

- Profile: `D:\Code\ZeusApps.Git-worktrees\update-any-branch\.agents\profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`; `fixRounds` 2
- Models: defaults
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | Server | 1.1-1.4, 3.1 | `src/ZeusApps.Git.Core/`, `src/ZeusApps.Git.Server/`, `tests/`, `docs/architecture.md` |
| 2 | Interface | 2.1-2.3 | `ui/src/`, `ui/e2e/`, `docs/architecture.md` |

Review identity of every run, from the worktree root: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline bd593f1 -Paths src tests ui/src ui/e2e docs/architecture.md`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/`, `README.md` (the PM's)
- Any push to GitHub, any contact with GitHub

## Decisions every specialist needs

- The groups run one after the other. Heavy commands go through `scripts/quiet.ps1`.
- A branch never moves by `git update-ref`, and never while a worktree has it checked out except by a merge in that worktree.
- Tests push only to bare repositories that they created.
