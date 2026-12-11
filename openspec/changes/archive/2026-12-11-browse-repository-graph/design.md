# Design

## Context

See proposal.md for the motivation and the specs for the required behavior. Step 1 left these pieces to build on (see [architecture](../../../docs/architecture.md)):

- `ProcessRunner` runs git with an argument list, reads output as bytes, ends the process tree on cancellation and can set `GIT_OPTIONAL_LOCKS=0`. So far it only runs `git --version`.
- `IWindowHost.PickFolderAsync` exists in Desktop, but the server cannot reach it, because Server does not reference Desktop.
- `AppHub` only receives calls (`Ready`, `InputSeen`). Nothing is pushed to the interface yet.
- `Preferences` keeps unknown fields. The interface saves preferences through `PUT /api/preferences` with a 300 ms delay.
- The tab bar, sidebar, main view and details panel are empty components. `AppStore` is composed of `with<Name>` features.
- Photino 4.0.16 can restore a minimized window (`SetMinimized(false)`) and set it topmost, but it has no call that brings a window to the front.

## Goals / Non-Goals

**Goals:**
- One reading model of a repository that later steps extend with diffs and writing operations.
- Opening, browsing and refreshing never change the repository.

**Non-Goals:**
- Updating the graph from the previous result. Every refresh of the history reads it again; decision 3 explains why this is fast enough.
- Histories much larger than the target, such as the Linux kernel with more than a million commits. They should open, but no target is set for them.

## Decisions

### 1. The backend owns the open tabs

The backend keeps the list of open repositories, their order and the active one, and saves them in preferences (`openRepositories`, `activeRepository`). The interface's store mirrors this list. It changes it only through endpoints, and the backend pushes the new list over the live connection after every change.

The reason is that tabs are opened from three places: the folder dialog, the command line of a second launch, and a worktree in the sidebar. Two of them start in the backend. A single owner means no merging of two lists. Browser tests can also open a repository through the same endpoint that the folder dialog uses, without a dialog.

Each open repository has an ID that the backend generates. It is valid until the app ends, and every repository endpoint takes it. Paths come only from the dialog, the command line, preferences and git's worktree list. An endpoint that opens a folder by path exists for tests and the command line, and it is protected like every other endpoint.

*Alternative:* the interface owns the tabs and the backend is told about them. Rejected, because a second launch would then have to reach the interface before the tab could be recorded.

### 2. Identifying a repository

Opening runs `git rev-parse --show-toplevel --absolute-git-dir --git-common-dir --is-bare-repository` in the chosen folder. Its output gives the tab's identity, the folders to watch (decision 6), and the key for later write queues (the common folder, as the architecture already says). Git prints forward slashes on Windows. Paths are turned into the system's form, and two paths are the same tab when they are equal ignoring case on Windows and macOS. Both systems' usual file systems ignore case.

A bare repository, a git folder, a missing folder and a folder outside any working tree are refused with the messages in the specs. Any other failure shows git's standard error output, unchanged.

### 3. Reading the history in one pass

The history is read with a single `git log` over `--branches --remotes --tags HEAD`, with `--date-order`, `-z`, `--format` fields separated by `%x1f`, and `-c log.showSignature=false -c i18n.logOutputEncoding=UTF-8`. It reads hash, parents, author name, email and time, committer time, subject, and the first 200 characters of the body for the dimmed message preview. The preview is cut in the backend, so the snapshot stays small. `--date-order` keeps every commit below its children and otherwise sorts by commit date. That reads more like a timeline than `--topo-order`.

Stashes are added to the same list (decision 3a).

The backend holds the result in memory for each open repository, together with the lanes from decision 4, as one snapshot with a version number. The interface asks for rows by index range (pages of 200). Every response carries the snapshot version, so the interface can tell when its cached pages are stale. A page that does not start at row 0 also carries the lines of the row above it, so its first row can draw the lines coming in from above without loading the previous page *(decided 2026-12-09 after review finding ANALYSIS-007)*. This is a cache of git's answer, not stored state. It is dropped when the tab closes and read again after every change.

Reading the whole list once is simpler than paging git itself, which cannot assign lanes without knowing the rows above. It is also fast: `git log` with these fields takes about a second for 80,000 commits, and the snapshot takes tens of megabytes. Task 5.1 measures both.

The full message is not held. The details panel reads it with `git show -s --format=...` for the selected commit.

