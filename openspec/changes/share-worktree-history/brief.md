# Brief: share-worktree-history

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.Git\openspec\changes\share-worktree-history`
- Branch: `change/share-worktree-history`
- Worktree: none: the main checkout
- Overlay: none
- Base commit: `97564f6`, the tip of `main` with steps 9b and 9f merged

## Goal

The tabs of one repository share one history in memory, read once after a change, so that a repository has one source for its commits, branches, tags and stashes. Nothing changes in what the user sees. It is the base for step 9g. Roadmap step 9d.

## Read first

- Profile: `D:\Code\ZeusApps.Git\.agents\profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`; `fixRounds` 2
- Models: defaults; `overrides` ask
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | Measure before, then the shared history | 1.1, 2.1-2.5 | `src/ZeusApps.Git.Core/Repositories/`, `src/ZeusApps.Git.Server/Repositories/`, `tests/`, `ui/e2e/`, `scripts/` for the generator of the measured repository, `docs/development.md`; `ui/src/` only when a test needs it, named in the handoff |
| 2 | The worktree list at the start, then the proof | 3.1, 4.1-4.3 | The paths of group 1 and `docs/architecture.md` |

The groups touch the same files and run one after the other.

Review identity of every run, from the repository root: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline 97564f6 -Paths src tests ui scripts docs/architecture.md docs/development.md`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/`, `README.md` (the PM's; task 4.4 is the PM's)
- Any push to GitHub, any contact with GitHub but reading a run's log

## Decisions every specialist needs

- Nothing changes in what the user sees, and the messages to the interface keep their shape (design decision 5). No marks for other worktrees and no shared place for their state: that is step 9g.
- A tab's HEAD never enters the shared part (design decision 1). A tab that shows another worktree's checked-out branch is the fault to guard against most.
- "Read once" is proven by a test that counts the history reads, not only by the measurement (design decision 8).
- The measured repository is generated locally with no network, in the session's temporary folder. Every backend of a measurement or a test starts with a disposable `--data-dir`.
- Every build and test command runs through `scripts/quiet.ps1`, never with `-Full`. One heavy run at a time; the browser suite with at most 2 workers while the user is at the computer.
- No visible check applies: the change touches neither the window host, the startup of the window nor the packaging.
- The code runs on Windows and macOS. The evidence for macOS is the Validate run; no check on a real Mac.
- Never run the user's `bell-tower`; every run sets `SWITCHYARD_BELL_TOWER` to the stand-in or to a missing path, as the tests already do. Never touch the user's repositories, settings or running programs. Leave no process behind.
