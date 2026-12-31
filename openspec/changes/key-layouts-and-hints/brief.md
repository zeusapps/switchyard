# Brief: key-layouts-and-hints

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `openspec/changes/key-layouts-and-hints` in the worktree
- Branch: `change/key-layouts-and-hints`
- Worktree: the folder `key-layouts-and-hints` in `ZeusApps.Git-worktrees` beside the repository
- Overlay: none
- Base commit: `9e80b90`

## Goal

Two built-in key layouts that the command panel switches, and key hints that are easier to find and to read. Buttons for the changes of a code diff. Roadmap step 10h.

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
| 1 | Key layouts: the preference, the key map, the command panel, the shortcuts screen | 1.1-1.3 | `src/ZeusApps.Git.Core/Preferences.cs`, `src/ZeusApps.Git.Server/LocalServer.cs`, `tests/`, `ui/src/`, `ui/e2e/` |
| 2 | Keys and hints | 2.1-2.3 | `ui/src/`, `ui/e2e/` |
| 3 | The buttons of a code diff | 3.1 | `ui/src/`, `ui/e2e/` |
| 4 | Pictures and documents | 4.1-4.2 | `ui/e2e/`, `docs/architecture.md`, `README.md`, the change's `screenshots/` |

The groups run one after the other: they share files.

Review identity of every run: `pwsh -NoProfile -File <kit folder>/bin/review-identity.ps1 -Baseline 9e80b90 -Paths src tests ui/src ui/e2e docs/architecture.md README.md`, run from the top of the worktree. The assignment gives the kit folder.

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/` (task 4.3 is the PM's)
- Any commit, any push, any contact with GitHub

## Decisions every specialist needs

- The key file wins over the chosen layout, and the default layout stays the default.
- Never read or write the data folders of the installed app or of a development build: one of them holds a real key file of the user. Use a disposable `--data-dir`.
- The user works on this computer: every build and test goes through `scripts/quiet.ps1` without `-Full`, and browser specs run with two workers (`--workers=2`).
- This worktree is new: run the restore of the profile's "Commands" first.
- The keyboard's rules of step 10a apply ("The keyboard" in `docs/architecture.md`): a key is an entry of the key map and runs a command.
- Not an AI feature. The code runs on Windows and on macOS. No visible check applies: the window host, the startup and the packaging do not change.
