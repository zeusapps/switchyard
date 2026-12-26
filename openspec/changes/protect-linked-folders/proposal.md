# Proposal

Roadmap step 9e of [version 1](../../../docs/roadmaps/v1.md).

## Why

On Windows, a junction that stands where a committed file or folder was lets git write and delete in the folder that the junction points at. Probes of 2026-12-25 in throwaway repositories showed it for Stash (the target is emptied, or gets the committed text), for a check-out (files in the target are written or deleted) and for the abort of a rebase (a changed file in the target is overwritten for good). The target is often a folder that several worktrees share, so the loss reaches all of them. Step 9c closed this for Discard; the other actions that make git write the working folder are still open.

## What Changes

- Before an action that makes git write the working folder, the app looks for a junction that stands at a committed path or at a folder above one. When it finds one, it runs nothing and says which link is in the way, where it points, and that nothing was changed.
- The actions: Stash, Pop and Apply of a stash; check-out of a branch, a remote branch or a commit, also with a new branch; Pull and the fast-forward of a branch, also of a branch that another worktree holds; Merge and Rebase; Continue and Abort of a merge or rebase.
- The check runs in the worktree whose files git would write. For a branch that another worktree holds, that is the other worktree.
- A symbolic link is not refused, because git replaces the link itself. A link that is only ignored or untracked, with no committed path at or below it, is not refused either.
- The refusal has no "do it anyway". The user removes the link, or makes it a symbolic link, and repeats the action.
- A merge or rebase that already stopped in such a worktree keeps its bar. Continue and Abort are refused with the same message; the message for Abort adds that a terminal would overwrite the files behind the link.

## Non-goals

- Step 9b (`show-agents-in-worktrees`), step 9d (`share-worktree-history`), step 9f (`speed-up-slow-tests`) and step 10a (`operate-by-keyboard`).
- Removing or converting the link for the user. The app only names it.
- What git does in a terminal or in an agent's session. The app does not watch for it.
- A stash that takes the new files behind a link that git does not ignore (the known limit of step 9c). The target stays unchanged there.
- Discard, which step 9c protects already.
- Links inside folders that git ignores, with no committed path below them.

## Capabilities

### New Capabilities

- `linked-folder-protection`: the app refuses the actions that would make git write or delete behind a junction that stands at or above a committed path, and says why.

### Modified Capabilities

None. The requirements of `stashing`, `branch-management`, `remote-sync`, `branch-integration` and `merge-progress` stay as they are; the new capability adds one condition in front of them.

## Impact

- `src/ZeusApps.Git.Core/Repositories`: one check, used by `RefWriter` (stash, check-out), `SyncRunner` (pull, fast-forward of any branch) and `IntegrationRunner` (merge, rebase, fast-forward, continue, abort). It reuses `FolderTree` and `LinkReader`.
- `src/ZeusApps.Git.Server`: no new endpoint. A refusal is the existing 409 answer with a message, or the existing failure of a long-running action.
- `ui/`: the existing places that show a refused action. A change only where one of them cannot show the message.
- `tests/`: real junctions in throwaway repositories on Windows. Outside Windows the helper's link is a symbolic link, which is not refused.
- `docs/architecture.md`: the rule and its known limits.
- No new dependency. macOS has no junctions, so nothing changes there.
