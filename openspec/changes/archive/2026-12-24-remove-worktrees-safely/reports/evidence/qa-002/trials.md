# Trial output, qa-002

Windows 11, build of 47ef93d, `--no-window` with a disposable `--data-dir`, headless Edge. All repositories and worktrees were made by the scripts in this folder under `D:\sw-qa-002\<trial>`.

## QA-001 (`fixed.mjs`, `links.mjs`)

- Dangling junction at the root, in an untracked folder, and under a folder name with spaces, non-Latin letters and quotes: removed.
- Junction that points at itself; junction to a folder with a subfolder that may not be read; junction to a folder that may not be read: removed. A file-by-file comparison of the shared folder showed no difference.
- A folder that may not be read in the worktree itself (untracked, ignored, tracked): `refused`, the worktree stays. Message: `A folder cannot be read: Access to the path '\\?\D:\...\inner' is denied.`

## QA-002 (`fixed.mjs`)

- Submodule `modül dir/mod` not initialized, with `notes/важное.txt` and `.env` in its folder: both named, `losesWork:true`; confirmed: removed.
- Folder empty at the question, files written before the confirmation: `changed`.
- Cleanup with two merged worktrees: the one with such files is not chosen.

## QA-003 (`only2.mjs`)

Cleanup from the only tab of the repository, one worktree in use: only `Close`, with the sentence that asks to open a tab of the repository.

## ANALYSIS-001 (`githeld.mjs`)

`index`, `HEAD`, `logs/HEAD`, `gitdir` and `commondir` of git's folder held without the right to delete, one at a time, for a worktree with its folder and for one without: `inUse`, the file and the program named, the entry and the tree unchanged, still listed, `git status` works, no `.removing-` folder. After the release the same request: `removed`. In the window, Try again removed it.

## ANALYSIS-002 (`pkg.mjs`, package from `scripts/package.ps1 -AllowDirty`, version 0.1.2 development build)

- `switchyard.exe --no-window --data-dir <d> .` through the launcher from a worktree root, and from two folders below it: the tab is the worktree; it was removed.
- Relative folder and relative `--data-dir`: the data folder is made under the start folder, not in the installation.
- A second start from a worktree with `.` and a relative `--data-dir`, and one with `..\wt-e`: exit 0, the running app opened the folder. All those worktrees were removed.
- Start without a folder from inside a worktree: that worktree was removed.
- No process was left.

## Links (`links.mjs`, `linksro.mjs`)

17 links and one dangling junction at all depths: removed; no difference in the shared folder, the other worktree and the main worktree; refs unchanged. With two read-only files behind the links: they stayed read-only.

## Marks (`marks.mjs`, `bare.mjs`)

| Repository | Worktree | Mark |
| --- | --- | --- |
| fresh reflogs | merged with own commit | `merged` |
| fresh reflogs | new branch, new branch with an untracked file, branch ahead | none |
| after `git reflog expire --expire=now --all` | merged with own commit | `merged` |
| after expiry | new branches | `merged` (the one with a file is not chosen) |
| bare repository, `git worktree add -b` run from the bare folder | new branch, seconds old | `merged`, chosen at first in the cleanup |
| bare repository, the same run from a worktree | new branch | none |
| `core.logAllRefUpdates=false` | new branch, seconds old | `merged` |

## Cleanup list, 60 finished worktrees (`many.mjs`, idle machine)

| | qa-001 | qa-002 |
| --- | --- | --- |
| sidebar with 60 marks | 0.53 s | 0.44 s |
| cleanup list | 28.7 s | 8.6 s |
| removal of all 60 | 77 s | 72 s |
