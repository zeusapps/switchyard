# Tasks

Groups run in order. Group 2 ends at a user decision: no file outside the change folder changes before the user has decided every row of the comparison and the settings. QA and the code analyzer review the finished change.

## 1. Safety net

- [x] 1.1 (PM) Tag `715dfb2` as `pre-crew`. Verify: `git rev-parse pre-crew` gives `715dfb2`.
- [x] 1.2 Copy every file that this change replaces or deletes into `before-crew/<original path>` in the change folder, and write `before-crew/manifest.md` (path, SHA-256, commit `715dfb2`; generated OpenSpec skills and `/opsx` command files listed, not copied), as design decision 1 says. Verify: each hash in the manifest equals the hash of the file at `715dfb2` (`git show 715dfb2:<path>`); every file of the design's Context table, `.claude/settings.json`, `docs/development.md` and `openspec/config.yaml` is in it; no file outside the change folder changed.

## 2. Comparison

- [x] 2.1 Compare each local agent file with its Crew counterpart and write `reports/comparison.md`, as design decision 2 says. Verify: every file of the design's Context table is covered; each row has an ID, the local text with file and lines, Crew's text or "none", a proposed category and, for a Switchyard rule, the proposed text and its place; the report ends with the "Moves to the profile" list and the proposed settings.
- [x] 2.2 (PM) Show the comparison and the proposed settings to the user and record each decision in the ledger's User decisions. Verify: every row and every setting has a decision.

## 3. Profile and rules

- [x] 3.1 Write `.agents/profile.md` from Crew's profile template, `project-facts.md` and the decided rules, with the settings the user decided (design decision 3); add a project add-on only where decision 3 says. Verify: `crew check` reports no error for the profile or an add-on; each decided Switchyard rule is in the place its decision names.
- [x] 3.2 Set `"outputStyle": "crew:PM"` in `.claude/settings.json` and keep its `$schema` (design decision 4). Verify: the file parses as JSON and holds only those two keys.
- [x] 3.3 Rewrite the "Delegated OpenSpec workflow" section of `AGENTS.md` as design decision 4 says. Verify: `git diff` shows no change in the other sections.

## 4. Removal and OpenSpec

- [x] 4.1 Delete the local roles, agents, output style, templates, workflow file and `docs/agent-workflow.md`, and point the link in `docs/development.md` to `AGENTS.md` (design decision 5). Verify: each deleted file is in `before-crew/` with a matching hash; outside `openspec/changes/` no file links to a removed file, apart from the note in `docs/roadmaps/v1.md` that task 5.2 changes.
- [x] 4.2 Add `skillsScope: project` to `openspec/config.yaml` and run `openspec update`. Verify: `.claude/commands/opsx/` is gone; `openspec update --dry-run --json` lists no change; nothing was written in the home folder; the workflow skills that Crew uses are present.

## 5. Close

- [x] 5.1 (PM) `crew check` on Switchyard reports no error and no warning, and `openspec validate adopt-crew --strict` passes. Verify: both outputs are in the ledger.
- [x] 5.2 (PM) Update `docs/roadmaps/v1.md`: row 8f `adopt-crew` with its status, and the note of 2026-12-18 names `.agents/profile.md`. Verify: the row and the note say so.

## Workflow follow-up

- After the merge: the user's checks of design decision 6 in a new session, in Claude Code and in Codex.
- Crew's `docs/roadmap.md`: step 7 in progress, Switchyard adopted; WorkLog left.
- Each "Proposal for Crew" row becomes its own change in Crew.
