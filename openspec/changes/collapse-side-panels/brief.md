# Brief: collapse-side-panels

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `openspec/changes/collapse-side-panels` in the repository
- Branch: `change/collapse-side-panels`
- Worktree: none yet: the plan was written in a temporary worktree; the build runs in the main checkout after gate A
- Overlay: none
- Base commit: `31e5b52` (`main`; the PM moves the branch onto the current `main` before the build)

## Goal

Collapse the sidebar and the details panel, each on its own or both at once, so that the content under review gets the room. Roadmap step 10b.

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
| 1 | Interface | 1.1-1.3, 2.1-2.5, 3.1-3.4 | `ui/src/`, `ui/e2e/`, `docs/architecture.md`, the change's `screenshots/` |

Review identity of every run: the PM gives the command with the baseline after gate A.

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/`, `README.md` (the PM's; task 3.5 is the PM's)
- Any push to GitHub, any contact with GitHub

## Decisions every specialist needs

- The plan is not approved yet. Design decisions 1, 3, 4 and 6 are open for the user. No build starts before gate A.
- Saved preferences of an older version must load, with both panels open.
- The window check and the smoke test apply only if the window host is touched; this plan does not touch it.
