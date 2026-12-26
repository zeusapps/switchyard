# Brief: show-agents-in-worktrees

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.Git\openspec\changes\show-agents-in-worktrees`
- Branch: `change/show-agents-in-worktrees`
- Worktree: none: the main checkout
- Overlay: none
- Base commit: `31e5b52`, "Roadmap: Bell Tower already lists its sessions; the narrow form of step 9b"

## Goal

A worktree where a Claude Code or Codex session is live gets a badge, read from `bell-tower list`, with three looks: an agent works now, an agent waits for the user, a session is only open. Nothing interrupts the user: no sound, no notification, no new question. Roadmap step 9b.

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
| 1 | Server | 1.1-1.5, 3.1 | `src/ZeusApps.Git.Core/`, `src/ZeusApps.Git.Server/`, `tests/`, `docs/architecture.md` |
| 2 | Interface | 2.1-2.4, 3.1 | `ui/src/`, `ui/e2e/`, the change's `screenshots/` |

Review identity of every run, from the repository root: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline 31e5b52 -Paths src tests ui/src ui/e2e docs/architecture.md`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/`, `README.md` (the PM's; task 3.2 is the PM's)
- Any push to GitHub, any contact with GitHub
- Anything in `D:\Code\ZeusApps.BellTower`: it is read only

## Decisions every specialist needs

- Never start the user's Bell Tower, never run its `bell-tower` and never read its data folder. Tests and trials use the stand-in of the test helper.
- No sound, no notification, no new question in any action (the user's decision). A finding that asks for a warning is out of scope.
- A list that is missing, slow or broken gives no badge and no error.
- The groups run one after the other, in one developer run. Heavy commands go through `scripts/quiet.ps1`, one at a time, with 2 browser workers. Temporary folders only inside the session's temporary folder; no mapped drive letter.