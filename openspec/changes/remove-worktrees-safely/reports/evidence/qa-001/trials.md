# Trial output, qa-001

Windows 11, Release build of 5cd511c, `switchyard --no-window` with a disposable `--data-dir`, headless Edge. All repositories and worktrees were made by the scripts in this folder under `D:\sw-qa-001\<trial>`. Paths below are shortened. The scripts are the record of each step; they are not repository tests.

## Links (`links.mjs`)

Junctions at the root, four folders deep, inside `node_modules` and `dist`, to another worktree, to the main worktree, to a parent folder, in place of a tracked folder, and behind a path of more than 260 characters. Symbolic links to files and to a folder. Result: `removed`; 17 links named in the question; a file-by-file comparison of the shared folder, the other worktree and the main worktree showed no difference; refs unchanged.

The first run also had a dangling junction at the root of the worktree. Result: `refused`, `warning: could not open directory 'dangling/': No such file or directory`.

## Refusal by a warning from behind a link (`dangling.mjs`, `deny.mjs`)

| Shape | Result |
| --- | --- |
| dangling junction at the root | refused |
| dangling junction in an untracked folder | refused |
| junction that points at itself | refused, `Function not implemented` |
| junction to a folder with a subfolder that may not be read | refused, `Permission denied` |
| dangling junction deep in an ignored folder, or named `dist` | removed |
| dangling symbolic link to a file or a folder | removed |
| unreadable subfolder behind a junction inside `node_modules` | removed |

## Scenarios (`lose.mjs`)

- Clean: removed; the other worktree and refs unchanged.
- Locked with a reason: refused with the reason; nothing changed.
- `.env`, `config/local/.env`, `node_modules/`, a skip-worktree file and an assume-unchanged file (`git status` empty): all named.
- Detached HEAD with two commits: both named. Rebase and uncommitted merge: named.
- Clone, bare repository, nested worktree inside: refused, folder named; nothing changed. A worktree nested in the main worktree: removed, main unchanged.
- Initialized submodule: refused, also after `submodule deinit`.
- Uninitialized submodule folder with a written file: question empty (see the next section).
- Question open, then a new file, a change, a new commit on a detached HEAD, a new ignored folder, a moved branch: `changed` each time. Unknown token: `changed`.
- Squash merge: branch choice unavailable, 2 commits. Merged branch with old local `main`: deleted, remote branch stays.
- Folder gone: only that entry removed; a second gone worktree stayed listed.
- Spaces, Cyrillic, read-only file, long paths, `trailing.`, `nul`: handled. A request with the path in upper case (not possible from the interface) ended `failed` from git and the folder kept its content.

## Uninitialized submodule (`more.mjs`)

`git worktree add`, no `submodule update`, then `mod/notes/written-here.txt`. Question: `losesWork:false`, every list empty. Removal: `removed`; the file is gone.

## Files in use (`use.mjs`)

DLL loaded by PowerShell, running `.exe` from the folder, `cmd` and a program with the current folder inside (root and `node_modules`), a file open without sharing: `inUse`, tree unchanged, git still lists it, no `.removing-` folder; names of files and programs given where Windows tells them. Retry after the program ended: `removed`. (The `cmd` retry stayed `inUse` because its child `ping` still ran.) Remove right after opening the tab, three times: `removed`.

## During the removal (`use.mjs`)

- File written right after the rename: `changed`, names `late/late.txt`, folder back under its name.
- File written 700 ms after the rename: `filesLeft`, list of files is `.`.
- File opened during the deletion: `filesLeft` names it; Try again while held: `filesLeft`; after release: `removed`; a third call: 404.
- Two requests at once for one worktree: one `removed`, one `refused` (not listed).
- With a fetch, a stage in another worktree and reads at the same time: `removed`; the staged file stayed staged.

## App stopped (`stop.mjs`, 4,000 tracked and 8,000 ignored files)

| How | When | Result |
| --- | --- | --- |
| stdin closed | after the rename | removal finished before the process ended |
| stdin closed | after git dropped the entry | removal finished |
| process killed | after the rename | git still lists the worktree as missing; files in `<name>.removing-1`; question says the folder is already gone, loses nothing |
| process killed | after git dropped the entry | files in `<name>.removing-1`; not listed |

## Sidebar after cleanup (`stale.mjs`)

Six arrangements (folder gone before or after the tab opened, different order, only gone ones). The sidebar was without all removed worktrees at most 1 s after the results appeared, with the window still open.

## Interface (`ui.mjs`, `busy.mjs`, `only.mjs`, `shots2.mjs`)

- 800x600: both footer buttons inside the window (bottom 560 of 600), no sideways scroll, light and dark.
- Tab order: Cancel, confirm, list, branch choice, Cancel. Focus starts on Cancel in the question, the cleanup and the result. Escape returns focus to the sidebar. Removal from the worktree's own tab moves focus to the remaining tab.
- Enter on the confirm button with work to lose does nothing. Enter twice from the command panel closes the question.
- While a removal runs: Escape three times, a click outside and Ctrl+P change nothing.
- Menus: Main has no entry; the locked worktree has `Remove worktree` and the window then gives the reason with no confirm button.
- Cleanup: in use and changed items are reported; Try again and Look again work with a Main tab open.
- Cleanup from the only tab of the repository, a linked worktree that goes (`only.mjs`): Try again for another worktree gives `No answer. POST /api/repositories/<id>/worktrees/remove returned 404`.
- Fetch after the remote branch was deleted: mark `remote gone`.
- Bare repository with two worktrees: one removed, the other unchanged.
- Invalid requests: unknown tab, leftover and finished 404; relative, missing path and bad item lists 400; main and unrelated folder refused; a path with a NUL character 500.

## 60 finished worktrees (`many.mjs`)

Idle machine, tiny repository: sidebar 0.5 s with 60 marks; the cleanup list 28.7 s (about 0.5 s for each worktree); removal of all 60 in one request 77 s, all `removed`.
