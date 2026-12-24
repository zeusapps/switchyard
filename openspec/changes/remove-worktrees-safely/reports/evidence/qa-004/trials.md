# Trial output, qa-004

Windows 11, the program of the trial package (0.1.2, 0a59362) copied to `D:\sw-qa-004\app\prog`, so that the package did not change. `--no-window`, a disposable `--data-dir`, headless Edge, throwaway repositories under `D:\sw-qa-004`.

## Marks in the question (`marks.mjs`)

`v` checkmark, `!` exclamation mark, `-` none. Order: files, ignored, commits, operation, branch, links.

| Worktree | Lines |
| --- | --- |
| clean | v no files, v no commits, v branch stays; branch chosen: the branch line has `-` |
| new, changed, staged, deleted file | ! file, v no commits, v branch stays |
| ignored file | v no changed or new files, ! ignored file, v commits, v branch |
| ignored folder only | v files, - folder is deleted, v commits, v branch |
| detached, no own commit | v files, v commits |
| detached with own commit | v files, ! commit |
| merge with conflict | ! file, v commits, ! merge, v branch |
| merge resolved to the tree of `HEAD` | v files, v commits, ! merge, v branch |
| folder gone, with or without staged files | v commits, v branch (no line about files) |
| link | v files, v commits, v branch, v link |

Cleanup, both gone folders: `v Nothing would be lost`, chosen at first (QA-051).

## Gone folder with a staged file (`staged.mjs`)

Before `git worktree remove` the index of the entry lists `only.txt`. After it the entry is gone and `git fsck` shows its content as an unreachable blob.

## Branches in the cleanup (`clean.mjs off`, `clean.mjs on`)

Local refs and the refs of a bare remote were compared before and after.

- Choice off, nine worktrees removed: no ref changed.
- At first the choice is off. Chosen: none, only kept ones, only detached: not available. One merged: `Remove 1 worktree and 1 branch`.
- Choice on, nine chosen, named: busy, gonem, link, merged, merged2, moved. squash and unmerged stay with the count of commits that git does not find. Two worktrees on one branch: both keep it, with the reason.
- After the list was read, `moved` got a commit and a program stood in `busy`: both stayed with their branches. Deleted: gonem, link, merged, merged2. After the program ended, Try again removed `busy` and its branch.
- Remote refs unchanged. The folder behind the junction unchanged.

## Looks and keyboard (`looks.mjs`)

40 worktrees, choice on. At 1440x900, 800x600, 600x800, 600x600 and 600x400 the buttons are inside the window, the list and the list of branches scroll, nothing scrolls sideways. Focus starts on Cancel; Space turns the choice on; Enter on the choice removes nothing; Tab reaches the list of branches and both buttons. Contrast, light / dark: checkmark 6.1 / 8.6, text 12.6 / 11.4, button 6.0 / 7.1. The accessibility tree has the lines in words, without the icons.
