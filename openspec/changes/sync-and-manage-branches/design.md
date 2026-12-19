# Design

## Context

See the [proposal](proposal.md). What the code looks like today:

- Every write goes through `OpenRepository.WriteAsync`: the repository's shared `WriteQueue` (keyed by the common folder, shared by worktree tabs), then the tab's lock, then git with optional locks allowed, then the tab's own check with `ownWrite`, which the interface does not announce as an outside change (step 6, `docs/architecture.md`).
- Quick writes are `POST` endpoints in `WriteEndpoints.cs` that answer 204, 200 or 409 with git's message. `WriteRefusedException` carries an app refusal.
- Long work has one model so far: `DraftManager` starts a draft in a request that returns at once, reports over the hub (`AppHub`), cancels by `DELETE` and cancels when the tab closes.
- `ProcessRunner` already sets `GIT_TERMINAL_PROMPT=0`. Tests isolate git with `GIT_CONFIG_GLOBAL` and `GIT_CONFIG_NOSYSTEM` (`GitTestRepo`).
- `ReferenceReader` already reads upstream, ahead, behind and upstream gone for every branch. The sidebar, graph labels, context menus (`layout/overlays/context-menus.ts`), the actions registry (`actions.ts`) and the question dialog (`withOverlay`) exist since step 5.

## Goals / Non-Goals

**Goals:** every write acts on the version the user saw, or refuses; network work never blocks the interface and can always be cancelled; no credential passes through the app; git's messages unchanged except for removed URL credentials.

**Non-Goals:** a git library, retries, automatic fetch, merge or rebase on pull, conflict handling.

## Decisions

### 1. Quick writes and network work

Branch, tag and stash commands are quick writes: one request each, through `WriteAsync`, answered in the request, like step 6. A check out runs the `post-checkout` hook and stays open while it runs, as a commit does.

Fetch, pull, push, push of a tag and delete on a remote are network work. A new `SyncManager` (Server), modelled on `DraftManager`, starts one with `POST /api/repositories/{id}/sync` (`{ kind, ... }`), answers 202 with an operation ID, reports `SyncProgress` and `SyncFinished` over the hub, and cancels with `DELETE /api/repositories/{id}/sync/{operationId}` and when the tab closes or the app ends. A second network operation on the same repository is refused with 409 while one runs.

Network work holds the repository's write queue from start to end, as the rule in `docs/architecture.md` says ("All writes belong to the repository's queue"). Quick writes of that repository wait behind it. The interface knows from the hub that an operation runs, so a waiting control says "Waiting for push…". *Alternative:* let quick writes pass a running fetch, because git locks refs itself. Rejected: two writers at once is exactly what the rule prevents, and a pull changes the working tree.

