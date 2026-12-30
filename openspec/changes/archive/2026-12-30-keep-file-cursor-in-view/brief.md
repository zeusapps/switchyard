# Brief: keep-file-cursor-in-view

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `openspec/changes/keep-file-cursor-in-view` in the repository
- Branch: `change/keep-file-cursor-in-view`
- Worktree: none: the main checkout
- Overlay: none
- Base commit: `4ead4b3` (`main`, with steps 10a to 10d)

## Goal

In the changed files list the keyboard cursor stays inside the list, and the list scrolls to its end, also after the list's height changed without a window resize. Roadmap step 10e.

## Read first

- Profile: `.agents/profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`; `fixRounds` 2
- Models: defaults; `overrides` ask
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | Interface: the file list | 1.1-1.4 | `ui/src/app/layout/file-list/`, `ui/e2e/` |

Review identity of every run: `pwsh -NoProfile -File <kit folder>/bin/review-identity.ps1 -Baseline 09e6625 -Paths ui/src/app/layout/file-list ui/e2e`, run from the top of the repository. The assignment gives the kit folder.

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/` (task 2.1 is the PM's)
- Any push to GitHub, any contact with GitHub

## Decisions every specialist needs

- The user approved the plan on 2026-12-30.
- After the first review the user chose a narrower rule (design decision D3): the list brings the cursor's row back only when that row was in view before the size changed, and a key at the end of the list still brings the row into view. Task 1.4 holds the fix round.
- The test comes first and must fail on the unchanged code (design decision D1). If it passes there, stop and report to the PM.
- The user works on this computer: every build and test goes through `scripts/quiet.ps1` without `-Full`, and browser specs run with two workers (`--workers=2`).
- No change in the backend, in the styles or in the key map.
- No screenshots: no view changes its look. No visible check applies.
- Step 10f (`browse-openspec-changes`) is planned at the same time in its own worktree. It adds a mode to the same list and is built after this change is merged.
