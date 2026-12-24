# Proposal

## Why

The sidebar shows which branches are behind, but Pull and Push work only on the checked-out branch. To update another branch the user has to check it out and then pull. This is step 8h of the [roadmap](../../../../docs/roadmaps/v1.md), asked for by the user from daily use. It goes out in one release with step 9.

## What Changes

- Pull in the menu of every local branch that has an upstream, without a checkout. The files and the checked-out branch stay as they are.
- A click on a branch's behind count pulls that branch.
- Update all branches: one action that brings every branch forward that is only behind, and says which ones it left out and why.
- Push, with its questions and Force push after a rejection, for a branch that is not checked out.
- Check out and pull as one action.
- Fast-forward by drag or from the menu no longer checks the target out.

## Non-goals

- Merging or rebasing a branch that is not checked out: git needs its files for that
- Fetch that brings branches forward by itself, and fetching on a timer
- Pushing several branches at once
- Renaming tabs (step 8i) and removing worktrees (step 9a)
- Shortcuts for the new actions (step 10a)

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `remote-sync`: pull and push for any local branch, update all branches, check out and pull
- `branch-integration`: a fast-forward does not check the target out
- `repository-sidebar`: the behind count pulls the branch
- `repository-toolbar`: Update all branches beside Pull

## Impact

- Server: the sync request names a branch; one new kind of network work; the fast-forward of step 10
- Interface: branch menu, command panel, sidebar count, toolbar, notices, drop menu
- No new dependency, no change in preferences
