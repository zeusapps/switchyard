# Handoff build-1 (task 1.2)

Result: done. `before-crew/` holds 21 copied files and `manifest.md` (21 copied rows, 37 listed rows: 12+12 skills, `.openspec-target`, 12 `/opsx` commands). Copies are byte-exact from `git show 715dfb2:<path>`.
Check: the SHA-256 of each copied file equals its manifest row; hashes come from the bytes at `715dfb2`.
Included: all files of the Context table (roles, pm output style, templates, workflow, agents, `.codex/agents`, `AGENTS.md`, `docs/agent-workflow.md`), `.claude/settings.json`, `docs/development.md`, `openspec/config.yaml`.
`git status`: only `before-crew/` is new; the ledger and tasks edits are the PM's earlier changes.
