# Trial output, qa-003

Windows 11, build of 135a7be, `--no-window` with a disposable `--data-dir`, headless Edge, throwaway repositories under `D:\sw-qa-003`.

## QA-031 (`marks.mjs`, `bare.mjs`)

| Case | Mark of the new branch or merged work |
| --- | --- |
| usual repository: merged own commit / new branches | `merged` / none |
| usual repository, reflog expired | `merged` stays (new branches get it too, as git keeps reflogs there) |
| `core.logAllRefUpdates=false`, new branch | none, not in the cleanup |
| bare repository, new branch added from the bare folder or from a worktree | none, not in the cleanup |
| bare repository, merged commit made in the worktree | `merged` |
| the same after reflog expiry | none |
| the same with `core.logAllRefUpdates=always` | `merged` |

## Unreadable folder (`deny.mjs`)

Untracked, ignored, tracked folder and the worktree folder itself: `The folder '<name>' cannot be read, so what would be lost cannot all be named. Allow access to it, then try again.` No `\\?\`. The confirmation is refused too; a folder closed after the question refuses the confirmation. After access is given back, a new question has no refusal and the removal works, in the window too.

## Trial package (`pkg.mjs`)

Version 0.1.2 (135a7be), development build, started with `--no-window`, a disposable data folder and a disposable `--start-menu`. A worktree with a junction was removed; the folder behind the junction did not change. The cleanup chose two merged worktrees and removed both. The start added three files to the installation folder: `leases\0.1.2.lock`, `versions\0.1.2\.started` and `start-menu-shortcut.offered`. No other file changed.
