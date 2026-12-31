# Brief: release-without-macos

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `openspec/changes/release-without-macos` in the repository
- Branch: `change/release-without-macos`
- Worktree: the folder `release-without-macos` in `ZeusApps.Git-worktrees` beside the repository
- Overlay: none
- Base commit: `3a953b5` (`main`)

## Goal

A version tag runs the Windows checks of Validate only, so that a release does not wait for a hosted Mac machine. A push to a branch is unchanged.

## Read first

- Profile: `.agents/profile.md`
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: groups none; final `qa` and `code-analyzer`, both light for this change; `fixRounds` 2
- Policies: defaults
- Models: defaults; `overrides` ask
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | The workflows and the release documents | 1.1-1.4 | `.github/workflows/validate.yml`, `.github/workflows/release.yml` (only the condition of the `publish` job), `docs/releases.md`, `docs/development.md` (only the part "Continuous integration"), `README.md` |

Review identity of every run: `pwsh -NoProfile -File <kit folder>/bin/review-identity.ps1 -Baseline 3a953b5 -Paths .github docs/releases.md docs/development.md README.md`, run from the top of the worktree. The assignment gives the kit folder.

## Writes that no specialist makes

- The planning files, the task checkboxes, the ledger, `docs/roadmaps/`, `.agents/profile.md`, `.github/workflows/mac-probe.yml`.
- Any commit, any push, any tag, any contact with GitHub other than reading its public documentation.

## Decisions every specialist needs

- The user decided on 2026-12-30 that a release does not wait for macOS: the app is at an early stage, no Mac package is published, and a Mac runs a build from the repository.
- No build and no test is needed for this change: it holds no product code. Nothing heavy runs.
- No visible check applies.
- The proof of the tag's path is the next version tag, which the PM pushes after the merge (design decision D2).
