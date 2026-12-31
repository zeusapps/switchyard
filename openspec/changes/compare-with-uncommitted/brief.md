# Brief: compare-with-uncommitted

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `openspec/changes/compare-with-uncommitted` in the worktree
- Branch: `change/compare-with-uncommitted`
- Worktree: the folder `compare-with-uncommitted` in `ZeusApps.Git-worktrees` beside the repository
- Overlay: none
- Base commit: `734f72d` on `main`, after step 10i

## Goal

See everything that changed since a commit, a branch, a tag or a stash, with the uncommitted changes and the untracked files included, while the work goes on. The view only reads. Roadmap step 10j.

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
| 1 | Backend: the target, the two readers, the endpoints | 1.1 | `src/ZeusApps.Git.Core/Repositories/`, `src/ZeusApps.Git.Server/Repositories/`, `tests/` |
| 2 | Interface: choosing the sides, the details panel, following the disk, the menus | 2.1-2.4 | `ui/src/`, `ui/e2e/` |
| 3 | Proof and documents | 3.1-3.2, the architecture part of 3.3 | `ui/e2e/`, `docs/architecture.md`, `README.md`, the change's `screenshots/` |

The groups run one after the other: each uses the result of the one before.

Review identity of every run: `pwsh -NoProfile -File <kit folder>/bin/review-identity.ps1 -Baseline 734f72d -Paths src tests ui/src ui/e2e docs/architecture.md README.md`, run from the top of the worktree. The assignment gives the kit folder.

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/` (that part of task 3.3 is the PM's)
- Any commit, any push, any contact with GitHub

## Decisions every specialist needs

- The commit is always the base, in whichever order the user picks the sides. "Swap" is unavailable.
- The comparison must not write to the repository: no refresh of the real index, no lock that another program could meet. Agents and terminals work in the same repository at the same time.
- The comparison stays when the working tree becomes clean. Only the menu entry is unavailable then.
- A path that the commit has and that is untracked now is listed once, as untracked.
- Never read or write the data folders of the installed app or of a development build. Use a disposable `--data-dir`.
- The user works on this computer: every build and test goes through `scripts/quiet.ps1` without `-Full`, one heavy run at a time, and browser specs run with two workers (`--workers=2`).
- Playwright patterns also match the folder name of a worktree: write a spec as `name\.spec` and check the count with `--list` first.
- This worktree is new: run the restore of the profile's "Commands" first.
- Not an AI feature. The code runs on Windows and on macOS. No visible check applies: the window host, the startup and the packaging do not change.
