# Findings: sync-and-manage-branches

## Current orchestrator

- Client: Claude Code, PM session of 2026-12-20. Since: 2026-12-20. Previous owner: none.

## Gates

- Gate A: on 2026-12-20 the user asked for step 8 to be built overnight and chose that the PM approves its plan in their place ("Night of 2026-12-20" in the roadmap), for all of step 8. The PM approved the plan after `openspec validate --strict` passed. The choices the user would notice are listed below for the morning.
- Gate B: open.

## Choices made in the user's place

The trial script repeats these so that the user can reverse any of them.

1. **Pull only fast-forwards.** A diverged branch gets a message and nothing changes; merge or rebase on pull comes with step 10, together with conflicts, continue and abort. The user's `pull.rebase` and `pull.ff` settings are not used by the app's Pull.
2. **Fetch fetches every remote and prunes** remote branches that are gone. No automatic fetch in the background.
3. **A toolbar above the graph** with Fetch, Pull, Push, Branch, Stash and Pop, with the behind and ahead counts on Pull and Push.
4. **A new branch is checked out by default** (a check box in the prompt).
5. **Double-click checks out** a branch in the sidebar and on graph labels; a single click still selects its commit.
6. **Stash includes untracked files.** Pop returns staged changes as unstaged, git's default.
7. **First push** sets the upstream to the same name on the only remote, or asks for the remote when there are several.
8. **Network work holds the repository's write queue**, so staging during a push waits for it and says so.
9. **Deleting a merged branch asks nothing**; deleting an unmerged one asks and names the commits. Deleting a tag always asks.
10. **Included beyond the roadmap line:** delete a branch on its remote, and push a tag. **Left out:** detached check out of a commit, setting an upstream by hand, deleting a tag on a remote.

## Assignments and reservations

| Assignment | Role | Client | Model | Scope | Report | IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |

## Summary

| ID | Source | Task, requirement | Severity | Valid | Status | Fix | Verification |
| --- | --- | --- | --- | --- | --- | --- | --- |

## Finding details and history
