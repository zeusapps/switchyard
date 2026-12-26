# Design

## Context

See proposal.md for the motivation. What exists:

- `FolderTree.At` tells what stands at a path: nothing, a file, a folder, a symbolic link, or another link (on Windows a junction or a mounted disk). `LinkReader.Read` gives a link's target. Step 9c uses both in `RepositoryWriter` to refuse a Discard, with a `WriteRefusedException`, which the server answers as 409 with the message.
- Git runs in three places for the actions of this step: `RefWriter` (stash push, pop, apply; `switch`), `SyncRunner` (pull as a fast-forward merge, the fast-forward of a named branch in the worktree that holds it, Update all branches) and `IntegrationRunner` (fast-forward, merge, rebase, continue, abort). All run inside the repository's write queue.
- Outside Windows there are no junctions. `FolderTree.At` reports a symbolic link there, which git replaces itself.

## Goals / Non-Goals

**Goals:**

- One check with one rule, called in front of every action of the spec, so that a new action cannot get a rule of its own.
- Nothing behind a link is changed by the check, and the app's own looks go through no link. Git's `diff-files` reads the size and the time of committed files behind a junction, and seldom their content, as `git status` does on every refresh (ANALYSIS-005).

**Non-Goals:**

- A narrower rule for each git command. The rule does not ask whether this run of git would really touch the paths behind the link.
- Protection against a link that appears between the check and git's write.

## Decisions

1. **One rule for all actions: refuse when a junction stands at or above a committed path.** Other option: refuse only when the action changes paths behind the link (compare the trees first). That lets more actions through, but it needs a rule for each command (a rebase touches the paths of every commit that it replays, a stash those of the changed files), and one mistake in such a rule loses files. The app never makes such a link, and a link that is only ignored does not block, so the plain rule should seldom be met.
2. **No "do it anyway".** The loss cannot be undone and reaches other worktrees. The user can still use a terminal.
3. **Where to look.** The check takes the folders of the committed paths: of `HEAD`, of the index, and of each incoming commit (the branch or commit to check out, the upstream, the other branch of a merge or rebase, the stash and its commit of new files). It looks at each of these folders once with `FolderTree.At`, from the top down, and stops at the first junction. It also looks at the paths of committed files that are not files on disk any more (git lists them as deleted or changed in type), and at the paths that only an incoming commit has. The app's own looks never list a folder of the disk and never go through a link. A folder that is not there is no link.
4. **Continue and Abort.** They use the commits of the stopped operation as incoming commits: `ORIG_HEAD`, `MERGE_HEAD`, and the rebase's `onto` and original head. The developer's probe (task 1.1) says which are needed; where a name cannot be read, `HEAD` and the index alone are checked.
5. **The other worktree.** `SyncRunner` runs the fast-forward of a held branch in the holder's folder, so the check runs for that folder. In Update all branches a refused branch is left out with the reason, like a branch that has diverged.
6. **The message** is built in one place from the action's name, the link's path and its target. It says what happened and gives one fix that always works (the user's decision of 2026-12-26): "Check out did not run, and nothing was changed. 'docs' in this worktree is a link to D:\Shared\docs, but the repository has committed files under 'docs'. Git would write and delete files in that folder. To fix it, remove the link 'docs' (the files in that folder stay) and try again." The target is named once, and "that folder" after it, so that a long path does not fill the message (the user's decision of 2026-12-26). Abort adds: "Do not abort in a terminal while the link stands: that would overwrite the files in that folder." When the target cannot be read, the message says "is a link" with no target, and "behind the link" in place of "in that folder". The message does not advise a symbolic link: the probe of task 1.1 and QA 1 showed that git then fails Stash, a merge that needs a merge commit and a rebase, and the other actions when they would write below the link. The check throws `WriteRefusedException`; long-running actions report it as their failure.
7. **The interface** gets no new part. The developer checks that each action shows the whole message where it shows a failure today, and changes only a place that cuts it or drops it.
8. **Cost.** The folders come from git's tree listings (`ls-tree -r -d`), not from the disk, and a repository of 20,000 files has a few thousand folders at most. The developer measures the check on the 20,000-file fixture of the browser tests and records the time in `docs/architecture.md`. When it is above about 100 ms, the result for `HEAD` is kept until the head or the index changes.

## Risks / Trade-offs

- [A user who keeps a junction over committed folders on purpose can no longer stash, check out or pull there in the app] → the message says what to change. Decision 1 names the narrower rule as the other option.
- [A link appears between the check and git's write] → not covered; the write queue keeps the app's own actions apart, and another program is as free as in a terminal. Known limit.
- [A stopped rebase cannot be aborted in the app while the link stands] → intended; the message says so, and the bar stays.
- [A mounted disk at a committed path counts as a junction] → refused too; git treats it the same way.
- [macOS] → nothing to refuse. The tests that need a junction run on Windows only; the others must pass on both systems.
- [The probes of 2026-12-25 did not cover Pop onto a junction, Pull, Merge and Continue one by one] → task 1.1 probes them in throwaway repositories. The rule refuses them in any case; the probe only decides what `docs/architecture.md` says about each.
