# Design

## Context

Observed on 2026-12-21 at `715dfb2` (`main`, clean tree, no open change):

| Local file | Lines | Crew counterpart |
| --- | --- | --- |
| `.agents/roles/developer.md`, `qa.md`, `code-analyzer.md` | 37, 40, 48 | `roles/developer.md`, `qa.md`, `code-analyzer.md`, and `roles/contract.md` |
| `.agents/roles/pm.md` | 47 | `roles/pm.md` |
| `.claude/output-styles/pm.md` (style `PM`) | 23 | `roles/pm-output-style.md` (style `crew:PM`) |
| `.agents/roles/project-facts.md` | 75 | `templates/profile.md` (becomes `.agents/profile.md`) |
| `.agents/workflows/openspec-delegation.md` | 91 | `roles/workflow.md` |
| `.agents/templates/qa-report.md`, `analysis-report.md`, `findings.md` | 49, 48, 57 | `templates/qa-report.md`, `analysis-report.md`, `ledger.md` |
| `.claude/agents/*.md` (3), `.codex/agents/*.toml` (3) | a few lines each | Crew's plugin agents and Codex roles. Local models: developer and QA `sonnet`, code analyzer `opus` with effort `high`; Crew's defaults are the same |
| `AGENTS.md`, "Delegated OpenSpec workflow" | 1 paragraph | Crew's how-to, "Start and activate" |
| `docs/agent-workflow.md` | 75 | Crew's `docs/how-to.md` |

