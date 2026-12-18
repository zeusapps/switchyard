# Design

## Context

See the [proposal](proposal.md). What the code looks like today:

- Every git call runs the installed git with an argument list through `GitClient` and `ProcessRunner`, which sets `GIT_OPTIONAL_LOCKS=0`. Reads that compare with the working tree use `IndexCopy`, a private copy of the index, so a read never writes the user's index.
- `OpenRepository` refreshes behind a `SemaphoreSlim`. The file system watcher (`ChangeSources`) and a debouncer trigger refreshes, and the interface shows a notice for changes made outside the app.
- The only write endpoints today are for tabs, preferences and the sidebar state. The local server checks the credential, `Host`, `Origin` and fetch metadata for every request.
- `FileDiffReader` returns a whole file as `kinds` and `lines`, with endings and the old and new modes. The diff view builds hunks from them in `diff-rows.ts`.
- Step 5 added the question dialog (`withOverlay`, kind `question`), context menus, the actions registry and the command panel.

## Goals / Non-Goals

**Goals:** writes that can never act on a version the user did not see; one queue per repository, shared by its worktrees; no write without a confirmation where work can be lost; git's messages unchanged.

**Non-Goals:** a git library, retries, conflict resolution, and saving drafts across restarts.

## Decisions

### 1. One write queue per repository, shared by its worktrees

Following the rule in `docs/architecture.md`, the queue is keyed by git's common folder: every `OpenRepository` takes the shared `WriteQueue` for its common folder (a `SemaphoreSlim(1, 1)` taken in arrival order, held in a registry for the life of the app), so the tabs of all worktrees of one repository share it. Every write takes it, then its own tab's lock, runs git with optional locks allowed (writes must take the index lock as git normally does), then refreshes the writing tab before it releases the queue; other tabs of the same repository learn of the change through their watchers. A refresh started by a tab's watcher takes only that tab's lock, so it waits for a running write of its own tab but never for the shared queue: other tabs keep refreshing while a hook runs, and a write never waits for another tab's check. The refresh after an own write runs while the queue is held and marks its change message `ownWrite`; the interface does not announce such a message as an outside change, and the watcher's next check finds no new difference. Every write that reaches the queue, including one that fails or is refused, is followed by that check, and it always publishes the status part, so the interface reads the lists and the open diff again from the notice alone. A change outside the app that falls in the same burst is still shown in the lists, but without the notice; this is accepted.

### 2. Endpoints

`POST /api/repositories/{id}/stage`, `/unstage`, `/discard`, `/commit`, with JSON bodies. They go through the same credential and origin checks as all endpoints, and `POST` plus a JSON content type keeps a foreign form from sending them. A path is checked as in the change endpoints: relative, no `..`, passed after `--` with `--literal-pathspecs`. A malformed body or a refused path is a 400. A refusal by the app (a stale hash, an unsupported line choice, nothing staged, an operation in progress) and git's failure are a 409 with the message in JSON.

### 3. Files

- Stage: `git add -A -- <paths>` (adds, modifications, deletions; for a rename both paths are sent).
- Unstage: `git reset -q -- <paths>`, which works with and without `HEAD`, for a file edited after staging, and for both paths of a rename.
- Discard a tracked file: `git restore --worktree -- <paths>`. Discard an untracked file: the server checks with `git ls-files --others --exclude-standard` that the path is untracked and not ignored, then deletes the file; a folder is never deleted, and a symbolic link is removed itself, never its target.

### 4. Hunks and lines: a patch with a guard

For working tree and index diffs, the diff endpoint returns a hash of the text diff it served (SHA-256 of `kinds`, the two no-final-newline flags and the lines); the interface sends the file, the group, that hash and the chosen line indexes back, and does not compute a hash itself. The server reads the same diff again. If the hash differs, the file changed since the user looked at it, and the server refuses with "The file changed; look again" (409). Otherwise it builds a unified patch with three lines of context, made only of the chosen changes:

- a chosen added line stays added; an unchosen added line is left out;
- a chosen removed line stays removed; an unchosen removed line becomes context;

