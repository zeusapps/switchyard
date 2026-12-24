# Design

## Context

Probed on 2026-12-23 on Windows with git 2.51, in throwaway repositories:

- `git worktree remove` follows a junction and deletes the files behind it.
- It deletes ignored files, commits on a detached HEAD, and a rebase in progress without a word. It refuses only for changed and untracked files and for a lock.
- With an open file it stops halfway: git forgets the worktree and the files stay.
- When the folder is not there, it removes only git's entry of that one worktree, with exit 0. `git worktree prune` would remove all such entries.
- A rename of the folder fails, and changes nothing, while a file in it is open or a program has it as its current folder. It works while a program only watches the folder. It also works while a program that was started from it runs, although that file cannot be deleted then.
- Asking Windows for the right to delete a file, and closing it again, changes nothing and fails for a file in use: 20,000 files in 0.7 s. It does not find a running program; the Restart Manager does, and it names the programs for a list of files (500 files in 55 ms). Neither names a program that only has the folder as its current one.
- `Directory.Delete(path, recursive: true)` fails at a junction and leaves its target alone. `Directory.Delete(link)` removes the junction only.
- A walk over a worktree with 36,000 entries takes 1.4 s.

## Goals / Non-Goals

**Goals:** nothing is lost that the question did not name; nothing behind a link is touched; either all or nothing up to the point where git forgets the worktree.

**Non-Goals:** the recycle bin; a removal without git's knowledge.

## Decisions

1. **The app deletes the files, not git.** Git follows junctions, so git only drops its own entry. Alternative: unlink the links and let git delete. Rejected: a link made between the two steps would be followed.
2. **Order.** Under the repository's write queue:
   1. read again what would be lost and compare it with the question;
   2. end the app's own reads and watchers of that worktree;
   3. ask for each file whether it can be deleted, and ask the Restart Manager about these and all programs and libraries;
   4. rename the folder to a name beside it that says what it is, `<name>.removing-<number>`, then read once more what would be lost, and give the name back when something was added;
   5. `git worktree remove <old path>`, which finds no folder and drops the entry;
   6. remove every link, then the files, without following anything;
   7. delete the branch when chosen: check again that its tip is merged, then `git branch -D`. `git branch -d` compares with the main worktree's `HEAD` and refuses a merged branch when the local `main` is behind.
   Until step 4 nothing has changed. When step 5 fails, the folder gets its name back.
3. **The walk does not enter links.** Every entry with a reparse point that is a link, and every symbolic link, is a leaf. A folder is checked again right before its content is deleted.
4. **What is lost** comes from `git status --porcelain=v2 -z --ignored --untracked-files=all` with ignored folders as one entry, from the commits of `HEAD` that no ref has, and from the operation reader. A shared build folder is ignored too, so the question separates ignored files from ignored folders and shows files first. Ignored folders alone do not count as lost work. Files that git was told not to compare (assume-unchanged, skip-worktree) and that are in the folder are named as changed.
5. **Files in use** is a platform adapter. On macOS an open file does not stop a removal, so there the check finds nothing and step 4 is enough.
6. **Merged** is decided by git: the branch has commits of its own, and its tip is in the default branch. Its own commits show in its reflog; a branch made from a remote branch of its own name counts too. A new branch that was only pushed does not. The default branch is `origin/HEAD`, else `main` or `master`. Marks are read with the references, in one call for all branches.
7. **A worktree with submodules or a repository inside is refused,** also when git would allow it with force.

## Risks / Trade-offs

- [A program opens a file between the check and the delete] → git already forgot the worktree; the files that are left are named, with Try again.
- [The app is closed during the removal] → the folder with `.removing-` in its name is left with its files; its name says what it is.
- [An agent works in the worktree] → a program whose current folder is there stops the rename; a badge for agents is step 9b.
- [Long paths and read-only files] → covered by tests; a read-only file is deleted, as git does.
