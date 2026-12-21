# Brief: show-author-avatars

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.Git-show-author-avatars\openspec\changes\show-author-avatars`
- Branch: `change/show-author-avatars`
- Worktree: `D:\Code\ZeusApps.Git-show-author-avatars` (made from `main`, because another session works in the main checkout)
- Overlay: none
- Base commit: `adc9308` (`main`)

## Goal

The graph's commit nodes (20 px) and the details panel's author and co-authors show small pictures. The pictures come only from services that need no sign-in (Gravatar, GitHub noreply ids), plus built-in pictures for Claude and Codex, and are cached by the server. Initials remain where there is no picture. Roadmap step 8g.

## Read first

- Profile: `D:\Code\ZeusApps.Git-show-author-avatars\.agents\profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`; `fixRounds` 2
- Models: defaults
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 2 | Sources, cache and endpoints | 2.1-2.5 | `src/ZeusApps.Git.Core/`, `src/ZeusApps.Git.Server/`, `tests/`, `docs/architecture.md` |
| 3 | Interface | 3.1-3.5 | `ui/src/`, `ui/e2e/`, `third-party-licenses/`, the change's `screenshots/`; for the author email in graph rows also `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs`, its tests and the graph-row line of `docs/architecture.md` |

Group 3 starts after group 2's handoff, because it uses the endpoints.

Review identity of every run, from the worktree root: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline adc9308 -Paths src tests ui/src ui/e2e ui/angular.json third-party-licenses scripts/collect-licenses.ps1 docs/architecture.md`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`
- Reports and screenshots that another role owns
- `docs/roadmaps/` (PM)

## Decisions every specialist needs

- No real outside request in any automated test: the server tests use a fake handler, and the browser tests answer `/api/avatars/**` with `page.route`. Only the manual trial in 4.1 reaches Gravatar or GitHub.
- No email in a file name, a picture's URL, or a log line. Use the key, the SHA256 of the normal form.
- Codex gets a built-in picture only with a confirmed identity (task 2.1). Don't guess.
