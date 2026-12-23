# Brief: reliable-browser-tests

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.Git-reliable-browser-tests\openspec\changes\reliable-browser-tests`
- Branch: `change/reliable-browser-tests`
- Worktree: `D:\Code\ZeusApps.Git-reliable-browser-tests`
- Overlay: none
- Base commit: `62906c7` (`main`)

## Goal

The browser tests pass on a slow or busy machine without a retry, and local checks leave the user's computer usable. Roadmap step 8d.

## Read first

- Profile: `D:\Code\ZeusApps.Git-reliable-browser-tests\.agents\profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`; `fixRounds` 2
- Models: defaults
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | Quiet mode | 1.1-1.2 | `scripts/`, `docs/development.md` |
| 2 | Tests and app fixes | 2.1-2.7 | `ui/e2e/`, `ui/src/app/state/`, `ui/src/app/core/`, `tests/ZeusApps.Git.Tests/`; `src/` only for a fault that a test proved and the PM agreed to |
| 3 | No retry | 3.1 | `.github/workflows/validate.yml`, `ui/playwright.config.ts`, `ui/e2e/flaky-reporter.ts`, `docs/development.md` |

Review identity of every run, from the worktree root: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline 62906c7 -Paths .github scripts src tests ui/src ui/e2e ui/playwright.config.ts docs/development.md`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/` (the PM's)
- Any push, any contact with GitHub

## Decisions every specialist needs

- The user works on this computer. One heavy command at a time, below normal priority, at most 2 browser workers and `-m:2`; from group 2 on, through `scripts/quiet.ps1`.
- No assertion is removed or weakened to make a test pass, and a longer timeout is not a fix for a race.
- A cause that cannot be found is reported, not guessed.