- `AGENTS.md` also holds the parity policy, the Windows and macOS policy and "Required checks are authorized": product rules of Switchyard.
- `.claude/settings.json` selects the local output style `PM`.
- `docs/development.md` links to `agent-workflow.md`. `docs/roadmaps/v1.md` names `project-facts.md` in one note of 2026-12-18.
- No `CLAUDE.local.md`. No main spec describes the agent workflow, so nothing is retired.
- OpenSpec skills from 1.13.1, CLI 2.4.1. Without `skillsScope: project`, `openspec update --dry-run` plans to write the skills into the home folder.
- `crew check` reports 9 errors (the local roles and templates use Crew's names, and there is no profile) and 2 warnings (`skillsScope`, OpenSpec skill versions).
- The CI check is `Validate` (`.github/workflows/validate.yml`). The repository is public since step 8a.
- Crew is installed on this machine: plugins `crew@crew` and `opsx@crew` in Claude Code, Crew's roles in `~/.codex/agents`, the kit in `~/.crew`.

## Goals / Non-Goals

**Goals:** Switchyard runs under Crew from the next change on, with every rule the user relies on kept as a profile rule, a project add-on or a Crew proposal, and with every replaced file kept.

**Non-Goals:** see the proposal.

## Decisions

### 1. Safety net first

Before any file changes, the PM tags `715dfb2` as `pre-crew` (a local tag, pushed at gate B with the user's approval). The developer copies every file that this change replaces or deletes into `before-crew/<original path>` in the change folder, and writes `before-crew/manifest.md`: one row for each file, with its path, its SHA-256 hash and the commit `715dfb2`. Generated OpenSpec skills and `/opsx` command files are listed in the manifest but not copied: OpenSpec rewrites them and the tag holds them. The copy keeps line endings.

### 2. The comparison is a review with the user's decision on each row

The code analyzer compares each local file of the Context table with its Crew counterpart, reading Crew from `D:\Code\ZeusApps.Crew` at `main`. It writes `reports/comparison.md`, in the form of Bell Tower's comparison (archived change `adopt-crew` in Bell Tower): one row for each difference that changes what an agent does, with an ID (`CMP-<n>`), the local text (file and lines), Crew's text or "none", and a proposed category:

- **In Crew:** Crew already has the rule, maybe in other words.
- **Switchyard rule:** specific to Switchyard; the row gives the proposed text and its place (a profile section, or a project add-on).
- **Proposal for Crew:** good for every project; the row says why.
- **Drop:** out of date, or replaced by a later Crew rule; the row says which.

Wording alone, or a rule that Crew states in other words, is not a row. Rules for specialists go in Commands, Layout, Scope of robustness, Tests or Safety, because specialists do not read Product rules. The hygiene rules are in Crew's role contract and are not copied. The report ends with a "Moves to the profile" list (rules that move unchanged) and proposed settings: `review`, `models`, `addons`, `platforms` and screenshots.

The comparison pays attention to what Switchyard has and Bell Tower did not: its own PM role and output style; the Windows and macOS policy; the full browser suite that runs once per review target, in QA (the user's decision of 2026-12-19); the review tiers; the real-window trials; and the roadmap `docs/roadmaps/v1.md`, which the PM keeps.

The PM shows the table to the user and records each decision in the ledger's User decisions. No file outside the change folder changes before the user has decided every row and the settings.

### 3. The profile and the rules

- `.agents/profile.md` comes from Crew's `templates/profile.md`. Commands, Layout, Scope of robustness, Tests and Safety come from `project-facts.md`, as the comparison's "Moves to the profile" list says, and the decided Switchyard rules go in with their text and in their place. Product rules name the roadmap `docs/roadmaps/v1.md`, its shared decisions, and the follow-up list.
- A project add-on is used only when a decided rule applies to some roles and not to others, or is long enough to crowd the profile.
- Settings, as the user decides them with the comparison: `clients` `claude-code` and `codex`; `commits` `defaultBranch` `main`, `ciCheck` `Validate`, `flow` `merge`; `platforms` Windows and macOS; `addons`; `review`; `models`. The adoption change itself runs on Crew's defaults.

### 4. AGENTS.md and the output style

`AGENTS.md` keeps the sections "Claude Code and Codex parity", "Windows and macOS" and "Required checks are authorized" byte for byte. The "Delegated OpenSpec workflow" section becomes three lines: the PM is Crew's PM, the project's facts are in `.agents/profile.md`, and specialists are Crew's roles. It carries the Codex line that Crew's how-to gives: "In Codex, the main agent is the PM and uses the `crew-pm` skill before the first repository work".

`.claude/settings.json` keeps its `$schema` and sets `"outputStyle": "crew:PM"`. It is a committed project file, not personal configuration.

### 5. Removal and OpenSpec

- The developer deletes the local roles, agents, output style, templates, workflow file and `docs/agent-workflow.md` with plain file operations, after decision 1 has copied them. The link in `docs/development.md` points to `AGENTS.md` instead.
- `docs/roadmaps/v1.md` is the PM's file: the PM adds row 8f and changes the note of 2026-12-18 to name `.agents/profile.md`. Archived changes keep their old paths as history.
- `openspec/config.yaml` gets `skillsScope: project`; its context and rules stay. Then `openspec update` runs in Switchyard: it refreshes the skills in `.agents/skills/` and `.claude/skills/` and removes `.claude/commands/opsx/`. The `/opsx:` commands stay available through Crew's `opsx` plugin.

### 6. Order and checks after the merge

The adoption is merged before the next change starts, as the pilot taught: a change begun earlier would branch from a `main` with no profile. After the merge, the user opens a new session in Switchyard in Claude Code and in Codex and asks "who are you?" and "which subagents can you start?". Claude Code answers as the PM and names `crew:developer`, `crew:qa` and `crew:code-analyzer`; Codex answers as the PM after the first repository work.

### 7. Rollback

`git reset --hard pre-crew` on `main`, or a revert of the merge commit, restores every file. The copies in `before-crew/` stay in the archive of this change for reference.

## Risks / Trade-offs

- [The comparison misses a rule] → `before-crew/` keeps every original; a gap found later is checked against it and becomes a Switchyard rule or a Crew proposal.
- [Switchyard's PM rules differ from Crew's PM, for example in how it reports at gates or handles real-window trials] → The comparison covers both PM files and the output style; each difference is a row for the user.
- [A cheaper review setting lets a bug through] → The setting is the user's decision, made with the comparison; Crew's base always keeps one independent QA review of the finished change.
- [Crew is a moving target] → The profile names no Crew version; `crew check` and the OpenSpec pin catch drift.
