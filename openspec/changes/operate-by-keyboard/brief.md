# Brief: operate-by-keyboard

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `openspec/changes/operate-by-keyboard` in the repository
- Branch: `change/operate-by-keyboard`
- Worktree: none; the build runs in the main checkout, `D:\Code\ZeusApps.Git`
- Overlay: none
- Base commit: the commit of `main` that the ledger's History names at the start of the build; the PM gives it in each assignment

## Goal

The keyboard as a main way to use the app. A foundation in which a key is data: every action is a command, one key map binds keys to commands, and the user's own key file overrides the defaults without a new build. On it: key hints on buttons and in menus, a shortcuts screen, key series, and the main scenario by keys alone: review the uncommitted changes, stage, commit, push. Roadmap step 10a.

## Read first

- Profile: `.agents/profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: group A is reviewed by `qa` before group B starts, because B and C build on its key handler (for this change only; the profile's setting is no groups); final `qa` and `code-analyzer`; `fixRounds` 2
- Models: defaults; `overrides` ask
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| A | The foundation: commands, key map, series, key file, hints, shortcuts screen | A.1-A.9, D.3 | `ui/src/`, `ui/e2e/`, `src/ZeusApps.Git.Core/`, `src/ZeusApps.Git.Server/`, `tests/ZeusApps.Git.Tests/` |
| B | The main scenario around the file list | B.1-B.8, D.3 | `ui/src/`, `ui/e2e/`, `docs/architecture.md` |
| C | The diff | C.1-C.5, D.3 | `ui/src/`, `ui/e2e/` |
| D | Proof | D.1, D.2 | `docs/architecture.md`, the change's `screenshots/` |

Review identity of every run, from the repository root, with the base commit that the assignment gives:

`pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline <base> -Paths src tests ui docs/architecture.md`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- `.agents/profile.md`, `docs/roadmaps/`, `README.md` (the PM's; task D.4 is the PM's)
- Any commit, any push, any contact with GitHub
- The window host, `src/ZeusApps.Git.Desktop/`: not part of this change. If a task seems to need it, stop and report.

## Decisions every specialist needs

- The user is away for the night and is not asked. A question that only the user can answer goes into the handoff; the specialist goes on with the work that does not depend on it.
- A key is data. No view, component or test names a key on its own: the key that runs a command and every text that shows it come from the key map. A handler that reads `event.key` to run an action outside the one key handler is a defect, except the movement inside a list, a tree or a text field.
- The default keys of design decision 20 are a first draft that the user will change. Build nothing that makes a key hard to change. Task A.1 comes first; a taken key is reported with the nearest free one, and the work goes on with that one.
- In the default map nothing that can lose work runs without the question that exists today, and nothing that sends to a remote runs on one stroke.
- The keys that work today keep working, but for the other system's modifier (design decision 18) and Space in the changed files list, which stages.
- The user's key file is the user's: the app never rewrites one that exists. Tests use a disposable data folder, never the user's.
- Machine load: every build and test command through `./scripts/quiet.ps1`, never `-Full`; one heavy run at a time; browser tests with at most 4 workers. The developer runs the unit tests and the browser specs of the touched parts; the full suites are QA's.
- The user's two running `switchyard` processes and Bell Tower are never stopped. Nothing opens a visible window.
