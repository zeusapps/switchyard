# Brief: remove-worktrees-safely

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.Git-worktrees\remove-worktrees-safely\openspec\changes\remove-worktrees-safely`
- Branch: `change/remove-worktrees-safely`
- Worktree: `D:\Code\ZeusApps.Git-worktrees\remove-worktrees-safely`
- Overlay: none
- Base commit: `7dae974`, "Merge main into step 9a before the build"

## Goal

The user removes worktrees without losing work. Roadmap step 9a.

## Read first

- Profile: `D:\Code\ZeusApps.Git-worktrees\remove-worktrees-safely\.agents\profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`; `fixRounds` 2
- Models: defaults
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | Server | 1.1-1.5, 3.1 | `src/ZeusApps.Git.Core/`, `src/ZeusApps.Git.Server/`, `tests/`, `docs/architecture.md` |
| 2 | Interface | 2.1-2.3 | `ui/src/`, `ui/e2e/`, `docs/architecture.md` |
| Fix 1 | Findings of the first reviews | see the ledger | as groups 1 and 2, and `src/ZeusApps.Git.Desktop/`, `src/ZeusApps.Git.Launcher/`, `src/ZeusApps.Git.Core/Distribution/` for ANALYSIS-002 |

Review identity of every run, from the worktree root: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline <base> -Paths src tests ui/src ui/e2e docs/architecture.md`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/`, `README.md` (the PM's)
- Any push to GitHub, any contact with GitHub

## Decisions every specialist needs

- The groups run one after the other. Heavy commands go through `scripts/quiet.ps1`.
- Every test that removes something works in a folder that the test created, and checks before the call that the path is inside it.
- Nothing follows a link, in the product and in the clean-up of a test.
