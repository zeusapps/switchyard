# Brief: group-worktree-tabs

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.Git-worktrees\group-worktree-tabs\openspec\changes\group-worktree-tabs`
- Branch: `change/group-worktree-tabs`
- Worktree: `D:\Code\ZeusApps.Git-worktrees\group-worktree-tabs`
- Overlay: none
- Base commit: `be0992e` (`main`)

## Goal

The user sees the worktrees of a project as one group of tabs, sees which have changes, and is led on when a worktree was removed or holds a branch. Roadmap step 9.

## Read first

- Profile: `D:\Code\ZeusApps.Git-worktrees\group-worktree-tabs\.agents\profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`; `fixRounds` 2
- Models: defaults
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | Server | 1.1-1.5 | `src/ZeusApps.Git.Core/`, `src/ZeusApps.Git.Server/`, `tests/`, `docs/architecture.md` |
| 2 | Tab bar and messages | 2.1-2.5 | `ui/src/`, `ui/e2e/`, `docs/architecture.md` |
| 3 | Sidebar and checkout | 3.1-3.2, 4.1 | `ui/src/`, `ui/e2e/`, `docs/architecture.md` |
| 5 | Group colors and group menu | 5.1-5.4 | `src/ZeusApps.Git.Core/`, `src/ZeusApps.Git.Server/`, `tests/`, `ui/src/`, `ui/e2e/`, `docs/architecture.md` |
| 6 | Colors for single tabs | 6.1-6.3 | `src/ZeusApps.Git.Core/`, `src/ZeusApps.Git.Server/`, `tests/`, `ui/src/`, `ui/e2e/`, `docs/architecture.md` |

Review identity of every run, from the worktree root: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline be0992e -Paths src tests ui/src ui/e2e docs/architecture.md`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/`, `README.md` (the PM's)
- Any push, any contact with GitHub

## Decisions every specialist needs

- The groups run one after the other. Heavy commands go through `scripts/quiet.ps1`.
- This worktree is real. Tests remove worktrees only in repositories that they created.
- No test or probe puts a junction in a worktree and removes it with git: git deletes the files behind it (step 9a).
