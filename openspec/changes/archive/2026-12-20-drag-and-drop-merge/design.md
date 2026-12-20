# Design

## Context

See the [proposal](proposal.md). This change starts from step 8's branch (`change/sync-and-manage-branches`), so it builds on what step 8 added:

- Quick writes through `OpenRepository.WriteAsync` with the hash guard (`RefWriter`), and the own-write check that the interface does not announce.
- Network work in `SyncManager` with kinds, progress, outcomes and cancel; Pull fetches and only fast-forwards (`merge --ff-only --no-autostash`).
- The interface's `withSync`, `withRefWrites`, the `prompt` overlay, the toolbar, branch menus in the sidebar and on graph labels, double-click to check out.
- Step 6 already refuses to commit while a merge or rebase is in progress (`commit/state`) and lists conflicted files in their own group with no actions.

## Goals / Non-Goals

**Goals:** nothing runs without the menu or a question that names both branches; a merge or rebase from any source can be finished or aborted in the app; no text editor or terminal prompt is ever started by git; repository content never runs.

**Non-Goals:** the in-app conflict view (step 11), interactive rebase, an editor setting.

## Decisions

### 1. Drag with pointer events

The sidebar's branch entries and the graph's branch labels start a drag after the pointer moves 4 px with the main button held. A small label of the branch follows the pointer, local branches that accept the drop are marked, the one under the pointer is highlighted, and the sidebar and graph scroll when the pointer nears their edges. Escape, a drop elsewhere, or losing the pointer capture cancel. Pointer events, not HTML drag and drop, because the window host's HTML drag and drop is used for folders from the file manager, and pointer events behave the same in WebView2 and WKWebView. The drag state stays in the component that owns it (shared decision 12); the drop calls one store method.

### 2. The options read

`GET /api/repositories/{id}/integration?source=<ref>&target=<branch>` answers what the menu may offer, from reads only: both hashes, `contained` (source is an ancestor of target), `canFastForward` (target is an ancestor of source), which branch would need to be checked out for each action and whether it is checked out here, the worktree that holds it elsewhere (path and whether a tab is open), and for rebase the number of the source's own commits that a remote-tracking branch contains (`git rev-list <source> --not <target>` against `--remotes`). The menu is built from this answer; the keyboard entries use the same read with the checked-out branch as one side.

### 3. Commands

