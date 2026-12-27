# Proposal

Roadmap step 9b of [docs/roadmaps/v1.md](../../../docs/roadmaps/v1.md), as the user decided it on 2026-12-26: a visual mark only.

## Why

Agents work in the user's worktrees for hours. A check-out, a stash, a discard or a removal in such a folder breaks the agent's work, and Switchyard does not show that an agent is there. Bell Tower already knows every Claude Code and Codex session, its folder and whether it works, and gives the list with `bell-tower list`.

## What Changes

- A worktree where a Claude Code or Codex session is live gets a badge, in the sidebar's worktree list and on its tab. The badge has three looks: an agent works there now, an agent waits for the user, or a session is only open there.
- Pointing at the badge names the sessions: the name, the client, and what the session does (works, waits for an answer, waits for a permission, is done, had an error).
- The questions that the app already asks before Remove worktree and Discard all get one more line when an agent works in that worktree right now. No action gets a new question.
- Nothing interrupts the user: no sound, no notification, no new question and no new stop in any action. This is the user's decision of 2026-12-26.
- The list comes only from `bell-tower list`. Without Bell Tower, on a Mac, or when the command fails or takes too long, there is no badge, and nothing else changes.
- Switchyard reads only the fields that it shows. It writes nothing to Bell Tower, installs no hooks and answers no question of an agent.

## Non-goals

- A question or a warning before a check-out, a stash, a single discard, a commit, a pull, a merge or a rebase.
- A sound or a system notification. Bell Tower owns those.
- A change in Bell Tower. A later, optional change there can pin the field names with a test.
- Opening or focusing the agent's session from Switchyard, and answering its questions.
- Tabs that share one history (step 9d) and faster tests (step 9f).
- Agents on macOS: Bell Tower runs on Windows.

## Capabilities

### New Capabilities

- `agent-sessions`: which agent sessions the app shows on a worktree, where the list comes from, and how the app keeps from interrupting the user about them.

### Modified Capabilities

None. The questions of Remove worktree and Discard all keep their requirements; the new line in them belongs to `agent-sessions`.

## Impact

- `src/ZeusApps.Git.Core`: a reader for Bell Tower's list, and the search for its program.
- `src/ZeusApps.Git.Server`: one endpoint that gives the sessions of a project's worktrees.
- `ui/`: the badge in the worktree list and on the tab, and one line in two existing questions.
- `tests/`: a stand-in for `bell-tower` in the test helper. No test starts the user's Bell Tower or reads its data.
- A new, soft dependency on another program of the user. Its output has no promised shape.
- Claude Code and Codex: one list for both, with no code of its own for either client.
