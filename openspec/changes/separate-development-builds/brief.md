# Brief: separate-development-builds

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.Git-separate-development-builds\openspec\changes\separate-development-builds`
- Branch: `change/separate-development-builds`
- Worktree: `D:\Code\ZeusApps.Git-separate-development-builds` (the user runs a development build from the main checkout, which locks its build output)
- Overlay: none
- Base commit: `9dd711b` (`main`)

## Goal

A development build runs beside the installed Switchyard with its own data folder and window, and its title and icon show which one it is. Roadmap step 8e.

## Read first

- Profile: `D:\Code\ZeusApps.Git-separate-development-builds\.agents\profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`; `fixRounds` 2
- Models: defaults; `overrides` ask
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | Build identity, startup, icons, packaging | 1.1-1.7 | `src/`, `tests/`, `ui/src`, `ui/e2e/release-status.spec.ts`, `scripts/`, `Directory.Build.props`, `Directory.Build.targets`, `docs/installation.md`, `docs/development.md`, `docs/architecture.md`, `docs/roadmaps/macos-checklist.md`; since fix round 1 also `README.md`, `docs/releases.md` |

Tasks 2.1 to 2.3 are the reviewers' and the PM's.

Review identity of every run, from the worktree root: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline 9dd711b -Paths src tests ui scripts Directory.Build.props Directory.Build.targets README.md docs/installation.md docs/development.md docs/architecture.md docs/releases.md docs/roadmaps/macos-checklist.md`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `docs/roadmaps/v1.md`, `.agents/profile.md`, `.github/`
- Anything in `%LOCALAPPDATA%\ZeusApps.Git`, `%LOCALAPPDATA%\ZeusApps.Git.Development`, `%LOCALAPPDATA%\Programs\Switchyard` or the user's Start menu

## Decisions every specialist needs

- Every start of the app passes `--data-dir` with a disposable folder, and a package also `--start-menu`. The default folders are tested as computed paths only.
- Work only in the worktree. The user runs a development build from the main checkout `D:\Code\ZeusApps.Git`: never stop it, and write nothing there.
- The worktree starts without `ui/node_modules` and without a build: restore and build in it.
- A build is a development build unless `package.ps1` marked it as a release.
