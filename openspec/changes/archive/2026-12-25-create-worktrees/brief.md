# Brief: create-worktrees

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.Git-worktrees\create-worktrees\openspec\changes\create-worktrees`
- Branch: `change/create-worktrees`
- Worktree: `D:\Code\ZeusApps.Git-worktrees\create-worktrees`
- Overlay: none
- Base commit: `e52d7ed`, "Merge main into step 9c before the build"

## Goal

The user types a name and gets a worktree with its branch, folder and links, open as a tab. Roadmap step 9c.

## Read first

- Profile: `D:\Code\ZeusApps.Git-worktrees\create-worktrees\.agents\profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`; `fixRounds` 2
- Models: defaults
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | Server | 1.1-1.4, 3.1 | `src/ZeusApps.Git.Core/`, `src/ZeusApps.Git.Server/`, `src/ZeusApps.Git.Desktop/` only if opening a folder needs it, `tests/`, `docs/architecture.md` |
| 2 | Interface | 2.1-2.4, 3.1 | `ui/src/`, `ui/e2e/`, `docs/architecture.md` |

Review identity of every run, from the worktree root: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline e52d7ed -Paths src tests ui/src ui/e2e docs/architecture.md`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/`, `README.md` (the PM's)
- Any push to GitHub, any contact with GitHub

## Decisions every specialist needs

- The groups run one after the other, in one developer run. Heavy commands go through `scripts/quiet.ps1`, one at a time, with 2 browser workers. No background loop is left behind.
- Every worktree, branch, folder and link of a test is made in a throwaway repository that the test created. Never create, change or remove anything in `D:\Code\ZeusApps.Git-worktrees` or in the user's repositories, and never put a link into a real worktree.
- Nothing follows a link, in the product and in the clean-up of a test. Reuse `FolderTree` of step 9a.
- The app deletes no file in this change. After a failure it removes only a branch and an empty folder that the same run made.
