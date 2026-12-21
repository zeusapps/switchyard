# Brief: readme-screenshots

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.Git-readme-screenshots\openspec\changes\readme-screenshots`
- Branch: `change/readme-screenshots`
- Worktree: `D:\Code\ZeusApps.Git-readme-screenshots` (made from `main`, because step 8b is built in the main checkout at the same time)
- Overlay: none
- Base commit: `e803b47` (`main`)

## Goal

Pictures of the main views, in light and dark, in the README, taken from the app on a demo repository that a script builds, never of the user's screen or repositories. Roadmap step 8c.

## Read first

- Profile: `D:\Code\ZeusApps.Git-readme-screenshots\.agents\profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `tasks.md` in the change root (no specs: `skip_specs`)
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`; `fixRounds` 2
- Models: defaults
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | Capture, pictures and README | 1.1-1.3, 2.1 | `ui/e2e/readme-screenshots.spec.ts`, `ui/e2e/repository.ts` (additions only), `scripts/readme-screenshots.ps1`, `docs/images/readme/`, `README.md`, `docs/development.md` |

Task 2.2 is the PM's.

Review identity of every run, from the worktree root: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline e803b47 -Paths ui/e2e scripts README.md docs/development.md docs/images` (`docs/images` once it exists)

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `docs/roadmaps/`, `.agents/profile.md`
- Any push or contact with GitHub; anything in the main checkout `D:\Code\ZeusApps.Git`

## Decisions every specialist needs

- The design's decisions are the PM's choices in the user's place; follow them, and report any that does not work rather than choosing another.
- The worktree has no `ui/node_modules` and no build at the start: restore and build in the worktree itself.
- One heavy run at a time on this machine: the PM says when a browser run may start, because step 8b runs tests too.
