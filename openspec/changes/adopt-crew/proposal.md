# Proposal

## Why

Switchyard carries its own copy of the delegated workflow: a PM role and output style, roles and agents for Claude Code and Codex, templates, a workflow file under `.agents/`, and a how-to. Crew, the shared kit, now holds the same workflow with later improvements: the ledger, the change brief, the review and model settings, add-ons, and OpenSpec 2. Bell Tower moved to Crew as its pilot. Switchyard is next, in the roll-out (step 7 of Crew's roadmap), chosen by the user on 2026-12-21.

This change is a tooling step outside the product. It is roadmap step 8f in [docs/roadmaps/v1.md](../../../docs/roadmaps/v1.md), placed before step 8b so that the next product changes already run under Crew. The row is added by this change.

The user's two conditions for a move to Crew (2026-12-20) apply here too:

- No loss of the flow the user works with: every local agent file is compared with its Crew counterpart, and each difference that matters becomes a rule that the user decides.
- Every file that Crew replaces is kept, for a rollback or as a reference when a gap shows up later.

## What Changes

- A Git tag `pre-crew` on the commit before the move, and a copy of every file that the move replaces or deletes in `before-crew/` in this change, with a list of paths, hashes and the source commit.
- A comparison report: each local agent file against its Crew counterpart, one row for each difference that matters, with a proposed category. The user decides each row: already in Crew, a rule for Switchyard (profile or project add-on), a proposal for Crew, or dropped. It covers Switchyard's own PM role and output style, which Bell Tower did not have.
- `.agents/profile.md`, made from `.agents/roles/project-facts.md` and the decided rules, with Switchyard's settings, its review and models settings among them. A project add-on in `.agents/addons/` only when the decided rules need one.
- `AGENTS.md` keeps the parity, platform and required-checks sections and points to Crew instead of the local workflow. `.claude/settings.json` selects Crew's PM output style (`crew:PM`) instead of the local `PM`.
- The local roles, agents, PM output style, templates and workflow file are removed, and so is the local how-to `docs/agent-workflow.md`; the link to it in `docs/development.md` points to `AGENTS.md`.
- OpenSpec skills move to 2.4.1 with `skillsScope: project`; the old `/opsx` command files go.
- `crew check` reports no error and no warning.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Switchyard has no spec for its agent workflow, and no product behavior changes, so the change sets `skip_specs: true`.

## Non-goals

- Product code, tests, CI and the release process.
- The later roadmap steps: 8b `fix-macos-browser-tests` stays next after this change, then 8c, 8e, 8d, 9, 10a and the rest of milestones B and C.
- The proposals for Crew that the comparison may produce: each becomes its own change in Crew.
- Installing Crew on this machine: the `crew` and `opsx` plugins and Crew's Codex files are already installed since Bell Tower's pilot.
- WorkLog's move to Crew, the other half of Crew's step 7.

## Impact

- Removed: `.agents/roles/`, `.agents/templates/`, `.agents/workflows/`, `.claude/agents/`, `.claude/output-styles/pm.md`, `.codex/agents/`, `.claude/commands/opsx/`, `docs/agent-workflow.md`.
- Added: `.agents/profile.md`, maybe `.agents/addons/<name>/addon.md`, `openspec/changes/adopt-crew/before-crew/`.
- Changed: `AGENTS.md`, `.claude/settings.json`, `docs/development.md` (one link), `docs/roadmaps/v1.md` (row 8f and one note that names `project-facts.md`), `openspec/config.yaml`, the OpenSpec skills in `.agents/skills/` and `.claude/skills/`.
- The repository is public. The copies in `before-crew/` are already public in its history, and the profile follows the hygiene rules of the role contract.
