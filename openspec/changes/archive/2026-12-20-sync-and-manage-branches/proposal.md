# Proposal

## Why

Switchyard can stage, commit and draft a message, but the user still goes to a terminal or another client to fetch, pull, push, switch branches and stash. This change is step 8 of the [version 1 roadmap](../../../docs/roadmaps/v1.md), the first step of milestone B, "replaces GitKraken for daily work". It is also the first step that talks to remotes. On 2026-12-20 the user asked for it to be built overnight, with the PM approving the plan in their place ("Night of 2026-12-20" in the roadmap).

## What Changes

- **Branches:** create a branch at the checked-out commit or at any commit, and check it out at once if the user wants. Check out a local branch, or a remote branch as a new local branch that tracks it. Rename a local branch. Delete a local branch, and delete a branch on its remote.
- **Tags:** create a lightweight or annotated tag at a commit, delete a tag, and push a tag to a remote.
- **Stashes:** stash the uncommitted changes, untracked files included, with an optional message. Pop, apply or drop a stash.
- **Sync:** fetch all remotes, pull the checked-out branch, and push it. A branch without an upstream gets one on its first push. A rejected push offers Pull and Force push. Force push asks first, names the commits the remote will lose, and always uses a lease.
- **Progress and cancel:** fetch, pull and push report their progress while they run and can be cancelled. Git's own message is shown when one fails.
- **Places to act:** a toolbar for the active repository (Fetch, Pull, Push, Branch, Stash, Pop), the context menus of branches, tags, stashes and commits, double-click to check out, and the command panel.
- **No silent loss of work:** deleting an unmerged branch, deleting a branch or tag on a remote, dropping a stash and force pushing each ask first and say what will be lost.
- **Mascot:** the push, pull and force-push poses from the mascot research, the stopped train when a push is rejected, and the crate on the shelf for stash and pop.

## Non-goals

- Worktrees (step 9) and drag and drop, merge and rebase (step 10). Pull therefore only fast-forwards in this step: when the branch has diverged from its upstream, Pull says so and changes nothing. Pull that merges or rebases comes with step 10, together with its conflicts, continue and abort.
- The conflict view (step 11). A stash that pops with conflicts keeps the stash, and the conflicted files show as they do today.
- Automatic fetch in the background, checking out a commit without a branch (detached), reset, revert, cherry-pick, setting or changing an upstream by hand, adding or editing remotes, and deleting a tag on a remote.
- Credentials of any kind. Git's own credential helpers handle sign-in, and the app never asks for, sees or stores a password or token.
- Comments (step 12) and packaging (step 13).

## Capabilities

### New Capabilities

- `branch-management`: create, check out, rename and delete branches, and delete a branch on its remote.
- `tag-management`: create, delete and push tags.
- `stashing`: stash, pop, apply and drop.
- `remote-sync`: fetch, pull and push, force push, progress and cancel, and how the app behaves with credentials and network failures.
- `repository-toolbar`: the toolbar of the active repository and its working and disabled states.

### Modified Capabilities

- `context-menus`: branches, tags, stashes and commits get the new actions.
- `mascot`: the push, pull and force-push poses, the stopped train and the crate.

## Impact

- Core: git commands for branches, tags, stashes, fetch, pull and push, the parsing of git's progress output, and cancelling a running network command. All writes go through the repository's write queue.
- Server: write endpoints for the quick writes; start, progress, result and cancel over the live connection for fetch, pull and push.
- Interface: the toolbar, a name prompt in the question dialog, the new menu entries and commands, double-click on a branch, progress in the status bar, and the new mascot poses.
- Tests use temporary repositories and local bare repositories as remotes. No test and no check reaches a network remote. No new dependency.
