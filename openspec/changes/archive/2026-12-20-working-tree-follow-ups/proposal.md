# Proposal

## Why

The user's trial of step 8 asked for two things that belong to the working tree rather than to branches: a way to discard every unstaged change at once, and an AI draft of a stash message like the one the commit box already offers. Step 10's review found that the commit box's Draft button is cut off at the narrowest details panel. All three are small, touch the same area, and are best done together right after the step 8 and step 10 merges.

This change is a follow-up between steps of [the roadmap](../../../docs/roadmaps/v1.md) ("Step 8 trial feedback for later"). It builds on steps 7, 8 and 10 and comes before step 9.

## What Changes

- **Discard all** in the Unstaged group's header and in the command panel. It asks first, names the files (and says which new files will be deleted), and says it cannot be undone. Conflicted files are left alone.
- **Draft a stash message** in the stash-with-message prompt, with Claude Code or Codex, whichever is chosen for commit drafts. It reads every change the stash takes (staged, unstaged and new files) and writes one short line. The prompt offers Draft and Cancel and shows the raccoon thinking while a draft runs, as the commit box does.
- **The commit box fits the narrowest details panel**: no button is cut off or drawn outside it at any panel width.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `staging`: discarding all unstaged changes at once.
- `stashing` (created by step 8): drafting the message of a stash with a message.
- `committing`: the commit box fits every details panel width.

## Non-goals

- Discarding staged changes, or everything at once (staged and unstaged). Unstage first, as today.
- Drafting a message for the plain Stash button, which keeps git's default message without asking.
- New AI clients or settings: the client choice, sign-in checks, instructions and limits of commit drafts apply unchanged.
- Creating and removing worktrees (step 9) and anything later in the roadmap.

## Impact

- Core: a draft input for a stash (diff of the working tree against `HEAD` plus untracked files) and a second shared prompt beside `DraftPrompt.md`; a discard of all unstaged paths in one write.
- Server: the draft endpoint takes the kind of draft (commit or stash); the discard endpoint accepts "all unstaged".
- Interface: the Unstaged group header (including its pinned copy), the command panel, the stash prompt with Draft and the raccoon, the commit box layout.
- Both AI clients: Claude Code and Codex get the same stash prompt through the existing thin adapters.
