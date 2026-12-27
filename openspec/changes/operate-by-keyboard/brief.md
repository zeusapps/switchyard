# Brief: operate-by-keyboard

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `openspec/changes/operate-by-keyboard` in the repository
- Branch: `change/operate-by-keyboard`
- Worktree: none yet: the plan was written in a temporary worktree; the build runs in the main checkout after gate A
- Overlay: none
- Base commit: `31e5b52` (`main`; the PM moves the branch onto the current `main` before the build)

## Goal

Operate the whole app by keyboard: one key map, shortcuts shown in the command panel, in menus and in hints, keys to move between the panels, and arrows that show the file in the changed files list. Roadmap step 10a.

## Read first

- Profile: `.agents/profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups A, B and C are each reviewed by `qa` before the next starts (the PM's proposal for this change, because group A changes the key handling that B and C build on; the profile's setting is no groups); final `qa` and `code-analyzer`; `fixRounds` 2
- Models: defaults; `overrides` ask
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| A | The key map and its texts | A.1-A.7, D.4 | `ui/src/`, `ui/e2e/` |
| B | Panels and focus | B.1-B.4, D.4 | `ui/src/`, `ui/e2e/` |
| C | The changed files list | C.1-C.3, D.4 | `ui/src/`, `ui/e2e/`, `docs/architecture.md` |
| D | Proof | D.1-D.3 | `src/ZeusApps.Git.Desktop/` only for D.1, `docs/architecture.md`, the change's `screenshots/` |

Review identity of every run: the PM gives the command with the baseline after gate A.

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/`, `README.md` (the PM's; task D.5 is the PM's)
- Any push to GitHub, any contact with GitHub

## Decisions every specialist needs

- The plan is not approved yet. Design decisions 2, 3, 5 and 6 are open for the user. No build starts before gate A.
- Every shortcut that changes something has a modifier. No bare letter runs a git action.
- A key and its text come from the key map only; no second place may name a key.
- The keys that work today keep working, but for the other system's modifier (design decision 10).
