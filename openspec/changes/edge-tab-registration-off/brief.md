# Brief: edge-tab-registration-off

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: D:/Code/ZeusApps.Git/openspec/changes/edge-tab-registration-off
- Branch: change/edge-tab-registration-off
- Worktree: none: the main checkout
- Overlay: none
- Base commit: 61d7a12

## Goal

The browser tests start headless Edge on Windows with Edge's tab registration switched off, so that a test run no longer leaves the Windows shell with 6 GDI and 3 USER objects for each page. Playwright's own switched-off features stay off.

## Read first

- Profile: D:/Code/ZeusApps.Git/.agents/profile.md
- Skill: openspec-apply-change, D:/Code/ZeusApps.Git/.claude/skills/openspec-apply-change
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`; fixRounds 2
- Models: defaults; overrides ask
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | Browser test configuration | 1.1 to 1.6 | `ui/playwright.config.ts`, one new helper file in `ui/` or `ui/e2e/` if needed, `docs/development.md`, evidence under `reports/evidence/` in the change root |

Review identity of every run: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline 61d7a12 -Paths ui/playwright.config.ts ui/e2e docs/development.md`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- Reports and screenshots that another role owns
- `docs/roadmaps/v1.md`
- Any spec file of `ui/e2e`: this change edits no test

## Decisions every specialist needs

- The user's limits: only headless Edge on Windows; keep Playwright's list of switched-off features; do not write that list into the repository; no `ignoreDefaultArgs: true`; the smallest change; the reason in a code comment.
- Load: every build and test command goes through `./scripts/quiet.ps1`, never with `-Full`; at most 2 browser workers. A quiet run waits for another one: do not end it.
- Measuring: Explorer's counts are read while no other browser tests run. The measuring scripts are outside the repository; the assignment gives their place. Never restart Explorer, and stop if its GDI count passes 5,000.
- No screenshots: the change has no change of the interface. No visible check applies.
