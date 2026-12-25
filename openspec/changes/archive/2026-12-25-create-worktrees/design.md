# Design

## Context

Probed on 2026-12-24 on Windows with git 2.51, in throwaway repositories:

- `git worktree add -b x <path> origin/main` makes `x` track `main`. With `--no-track` it tracks nothing.
- Git makes missing parent folders, accepts an empty folder, and refuses one that is not empty.
- `-b` makes the branch first. When the rest fails (folder taken, a parent that is a file, a failed checkout), git exits with 128 and leaves the branch behind. After a failed checkout git removes the folder itself.
- When a `post-checkout` hook fails, git exits with the hook's code, but the worktree is complete and listed.
- A path whose folder is gone but that git still lists is refused, and the branch is left as well.
- Git lists the files behind a junction as new files of the worktree, unless the junction is ignored.
- Git has no setting that makes links in a new worktree.

## Goals / Non-Goals

**Goals:** the branch starts where the window says; a failure leaves nothing behind that the app made, or is named; no file that exists is replaced.

**Non-Goals:** setup of the new folder beyond links.

## Decisions

1. **The window reads a description from the server:** the default start and its commit, and the default folder. The links to offer come from a second read, so the name can be typed at once; Create waits for them. The server decides names, paths and links; the interface sends the choice back with the commit that was shown, and the creation starts from exactly that commit.
2. **Fetch.** The window starts a fetch of the start's remote when it opens, through the present sync route. The user can type meanwhile. Create waits for the fetch. When it fails, the window shows git's message and offers the last known state. The user can also choose the last known state while the fetch runs, which cancels it. A start from a commit or a local branch needs no fetch, and neither does a repository without a remote.
3. **The name decides what happens.** A new name makes a branch with `--no-track`. The name of a local branch opens that branch. A name that only a remote has makes a local branch that tracks it. A branch that another worktree holds gives the present question with Open worktree. The window says which of these it will do. New worktree from here on a branch starts with that branch's name in the field, selected, so Enter opens the branch and typing starts a new one from it.
4. **Folder.** `<Project>-worktrees/<last part of the name>` beside the main worktree, also when the window was opened from another worktree. Characters that a Windows folder cannot have become `-`. The user can change the path for this one worktree. Refused: a folder that is not empty, a file, a path inside a worktree or git folder of this repository.
5. **Creation** runs in the repository's write queue: check the branch, the commit and the folder again, make a new branch in its own step (`git branch --no-track`), `git worktree add`, then the links, then open the tab. Git's list and the folder's `.git` file, not the exit code, say whether the worktree exists; the paths are compared with links resolved. A failed hook is a message on a worktree that was created.
6. **A failure** removes only what this run made: the branch, when this run's own step made it and it is still at the starting commit and no worktree holds it; and a folder that is empty and did not exist before. The app deletes no file here. Whatever else is left is named.
7. **Links on offer.** For each other worktree, the entries of `git status --ignored=matching` that are links and point outside of that worktree. No folder tree is walked, and links inside ignored folders such as `node_modules` are not offered. One entry for each path; when two worktrees disagree on the target, each target is an entry and only one can be chosen. The new link has the same kind and the same absolute target.
8. **The remembered choice** is a list of link paths and targets for each project in the preferences, by git common folder, like the project's color.
9. **Links in All files** come from the same read, for the working folder only. A link to a folder expands like a folder (decision 11). Changes that git reports behind a link that is not ignored stay in the list of changes, because staging would take them.
10. **Open target folder** sends the link's path. The server reads the target itself, accepts only a folder, and gives it to the system's file manager.
11. **Reading behind a link (after the trial).** A listing or a read names a link of the working folder and a path below it. The server takes only links that `LinkReader` reports now, reads the target itself, and lists one level from the disk. Below the target no link is followed and no `.git` is entered. Such a file has no version and no change: it uses the view of an unchanged file, with the same limits. There is no staging, discarding or editor for it; the copy and open-target entries stay. The app does not watch the target: a listing is read again when its folder is opened or the changes are refreshed, and a file when it is opened.
   A link with changes in more than ten folders starts collapsed, because reading them all took up to a minute with 200 folders. A read checks only the link that it names.
12. **A clean working folder** has no uncommitted changes row, so its links would be out of reach. All files of the checked-out commit then shows them, read from the working folder, and only while there are no changes. Other option: a row for the working folder that is always there; it would change the graph of every tab.
13. **Discard behind a link.** The server refuses it already, before it deletes anything. The message now says why. It also refuses when it cannot look at a folder on the way. A folder that is gone is no link, so a deleted folder can be restored. `git restore` clears a folder that stands where it writes a file, and goes through a junction when it does. So a restore is refused when a folder stands at the path, unless it is a symbolic link, a submodule or a folder with nothing but empty folders in it, or when a file stands where a folder must be.

## Risks / Trade-offs

- [A link that is not ignored makes git list the files behind it as new] → the window says so beside that link.
- [A large repository takes long to check out] → the window stays with a status and cannot be closed while git works, as for a removal.
- [Another program creates the folder or branch meanwhile] → git refuses, and only what this run made is removed.
- [A stash with new files takes the files behind a link that git does not ignore] → the target is unchanged, but git replaces the link by a plain folder with copies when the stash is applied (probed on Windows). Known limit; the window already warns beside such a link.
- [Discard of chosen lines of a deleted file, when an empty folder stands in its place] → git reports an error and nothing is lost; discarding the whole file works. Known limit.
- [Stash, check-out, pull, merge, rebase and their abort let git write behind a junction that stands at or above a committed path] → not caused by this change, and the app never makes such a link. Its own step 9e in the roadmap.
- [Old links point at a folder that is gone] → they are listed, cannot be chosen, and say why.