`SyncFinished` carries an outcome: `done`, `upToDate`, `diverged`, `rejected` (with the remote branch and its last fetched hash), `failed` (git's message) or `cancelled`. The writing tab's check runs with `ownWrite` before the message is sent, so the lists are current when it arrives.

### 2. Git commands

All names are validated first (decision 3) and paths never appear. Commands take argument lists.

| Action | Command |
|---|---|
| Create branch | `git branch <name> <hash>`; with check out `git switch -c <name> <hash>` |
| Check out | `git switch --no-guess <name>`; never `--force`, `--discard-changes` or `--merge` |
| Check out remote | local branch that tracks it exists: `git switch --no-guess <local>`; none of that name: `git switch -c <name> --track <remote>/<branch>`; a local of that name tracks something else: refused |
| Rename | `git branch -m <old> <new>` |
| Delete | `git branch -d <name>` when nothing is lost; after the question `git branch -D <name>` |
| Create tag | `git tag <name> <hash>`; annotated `git tag -a -F - <name> <hash>` with the message on standard input |
| Delete tag | `git tag -d <name>` |
| Stash | `git stash push --include-untracked` (`-m <message>`) |
| Pop, apply, drop | `git stash pop|apply|drop stash@{n}` |
| Fetch | `git fetch --all --prune --progress` |
| Pull | `git fetch --prune --progress <remote>`, then the counts of `HEAD...@{upstream}`, then `git merge --ff-only --progress @{upstream}` only when HEAD has no own commits |
| Push | `git push --progress --porcelain <remote> refs/heads/<b>:refs/heads/<upstream>`; first push `git push --progress --porcelain --set-upstream <remote> refs/heads/<b>:refs/heads/<b>` |
| Force push | the same with `--force-with-lease=refs/heads/<upstream>:<hash>` |
| Push tag | `git push --progress --porcelain <remote> refs/tags/<t>:refs/tags/<t>` |
| Delete on remote | `git push --progress --porcelain <remote> --delete refs/heads/<b>` |

Pull fetches, then fast-forwards with `merge --ff-only` against the upstream, instead of `git pull --ff-only`. That way `pull.rebase` and `pull.ff` in the user's configuration cannot turn a fast-forward into a rebase or a merge. A rejected push is recognised from `--porcelain`'s `!` lines that report `rejected` (`non-fast-forward`, `fetch first`). Any other failure is `failed` with git's message.

### 3. Acting on what the user saw

- **Names.** `GET /api/repositories/{id}/ref-name?kind=branch|tag&name=` runs `git check-ref-format --branch` (for tags `check-ref-format refs/tags/<name>`), refuses a leading `-`, and says whether the name exists. The prompt calls it with a short debounce. The write checks it again inside the queue.
- **Hashes.** Every write that names an existing branch, tag or stash also sends the hash the interface showed. Inside the queue the server reads it again (`rev-parse`) and refuses with "The branches changed; look again" (409) when it differs. Stashes are named by index and checked by hash, so a stash made in a terminal in between is never popped by mistake.
- **Delete question.** `GET /api/repositories/{id}/branches/lost?name=&hash=` answers the count and the five newest subjects of `git rev-list <hash> --not --exclude=refs/heads/<name> --branches --remotes --tags`. Zero means `-d` without a question. Otherwise the question shows them, and the confirmed request carries the same hash, so `-D` deletes only the branch the question described.
- **Force push.** The rejected outcome carries the remote branch's last fetched hash. The question lists `git log <that hash> --not <local>` (at most five subjects and the count) and the force push sends that hash as the lease. When no remote-tracking branch exists, the lease expects the branch to be absent (`--force-with-lease=refs/heads/<b>:`).
- **Drop question.** The stash's file count comes from the stash's change list, which step 3 already reads.

### 4. Progress and cancel

`ProcessRunner` gets a streaming mode that hands each standard error segment, split on `\r` and `\n`, to a callback. `SyncProgress` parses git's progress lines (`<phase>: <n>% (<a>/<b>)`) into phase and percentage, and sends at most ten messages a second. Cancelling ends the whole process tree (`Kill(entireProcessTree: true)`), because git starts `ssh`, `git-remote-https` and credential helpers. The operation then reports `cancelled`. *Alternative:* send an interrupt signal. Rejected: Windows has no portable equivalent for a process without a console.

### 5. Credentials

The environment stays as git's: credential helpers run (Git Credential Manager shows its own window on Windows, the keychain answers on macOS), `GIT_TERMINAL_PROMPT=0` stays, and standard input is closed, so nothing waits for a terminal. The app sets no `GIT_ASKPASS`, `SSH_ASKPASS` or `GIT_SSH_COMMAND`, because that would override the user's own setup. One function removes the user info from URLs (`scheme://user:secret@host` → `scheme://host`) in every message the server sends and every line it logs for network work.

### 6. Interface

- **Store.** `withSync` (per repository ID) holds the running operation, its progress and its last outcome, fed by `SyncService` over the hub. Branch, tag and stash writes are store methods that call `WriteService`, like staging.
- **Toolbar.** `layout/repo-toolbar`, a container above the graph in the main view, with Fetch, Pull (behind count), Push (ahead count), Branch, Stash (with a menu for Stash with message) and Pop. Disabled buttons give their reason as a hint.
- **Prompt.** `withOverlay` gains the kind `prompt`: a title, one or two text fields, an optional check box and a choice of remote, a validation message, confirm and cancel. It is the same native dialog as the question, with the same focus rules. The first field has the focus.
- **Status bar.** It shows the running operation's phase and percentage with Cancel, and the last outcome for a few seconds. A rejected push shows a notice above the graph with git's message, Pull, Force push and Dismiss.
- **Menus, double-click, commands.** The new entries follow the context-menus delta. A single click on a branch keeps selecting its commit, and a double-click checks it out. Every action is in the actions registry, so the command panel lists it.

### 7. Mascot

New poses in `MascotArt`, drawn from `docs/mascot-git-poses.html` in the detailed style: `push` (green flag, about 1.2 s loop) and `forcePush` (covering its eyes, still, in the question only). Fetch and pull reuse the `reading` lantern pose after 400 ms. A rejected push uses the `problem` pose until the notice is dismissed or acted on. Stash and pop add one reaction, `crate`, shorter than 400 ms. Priorities follow `docs/mascot.md`: problem, then one-shots, then push and pull.

## Risks / Trade-offs

- [A cancelled git can leave a `.lock` file behind if it was killed while updating a reference] → cancel ends the transfer, which comes before the reference update in fetch and push. The next command shows git's message about the lock. The app never deletes lock files.
- [A credential helper's window can open behind the app's window] → the status bar says that git may be waiting for sign-in after five seconds without progress. Cancel ends the helper.
- [SSH keys with a passphrase and no agent fail, because no terminal can ask] → git's message is shown. The README tells the user to load the key into the agent.
- [Quick writes wait behind a slow push] → accepted by the queue rule. The waiting control says what it waits for, and the push can be cancelled.
- [Pull cannot merge or rebase until step 10] → diverged branches get a plain message. Step 10 adds the choice, with its conflict handling.
- [Popping a stash returns its staged changes as unstaged] → git's default without `--index`, which fails more often. Listed for the user's review.

## Migration Plan

No stored data changes. The branch is local; nothing is pushed.
