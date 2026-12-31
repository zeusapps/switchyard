# Brief: browse-openspec-changes

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `openspec/changes/browse-openspec-changes` in the repository
- Branch: `change/browse-openspec-changes`
- Worktree: the folder `browse-openspec-changes` in `ZeusApps.Git-worktrees` beside the repository
- Overlay: none
- Base commit: `9bc82ef`, the merge of `main` with step 10e closed into this branch.

## Goal

A fourth mode of the file list, OpenSpec, that shows the OpenSpec folder of a checkout from the disk: its changes with task progress and state, the specs and the archive, with the change of the current worktree first. Roadmap step 10f.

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
| 1 | Backend: the reader, the setting, the endpoints | 1.1-1.5 | `src/ZeusApps.Git.Core/`, `src/ZeusApps.Git.Server/`, `tests/`, `docs/architecture.md` |
| 2 | Interface: the mode, its list, opening a file, the commands, the keys | 2.1-2.7 | `ui/src/`, `ui/e2e/`, `docs/architecture.md` |
| 3 | Following the disk | 3.1-3.3 | `src/ZeusApps.Git.Server/`, `tests/`, `ui/src/`, `ui/e2e/`, `docs/architecture.md` |
| 4 | Proof | 4.1-4.2 | `ui/e2e/`, the change's `screenshots/` |
| 5 | Fix round of the final review: the backend first, then the interface | 5.1; 5.2-5.8 | `src/`, `tests/`, `ui/src/`, `ui/e2e/`, `docs/architecture.md`, the change's `screenshots/` |

The groups run one after the other: each needs the result of the one before.

Review identity of every run: `pwsh -NoProfile -File <kit folder>/bin/review-identity.ps1 -Baseline 9bc82ef -Paths src tests ui/src ui/e2e docs/architecture.md`, run from the top of the worktree. The assignment gives the kit folder.

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/`, `README.md` (the PM's; tasks 4.3 and 4.4 are the PM's)
- Any push to GitHub, any contact with GitHub

## Decisions every specialist needs

- The user approved the plan on 2026-12-30. Step 10e (`keep-file-cursor-in-view`) is merged and is in this branch. Its two requirements in the main spec `changed-files`, "The cursor stays in view" and "The list follows a change of its size", hold for the new list too: share that code with the file list, do not copy it.
- The user's decisions of 2026-12-30: List, Tree and All files list no ignored file, as before; the change of a worktree is found by name only; the place of the folder is a setting of the repository and stays inside the checkout; the button stands between Tree and All files; a tab without the folder shows Tree and the remembered mode stays; a picture opens one at a time.
- The reader only reads. No code of this change writes, moves or deletes a file of a repository, and no test writes through a link into a folder outside its own temporary folder.
- Tests and documents use the placeholder ticket `DEP-123`. No real ticket number goes into a file.
- Not an AI feature: the parity of the two clients does not apply. The code runs on Windows and on macOS; a link is a junction on Windows and a symbolic link elsewhere.
- The user works on this computer: every build and test goes through `scripts/quiet.ps1` without `-Full`, and browser specs run with two workers (`--workers=2`).
- This worktree is new: run the restore of the profile's "Commands" first.
- The keyboard's rules of step 10a apply ("The keyboard" in `docs/architecture.md`, main spec `keyboard-operation`): a key is an entry of the key map and runs a command.
- No visible check applies: the window host, the startup and the packaging do not change.
- The user's decisions of the evening of 2026-12-30, for the fix round: All files has the key `L`, not `A`; the command panel lists "Show OpenSpec" only where it can run; the rows of the mode have the icons of design decision D17; a file that is open from the mode follows the disk (D18).
