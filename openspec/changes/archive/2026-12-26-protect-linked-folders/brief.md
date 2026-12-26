# Brief: protect-linked-folders

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.Git\openspec\changes\protect-linked-folders`
- Branch: `change/protect-linked-folders`
- Worktree: none: the main checkout
- Overlay: none
- Base commit: `9272daf`, "The cleanup tests allow for a slow machine"

## Goal

The app refuses Stash, check-out, Pull, Merge, Rebase and their Continue and Abort when a junction stands at or above a committed path, because git would write or delete in the folder behind it. Roadmap step 9e.

## Read first

- Profile: `D:\Code\ZeusApps.Git\.agents\profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`; `fixRounds` 2
- Models: defaults; `overrides` ask
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | Server | 1.1-1.7, 3.1 | `src/ZeusApps.Git.Core/`, `src/ZeusApps.Git.Server/`, `tests/`, `docs/architecture.md` |
| 2 | Interface | 2.1-2.2, 3.1 | `ui/src/`, `ui/e2e/`, the change's `screenshots/` |

Review identity of every run, from the repository root: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline 9272daf -Paths src tests ui/src ui/e2e docs/architecture.md`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/`, `README.md` (the PM's; task 3.2 is the PM's)
- Any push to GitHub, any contact with GitHub

## Decisions every specialist needs

- The groups run one after the other, in one developer run. Heavy commands go through `scripts/quiet.ps1`, one at a time, with 2 browser workers. No background loop is left behind.
- Every junction, link, repository and worktree of a probe or test is made in a throwaway folder that the probe or test created. Never put a link into this repository, into `D:\Code\ZeusApps.Git-worktrees` or into a repository of the user.
- Nothing follows a link, in the product and in the clean-up of a test. Reuse `FolderTree` and `LinkReader`.
- One rule for every action (design decision 1), and no way to run a refused action anyway (decision 2).
