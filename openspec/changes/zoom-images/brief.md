# Brief: zoom-images

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `openspec/changes/zoom-images` in the repository
- Branch: `change/zoom-images`
- Worktree: none yet; decided at gate A, because step 10b may be built at the same time
- Overlay: none
- Base commit: `47f322d` (`main`, version 0.1.4 with step 10a; the branch was moved onto it on 2026-12-29)

## Goal

Zoom into an image preview in the diff view, so that screenshots can be read, with Before and After zooming together. Roadmap step 10c.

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
| 1 | Interface | 1.1-1.4, 2.1-2.4 | `ui/src/`, `ui/e2e/`, `docs/architecture.md`, the change's `screenshots/` |

Review identity of every run: the PM gives the command with the baseline after gate A.

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/`, `README.md` (the PM's; tasks 2.5 and 2.6 are the PM's)
- Any push to GitHub, any contact with GitHub

## Decisions every specialist needs

- The plan is not approved yet. Design decisions 1, 2 and 5 are open for the user. No build starts before gate A.
- The preview opens fitted, as today; the requirement "Raster image previews" does not change.
- No change in the backend.
- The keyboard's rules of step 10a apply ("The keyboard" in `docs/architecture.md`, main spec `keyboard-operation`): a key is an entry of the key map and runs a command; only moving inside the picture by the arrows is the control's own.
