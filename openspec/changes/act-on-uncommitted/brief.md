# Brief: act-on-uncommitted

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `openspec/changes/act-on-uncommitted` in the worktree
- Branch: `change/act-on-uncommitted`
- Worktree: the folder `act-on-uncommitted` in `ZeusApps.Git-worktrees` beside the repository
- Overlay: none
- Base commit: `566b787`, the tip of `change/compare-with-uncommitted` (step 10j). Step 10k merges after step 10j

## Goal

Act on all uncommitted changes from a menu on their row in the graph, and ignore untracked files by lines that the app adds to `.gitignore`. Roadmap step 10k.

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
| 1 | Backend: the writer for `.gitignore` and its endpoint | 1.1 | `src/ZeusApps.Git.Core/Repositories/`, `src/ZeusApps.Git.Server/Repositories/`, `tests/` |
| 2 | Interface: the two menus and the question | 2.1-2.3 | `ui/src/`, `ui/e2e/` |
| 3 | Proof and documents | 3.1, 3.2, the architecture part of 3.3 | `ui/e2e/`, `docs/architecture.md`, `README.md`, the change's `screenshots/` |

The groups run one after the other: each uses the result of the one before.

Review identity of every run: `pwsh -NoProfile -File <kit folder>/bin/review-identity.ps1 -Baseline 566b787 -Paths src tests ui/src ui/e2e docs/architecture.md README.md`, run from the top of the worktree. The assignment gives the kit folder.

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/` (that part of task 3.3 is the PM's)
- Any commit, any push, any contact with GitHub

## Decisions every specialist needs

- "Ignore all" adds untracked files to `.gitignore`. It discards nothing.
- The request names what to ignore, a file, a folder or an ending, with the path. Only the backend builds and escapes the line. The interface shows the pattern in plain form, such as "Ignore *.log".
- The write keeps every other byte of `.gitignore`, and does not stage it. Agents and terminals work in the same repository at the same time.
- Staging, stashing and discarding use the actions that exist, with their questions. No second path.
- The menu of the row does not change the selection.
- Never read or write the data folders of the installed app or of a development build. Use a disposable `--data-dir`.
- The user works on this computer: every build and test goes through `scripts/quiet.ps1` without `-Full`, one heavy run at a time, and browser specs run with two workers (`--workers=2`).
- Playwright patterns also match the folder name of a worktree: write a spec as `name\.spec` and check the count with `--list` first.
- This worktree is new: run the restore of the profile's "Commands" first.
- Not an AI feature. The code runs on Windows and on macOS. No visible check applies: the window host, the startup and the packaging do not change.
