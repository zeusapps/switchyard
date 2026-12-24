# Proposal

## Why

Switchyard offers fast-forward, merge and rebase by name. What each one does to the history is hard to picture from the names, so the choice is a guess. The user asked for pictures with explanations at the places where the choice is offered. This is step 8j of the [roadmap](../../../../docs/roadmaps/v1.md). It goes out in one release with steps 8h, 8i and 9.

## What Changes

- The drop menu shows the history as it is now, and for each entry the history as it would be, with one plain sentence.
- An explanation window with the same pictures, opened from the notice of a diverged branch and from the menu of a branch. The actions can be chosen there too.
- The text of a rebase says when a force push will follow.
- The window also says in words what a squash merge is.

## Non-goals

- A recommendation of one of the actions
- A squash merge as an action
- Pictures of real commits with their messages; the graph shows these
- Explanations for cherry-pick, revert or reset, which the app does not have
- Conflict resolution (step 11)

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `branch-integration`: pictures and explanations for fast-forward, merge and rebase

## Impact

- Server: the read of what two branches may do also counts the commits of each side
- Interface: one drawing component, the drop menu, one new window, the diverged notice, the branch menu, the command panel
- No new dependency, no change in preferences