*Alternatives:* `--all` would also draw notes and other references, and every stash with its hidden index and untracked commits, which the specs leave out. Paging with `--skip` repeats the walk on every page and gives no lane state for the rows above the page.

### 3a. Stashes as rows of the graph

*(Requested by the user on 2026-12-09, after GitKraken.)* `git stash list` gives each stash's hash, its first parent (the commit it was made on), its name (`stash@{n}`), its time and its message. Each stash becomes a row of kind `stash` with only that first parent. The hidden index and untracked-files parents are dropped, so the layout sees a commit with one child line.

Stash rows are merged into the commit list by time, with one rule: a stash always goes above the commit it was made on. That commit is older than the stash, so the merge keeps that rule except when clocks disagree, and then the stash moves up to just above its base. When the base commit is not in the graph, which happens only if it became unreachable from every branch and tag, the stash's line ends below it: its layout row is marked `MissingParent` and the interface draws a short dashed stub. This is the only case that sets the flag *(decided 2026-12-09 after review finding ANALYSIS-006)*.

The layout treats a stash row like a commit with no children above it. The interface draws its node and its line dashed, in a dull color that is not one of the lane colors, so stash lines never look like branches.

### 4. Lanes are computed in the backend

Lane assignment is a pure function in Core (`GraphLayout`): it takes the ordered list of hashes and parents and returns, for each row, the node's column, its color index, and the lines that pass from this row to the next. Lines run from a column in this row to a column in the next row. It has its own unit tests on small histories:

- a straight line
- a branch and a merge
- an octopus merge
- crossing lines
- a parent outside the list (a stash whose base is gone; git reports no parents for the oldest commit of a shallow clone, so its line simply ends there)
- several tips
- a merge whose first parent should keep its column

A line keeps its color along its whole length, and a freed column is reused.

The backend runs it, because it already holds the full list and the function is easier to test in C# with real-git fixtures next to it. The interface only draws what it receives.

The uncommitted changes row is not part of the layout's input. The interface draws it above row 0 and connects it to the column of the `HEAD` commit, which the snapshot names, with a dashed line. It shows counts of modified, added and deleted files from `git status --porcelain=v2`: untracked files count as added, and renames as modified.

### 5. Drawing the graph

The graph is a virtual list with a fixed row height, built on `@angular/cdk/scrolling` (`cdk-virtual-scroll-viewport` with a fixed item size). Each visible row draws its own small inline SVG from the column data of that row: the node, the lines coming in from above and the lines going down. Only rows near the visible area exist in the document, so the cost does not grow with the history.

The columns follow GitKraken's order, which the user knows (screenshots of 2026-12-09):

| Column | Content |
|---|---|
| Labels | Branch and tag labels, joined to the node by a short line in the lane's color. Resizable; the width is kept in preferences. |
| Graph | The SVG described above. Each node is a circle with the author's initials in the lane color. Avatars would need a request to an outside service with the author's email, so there are none. |
| Date | Local date and time in the system's format. |
| Message | The subject, then the body preview in the dimmed text color, on one line with an ellipsis. |

*Decided by the user on 2026-12-10 after the trial (TRIAL-006):* a line that changes column is drawn as in GitKraken: a straight run along the row at the level of the node it leaves or reaches, a rounded corner, and a straight run along the lane, instead of an S-curve. Lines that stay in their column are unchanged.

A local branch and its upstream at the same commit share one label with a local and a remote marker. The backend joins them, because it already knows each branch's upstream: the page's local label carries the upstream's name, and that remote label is left out *(decided 2026-12-09 after ANALYSIS-031, so the graph feature does not depend on the sidebar feature)*. When the labels do not fit, the cell shows the first ones and "+N", and a hover lists all of them. The checked-out branch comes first and is marked.

The graph column is as wide as the widest row on screen needs, up to 40 percent of the main view. Wider graphs are clipped there with a fade, because histories that wide are rare among the user's repositories.

The CDK is Angular's own package, released together with Angular, and it already solves scroll position, size changes and keyboard scrolling. A hand-written list would repeat that work.

*Alternative:* one canvas for the whole visible area. It is faster to draw but needs its own hit testing, focus and text. The SVG rows are simpler and fast enough for about 40 rows on screen.

### 6. Watching for changes

