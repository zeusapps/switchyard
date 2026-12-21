# Brief: adopt-crew

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.Git\openspec\changes\adopt-crew`
- Branch: `change/adopt-crew` in `D:\Code\ZeusApps.Git`
- Worktree: none: the main checkout
- Overlay: none
- Base commit: `715dfb2` (`main`; tag `pre-crew` after task 1.1)

## Goal

Switchyard moves from its own copy of the delegated workflow to Crew, with no loss of the user's flow and with every replaced file kept. Crew's roadmap step 7, first half; Switchyard's roadmap step 8f.

## Read first

- Profile: none yet; this change writes it. Until then, Switchyard's facts are in `.agents/roles/project-facts.md`: its Safety and "Committable content hygiene" sections bind every run of this change.
- Crew, the kit: the repository `D:\Code\ZeusApps.Crew` at `main` (read only). Roles `roles/`, contract `roles/contract.md`, templates `templates/`, how-to `docs/how-to.md`. `crew check`: `pwsh -NoProfile -File D:\Code\ZeusApps.Crew\scripts\crew.ps1 check D:\Code\ZeusApps.Git`.
- The model: Bell Tower's archived change `D:\Code\ZeusApps.BellTower\openspec\changes\archive\2026-12-21-adopt-crew` (read only), its `reports/comparison.md` and `before-crew/manifest.md` above all.
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md` in Switchyard
- Planning files: `proposal.md`, `design.md`, `tasks.md` in the change root (no spec deltas: `skip_specs: true`)
- The comparison and the user's decisions: `reports/comparison.md` and the ledger's User decisions
- Ledger: `reports/ledger.md` in the change root
- Review settings: defaults (QA and the code analyzer; 2 fix rounds). Switchyard's own settings, written in group 3, apply to later changes.
- Models: defaults
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths in Switchyard |
| --- | --- | --- | --- |
| 1 | Safety net | 1.2 | `openspec/changes/adopt-crew/before-crew/` |
| 2 | Comparison | 2.1 | `openspec/changes/adopt-crew/reports/comparison.md` (code analyzer) |
| 3 | Profile and rules | 3.1-3.3 | `.agents/profile.md`, `.agents/addons/`, `.claude/settings.json`, `AGENTS.md` |
| 4 | Removal and OpenSpec | 4.1-4.2 | the files of design decision 5, `docs/agent-workflow.md`, `docs/development.md`, `openspec/changes/adopt-crew/before-crew/`, `openspec/config.yaml`, `.agents/skills/`, `.claude/skills/`, `.claude/commands/opsx/` |

Review identity of every run, from the Switchyard root: `pwsh -NoProfile -File ./scripts/review-identity.ps1 -Baseline <base commit> -Paths .agents .claude .codex AGENTS.md docs openspec`

## Writes that no specialist makes

- Planning files, this brief, task checkboxes and `reports/ledger.md`
- `docs/roadmaps/v1.md` (the PM's file)
- Git: commits, tags, branches
- Anything in `D:\Code\ZeusApps.Crew`, in Bell Tower, in the home folder, or in this machine's Claude Code or Codex settings
- Product code, tests, scripts, `.github/`

## Decisions every specialist needs

- Never run `install.ps1`, `claude plugin` or `openspec init`. Never run `openspec update` outside group 4, and only after `skillsScope: project` is in `openspec/config.yaml`.
- `python3` can hang on this machine; use `pwsh` or `python`.
