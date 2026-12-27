# Brief: speed-up-slow-tests

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.Git\openspec\changes\speed-up-slow-tests`
- Branch: `change/speed-up-slow-tests`
- Worktree: none: the main checkout
- Overlay: none
- Base commit: `2c7c280`, the tip of `change/show-agents-in-worktrees` (step 9b, which passed Validate and waits for its merge)

## Goal

Find where the time of the .NET suite and the browser suite goes and make both at least a quarter faster on the clock, without dropping a check. Roadmap step 9f.

## Read first

- Profile: `D:\Code\ZeusApps.Git\.agents\profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `tasks.md` in the change root (no spec: `skip_specs`)
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`; `fixRounds` 2
- Models: defaults; `overrides` ask
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | Measure, then both suites | 1.1-1.3, 2.1, 3.1, 3.2, 4.1-4.3 | `tests/`, `ui/e2e/`, `ui/playwright.config.ts` and other test configuration in `ui/`, `scripts/`, `.github/workflows/`, `docs/development.md`; `src/` only for a named test seam |

Review identity of every run, from the repository root: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline 2c7c280 -Paths src tests ui scripts .github docs/development.md`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/`, `README.md` (the PM's; task 4.4 is the PM's)
- Any push to GitHub, any contact with GitHub but reading a run's log

## Decisions every specialist needs

- No test is deleted, skipped or folded into another; the number of tests does not go down; no assertion is weakened; time limits that guard under load are not shortened (design decisions 2 and 4).
- No change of the product's behavior. A change in `src/` is only a test seam and is named in the handoff.
- The user is away for the night of 2026-12-27 and allowed full speed and every check: heavy commands may run through `scripts/quiet.ps1 -Full`, and visible checks may run. Still one heavy run at a time, never two at once: two at once crashed git and Bell Tower before. A quiet run's worker count does not change.
- Never run the user's `bell-tower`; every run sets `SWITCHYARD_BELL_TOWER` to the stand-in or to a missing path, as the tests already do. Never touch the user's repositories, settings or running programs.
- Temporary folders only inside the session's temporary folder or where the tests already make them; no mapped drive letter. Leave no process behind.