Each open tab watches its working tree and its git folder with `FileSystemWatcher`, and the shared common folder when it is a linked worktree. Each tab has its own watchers, so a commit in one worktree notifies every open tab of that repository *(simplified during task 2.4 on 2026-12-09: sharing the common folder's watcher would only save watcher handles)*. A tab reads its first snapshot when the interface first asks for its graph, references or search, not when it opens, so restoring many remembered tabs stays cheap. Events are collected until nothing has changed for 300 ms, or at most 2 s after the first event. Then the backend runs cheap checks and compares them with the last ones:

| Check | Command | When it differs |
|---|---|---|
| References and `HEAD` | `git for-each-ref` (heads, remotes, tags) and `git rev-parse HEAD` / `git symbolic-ref -q HEAD` | read the history and the sidebar again |
| Stashes | `git stash list` | read the history and the sidebar again |
| Worktrees | `git worktree list --porcelain -z` | read the sidebar again |
| Working tree | `git status --porcelain=v2 -z` | update the uncommitted changes row |

All reads run with `GIT_OPTIONAL_LOCKS=0`, so `git status` does not rewrite the index. That is also why the app's own reads do not trigger the watcher. Events under `.git/objects` and for `*.lock` files are ignored, because they always come with a reference or index change that is seen anyway. Changes to ignored files may still wake the watcher. The status check then finds no difference, so nothing reloads. A watcher error or buffer overflow, as well as the window coming back to the foreground, runs all checks.

When something differs, the backend reads again and pushes `RepositoryChanged(id, version, parts)` over the live connection. The interface reloads only the affected parts of that tab, and for an inactive tab only when it becomes active.

*Alternative:* polling every few seconds. Rejected as the main mechanism because it costs git processes while idle and is slower to notice. The foreground check covers what the watcher misses.

### 7. Keeping the place on refresh

The interface remembers the selected hash and the hash of the top visible row. After a new snapshot arrives it finds both by hash. A lookup endpoint returns the row index of a hash. It scrolls so that the same commit stays at the top, and clears the selection if the hash is gone. The search is run again against the new snapshot.

### 8. Search

Search runs in the backend against the current snapshot:

- The author name, email and hash prefix are matched in memory.
- The full message is matched with `git log --branches --remotes --tags HEAD -i -F --grep=<text> --format=%H`.

The two result sets are merged and returned as sorted row indices with a count. Each request carries a cancellation token, and the interface waits 250 ms after the last key press before it sends one, so typing cancels the git process of the previous request.

### 9. Sidebar data

One `git for-each-ref` call with `%(refname)`, `%(objectname)`, `%(*objectname)` (the commit of an annotated tag), `%(HEAD)`, `%(upstream)` and `%(upstream:track,nobracket)` gives the local branches, remotes, tags and ahead and behind counts. `[gone]` marks a lost upstream. The same result supplies the graph's labels.

Stashes come from `git stash list -z --format=%H%x1f%P%x1f%gd%x1f%ct%x1f%s`. The same result feeds the graph (decision 3a) and the sidebar. Worktrees come from `git worktree list --porcelain -z`.

Remote groups come from `git remote`. Branch folders are built in the interface from the names. Collapsed sections and folders are kept in preferences under each repository's path.

### 10. One copy per user and data folder

At start, Desktop tries to become the owner of a named pipe. Its name is derived from a hash of the resolved data folder, so a test with its own `--data-dir` never reaches the user's app. The pipe is created with `PipeOptions.CurrentUserOnly`. On macOS .NET implements it as a Unix socket in the user's temporary folder.

When the pipe already has an owner, the new process sends one message with the absolute path of the command-line folder, if any, and exits with 0. The running app then:

- restores and fronts its window through a new `IWindowHost.BringToFront`, called directly by Desktop;
- opens the folder through the same code as the folder dialog;
- pushes the new tab list to the interface. The tab list is also sent to every new connection, so a folder that arrives before the interface has connected needs no waiting code.

A folder from the command line or a second launch that cannot be opened is reported in the window, the same way as a refusal from the folder dialog. The server keeps the latest such refusal (folder and message) and pushes it as a `RepositoryOpenFailed` live message. It sends it again to each new connection until the interface confirms that it has shown it *(decided 2026-12-09 after ANALYSIS-030)*.

Bringing a window to the front from another process is restricted by both systems:

- **Windows:** the second process is the foreground one, so it calls `AllowSetForegroundWindow` with the first process's ID, which it reads from the pipe, before it sends the message. The first process then calls `SetForegroundWindow` on its window handle. These are P/Invoke calls in a Windows adapter in Desktop.
- **macOS:** the first process activates itself through the Objective-C runtime (`NSApplication activateIgnoringOtherApps:`) in a macOS adapter in Desktop. CI checks that the second launch exits with 0 and that the tab opens. Whether the window comes to the front stays unverified until the real Mac trial at milestone C.

`--no-window` and `--smoke-test` take part in the same rule. Tests always pass their own `--data-dir`, so they never collide with the user's app.

*Alternative:* the local server as the channel. Rejected, because the second process would need the run's secret, and the secret must not be written anywhere.

### 11. The folder dialog reaches the server through a callback

`LocalServerOptions` gains an optional `PickFolder` callback that Desktop fills with `IWindowHost.PickFolderAsync`. Bringing the window to the front needs no callback, because the single-instance code and the window host both live in Desktop *(simplified 2026-12-09 after ANALYSIS-036; group 3 removes the unused callback)*. With `--no-window` there is no callback, and the endpoint answers that the dialog is not available. Browser tests open repositories by path instead (decision 1).

### 12. Interface state

The store gains these features, one per concern, following decision 12 of the roadmap:

| Feature | Holds |
|---|---|
| `withRepositories` | tabs, active tab, open and close, per-tab status (loading, ready, missing, error with git's message) |
| `withReferences` | sidebar data for each tab, filter text, collapsed sections and folders |
| `withGraph` | snapshot version, row count, cached pages, selection, top visible hash, commit summary |
| `withSearch` | search text, matches, current match |

Per-tab data is keyed by repository ID, so switching tabs shows cached data at once. An HTTP `RepositoryService` and new handlers on `LiveConnection` are the only code that talks to the backend.

### 13. Speed target

The target, for a release build on the user's Windows machine with a clone of `github.com/git/git`, about 80,000 commits:

- **First rows:** within 2 seconds of choosing the folder.
- **Scrolling:** a scroll from top to bottom with the scroll bar and back shows no row without content once scrolling stops.
- **Search:** a message search returns within 2 seconds.
- **Refresh:** an outside commit is shown within 3 seconds.

A script in `scripts/` opens a repository through the server, without a window, and reports the time to the first page and the time and memory of the history read. The developer runs it on that clone and the PM records the result. No automated test has a time limit (project facts, Tests). The clone lives in a disposable folder outside this repository, as approved by the user.

*Added 2026-12-10 after task 5.1:* on git/git (about 86,600 commits) the first rows took 1.99 s, with no headroom, and the backend snapshot took about 520 MB (about 1 GB during a refresh), far above the estimate of tens of megabytes. The user asked for a speed and memory round before the trial (task 5.6). The memory budget is set from the analyzer's investigation and recorded here before the developer starts. Sharing one snapshot between the worktree tabs of one repository is left to roadmap step 9 (worktrees; step 8 before the look-and-feel step was inserted on 2026-12-10).

*Memory budget, set 2026-12-10 from analysis-011:* on git/git, Windows, release build, the backend's peak working set is at most 300 MB after the first read and at most 500 MB during and after a refresh, measured with `scripts/measure-graph.ps1`; the interface's JS heap after reading every page is at most 100 MB. The interface times are measured from sending the open request to the first row with a subject, and from the outside commit to the new row shown, by a measuring script in the repository that reports numbers and asserts no time. The old snapshot keeps serving pages until the new one replaces it, and a failed refresh keeps it (decisions 7 and 12 unchanged). The body preview stays at 200 characters.

## Risks / Trade-offs

- [Re-reading the whole history after each change is slow on very large repositories] → Measured on the target repository. If it misses the refresh target, the fallback is to re-read only when references changed and to keep the previous snapshot visible meanwhile, which is already the design.
- [`FileSystemWatcher` misses events on network drives, or overflows on huge working trees] → An overflow runs all checks, and returning to the foreground checks again.
- [A build that rewrites many tracked files makes `git status` run repeatedly] → The 300 ms quiet period and 2 s maximum delay bound it to one status every 2 seconds at most.
- [Focusing the window on macOS cannot be tested without a Mac] → An adapter isolated in Desktop, and the milestone C trial. Windows is tried by hand in this change.
- [Wide graphs are clipped at 40 percent] → Acceptable for the user's repositories. Revisit if a real repository needs it.
- [`@angular/cdk` is a new dependency] → It is Angular's own package, pinned to the same 21.x line.
- [The single-instance pipe name depends on the data folder path] → Two spellings of the same folder could start two copies. The path is resolved to its full form before hashing; other spellings are a known limitation.
