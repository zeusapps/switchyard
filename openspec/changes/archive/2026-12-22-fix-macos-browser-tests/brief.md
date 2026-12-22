# Brief: fix-macos-browser-tests

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.Git\openspec\changes\fix-macos-browser-tests`
- Branch: `change/fix-macos-browser-tests`
- Worktree: none: the main checkout
- Overlay: none
- Base commit: `e803b47` (`main`)

## Goal

The macOS browser tests pass in WebKit on GitHub's hosted Mac, and Validate blocks on them again. Each failure is fixed from its evidence: a product bug in WebKit, a test that assumes Windows, or timing. A Windows .NET test that depends on timing is fixed too. Roadmap step 8b.

## Read first

- Profile: `D:\Code\ZeusApps.Git\.agents\profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`; `fixRounds` 2
- Models: defaults
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | Mac probe and the sync stop test | 1.1-1.2 | `.github/workflows/`, `ui/e2e/mac-probe.txt`, `docs/development.md`, `tests/ZeusApps.Git.Tests/SyncEndpointTests.cs`, and `src/ZeusApps.Git.Server/` only for a proven fault in the sync stop |
| 2 | Diagnosis | 2.1-2.2 | none: read-only, findings in the handoff |
| 3 | Fixes | 3.1-3.4 | `ui/e2e/`, `ui/playwright.config.ts`; `ui/src/` for product fixes the PM has planned |
| 4 | Blocking again | 4.1 | `.github/workflows/validate.yml`, `docs/releases.md`, `docs/development.md` |

Tasks 4.2 and 5.1-5.3 are the PM's.

Review identity of every run, from the repository root: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline e803b47 -Paths .github tests src ui/src ui/e2e ui/playwright.config.ts docs/development.md docs/releases.md`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/` (the PM's)
- Any push, any contact with GitHub: the PM downloads artifacts and starts probe runs, and gives specialists local paths

## Decisions every specialist needs

- Mac-only skips only for what cannot happen on a Mac, each with a reason (user decision B, design decision 3). A real WebKit difference is never skipped.
- No fix without a cause seen in the evidence. A cause that cannot be found is reported, not guessed.
- The Mac keeps one retry in Validate until step 8d; the probe runs with none.
