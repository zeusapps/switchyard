# Brief: tidy-keys-and-selectors

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `openspec/changes/tidy-keys-and-selectors` in the worktree
- Branch: `change/tidy-keys-and-selectors`
- Worktree: the folder `tidy-keys-and-selectors` in `ZeusApps.Git-worktrees` beside the repository
- Overlay: none
- Base commit: `34dac73`, the tip of `main`

## Goal

Four small corrections from the code review of 2027-01-02: key words in texts come from the key map's writing, four key hints use the shared badge, product code finds its parts without test ids, and no code guards against the partial store of a spec. Roadmap step 10l.

## Read first

- Profile: `.agents/profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`; `fixRounds` 2
- Policies: defaults
- Models: defaults; `overrides` ask
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | What is shown: key words and badges | 1.1-1.4 | `ui/src/app/layout/`, `ui/e2e/`, the change's `screenshots/` |
| 2 | How code finds its parts, and the stores of the specs | 2.1-2.4 | `ui/src/app/`, `ui/scripts/`, `ui/e2e/`, `docs/architecture.md` |

The groups run one after the other: both change the template of the commit box.

Review identity of every run: `pwsh -NoProfile -File <kit folder>/bin/review-identity.ps1 -Baseline 34dac73 -Paths ui/src ui/e2e ui/scripts docs/architecture.md`, run from the top of the worktree. The assignment gives the kit folder.

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/` (task 3.1 is the PM's)
- Any commit, any push, any contact with GitHub

## Decisions every specialist needs

- No key does something else, and no command or key is added. What the user can see: "Esc" in one tooltip, and a tooltip on "Open repository" in the empty main view.
- Test ids stay in the templates, for the tests. Product code reads `data-part`, a component's selector or a role.
- No shared fake store: a spec gets only the members that its code reads.
- The dialogs keep their keys and their frame: the Enter button is step 10m. The diff view's file is not split: step 10n.
- Never read or write the data folders of the installed app or of a development build. Use a disposable `--data-dir`.
- The user works on this computer: every build and test goes through `scripts/quiet.ps1` without `-Full`, one heavy run at a time, and browser specs run with two workers (`--workers=2`).
- Playwright patterns also match the folder name of a worktree: write a spec as `name\.spec` and check the count with `--list` first.
- This worktree is new: run the restore of the profile's "Commands" first.
- Not an AI feature. The code runs on Windows and on macOS. No visible check applies: the window host, the startup and the packaging do not change.
