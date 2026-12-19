# Proposal

## Why

Switchyard can show every change but cannot act on one, so the user still switches to a terminal or another client to stage and commit an agent's work. This change is step 6 of the [version 1 roadmap](../../../docs/roadmaps/v1.md) and the last step before milestone A, "useful for reviewing". It is the first step that writes to a repository. On 2026-12-17 the user asked for it to be built overnight, with the PM approving the plan.

## What Changes

- **Stage, unstage and discard a file** from the uncommitted changes, with buttons on each entry, in the file list's context menu and in the command panel, and **Stage all** and **Unstage all** for a group.
- **Stage, unstage and discard a hunk or chosen lines** from the source view of a working tree diff.
- **Commit** the staged changes with a message typed in the details panel, and **amend** the last commit.
- **No silent loss of work.** Discarding asks first and says what will be lost. Amending a commit that a remote branch already contains asks first. Staging and unstaging need no question, because they lose nothing.
- **One write at a time** for each repository. Git's own message is shown when a write fails, and the lists update at once after a write, without the notice of outside changes.

## Non-goals

- Drafting a message with AI (step 7), pushing (step 8), and resolving conflicts or continuing a merge or rebase (steps 10 and 11).
- Staging parts of an untracked file, and staging in the rendered Markdown view; both work on the whole file in this step.
- Editing a file in the app, stashing, and committing only some staged files.
- Signing settings, hook settings and author settings: git uses its own configuration, and the app never changes it.
- New mascot reactions for writing. They wait for the user's trial of step 5.

## Capabilities

### New Capabilities

- `staging`: stage, unstage and discard by file, hunk and line; the confirmations; one write at a time; git's messages.
- `committing`: the commit message box, commit and amend.

### Modified Capabilities

- `changed-files`: the working tree lists are no longer read-only; their entries offer the staging actions.

## Impact

- Core: a write queue per repository, git commands for staging, discarding and committing, and patches built from a diff for hunks and lines.
- Server: write endpoints, which need the same credential and origin checks as every request, and the refresh after a write.
- Interface: the details panel's working tree view, a commit box, selection in the source view of a diff, the question dialog for confirmations, the context menu and the command panel.
- Writes to repositories, so every test uses temporary repositories. No new dependency and no network access.
