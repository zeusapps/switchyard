# Repository agents

How to run the delegated OpenSpec workflow from Claude Code or Codex. This page is a how-to; the rules live in the files it links.

| What | Where |
| --- | --- |
| PM: the delivery loop, user gates, product ownership | [.agents/roles/pm.md](../.agents/roles/pm.md) |
| Orchestrator policy (assignment, triage, completion, commits, models, mixed-client) | [.agents/workflows/openspec-delegation.md](../.agents/workflows/openspec-delegation.md) |
| Specialist rules (developer, QA, code analyzer) and the shared [project-facts.md](../.agents/roles/project-facts.md) (commands, layout, scope, safety) | [.agents/roles/](../.agents/roles) |
| Report and ledger formats | [QA](../.agents/templates/qa-report.md), [analysis](../.agents/templates/analysis-report.md), [findings](../.agents/templates/findings.md) |
| Product policies and entry point | [AGENTS.md](../AGENTS.md) |
| Build, test, and format conventions | [development.md](development.md) |

## The loop

```
roadmap step -> PM plans -> [you approve] -> developer builds -> QA + code analyzer review
                                                  ^                        |
                                                  +---- PM sends fixes ----+
                                                                           |
next step <- PM merges and archives <- [you approve push and merge] <- PM accepts
```

The main session is the PM from its first message, so there is no command to run. Say "continue" to start or resume the loop. The PM finds its place from the roadmap, the change and the findings ledger, so it can continue in a new session or in the other client.

| Client | How the main session becomes PM |
| --- | --- |
| Claude Code | The `PM` output style ([.claude/output-styles/pm.md](../.claude/output-styles/pm.md)), selected for this project in [.claude/settings.json](../.claude/settings.json). It is part of the system prompt and does not apply to the specialists. For a session without it, run `/output-style default`, which saves your choice in `.claude/settings.local.json`; `/output-style pm` switches back. |
| Codex | [AGENTS.md](../AGENTS.md) points to [pm.md](../.agents/roles/pm.md) |

Claude Code reads style files at startup, so restart it after editing one.

## Start and activate

Use the OpenSpec skills: explore or propose for planning, apply for authorized implementation, verify for evidence, and archive only when you ask. Planning never starts apply. For example: `Apply <change> using the developer, QA, and code-analyzer roles.`

| Client | Role definitions | Activate after adding or editing them |
| --- | --- | --- |
| Claude Code | [.claude/agents/](../.claude/agents) | Restart the session, or open `/agents`, then check that all three roles are listed |
| Codex | [.codex/agents/](../.codex/agents) | Start or reload a trusted project session |

Edits to `AGENTS.md` and to the role adapters are read at session start, so restart the session before expecting subagents to see them.

Each definition is a thin adapter that points to its role file, `project-facts.md`, and (for reviewers) its report template. A native role does not prove execution; compare reports for the recorded client, version, mode, and model.

## Models

Defaults are declared only in the adapters ([.claude/agents/](../.claude/agents), [.codex/agents/](../.codex/agents)), so nothing personal needs to change: developer and QA use a cost-efficient model, and the code analyzer uses the strongest reasoning model with high effort. The adapters were copied from Bell Tower, where the Codex values were verified on Codex CLI 0.172.0; they have not been tried in this repository. Codex developer and QA declare no effort and inherit the main session's reasoning effort. To use a stronger model for one assignment on Claude Code, the orchestrator passes the per-invocation model setting and records the reason in the findings ledger; values a Codex role pins (model for all three roles; effort for code-analyzer) cannot be overridden per assignment (see [Known client restrictions](#known-client-restrictions)). Reports record the resolved model ID.

## Entry point rule for Claude Code

Claude Code reads `AGENTS.md` only while no `CLAUDE.md`, `.claude/CLAUDE.md`, or `CLAUDE.local.md` exists. If you add one, begin it with `@AGENTS.md`, or Claude stops loading the shared policy.

## Switch clients on a change

1. Finish or pause the current orchestrator's assignments. Prefer a stable handoff with no running specialists.
2. In the other client, ask the new orchestrator to resume the change. It reads the `Current orchestrator` block in the change's `reports/findings.md`, the reservations, the latest reports, and the current target.
3. If the block names a different session that may still be active, the new orchestrator asks you to confirm before taking over. The marker is advisory, not a lock.
4. It updates the block, then continues report numbers and finding IDs without reuse. Earlier reports from either client stay as they are.

Two clients can work on different changes at the same time. Do not have two orchestrators edit one change's ledger.

## Targets, commits, and versions

- Identify a dirty working tree with the Review identity command in [project-facts.md](../.agents/roles/project-facts.md). It only reads Git state and prints a manifest and hashes.
- Specialists never commit. The orchestrator commits verified work on a change branch after the required reviews, and pushing needs your separate approval.
- Discovery and execution trials are recorded in each change's reports; anything not yet trialled stays unverified.
- Reviewers' write limits and the no-nesting rule are behavioral instructions in the role files. Whether a client enforces them natively is documented only after a recorded probe.

## Known client restrictions

Both were observed in Bell Tower, which uses the same adapters. Recheck them on client upgrades.

- Claude Code 2.1.309 and 2.1.332, native `code-analyzer` subagent, auto mode: writing the assigned report is refused with "Subagents should return findings as text, not write report files. Include this content in your final response instead." Fallback: the analyzer returns the report as text and the orchestrator saves it verbatim, as described in the [workflow](../.agents/workflows/openspec-delegation.md#reports-and-evidence).
- Codex CLI 0.164.0 documentation and source: a `model` or `reasoning_effort` given for one assignment does not override a value pinned in the role file, per the [Codex subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents) documentation. Not tried at run time. Fallback: accept the role default and record that no override was applied.
