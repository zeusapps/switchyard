# Trial output, qa-005

Windows 11, Release build of fb2d854, `--no-window`, a disposable `--data-dir`, headless Edge, throwaway repositories under `D:\sw-qa-005`.

## Gone folders (`gone.mjs`)

`v` checkmark, `!` exclamation mark, `-` none. Each worktree has, where it applies, `v No commits would be lost` and `v` for its branch.

| Case | File line in the question | Cleanup |
| --- | --- | --- |
| nothing staged | none | chosen, `v Nothing would be lost` |
| staged new file (non-Latin name), staged change, staged rename | ! the staged name | not chosen |
| staged deletion only | none | chosen |
| missing index; `--no-checkout` | none; no file of `HEAD` named | chosen |
| damaged index; empty index file | `- What was staged here could not be read, so it is not checked` | not chosen, button says work is lost |
| detached HEAD; branch without a commit | none | chosen |
| detached with a staged file; branch without a commit with a staged file | ! the file | not chosen |
| detached with own commit | ! the commit | not chosen |
| merge with a conflict | ! `src/a.txt`, ! merge | not chosen |
| folder present, with a new file / clean | ! the file / `v No changed or new files` | not listed |

- The entries under `.git/worktrees` were the same before and after all reads.
- A file staged after the question (two branches, one without a commit), and an index damaged after the question: `changed`, the entry stays, the new question names it; the next confirmation removes.
- Forgetting works for the damaged, empty, conflicted and staged entries.

## A clean gone folder (`regress.mjs`)

Chosen at first. Choice off: forgotten, the branch stays. Choice on: `Forget 1 worktree and 1 branch`, the branch is deleted.