All run in the write queue with the hash guard on both branches. None uses `--autostash`, and none opens an editor (`GIT_EDITOR=:` for continue: `true` fails as "cannot spawn true" with Git for Windows' `mingw64` executable, measured in Analysis 1).

| Action | Command |
|---|---|
| Fast-forward | check out the target if needed (`git switch --no-guess`), then `git merge --ff-only --no-autostash <source>` |
| Merge | check out the target if needed, then `git merge --no-ff --no-edit --no-autostash <source>` |
| Rebase | check out the source if needed, then `git rebase --no-autostash <target's full ref>` (fast-forward and merge use the source's short name, and are refused when a tag of that name would win over the branch) |
| Pull and merge | network kind `pullMerge`: fetch the upstream's remote, then `git merge --no-ff --no-edit --no-autostash @{upstream}`, or `git merge --ff-only --no-autostash @{upstream}` when the branch has no commits of its own (QA 1) |
| Pull and rebase | network kind `pullRebase`: fetch, then `git rebase --no-autostash @{upstream}` |
| Continue a merge | `git commit --no-edit --cleanup=strip` (git's prepared message) |
| Continue a rebase | `git rebase --continue` with `GIT_EDITOR=:` |
| Abort | `git merge --abort` or `git rebase --abort` |
| Mark resolved | `git add -- <path>` after the marker check |

A merge or rebase that stops on conflicts is not a failure: the endpoint answers 200 with `{ state: "conflicts", conflicted: n }`, and the network kinds finish with a new outcome `conflicts`. A refusal before anything changed (changes in the way, a moved hash) stays a 409 with git's message. A check out followed by a merge is one queue slot; if the check out succeeds and the merge is refused, the target stays checked out and the message says so.

### 4. The state of a merge or rebase

`GET /api/repositories/{id}/operation` reads the worktree's git folder: `MERGE_HEAD` (merge, with the branch names from `MERGE_MSG`'s first line when it is git's default), `rebase-merge/` (`head-name`, `onto`, `msgnum`, `end`) or `rebase-apply/` (`next`, `last`), plus the count of conflicted files from the status the tab already holds. The tab's change check publishes an `operation` part when this state changes, so a merge or rebase started in a terminal shows up through the existing watcher; the watcher already passes every event in the git folder except `objects` and lock files, so `MERGE_HEAD` and the rebase folders need no new wiring (Analysis 1); the rebase folders are read before `MERGE_HEAD`, because a `rebase --rebase-merges` stopped at a merge has both.

### 5. Mark resolved and conflict markers

Before staging, the server reads the file and looks for lines that start with `<<<<<<< `, `=======` alone, or `>>>>>>> `. When it finds them it answers 409 with `markers: true`, the interface asks, and a confirmed request sends `force: true`. A binary or very large file skips the check, as the diff reader treats them.

### 6. Open in editor

A new platform adapter in the window host, set as a callback on the server as the folder dialog is: Windows starts the file with the shell's default action; macOS runs `open <path>`. Because repository content is untrusted (shared decision 8), the server refuses a path outside the working tree, a link at any part of the path, and any file whose type would run instead of open: on Windows the extensions in `PATHEXT` plus a fixed list of script, installer, shortcut and help types; on macOS a fixed list of application, script, installer and location types, and any file with the execute bit. The full lists are in `EditorOpenPolicy` and `docs/architecture.md`; QA 1 and Analysis 1 extended them. A refused file gets the message "This file type would run, not open. Open it from your editor." The server opens only a file that is conflicted at that moment, never anything under `.git`, and on Windows no path with an alternate data stream (`name:stream`), so a repository cannot get a runnable file opened unless the user is in the middle of a conflict in it (QA 1 and Analysis 1 found that a deny list alone keeps missing types).

### 7. Interface

- **Drop menu.** A context menu (the existing CDK menu) at the drop point, built from decision 2, with a disabled entry that names the worktree and an entry to open it.
- **Progress bar.** `layout/operation-bar` above the graph, below the toolbar and above step 8's notice, fed by the `operation` part. Continue is disabled while files remain conflicted; Abort asks first.
- **Conflicted entries.** The file list's conflicted group gets Open in editor and Mark resolved buttons and menu entries.
- **Pull.** Step 8's diverged outcome gets Pull and merge, and Pull and rebase, in its notice.
- **Rebase question.** Uses the question overlay, with the count from decision 2.

### 8. Mascot

New poses in `MascotArt` from `docs/mascot-git-poses.html`: `merge` (lever one-shot, about 0.8 s) and `conflict` (red signal with a puzzled look, held while conflicted files remain), and a `signalGreen` one-shot when the count reaches zero. `conflict` takes the highest priority, as `docs/mascot.md` orders.

## Risks / Trade-offs

- [A rebase with many commits runs long inside one request] → accepted for this step, as a commit with a long hook is; the toolbar shows that it works and the interface stays responsive. A rebase cannot be cancelled half way; Abort afterwards returns everything.
- [The default application for a file type may not be the user's editor] → listed for the user's review; an editor setting can follow.
- [The deny list of runnable types can miss a type] → the list covers the common ones on both systems and is easy to extend; only conflicted files are offered.
- [A merge message from `MERGE_MSG` may be a custom one] → the bar then names only the merged commit.
- [Merge always makes a merge commit] → Fast-forward is its own entry; listed for the user's review.

## Migration Plan

No stored data changes. The branch is local and starts from step 8's branch; nothing is pushed.