and recounts the hunk headers. Those are the rules for stage; unstage and discard apply the patch in reverse, so their rules are mirrored (an unchosen added line becomes context, an unchosen removed line is left out). Within a block that replaces lines, the removed and added lines are paired in order, so choosing the first of each replaces only the first line. Line choice is refused for a renamed, copied or type-changed entry and for part of an added or deleted file, except that part of a new file in the index can be unstaged. Stage applies it with `git apply --cached`, unstage with `git apply --cached --reverse` against the staged diff, discard with `git apply --reverse` against the unstaged diff. The patch keeps each line's original ending (the diff reader keeps `\r`), carries `\ No newline at end of file` where it applies, and is passed on standard input. `--whitespace=nowarn` keeps git from changing whitespace. A hunk is the same as choosing all of its changed lines. The diff for a patch is read with fixed `a/` and `b/` prefixes, whatever the user's git configuration says. A partial patch never carries the mode lines, so a staged change of mode stays as it is. A choice is refused, with a reason and no change, when a line marked as having no final newline would stay while a later line on the same side is in the patch, because git would join the two lines; choosing that last line as well makes the choice valid.

Alternative: send the patch from the interface. Rejected: the server would trust text from the page, and the guard would be weaker.

### 5. Commit and amend

`git commit -F -` with the message on standard input (`git commit --amend -F -` for amend), with git's default cleanup for a message from a file (`whitespace`), so lines that start with `#` are kept. No `--no-verify`, so hooks run, and no signing option, so git's configuration decides. Before the command the server checks for `MERGE_HEAD`, `CHERRY_PICK_HEAD`, `REVERT_HEAD` and rebase folders and refuses. For the pushed check of amend it asks `git branch -r --contains HEAD`. A hook can run long and may wait for input; git runs with standard input closed after the message, and a commit has no time limit but shows that it is working. The last commit's message for Amend is read with the plain log options, so a signature check never enters it. The prepared message comes from `.git/MERGE_MSG` or `.git/SQUASH_MSG` if present, as text, never run.

### 6. Interface

- The app store is at the limit of 15 features of `signalStore` (step 5, ANALYSIS-089). The writes, drafts and commit state are a feature of their own, `withWrites`, joined with the changes feature through `signalStoreFeature` as step 5 joined search and overlay, with a comment that names the limit. Line choice is a small state class (`LineChoiceState`) with unit tests.
- Each write puts the entry into a "working" state, calls the service, and on failure shows git's message in the details panel below the lists, named by its group, dismissable; a refused line choice shows its message in the bar above the diff. Writes from the interface are not queued twice; the server's queue is the order.
- In the All files mode of step 5a, only changed entries get staging actions; unchanged rows get none.
- The working tree entries get small icon buttons that show on hover and focus (Stage, Discard, Unstage); on such a row the tag and counts give way to them. By keyboard the same actions are in the context menu and the command panel, through the actions registry.
- Several entries of one group can be chosen together with Ctrl or Cmd+click, Shift+click, Ctrl+Space and Shift+arrows; the actions then apply to all of them.
- The source view gets line choice: clicking a changed line's gutter chooses it, Shift extends, Ctrl toggles; Space chooses the focused line. While lines can be chosen, the arrow keys move between changed lines (Shift extends), Page keys and the wheel still scroll, and Escape clears a choice before it closes the diff. A bar above the diff names the count and offers Stage lines, Discard lines or Unstage lines. Each hunk header gets its action buttons.
- Confirmations use the question dialog from step 5, with the destructive button not focused by default.
- The commit box sits at the bottom of the details panel in the working tree view, with the Amend checkbox and the Commit button; Ctrl+Enter commits from the box.

## Risks / Trade-offs

- A hook that waits for input blocks the queue, and so the writes of every tab of that repository; the other tabs' lists keep refreshing. → The commit shows that it is working and the tab stays usable for reading; the user can close the hook's program. No timeout kills a hook.
- The guard rejects a stage when an agent edits the file in the same second. → The message asks the user to look again; the diff has already refreshed by then.
- Patches with unusual endings or encodings can fail to apply. → Tests cover CRLF, a missing final newline, non-ASCII content and a file with mixed endings; a failed apply shows git's message and changes nothing.
- Deleting untracked files is permanent. → Confirmation names the files; nothing else ever deletes.
- macOS stays unverified as for every step since 4.

## Migration Plan

No data changes. Nothing is stored except the in-memory draft.
