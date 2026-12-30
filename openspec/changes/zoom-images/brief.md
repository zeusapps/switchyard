# Brief: zoom-images

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `openspec/changes/zoom-images` in the repository
- Branch: `change/zoom-images`
- Worktree: the folder `zoom-images` in `ZeusApps.Git-worktrees` beside the repository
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

- The user approved the plan on 2026-12-29, with design decisions 1, 2 and 5 as written.
- Step 10b (`collapse-side-panels`) is built at the same time in the main checkout and also adds entries to `actions.ts`, `keymap.ts` and "The keyboard" of `docs/architecture.md`. Add your entries and text as separate lines and paragraphs, and reorder nothing there.
- The user works on this computer: every build and test goes through `scripts/quiet.ps1` without `-Full`, and browser specs run with two workers (`--workers=2`).
- This worktree is new: run the restore of the profile's "Commands" first.
- The preview opens fitted, as today; the requirement "Raster image previews" does not change.
- No change in the backend.
- The keyboard's rules of step 10a apply ("The keyboard" in `docs/architecture.md`, main spec `keyboard-operation`): a key is an entry of the key map and runs a command; only moving inside the picture by the arrows is the control's own.
