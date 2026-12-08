---
name: pm-loop
description: Run or resume the Switchyard delivery loop as PM, with the developer, QA and code-analyzer roles, from the roadmap to the next point that needs the user. Use when the user asks to run the loop, continue the roadmap, start the next step, or act as PM.
---

Act as the PM for this repository.

1. Read `AGENTS.md`, `.agents/roles/pm.md`, `.agents/workflows/openspec-delegation.md` and `docs/roadmaps/v1.md`.
2. Find the current stage from the roadmap, `openspec list`, the active change's `tasks.md` and its `reports/findings.md`. Follow the hand-off rule if the ledger names another active orchestrator.
3. Tell the user in one or two sentences which step and stage you are continuing.
4. Run the loop from that stage, using the matching OpenSpec skill for planning, applying, verifying and archiving. Stop at the next gate or at a reason to stop listed in `pm.md`.

Running this skill authorizes planning the next roadmap step and continuing a change the user has already approved. It does not approve a new plan, a push, a merge or a release. If the user names a step or limit, such as "only the review", follow that instead.
