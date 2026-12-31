# Brief: review-screenshots

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `openspec/changes/review-screenshots` in the worktree
- Branch: `change/review-screenshots`
- Worktree: the folder `review-screenshots` in `ZeusApps.Git-worktrees` beside the repository
- Overlay: none
- Base commit: `d58aa85`, the tip of `change/key-layouts-and-hints` (step 10h, approved, its merge waits for the hosted checks)

## Goal

Read a folder of screenshots with one key: the next file in the OpenSpec view, a zoom that stays from picture to picture, a fit that uses the room of the view, and a fit to the width. The OpenSpec view marks the current change and also finds it by its ticket. Roadmap step 10i.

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
| 1 | Pictures: the zoom, the fit, the fit to the width | 1.1-1.3 | `ui/src/`, `ui/e2e/` |
| 2 | The OpenSpec view: next file, ticket rule, mark | 2.1-2.3 | `src/ZeusApps.Git.Core/Repositories/OpenSpecRules.cs`, `tests/`, `ui/src/`, `ui/e2e/` |
| 3 | Pictures and documents | 3.1-3.2 | `ui/e2e/`, `docs/architecture.md`, `README.md`, the change's `screenshots/` |

The groups run one after the other: they share files.

Review identity of every run: `pwsh -NoProfile -File <kit folder>/bin/review-identity.ps1 -Baseline d58aa85 -Paths src tests ui/src ui/e2e docs/architecture.md README.md`, run from the top of the worktree. The assignment gives the kit folder.

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/` (task 3.3 is the PM's)
- Any commit, any push, any contact with GitHub

## Decisions every specialist needs

- Only a ticket counts for the new rule of the current change, never a folder's name alone. Use `DEP-123` as the sample ticket.
- The new command for the width has the key `2` in the diff. Both key layouts of step 10h must stay free of clashes.
- Never read or write the data folders of the installed app or of a development build: one of them holds a real key file of the user. Use a disposable `--data-dir`.
- The user works on this computer: every build and test goes through `scripts/quiet.ps1` without `-Full`, one heavy run at a time, and browser specs run with two workers (`--workers=2`).
- Playwright patterns also match the folder name of a worktree: write a spec as `name\.spec` and check the count with `--list` first.
- This worktree is new: run the restore of the profile's "Commands" first.
- Not an AI feature. The code runs on Windows and on macOS. No visible check applies: the window host, the startup and the packaging do not change.
