# Architecture

Switchyard is a desktop window around an Angular interface that talks to a C# backend on the same machine. The shared decisions are in the [version 1 roadmap](roadmaps/v1.md); how to build and test is in [development.md](development.md).

```
window (WebView2 on Windows, WKWebView on macOS)
  Angular interface
      |  HTTP and SignalR on 127.0.0.1, secret per launch
      v
  local server (ASP.NET Core)  ->  Core: git runner, repository reading, graph layout, preferences
```

## Projects

| Project | Holds | May depend on |
|---|---|---|
| `src/ZeusApps.Git.Core` | process runner, git version check, repository reading (`Repositories/`: identity, history, references, stashes, worktrees, status, search, `GraphLayout`), preferences, app name and version, the installed layout (`Distribution/`: release description, selection, launcher logic) | nothing but .NET |
| `src/ZeusApps.Git.Server` | local server, access rules, live hub, the open repositories (`Repositories/`: `RepositoryManager`, `RepositoryTab`, endpoints, change watching), the update check and install (`Updates/`), the embedded interface | Core, ASP.NET Core |
| `src/ZeusApps.Git.Desktop` | the `switchyard` executable of a version: startup, shutdown, single instance, window host, Start menu shortcut | Server, the window library |
| `src/ZeusApps.Git.Launcher` | the `switchyard.exe` at the top of an installation: starts the selected version. No window library, no server | Core |
| `ui/` | Angular interface and its browser tests (`ui/e2e`) | |
| `tests/` | xUnit tests | |

All projects target `net10.0`, so that Windows-only calls cannot slip in. Only Desktop references the window library, behind `IWindowHost`. The window host is replaceable: it opens a window, shows native dialogs and loads an address, and holds no product logic. The library is Photino, pinned to an exact version (`Photino.NET` 4.0.16). The trial below was made with InfiniFrame, which Photino replaces because InfiniFrame never starts the macOS event loop. The library's own log is switched off, because it prints the connect address, and its defaults for certificate errors and browser permissions are switched off too.

The display name, Switchyard, is defined once in `AppInfo` and sent to the interface. The executable is `switchyard`; namespaces and the release's data folder stay `ZeusApps.Git`.

## Connecting the window

1. The server listens on `127.0.0.1` with a free port.
2. The host opens `/connect?token=...`. The token works once and expires after 60 seconds.
3. The server answers with an HTTP-only, `SameSite=Strict` cookie whose name contains a random ID of the run (cookies are shared between ports of one address), and redirects to `/`.

Every endpoint needs that cookie unless it is marked `PublicEndpoint`. Only the connect exchange and the embedded interface files are marked public; a request that matches no endpoint needs the cookie too. The server also checks `Host`, `Origin` and fetch metadata, and sets a content security policy that allows only the app itself. Secrets live in memory and never in logs or process arguments. The live connection accepts only WebSockets without negotiation.

## Data

Preferences are one JSON file in the data folder (under local application data, `ZeusApps.Git` for a release and `ZeusApps.Git.Development` for a development build, or `--data-dir`), with the logs and the webview's files. The interface saves them through the server, because the port, and so the browser's own storage, changes at every start. Unknown fields written by a newer build are kept. Known limitation: on macOS the webview keeps its own data (cookies, cache, local storage) in the user's Library folder, not in the data folder, so deleting the data folder does not clear it.

## Repositories

The backend owns the open repositories; the interface mirrors them (decision 1 of the change that built this, `browse-repository-graph`).

- **Repository model.** `RepositoryManager` (Server) keeps the list of open tabs, their order and the active one, saves them in preferences (`openRepositories`, `activeRepository`, `tabRepositories`) and pushes the list over the live connection after every change and to every new connection. Each tab is a `RepositoryTab` with an ID that lives until the app ends, a state (`Ready`, `Missing`, `Error` with git's own message, `Removed`) and, when ready, an `OpenRepository` (Core). Opening runs `git rev-parse` once to find the top folder, the git folder and the common folder; a bare repository, a git folder, a missing folder and a folder outside a working tree are refused. Two paths are the same tab when they are equal ignoring case. Folders arrive from the folder dialog (through a callback that Desktop fills; absent with `--no-window`), from the command line and a second launch, and by path from tests.
- **Worktree groups.** The tabs of one repository (one git common folder) form a group. `TabGroups` (Server, pure functions) gives each tab its group key, project name, short name and whether it is the main worktree, and it gives the order: a group stands where its first tab stood, Main first, the others in their order. The manager applies the order after every restore, open, close and reorder, so no caller can break a group. The main worktree is the first that `git worktree list` names; a main worktree's own tab needs no git call. A bare repository has no Main tab, and its name loses a `.git` ending. A repository whose only tab is its main worktree has a plain tab. `tabRepositories` remembers the common folder and main worktree of each open tab, so a tab that cannot be read at start keeps its group; an older build keeps the entry and ignores it. Known limitation: a linked worktree of a submodule or of a repository with `--separate-git-dir` cannot be offered its main worktree.
- **Removed worktrees.** A linked worktree counts as removed when its `.git` file is gone (with or without the folder) or names a git folder that does not exist. Git must not run in such a folder, because without the file it would use a repository above it. So the tab looks before every check, after the check's reads, before every endpoint that uses its repository, and at start. A removed tab is not watched; the check on return to the foreground looks again and opens it when the `.git` file is back. The tab list says whether files are left in the folder and whether the main worktree has a `.git` to be opened. `POST /api/repositories/{id}/open-main` opens the main worktree and closes the removed tab.
- **Marks for uncommitted changes.** Every check stores the number of changed files on its tab, the first one too, and the tab list is pushed when a number changes. After the start and after an open, one worker gives each ready tab without a number one check, one tab at a time. Before each one it reads the history of the active tab if that has not been read; a request for that history shares the read, a failed read is not tried again by the worker, and closing the tab ends it. `GET /api/repositories/{id}/worktrees/changes` gives the number for each worktree of the repository: for a worktree with a tab the tab's number, also while that is unknown; else a `status` read without optional locks, at most four at a time. A folder without a `.git` of its own is skipped. No watcher is added for a worktree without a tab. In the interface the sidebar marks each worktree: one with a tab follows the tab's number, the others show the last read (`worktreeChanges` in `withReferences`). That read follows each read of the sidebar data when the repository has more than one worktree, and the window returning to the foreground; a late answer is dropped, a failed one leaves no mark, and the number of a tab that closes stays with its worktree. The tab and the sidebar draw the same `shared/changes-mark`.
- **Snapshot.** A tab reads its history when the interface first asks for the graph, references or search, not when it opens. The active tab's history is also read by the worker for the marks (see Marks above), with or without an interface. One `git log` over the refs that `for-each-ref` listed and `HEAD` (with the stashes merged in by time) gives the rows. The refs are one list for the sidebar and the log: the log takes the tips' object names on standard input (`--stdin`, so that thousands of refs fit and a Windows command line is no limit), not `--branches --remotes --tags`, which fail as a whole on one ref that git cannot read (see Broken refs below). The log is parsed as it arrives from git, decoded from UTF-8 in whatever pieces the pipe delivers (`CommitStreamParser`), so the whole output is never held; a hash, an author name and an email are one string each for the whole read, shared by the rows and by the rows that name them as parents. Before the log starts, `for-each-ref`, `HEAD`, `stash list` and `worktree list` run side by side and must all finish; `git remote` and `git status` run beside the log, and a failing command fails the read with git's message and ends the others. `GraphLayout` (Core, a pure function with its own unit tests) assigns each row a column, a colour and the lines to the next row; a line is one packed int (from column 13 bits, to column 13 bits, colour 3 bits, dashed 1 bit), also on the wire and in the interface. A column beyond 8,191 is drawn at 8,191 (known limitation, not a case that occurs). A row sends only what the graph shows: hash, author name and time, subject, body preview (200 characters), labels and its lines; parents and the committer time stay in the snapshot, and the details panel reads the commit summary. The result is one immutable snapshot with a version number. The interface asks for pages of 200 rows and quotes the version; a page for an older version answers 409 `staleSnapshot`. Snapshot reads use `GIT_OPTIONAL_LOCKS=0`, so they do not rewrite the index or trigger the watcher. The full message of a commit is read on demand for the details panel.
- **Search.** Author name, email and a hash prefix are matched in the snapshot; the message is matched with `git log -i -F --grep`. Each request is cancelled when the next key press arrives, which ends its git process.
- **Change watching.** Each ready tab has its own `FileSystemWatcher`s on its working tree, git folder and common folder (so a commit in one worktree notifies every open tab of that repository). Events under `objects` and `*.lock` files are dropped; the rest is collected until 300 ms of quiet, or at most 2 s after the first. Then cheap checks (`for-each-ref` and `HEAD`, `stash list`, `worktree list`, `status`, run at once) are compared with the last ones. A difference reads the snapshot again, reusing the check's references, `HEAD` and stashes instead of running them again (only if one was read) and sends `RepositoryChanged(id, version, parts)` with the parts `graph`, `sidebar` and `status`. The tab keeps the number of changed files of each check (see Marks above). A watcher error or overflow runs all checks, and so does the window coming back to the foreground (`POST /api/repositories/{id}/check`). A failed refresh keeps the last good snapshot and shows git's message on the tab.
- **Changed files and diffs.** A target is a commit, stash, staged or unstaged working tree, or a comparison of two commits. Git produces the file list and each file's whole-context patch; the backend parses raw status, counts, paths, line kinds and special kinds such as binary, mode-only and symbolic-link changes. A working-tree diff points `GIT_INDEX_FILE` at a temporary copy of the real index, because `git diff` may refresh index stat data even when `GIT_OPTIONAL_LOCKS=0`. Git can refresh this disposable copy without writing the user's index. A text diff larger than 5 MB is not read until the user asks to show it. Files larger than 1 MB or with lines over 5,000 characters are shown without syntax highlighting.
- **Raster image previews.** When a file diff is opened, the same authenticated response may include the old and new sides as base64 data with a media type verified from PNG, JPEG, GIF or WebP signatures. Each side is read independently and capped at 5 MiB; oversized, missing, unreadable or unsupported sides keep their size summary and have no preview. Blob sides are read by object ID and only for regular file modes. Working-tree sides are opened only after rejecting symlinks in every path component. The interface renders local `data:` image URLs in a checkerboard viewer, labels each side and size, and replaces a failed image decode with a per-side unavailable message. It does not interpret repository markup or request remote image content.
- **Highlighting and diff view.** Shiki runs in a web worker through its core and JavaScript regular-expression engine, without WebAssembly. File grammars load on first use; light and dark themes return both colors in one tokenization of the whole file. Tokens are rendered as text bindings, never inserted as HTML. The diff view is a fixed-row-height virtual list with unified and side-by-side layouts, line numbers, change markers, three context lines and folds for the remaining unchanged runs. A fold is one 20 px row with the count of hidden lines and its buttons in the small-button style of the hunk row: Show more above and Show more below each open 20 lines next to the change on that side, Show all opens the run. The run before the first change offers only Show more above and the run after the last change only Show more below (`canAbove` and `canBelow` of the fold row). A strip beside the vertical scrollbar marks additions, removals and replacements at their positions among the rows shown, in every mode (context, more context, whole file); it is computed from the rows, so it follows every Show more and Show all, and it is left out in every mode while the rows fit the viewport. After Show all, or a Show more that empties the run, a focused button hands the focus to the first drawn button after the run, or, when no later button is drawn (the last run of a file, or the next button is below the rows drawn), to a row at the run's place (the row that now shows its first opened line, else the last drawn row), and to the diff body only when no row is drawn, so Tab goes on forward from there without moving the view. A row that holds the focus lets go of it on the first scroll and the diff body takes it, so the arrow and page keys keep scrolling. Changed words are marked within replaced lines. The theme contrast test checks ordinary, added, removed and word-mark backgrounds.
- **Rendered Markdown diff.** Eligible Markdown text diffs offer Rendered and Source; the rendered preference is separate from the remembered source layout and whitespace filter. `markdown-it` parses both full sides in a lazily created module worker. The worker produces a bounded plain document model, which standalone components render with text bindings; repository HTML is disabled, links and images are inert, and no document URL or raw markup enters the DOM. A block ends at its last non-blank source line, so a blank separator that changes with a neighbor never marks an untouched item, and in a quoted numbered list a `>` separator added or removed between items stays unmarked in the same way while the list has another change. Passage pairing follows source context and order: blocks that contain the same surviving non-blank context line pair first, changed or not (when each side has a unique owner of it), then the remaining changed blocks inside each diff gap; a lone rewritten paragraph, heading, cell or row in a gap pairs however little text it keeps, blocks are scored by shared words both with and without their nested lists, so an item edited while it gains or loses nested items stays one item, and corresponding list items or rows pair in order next to unrelated additions, retaining removed structures, which stay between their paired siblings and surviving context lines (directly after a merged block they cannot sit inside), and ambiguous old/new groups. A list number is not a source difference: blocks are compared with their ordered-list numbers, the indentation that moves with the item's text column (never a tab or non-breaking space, never a space the number does not explain; a line with only spaces keeps them) and the box of a task that shows a task state set aside, so an item that only takes another number stays unmarked, and a list whose numbers are the only difference is one change with a note (a changed delimiter or marker style, a moved tab, a lazy continuation, a ticked box with no text is still a change), and the numbers shown are the new list's. Inside two numbered lists, and inside two paired numbered items, blocks are paired in this order: by surviving context lines (a separator of only `>` and spaces, and a line that only opens or closes a code fence, pair nothing there; separators after an item do not count when items are compared), then blocks that read the same, in order and as many as possible, matched from both ends first and never across another pair, then the blocks left between two pairs by shared words, whichever Git gap they are in, and, for the parts of an item only, as many old as new parts left between two pairs, in order; a list in which no item reads the same keeps the pairing by Git's gaps, and blocks that read the same pair their parts one to one. So an item inserted, removed or edited in a list with blank lines between its items is usually one change, its renumbered neighbors stay unmarked, and an item that gains, loses or shifts a paragraph shows only that paragraph. A block that Git did not flag, whose lines went to a block paired with an equal one, is shown as removed or added; one whose text is drawn elsewhere is not. Two items that swap across an unchanged item count as two moves. Identical lines that Git flags are a change only where the final newline differs. A passage marked Changed with nothing marked inside it (a re-aligned table, a blank line in a quote, a loose list made tight, a fence language, a table alignment, a code block whose versions differ only in whitespace they both show alike) carries a note under it that shows the old and new source as two labeled parts of real lines, centered on the first line that differs (blank lines and whitespace-only lines spelled out, a trailing space shown as a dot and a trailing tab as an arrow, spacing kept, a long line cut around its difference, omitted lines counted); inline excerpts and notes quote the file, never the form used for comparison. A table sets aside only a row that differs in its cell padding: a row whose formatting, image or text changed stays its own stop and the table's note, shared by its re-aligned rows, starts at it. A note is never a stop, is not copied, scrolls inside itself instead of wrapping, and for a list sits inside a frame that carries the change's outline and position; a task's first paragraph draws its own note. A final-newline difference is attached only to a passage that draws its own text, and to an earlier passage only when that passage ends the old or the new file, and otherwise, a code block included, becomes its own passage. Three differences are not marked and are accepted: a task box inside code that starts on the first line of a list item, `[x]` against `[X]`, and a space that moves from one side of a `>` to the other, in code and in quotes, only while both sides keep a space. Numbered lists count from the first number of their source on each side: the model gives every item its number (an item removed from the new version keeps its old number), as a validated integer. Matched paragraphs are compared word by word with the same tokenizer as the source view, then regrouped for reading: edits separated by at most two unchanged words of at most four characters merge into one removed run followed by one added run, and a paragraph of at least eight words that keeps less than 40% of its longer side's non-space characters and less than 65% of its shorter side's (so one that only gains or only loses text keeps its inline edits; 65% sits above the most a random unrelated pair kept, 58% in 2,000 generated pairs, and below the least a gain-only pair kept, 67% in 1,438) is shown as the whole old paragraph removed followed by the whole new paragraph added (constants in `markdown-preview.ts`, tests in `markdown-preview.spec.ts`; the thresholds were tuned against synthetic fixtures, not measured on real documents). Rendered shows a whole added or removed passage with the code view's single fill colour and a compact sign; words are marked only inside an edited paragraph. Each sign is centered on the passage's first text line, placed by two lengths that the passage kind sets (where that line starts and how tall it is), so it follows the text whatever the font size or margins; list items reserve one sign slot per level, so list markers stay in one column. The current change stays current while any part of it is in the document's visible area, so the scroll that Next, Previous, opening a file, Source or a refresh causes never changes it; once it has left the view, the first change in view (after it left above) or the last one (after it left below) becomes current, and with none in view it stays. An overview strip beside the scrollbar marks each stop, measured from the rendered element positions after every resize or content change. One passage is one navigation stop, and source navigation uses its line range, expanding folds or choosing the nearest visible line when filtering hides it. Preview input is capped at 1 MiB and 10,000 lines per side; output is capped at 10,000 nodes, alignment at one million cells per pair, and worker processing at five seconds. Exceeding a limit or a worker error leaves the diff in Source with a reason; the existing 5 MB diff confirmation still applies first.
- **Refreshing working-tree changes.** Each status refresh fingerprints Git's `--porcelain=v2` records together with the size and modification time of every changed or untracked file. The porcelain records catch index-only transitions such as staging an already modified file; file attributes catch content edits that leave the status record unchanged. No file contents are read for this check. When the fingerprint changes, the file list and open working-tree diff are reread, and the diff restores the top visible new-side line. If a staged or unstaged file is no longer changed, the open diff remains and says that there are no changes any more. Immutable commit, stash and comparison diffs are not reread; they close only when a selected hash disappears.
- **Single instance.** Desktop owns a named pipe whose name is a hash of the resolved data folder (`CurrentUserOnly`). A second launch connects, receives the owner's process ID (on Windows it calls `AllowSetForegroundWindow` with it), sends its folder, and exits with 0. The owner brings its window to the front (`SetForegroundWindow` on Windows, `activateIgnoringOtherApps:` through the Objective-C runtime on macOS, which the owner's first run on a real Mac reported working) and opens the folder through the code the folder dialog uses. A folder that cannot be opened is kept as `RepositoryOpenFailed` and sent to each new connection until the interface confirms it.
- **Startup order.** Desktop first tries to own the pipe, before the log is opened, so a second copy leaves no trace in the first copy's files. Then come the log, preferences, the window host object (before the server, so the server's folder dialog callback can reach it), the server (which restores the remembered tabs), the folder from the command line (added after the remembered tabs, so it becomes the active one), the pipe listener, and last the window or, with `--no-window`, the wait for standard input to close.
- **Photino's window lifetime.** The native window exists only between the start of `WaitForClose` and its return. The host keeps the window in a field that is set in the window-created handler and cleared when the message loop ends; `Close`, `BringToFront` and the folder dialog use it and do nothing (or refuse) while it is null, and native calls run on the window's thread through `Invoke`. Placement, screens and the saved bounds are touched only after creation and before closing. The closing handler saves the placement and never cancels the close.

### Broken refs and read failures (step 8a1)

A ref whose file is empty or NUL bytes, holds text that is not a ref, or names an object that is missing (loose or packed) makes `git log --branches --remotes --tags` exit 128 (`fatal: bad object origin/HEAD`), while `for-each-ref` only warns and leaves the ref out. A cut-short write during a fetch leaves `refs/remotes/origin/HEAD` as NUL bytes. `ReferenceStore.ReadAsync` (Core) reads the refs for the sidebar and the log in one place:

- **Normal read.** One `for-each-ref`; exit 0 with nothing on standard error means no broken refs, at no extra cost.
- **Damaged read.** When git warned or failed, two things are looked at, and no wording of git's messages is parsed. A loose ref file under `refs/heads`, `refs/remotes` or `refs/tags` is broken when its content is neither a `ref: ` line nor a full object name; this is judged from the file alone (read-only, skipping lock files and dot-leading names), so a ref that another program writes during the read is never named broken. A ref whose object is missing stops the full listing (exit 128): the refs are then listed without opening objects (`%(refname)` and `%(objectname)`), `cat-file --batch-check` says which objects are missing, and the full listing is repeated for exactly the usable names, in chunks of about 20,000 characters for the Windows command line. This is the one place where the app reads the ref store itself. A damaged `packed-refs` file fails as a whole with git's message.
- **Result.** The snapshot's `ReferenceSet` has `BrokenReferences` (full name, kind, remote, `CanRepair`). They are part of the change check's key, so the notice appears and goes when a ref file changes. The sidebar endpoint sends them as `brokenReferences`.

**Repair** is `POST /api/repositories/{id}/references/repair` with `{ name }`, under the repository's write queue (`ReferenceRepair`). The reference read must report the ref as broken with `CanRepair` (a `refs/remotes/<remote>/HEAD` of a configured remote); anything else, and a missing body or name, is a JSON 400 and changes nothing. It never runs on its own and uses no network. Before any write it answers 409 when `<ref>.lock` exists, or when the ref file or a folder between it and the git directory is a link or junction. Then: `update-ref -d --no-deref`; only when git failed, the loose file is deleted (git does not touch a ref file that it cannot read) and `update-ref -d --no-deref` runs again, which removes a packed entry that the file hid; then `symbolic-ref` to `<remote>/main`, else `<remote>/master`, else nothing, so the ref is gone. A failure restores the loose file, answers 409 with git's message and leaves the notice. The interface sends Repair through the shared ref-write helper (`repair` key, so the button is busy and a second click sends nothing) and reads the lists from the backend's notice of the write.

**Errors are logged in one place.** `GitException` carries the git subcommand (never its arguments, which can hold paths), set at every throw site (`GitClient.RunCheckedAsync` and `RunWriteCheckedAsync` take it from the arguments). `GitFailureLog` (Server) writes the warnings: the tab's id, the subcommand and the exit code. A failed read (`WithTab`, and the refresh of a tab) also logs git's message, cut at 500 characters; a failed write (`WriteEndpoints.Guarded`) does not, because a hook can print file contents, and the user still sees the message in the interface. A failure to start git or reach its files is logged by kind only. The repository's path is never logged. `LocalServer` has a first middleware that logs an unexpected exception as an error (type, route pattern without the query, stack) and answers `{ error }` with 500. `http.ts` has the one reader of an error answer (`errorBody`, `errorMessage`), which every service uses with its own fallback text; the history pane and the sidebar show a "could not be read" state with Try again (`retryRead`) when a read fails, and the broken-refs notice shows Repair only where `canRepair` is true, with git's message when Repair fails.

## Interface

```
ui/src/app/
  app/          arranges the areas
  core/         ApiClient, RepositoryService, SyncService and DraftService (HTTP) and LiveConnection (SignalR): the only code that talks to the backend;
                themes/ holds the color themes (mapping, color math, contrast pairs, the style sheet and `ThemeService`; the list itself comes from `shiki/themes`) and has no dependency on the store
  state/        AppStore, made of with-app-info, with-git-status, with-preferences, with-color-themes, with-file-icons,
                with-connection, with-repositories, with-references, with-sync, with-ref-writes, with-graph, with-changes, with-writes,
                with-drafts, with-diff, with-search, with-overlay and with-mascot. signalStore takes at most 15 features, so four are
                composites in `app.store.ts`: search and overlay; changes, writes and drafts; references, sync and ref writes (see
                "Sync and branches (step 8)"); color themes and file icons
  layout/       tab-bar, workspace, sidebar, main-view, details-panel, graph, file-list, diff-view,
                git-missing, status-bar, command-panel, overlays and mascot
  shared/       resize-handle, theme-picker and mascot (MascotArt, the drawing): inputs and outputs only;
                menu-target, the directive that marks a menu item, and platform helpers
```

- **Tab bar (`layout/tab-bar`).** The bar is a list of places: a group of worktrees or a plain tab (`state/tab-order.ts`, pure functions). A group holds its own drop list, and its project name is the handle that moves it; the name is not a tab, and the group has it as its accessible name. Main cannot be dragged and nothing sorts before it, and the lists are not connected, so no tab leaves or enters a group. The same functions answer the keyboard: the active tab moves inside its group, and at the edge, as for Main always, the whole group moves. Every reorder sends the IDs of all tabs with those of a group next to each other. `TabItem` shows one tab (inputs and outputs only); a tab with changes has a dot (`ChangesMark`), placed in the tab's padding so that it moves nothing. Tabs keep their width: the bar scrolls sideways (the wheel too) without a scrollbar, and brings the active tab into view when the active tab, the order or a name changes and when the bar is resized. A change of a mark alone does not scroll. Questions and command panel entries name a tab of a group with its project (`core/tab-name.ts`). A removed worktree's tab offers Open main worktree (`POST .../open-main`, also in the command panel) and Close tab.
- **Overlay.** `withOverlay` holds one value, `overlay`, which is nothing or exactly one of a question (`askConfirmation`, for every confirmation: discarding files or lines, amending a pushed commit, closing a tab), the command panel (`showCommands`, opened on the list of actions or on a light or dark theme page) or a context menu (`showMenu`, with its target and position). A new overlay is ignored while one is open, and `dismissOverlay` clears it. `layout/overlays` shows it: the question and the command panel are in one native `<dialog>` opened with `showModal`, so the rest of the page is inert; a menu is a CDK context menu opened at a point. Tab is kept inside the dialog by hand, because a native modal can still tab into the browser's own controls, and a menu keeps focus until the user chooses or dismisses it. Closing returns focus to what had it before, and an overlay whose subject disappears (a tab that was removed) closes itself. The close question names the tab and its folder and says that the repository itself will not change; Escape, Cancel and a click outside dismiss every question, and focus on opening is on the confirm button for closing a tab and on Cancel for a discard. While an overlay is open the tab bar's shortcuts (open, close tab, find, next tab) are blocked and only the shortcut of the panel itself toggles it. The shortcut listener sits in the tab bar's constructor, in the capture phase on the document, so a key pressed before the interface has started is not seen; the browser tests wait for the tab bar's `Commands` button, which is created after the listener.
- **Command panel.** `layout/command-panel` has one filter field (an ARIA combobox) over a list of actions, or on its theme page over the themes of one mode (Switchyard's own first, then those of `shiki/themes` of that kind). Filtering matches every word against title and group; titles that start with the text come first, then titles with a word that does, then the rest. At most 50 entries are drawn, and the footer counts the others. When a repository is searchable, the last entry always searches the commits for the text. The first entry stays marked until the user moves the mark (arrow keys, or a hover after the pointer moved); a new query or page clears that, so entries that arrive later, such as the branches of a repository still loading, are ranked in under the mark. A repository change that inserts or removes entries keeps a mark the user moved where it was, by ID. On a theme page, the marked theme is previewed at once on either page: a theme of the other mode shows the window as if that mode were in use (the preview sets `data-theme` to its kind). Escape drops the preview and with it the mode. Enter or a click keeps the theme, saves it, and, when it belongs to the other mode than the one in use (for the system mode: the other kind than the system's), also saves the mode as light or dark (`chooseColorTheme`).
- **Actions.** `Actions` (`layout/overlays/actions.ts`) is the one registry of what the user can do and the only place that builds them: `commands()` is a computed list for the active tab (open, close and switch tabs, system, light and dark mode, the two theme pages, calm mode, find, copy a hash, comparisons, uncommitted changes, file list mode, diff layout and Markdown view, then one entry for each tab, branch, remote branch, tag, stash and other worktree), `themes(kind)` the theme page, and `menu(target)` the entries of a context menu. The panel and the menus run the same `Action` objects, so a command and its menu entry cannot differ. The open diff view registers its own layout and Markdown controls with the registry, because it owns the reading position and its transitions keep the scroll anchor. Copying uses the clipboard and shows "Copied" or the failure as a toast for 3.5 s.
- **Context menus.** The `appContextMenus` directive is one handler for the window (`contextmenu` and the menu key or Shift+F10). A row is a target when it carries the `menuTarget` directive (`shared/menu-target.ts`), a mascot, tab, commit, reference or file; the target is read when the menu opens, because virtual rows are reused. It does nothing in text fields or over selected text. The menu marks its row with `menu-target`, closes itself when the row leaves the view, is recycled for another item, or the tab changes, and on macOS a Control-click is treated as a right click. Menu keys of a list work through its `aria-activedescendant`, after the list has scrolled that row into view.
- Container components inject `AppStore`; presentational components use only `input()` and `output()`. The rules are decision 12 of the roadmap.
- The store's state is protected and derived values are `computed`. Each feature is independent: a failing git check shows its own state and does not stop the live connection, which also tells the backend that the interface is ready.
- The repository features hold per-tab data keyed by the repository ID, so switching tabs shows cached data at once. `withRepositories` mirrors the backend's tab list (a list is applied only when the live connection pushes it) and opens, closes, activates and reorders tabs through requests. `withGraph` holds the snapshot version, the row count, the cached pages, the selection and the top visible row. `withReferences` holds sidebar data and collapsed sections and folders. `withChanges` holds the selected target, file list and tree state; `withDiff` holds the open diff, folds and returned highlight tokens. `withSearch` holds the search box, matches and current result.
- **Keeping the place.** The graph remembers the selected hash and the hash of the top visible row. When a new snapshot arrives, it finds both by hash (`graph/lookup`) and scrolls so that the same commit stays at the top; at the very top it stays there so new commits show. A selection whose commit is gone is cleared, and the search runs again against the new snapshot. A tab in the background drops the part a notice names and reads it when it becomes active.
- **Graph (`layout/graph`).** A virtual list with a fixed row height (`@angular/cdk/scrolling`). Each row draws its own small SVG from the layout of its row; only rows near the visible area exist in the document. Columns: labels, graph, date, message. The uncommitted changes row is drawn above row 0 and connects to the `HEAD` row. The backend joins a local branch with its upstream at the same commit into one label.
- **Sidebar (`layout/sidebar`).** One tree of local branches (folders built from the names), remotes, worktrees, stashes and tags, with ahead and behind counts, a filter, and keyboard navigation. Choosing a branch, tag or stash jumps to its commit; a worktree opens as a tab (`showWorktree` in `withRepositories`, which the command panel, the menus and the checkout question use too). A worktree with uncommitted changes is marked (see Marks above). Collapsed sections and folders are saved per repository in preferences (`sidebar-state`).
- Preferences load before the first paint (an app initializer waits for them). A change applies at once and is saved after 300 ms without further changes, so a drag makes one request. A failed save shows "Settings not saved" in the status bar and keeps the running value; it is saved again with the next change or when the connection returns.
- Themes are CSS custom properties in `ui/src/styles/_tokens.scss`, adapted from WorkLog. "System" sets no attribute, so the style sheet follows the operating system by itself; light and dark set `data-theme` on the document. `color-scheme` makes native controls and scrollbars match. A unit test keeps text at a contrast of 4.5:1 or more.
- **Color themes.** `shiki/themes` supplies the list of IDs, names, modes and lazy loaders. The backend checks the form of `lightTheme` and `darkTheme` and keeps unknown IDs. For an unknown ID, a theme of the wrong kind or a failed load, the window uses Switchyard's built-in colors for that mode.
- **Startup color.** The interface build runs `mapTheme` for every bundled theme and reads Switchyard's two page colors from `_tokens.scss`. The server embeds this table separately from public assets. Only a signed-in document gets a temporary style for the saved mode, with a media query for system mode. Only colors from the build enter that style. The initializer removes it once the active theme is ready. The other mode loads in the background.
- **Theme mapping.** `mapTheme` blends transparent colors, derives missing colors and adjusts text lightness against the backgrounds in `color-pairs.ts`. Graph lanes reach 3:1 on graph rows and initials use whichever of black and white has higher contrast. `ThemeService` writes the mapped properties for both modes to one style element with the selectors of the built-in sheet. The content security policy already permits inline styles.
- **Syntax colors.** The worker receives each theme file once in a separate message before the first request that names it. Switchyard uses its existing GitHub replacements. For other themes the view corrects the token color on each actual line or word background. Preview changes reach the highlighter after 150 ms of stillness. `recolorDiffs` updates open diffs in place.
- **Shared styles.** Sizes and control styles are in one file, `ui/src/styles/_controls.scss`: custom properties for text (11, 12, 13 and 18 px), control height (24 px), corners (4 and 6 px) and spacing (4, 8, 12, 16 px), and the mixins for a plain button, a quiet button, an icon button, a switch group, a section heading, a checkbox label and a text field. Components include the mixins and keep their own templates; rendered Markdown and code keep their own sizes, and the fixed row heights of the graph (26 px) and the diff (20 px) stay as they are. In the graph, a merge commit is a node of radius 5 without initials (it has more than one line leaving its own column), and a stash is a dashed dull node with a stash icon. In the details panel the summary card gives up height first (its expanded details shrink to a few lines, then the card scrolls) while the files keep a flex basis of half the panel, so the files keep half of it for any height of the summary; `coAuthorsOf` reads the `Co-Authored-By` lines of the message.
- The layout copes with a window smaller than the 800 by 500 that the host asks for: limits shrink in proportion, and the main view keeps room.
- The live connection retries with growing delays (0.5 s doubling up to 15 s) and never gives up. When it returns, the store reads the app info and git status again.

## Mascot and outside changes

`withMascot` derives the pose from the active tab, connection, Git check, history and search, with the priority problem, reaction, napping (no repository open), reading, searching and resting. Long reads and searches get their pose after 400 ms. A completed search with no results can trigger one shrug after 600 ms of quiet typing, and only once for each text and tab. A reaction ends when the window becomes inactive and is dropped during a move.

The place is separate from the pose. The wanted place is derived from two facts. Whether a repository is open gives home (the strip at the bottom of the sidebar) or the empty main view; an open question (any confirmation dialog: discard, amend of a pushed commit, closing a tab) is a third place, the question. After a confirmed question, `closing` holds the place until the tab has left the list, so that closing the last tab goes from the question straight to the main view. He leaves home in steam, arrives in the dialog beside the text, resting and not focusable (so the focus rules of the dialog are unchanged), and arrives in steam at the place that applies when the question closes; the dialog itself never waits for him. The shown place follows it through a small state machine, `idle`, `leaving` (0.55 s) and `arriving` (0.7 s). Nothing waits for it. A new target cancels the timers and arrives at the newest place. The leaving part is skipped when the old place has disappeared (the empty main view), and there is no steam at the first display, in calm mode, with reduced motion or while the window is inactive. `layout/mascot` takes its place as an input and shows the figure and its steam, at home only the lantern while the figure is in the main view or in a question, or nothing, so at most one figure exists. `shared/mascot` (`MascotArt`) is the drawing, which knows only the pose and whether it may move. The steam is a separate drawing of circles in two of the interface's own colors, so it shares no paint with the figure.

The home strip is 130 px at the bottom of the sidebar, outside the scrolling list, and it is a size container: it is left out below 180 px of sidebar width or 270 px of height. The figure is 124 px wide at any sidebar width and 216 px in the main view. The status bar and details panel hold no mascot, and the status bar is 24 px high.

The button keeps pointer focus where it was and also works by keyboard. The drawing is hidden from assistive technology, and every message says in text what the pose shows. A view too small for both the text and the drawing keeps only the text.

The existing debounced repository notice includes whether the history's commits or stashes changed, and the current file count when the working tree changed. First reads and reconnects do not make notices. Inactive tabs still drop stale data, and only the active tab contributes notices. A second burst joins the notice that is shown or waiting, keeping the newest file count; a count of zero is not named when something else changed, and a clean-up alone says that no uncommitted changes are left. The window holds one combined notice while inactive and displays it for ten seconds on return. A new burst can start a fresh ear perk. A problem pose takes precedence.

Motion uses only `transform` and `opacity`. Each pivot is in drawing coordinates, because with `transform-box: view-box` Edge and WebKit measure from the origin of those coordinates. At rest the drawing does nothing but wait for a timer: after a pause of 4.5 s (resting) or 6.5 s (napping) it starts the next gesture (a blink, an ear, the tail or a swing of the lantern, taken in turn; for the nap a breath and the drifting z; the resting drawing does not breathe), each lasting 0.3 to 1.6 s, and the attribute that starts it is cleared again. Reading and searching may animate until the work ends. The timer stops while the window is hidden or inactive and in calm mode or with the system's reduced-motion setting, and the global reduced-motion rule is not enough for an endless animation, so the drawing has its own.

### Mascot startup size

The Windows production interface grew from 683,926 raw bytes at `aacae86` to 716,477 bytes in the current tree (`ng build` "Initial total": main 710,216, styles 5,349 and a small third chunk of 912 bytes; 165.17 kB estimated transfer), an increase of 32,551 bytes (4.8%). The drawing is part of the main bundle: a deferred chunk saved 12.8 kB of startup code at the cost of 8.5 kB overall and an empty button until it arrived, so it was removed. The steam, the lantern and the home strip are templates and styles in the same bundle. Over the whole step the startup bundle grew from 535.37 kB at `e3f8e2a` by phase (raw initial total): 555.30 kB, 574.18 kB, 683.93 kB (the command menus and overlays, +110 kB) and 716.49 kB, which is +181 kB (+33.8%) in all.

### Mascot processor time

Measured on Windows on 2026-12-17 in the real desktop window (the foreground window, WebView2, a Release build), with a disposable Git repository (resting at home, nothing selected) and with an empty data folder (napping, no repository open). The probe summed the processor time of Switchyard and its WebView2 process tree at both ends of each sample, 15 s apart (18.1 to 19.4 s including the process queries), with nobody touching the window. "Moving" is the gestures started by the timer, "still" is calm mode, and "absent" is the mascot removed from the page. Three samples each; each mode was a fresh start. The figures are the median in milliseconds of processor time per sample, with the range.

| Mascot | Moving | Still | Absent |
|---|---:|---:|---:|
| Resting at home (124 px) | 781 ms (609-1375) | 156 ms (47-469) | 141 ms (78-313) |
| Napping in the main view (216 px) | 1,391 ms (1,234-1,438) | 234 ms (0-234) | 203 ms (156-344) |

An endless animation costs far more than the same gesture started by a timer. The first version, with a gesture every 1.7 s, took a median of 3,656 ms resting and 5,563 ms napping; a gesture that is always running costs about 35% of a core in the component alone, and a pause costs nothing. The cost follows the display: each drawn frame takes about 2 ms of processor time over all processes (about 80% of it in the GPU process), so one second of motion costs about 350 to 400 ms on the 180 and 240 Hz displays measured, and a 60 Hz display should need about a third of that (not measured). The gestures are now 0.3 to 1.6 s long with 4.5 s (resting) or 6.5 s (napping) of stillness between them. Longer pauses are the lever if this proves too much: the napping figure at 216 px costs more for each second of motion than the resting one.

### App icon

The raccoon is the program file's icon (`ApplicationIcon`, from `src/ZeusApps.Git.Desktop/Assets/switchyard.ico`, which holds the 16, 24, 32, 48, 64 and 256 pixel images), the window's and the taskbar's, the page's and the one beside the name in the top bar (`ui/src/favicon.svg`, the simplified drawing, hidden from screen readers). The window library takes its icon from a file, so the build copies the `.ico` next to the program, also when publishing, and `PhotinoWindowHost` passes it only on Windows: the library has no window icon on macOS. There the host sets the Dock icon itself from `switchyard.png`, once the window exists, through the Objective-C runtime (`ObjectiveCRuntime`, the shared native calls); a missing file or a failed call leaves the default icon and is logged, and the window is still placed. The local app bundle gets an `.icns` made from the same drawing by `scripts/build-macos-app.sh`; packaging waits for step 13.

A development build has the same drawing with a badge: a violet disc (`#7C3AED`) with a white ring in the bottom right corner, about 42% of the width, with a white "D" from 48 pixels up (`switchyard-dev.ico` with the same six sizes, and `switchyard-dev.png`). `ApplicationIcon` of the app and the launcher is the badged one unless the build has `SwitchyardRelease=true`. Both files ship with every build, and the window host picks the window's and the Dock's by the kind of the running copy. The Mac bundle uses the badged drawing, because it is built from source. The icon inside the page is the same for every kind.

On Windows the window library by default registers the app for toast notifications when it creates the window: the title becomes the process's application user model ID, and a shortcut of that name in the user's Start menu is created or given that ID. The taskbar then takes the button's icon from that shortcut. A development build turns this off (`PhotinoWindowHost.NewWindow`), so it writes nothing there and shows its window's icon; a release keeps it, with the ID "Switchyard".

**macOS menu bar.** Photino builds one menu when it starts, from the process name (so its last item reads "Quit switchyard"), with no About, Hide or Edit menu. Once the window exists, `MacMenu` replaces it through the Objective-C runtime with an app menu (About, Hide, Hide Others, Show All, Quit, all naming Switchyard) and an Edit menu (Undo, Redo, Cut, Copy, Paste, Select All) whose items have no target, so the first responder, the focused text box, handles them. A failure is logged and leaves Photino's menu.


## Speed of the graph

The targets are decision 13 of `browse-repository-graph`: first rows within 2 s of choosing the folder, no empty row once scrolling stops, a message search within 2 s, and an outside commit shown within 3 s. The memory budgets are 300 MB of backend working set after the first read, 500 MB at the end of a refresh, and 100 MB of interface heap after reading every page. They were measured on 2026-12-10 on Windows 11 (a desktop with 24 logical processors) with git 2.51 for Windows, Release builds, and a fresh clone of `github.com/git/git` with about 86,600 commits reachable from its branches and tags (one local branch, 9 remote branches, about 1,020 tags) and a working tree of about 4,900 files. The clone was made once, in a disposable folder, and removed afterwards. Git ran with an empty configuration. macOS was not measured. "Before" is the build in which every refresh read the log into memory and sent every line as an object; "after" is the build with the changes described under "Snapshot" above.

Backend, from `scripts/measure-graph.ps1` (five runs; each starts a new backend, but the operating system's file cache stays warm; the backend was 55 MB at start). Median, with the range in brackets:

| Measurement | Before | After |
|---|---|---|
| Open request | 98 ms (88 to 101) | 109 ms (103 to 119) |
| First page, including the full history read | 1,648 ms (1,627 to 1,660) | 1,402 ms (1,375 to 1,423) |
| Open and first page | 1,749 ms (1,718 to 1,758) | 1,508 ms (1,488 to 1,542) |
| A page from the snapshot | 18 ms (17 to 19) | 6 ms (5 to 7) |
| `git log` of the history on its own (53 MB of output) | 713 ms (695 to 723) | 836 ms (821 to 850) |
| `git for-each-ref` on its own | 42 ms (41 to 45) | 55 ms (48 to 62) |
| Message search "fix" (21,223 matches) | 659 ms (651 to 688) | 777 ms (765 to 947) |
| Message search "rebase" (2,713 matches) | 613 ms (601 to 625) | 702 ms (691 to 711) |
| Outside commit to the change notice | 1,960 ms (1,919 to 2,009) | 1,712 ms (1,699 to 1,738) |
| Outside commit to the refreshed first page | 1,968 ms (1,926 to 2,017) | 1,716 ms (1,703 to 1,742) |
| Backend peak working set after the first read | 522 MB (519 to 524) | 184 MB (180 to 184) |
| Backend private bytes after the first read | 483 MB (479 to 484) | 143 MB (139 to 143) |
| Backend peak working set at the end of the refresh | 957 MB (949 to 962) | 297 MB (296 to 298) |

The machine was slower during the "after" runs: git on its own (the `git log` and `for-each-ref` rows, which the app does not influence) took 15 to 30 percent longer, and so did the message search, which the change does not touch. A control of three runs of the "before" build made right after the "after" runs gave a first page of 2,027 ms, a change notice of 2,324 ms, a search of 771 ms and a working set of 522 MB and 956 MB, so the gains in time are larger than the table shows. The commit time starts when git is launched and includes the commit itself (about 110 to 130 ms) and the 300 ms quiet time of the watcher. The memory is the backend process only; git's own processes are not counted.

What takes the time: the first page needs the history read, which is bound by `git log` itself (0.7 to 0.85 s) and now overlaps with parsing, because the log is parsed while git writes it. The 11 short git processes that used to run one after the other before the log (about 0.5 s) are now five at once (`for-each-ref`, the two that read `HEAD`, `stash list`, `worktree list`) before the log, with `git remote` and `git status` beside it. A refresh runs the six checks at once, then reuses their output and runs only the log and `git remote`. The layout keeps one exactly sized array of ints for each row instead of a growing list of 16-byte structs, which the analysis before this change found to be two thirds of the snapshot (about 168 of 251 MB) and most of the layout time. What is left is mostly git: the log, plus the quiet time and the commit in a refresh. A refresh holds the old and the new snapshot until the old one is collected, which is why the end of a refresh peaks at 297 MB; the log is no longer held as bytes and as a string, which used to add several hundred megabytes of large-object garbage that the process kept.

Interface, with headless Edge on the same backend (`ui/e2e/measure-graph.spec.ts`, three runs, after the live connection was up). Median, with the range in brackets:

| Measurement | Before | After |
|---|---|---|
| First rows shown, from sending the open request to the first row with a subject | 1,676 ms (1,675 to 1,755) | 1,504 ms (1,497 to 1,569) |
| Message search shown, from the text entered (includes the 250 ms wait) | 956 ms (938 to 990) | 1,059 ms (1,052 to 1,060) |
| Outside commit shown in the graph, from launching git | 1,924 ms (1,919 to 1,958) | 1,685 ms (1,646 to 1,801) |
| Rows without content after a scroll step (one step per 120 rows through the whole history) | 0 | 0 |
| Longest wait until the rows in view had content after a step | 46 ms (41 to 51) | 21 ms (20 to 33) |
| JavaScript heap after reading every page (86,600 rows), after a garbage collection | 292 MB (292.3 to 292.4) | 81 MB (80.9 to 81.0) |

The interface keeps about 0.9 KB per cached row instead of 3.4 KB, and nothing is evicted, so a history of a million commits would still need about 0.9 GB in the page; evicting pages is the next step if that matters. Two extra worktree tabs of the same clone each read their own snapshot, so the backend memory grows by one snapshot per tab, and a commit in one worktree refreshes all three tabs. That was measured once before the change (1.4 GB and 2.7 GB, shown after about 3.1 s) and not measured again.

## Markdown preview and startup impact

Measured on Windows with the Release interface and installed Edge, through the browser suite against a real backend and disposable Git repository. The test generated a 60-requirement OpenSpec-style document (4,819 UTF-8 bytes per side) and a single long paragraph near the byte limit (925,035 bytes per side, one changed word). Five runs were made for each fixture. Times are medians, with ranges in brackets. Total ready time starts at the file click and ends when the document is visible; worker round trip starts at `postMessage` and ends when the worker reply reaches the page; DOM-ready time is from that reply to the visible document. The total includes diff loading and UI work and is not the sum of the other two columns.

| Fixture | Total ready | Worker round trip | Worker reply to visible document |
|---|---:|---:|---:|
| Generated OpenSpec-style document | 276.7 ms (269.8 to 508.0) | 1.6 ms (1.4 to 25.1) | 68.4 ms (42.5 to 117.1) |
| Near byte limit | 958.6 ms (923.9 to 965.6) | 313.7 ms (225.6 to 388.8) | 388.8 ms (327.0 to 479.9) |

The spread reflects variable scheduling and rendering time; the browser suite records measurements without asserting wall-clock thresholds. A separate near-limit browser case held the actual worker reply before the UI consumed it, confirmed the processing message remained visible while the theme control responded, and then released the reply. A 100,000-line Markdown diff under the byte limit opened the virtualized Source view, and scrolling reached line 100,000. Markdown itself is limited to 10,000 lines per side, so its Rendered view falls back to Source for that file. These are Windows Edge browser measurements, not a trial in the native window or on macOS.

The clean build at `810fe9d` measured 480,651 raw bytes for the initial `main` and `styles` bundles (477,769 and 2,882). The final integrated Markdown build measured 518,521 raw bytes (515,639 and 2,882), an increase of 37,870 bytes (7.88%). Its lazily loaded Markdown worker is 118,859 bytes; these totals are raw, exclude lazy worker chunks and are not compressed transfer sizes.

## Changed files and diffs: measurements

Measured on 2026-12-12 on Windows 11 with 24 logical processors, Git for Windows 2.51.0, a Release build and headless Edge. The probe generated a disposable repository with 5,000 added files, 5,000 modified files, a 10,000-line C# file, a 100,000-line text file and a 6 MiB generated file. Git used an empty global configuration. Three runs; medians and ranges:

| Measurement | Median (min–max) |
|---|---:|
| 5,000 added files, request to first visible entry | 238 ms (172–279) |
| 5,000 modified files, request to first visible entry | 209 ms (183–275) |
| 10,000-line C# diff, request to first visible line | 269 ms (262–353) |
| 10,000-line C# diff, request to completed highlighting | 1,254 ms (1,105–1,655) |
| 100,000-line diff, request to first visible line | 861 ms (374–871) |
| 100,000-line whole-file scroll from top to bottom | 22,626 ms (22,524–22,731) |
| Empty visible rows at settled scroll stops, maximum per run | 0 |
| Highest visible line after bottom scroll | 100,000 in all runs |
| 6 MiB changed file, request to size gate | 867 ms (340–871) |

Both file-list measurements reached the first entry within the 1 s target. The C# diff showed its first line within 1 s and completed highlighting within 3 s. Scrolling reached line 100,000 with no empty visible rows at any settled stop. The size-gate probe confirmed that the large file is gated; its response time is recorded as a diagnostic, not a budget. These are Windows measurements; macOS was not measured. Run the same generated-repository probe with `./scripts/measure-diffs.ps1 -Runs 3` as described in [development.md](development.md).

### Code diff view hands-on trial (Windows)

The user reported that the Windows trial went well overall and confirmed that horizontal scrolling worked with an MX Master 3. No per-case results were reported. No hands-on macOS trial was reported.

## Known limitations

- Localized git shows its own messages in the user's language, for example "not a git repository"; the interface shows git's text unchanged.
- On Windows, the folders above an open repository cannot be renamed while it is open, because the watcher holds them.
- On macOS, two copies can both take over after a killed owner, and two launches can both find a stale socket.
- Stale collapsed-folder keys in the sidebar state are not pruned.
- After a reconnect, background tabs keep their old data until they are activated.
- If a changed file's stat data in the real index is stale, a working-tree file list may take about 1.4 s while Git hashes the file through the disposable index copy. The normal probe was about 95 ms; another Git client that refreshes the real index clears this state.
- A tracked file whose recorded size or time is stale, and whose content after line-ending conversion is the same as in the index, is listed by `git status` but left out by `git diff` on the index copy. The unstaged list adds every tracked file that status lists as changed and the diff did not, with no lines, so the list agrees with the count of the Uncommitted changes row. The staged list does not need this, because the staged side compares object IDs, which the diff reads the same way. Its diff has kind `statusOnly` and the view says that git lists the file as changed with the same content, and that this often comes from line endings or file times. Staging the file refreshes its index entry and clears it. Reading does not refresh the real index. A submodule that status lists only because of files inside it (mode `160000`) is also `statusOnly`; the view says it has changes inside and to open it as its own repository, and staging does not clear it.
- An un-ignored working tree with 10,000 untracked files can add about 366 ms to a status check while the watcher records file attributes. Most repositories list far fewer untracked files.
- `core.splitIndex` has not been measured. Git may create a new `sharedindex.*` file in the repository when it refreshes the private index copy.

## Rules for later steps

- Reads are requests. They stop when the request stops.
- Writes that finish quickly answer in their own request. Network commands and other long work are started by a request that returns at once, and report progress and results over the live connection. All writes belong to the repository's queue, keyed by git's common folder so that all worktrees share it. Cancelling long work is an explicit action.

## Browsing unchanged files (step 5a)

The file list has a third mode, All files, that shows the unchanged files of the version under review beside its changes, and opens an unchanged file in the diff view. Both reads are requests of the local server and never write to the repository.

- `GET /api/repositories/{id}/files` lists one folder, one level. The query carries the target (`kind`, `hash`, `base`, `other`, `sinceSplit`) and `folder`, which is empty for the root. The answer is the entries with name, path and type (`file`, `folder`, `symbolicLink`, `submodule`), folders first, then by name. A hash that is not a full hash, or a folder that is rooted or leaves the repository, is a 400. A git failure comes back with git's message.
- `GET /api/repositories/{id}/files/content` reads one file with the same target and `path`, and `force` to read a file over the size limit. The answer is the diff record with the status `unchanged`, every line unchanged, and both sides equal. A path that the version does not hold is a 404 with the message "The file is not in this version."

One function, `VersionSources`, maps a target to the version that both endpoints read, so the list and the content cannot disagree:

| Target | Version | Read with |
|---|---|---|
| commit | the commit's tree | `ls-tree` (with sizes) and `cat-file` |
| stash | the stash commit's tree, plus the tree of its untracked files when the stash has them | the same |
| compare | the second side | the same |
| staged | the index | `ls-files -s` |
| unstaged | the working folder | `ls-files` (tracked and untracked, not ignored) and the disk |

Paths are given after `--` with literal pathspecs. The server cuts the index and working folder listings to the next level; a tree comes back one level from git. Size limit, binary check, line endings and image previews reuse the helpers of the diff reader, so a file reads as it would in a diff.

Rules for reading the working folder:

- Only a path that git lists is read: a tracked file, or an untracked one that is not ignored.
- The path must be inside the top folder, and no folder above it may be a symbolic link, a junction or any reparse point.
- A link is never followed. Its target is shown as text. A link to a folder is one entry that does not open into a listing, and nothing below it is listed. Git for Windows lists only the files below a junction, never the junction, so a path is opened as a link when git lists paths below it and it is a link to a folder.
- A repository inside the working folder is a submodule-like entry that is not read.

The interface keeps the folders that All files has read for the active target (`with-changes`). When All files opens, also on a return from List or Tree, it reads the root and the open folders, all at once: the same set a refresh reads (below). Other folders are read when the user opens them, and a folder starts open only where a change is or where the user opened it. A read has its own abort signal, and an older answer never replaces a newer one. A refresh of the working folder reads again only the open folders: the root, the folders with a change, the folders the user opened and those above them. The reads of the other folders are dropped, so they are read when they are opened. A new target starts again. Expand all opens the folders that were read and those with changes. One rule orders the rows (`listRows`): a changed file keeps its own row, a conflicted file appears once, in its own group, and a deleted file stays in its folder.

The unchanged view is the diff view with one column of unchanged lines: no signs, no folds and no overview of changes. The header says "Unchanged" with the version ("In commit ...", "In the index", "In the working folder"). Previous and next move between the changed files only. When the open file gets changes, or is gone, after a refresh, the view says so and offers Close.

### Known limitations of browsing

- Git for Windows reports the files inside an untracked junction as untracked changes, as a terminal shows them. They are listed in List, Tree and All files, and their diff reads through the junction as before this step. All files shows the junction once, as the folder of those changes.
- A working folder file is read a moment after git listed it. The file or a folder above it can become a link between git's listing, the check for links and the open, and the read does not guard against that short time.
- A folder line that joins a chain of single folders (`a/b`) can show only its first part after a refresh, with the second part closed under it, until the second part is opened again.
- A full hash of a tree or an annotated tag, sent by a hand-made request, lists that tree. The interface only sends commit hashes.
- During a conflict, a folder whose only file is conflicted shows in the unstaged group until All files has read it, and then disappears, because it holds nothing there.

## Staging and committing (step 6)

The working tree view writes to the repository: it stages, unstages and discards whole files, chosen lines and hunks, and it commits and amends. Every write goes through one queue per repository, shared by all open tabs whose git common folder is the same (the worktrees of one repository), and none of them reads or changes git's configuration.

Step 6's writes are quick writes, so under the rule in "Rules for later steps" they answer in their own request (204, 200 or 409, and a commit stays open while a hook runs). A known limitation: a write that still waits in the queue is dropped when its request ends, for example on a page reload.

### The write queue and the own-write notice

`OpenRepository.WriteAsync` takes the repository's `WriteQueue` (a `SemaphoreSlim(1, 1)`) in arrival order, runs the write, and then runs the writing tab's own `AfterWrite` while the queue is still held, so that tab's lists are up to date when a write returns. `WriteQueue.For` finds the queue by `RepositoryLocation.Key`, the common folder that opening reads with `git rev-parse`, normalised and compared as the app compares paths (ignoring case on Windows and macOS). The registry is a `ConcurrentDictionary` that keeps one queue for each common folder for the rest of the run. A write takes the shared queue, then its own tab's lock, and the tab's own check runs inside both. Other tabs of the same repository learn of a write through their watchers on the common folder. A watcher check (`WaitForWritesAsync`) takes only its own tab's lock and never the shared queue, so it waits only for that tab's own write, and a long hook in another tab does not freeze it. A write takes the queue before its lock and a check takes no queue, so there is no lock cycle; the check that follows a write runs inside the write and does not take either lock again. `AfterWrite` runs even when the write failed or was refused, because git may have changed something before it failed. The request's token only ends the wait in the queue; a write that has started is never cancelled, because ending git half way could leave a lock file behind. Writes run git with optional locks allowed (`GitClient.RunWriteAsync`), so they take the index lock as git normally does; reads keep `GIT_OPTIONAL_LOCKS=0`.

The tab sets `AfterWrite` to its change check with `ownWrite` set (`RepositoryTab.CheckCoreAsync`). That check always publishes the `status` part, and the message carries `ownWrite: true`. The interface does not announce such a message as a change from outside, and it reads the lists, the open diff and the commit state again from the message alone, whatever the outcome of the write. A background tab drops the status part, and reads everything when it becomes active. The watcher's own check takes the tab's own lock (`WaitForWritesAsync`), so it never sees that tab's write half done, and its next check finds no new difference.

### Endpoints

The writes are `POST` with a JSON body and the two reads are `GET`. All pass the same credential, origin and fetch-metadata checks as every endpoint; a foreign form cannot send one.

| Endpoint | Body | Answer |
|---|---|---|
| `/api/repositories/{id}/stage`, `/unstage`, `/discard` | `paths`, or `path`, `oldPath`, `hash` and `lines` for chosen lines | 204 |
| `/api/repositories/{id}/commit` | `message`, `amend` | 200 with the new `hash` |
| `GET /api/repositories/{id}/commit/state` | | the commit state: in progress, has a commit, detached, prepared message, last message |
| `GET /api/repositories/{id}/commit/pushed` | | the remote-tracking branches that contain `HEAD` |

A 400 for a body that the framework cannot read has no text. The 400s that the endpoints write themselves carry an `error` text: no `paths`, chosen lines without a `path` and `hash` or together with `paths`, a path that is not relative or contains `..`, a discard of a path that is a folder or an ignored file, and a commit without a message. A refusal by the app (a stale hash, a line choice that cannot be made, nothing staged, an operation in progress, no commit to amend) and a failure of git are a 409 with `{ "error": "..." }`. So are a git that cannot be started and a file that cannot be reached (`Win32Exception`, `IOException`, `UnauthorizedAccessException`), so the interface always has words to show.

### Files

Stage runs `git add -A`, unstage runs `git reset -q`, and discard of tracked files runs `git restore --worktree`. Each takes the paths on standard input (`--pathspec-from-file=-` with `--pathspec-file-nul`), with `--literal-pathspecs`, so the number and the characters of the names never meet a command-line limit or git's pattern rules. A rename sends both paths. Unstage also works before the first commit.

### The patch guard for hunks and lines

- **Hash.** The diff endpoint returns `hash` for diffs of the working tree and the index (not for commits, stashes or comparisons): the SHA-256 of the diff's `kinds`, the two no-final-newline flags and its lines (`PatchGuard.Hash`). The interface sends it back with the chosen line indexes and never computes one. The server reads the diff again under the queue; a different hash, or a file that is unchanged now, is refused with "The file changed; look again." (409). The interface sends the path and the hash of the read the lines were chosen in, taken from the same render.
- **Patch.** The server builds the patch itself from the bytes of git's whole-file diff (`PatchBuilder`), so each line keeps its ending (a carriage return stays) and its bytes, with three lines of context and the hunk headers counted again. It is passed on standard input: `git apply --cached --whitespace=nowarn -` to stage, `--cached --reverse` to unstage against the staged diff, and `--reverse` to discard against the unstaged diff.
- **Mirrored rules.** For stage, a chosen added line stays added, an unchosen added line is left out, a chosen removed line stays removed and an unchosen removed line becomes context. Unstage and discard apply the patch in reverse, so an unchosen added line becomes context and an unchosen removed line is left out. A hunk is the same as choosing all of its changed lines.
- **Pair order.** Within a block that replaces lines, the removed and added lines are taken in turns (the first removed with the first added, and so on), so choosing the first of each replaces only the first line.
- **Final newline.** A choice is refused, with a reason and no change, when a line marked as having no final newline would stay while another line on the same side comes after it in the patch, because git would join the two lines. Choosing the change at the end of the file as well makes it valid.
- **Fixed prefixes and options.** The diff that a patch is made from is read with `DiffBase` in `GitClient`: `--src-prefix=a/ --dst-prefix=b/`, no color, no external diff or text conversion, whatever the user's git configuration says. A patch of some lines never carries the mode lines, so a staged change of mode stays as it is.
- **Refused.** Line choice is refused for an untracked, conflicted, renamed, copied or type-changed entry, for a file that is not text, and for part of an added or deleted file. The exception is part of a file that is new in the index, which can be unstaged: its header is changed to modify the file.

### Discard safety

Discard asks first in the interface, in the question dialog with the destructive button not focused, and names the files or the number of lines. In the server each path must be exactly a tracked file or a file that git neither tracks nor ignores (`ls-files --cached` and `--others --exclude-standard`); anything else is refused before any change. Tracked files are restored by git. An untracked file is deleted by the server, after a check that it is inside the repository with no link in the folders above it; a folder is never deleted, and a symbolic link is removed itself, never its target. A read-only file loses its read-only attribute first.

### Commit and amend

`git commit -F -` (`--amend -F -` for amend) with the message on standard input, git's default cleanup for a message from a file, so lines that start with `#` stay. No `--no-verify`, so hooks run, and no signing or author option, so git's configuration decides. A hook has no time limit and runs with standard input closed after the message; the interface shows that the commit is working. Before the command the server refuses when a merge, a rebase, a cherry-pick or a revert is in progress (`MERGE_HEAD`, `rebase-merge`, `rebase-apply`, `CHERRY_PICK_HEAD`, `REVERT_HEAD`), when there is nothing staged (not for amend), when amend has no commit or `HEAD` is detached, and when the message is empty. The pushed check for amend is `git branch -r --contains HEAD` (the lines of the form `origin/HEAD -> ...` are dropped); the interface asks before amending a commit that a remote branch contains. The last message for Amend is read with the plain log options, so a signature check never enters it. The prepared message is the text of `MERGE_MSG` or `SQUASH_MSG` without its `#` lines, read as text and never run; it fills an empty box once.

### The interface

- **`withWrites`.** The app store is at the limit of 15 features of `signalStore`, so the writes, the drafts and the commit state are a store feature of their own, joined with `withChanges` through `signalStoreFeature` (`changesAndWrites`). A write puts its entries into a working state (`entryKey`, `lines`, `commit`), and a failure keeps git's message for its group, shown in the details panel below the lists, or in the bar above the diff for lines, or in the commit box. Whole-file actions are in the row buttons (on hover and focus), the context menu and the command panel. Several entries of a group can be marked with Ctrl or Cmd+click, Shift+click, Ctrl+Space and Shift+arrows. In All files only changed entries get actions.
- **`LineChoiceState`.** The chosen lines of the open diff (gutter click, Shift extends, Ctrl toggles, Space on the focused line, arrows between changed lines, Escape clears the choice before it closes the diff), and `lineChoiceOf`, which gives the actions or the reason they are unavailable. The choice belongs to one read of the diff: another file or a different hash clears it.
- **Focus rules.** The pressed button is removed or disabled by a write, so the focus goes back to a field on its own: to the diff view after a line or hunk write, with the cursor on the changed line nearest to the one acted on, and to the commit summary after a commit, so that Ctrl+Enter works again after a refusal. All three returns (a line write, a refused line write, a commit) use one guard, `focusIsFree` in `shared/focus-free.ts`: the focus moves only when it is on the page body, nowhere, or inside the component's own element, so a slow write or hook never takes it from where the user went meanwhile.
- **No newline at end of file.** A line without a final newline gets a small mark at the left edge of its gutter, with a tooltip and the accessible name "No newline at end of file", in both layouts. It is outside the grid, so it never covers code.

### Test isolation

The browser tests start the real backend with a disposable data folder and its own git configuration (`GIT_CONFIG_GLOBAL` and `GIT_CONFIG_NOSYSTEM` in `ui/e2e/app.ts`: an identity and `core.autocrlf=false`), so a commit or restore by the backend ignores the user's and the system's configuration. The repositories they write to are created by `Sandbox` in `ui/e2e/repository.ts`, in a temporary folder, with the same isolation for the test's own git calls. The .NET tests use a temporary repository with an isolated configuration (`GitTestRepo`). The pictures for review are taken by `ui/e2e/stage-and-commit-screenshots.spec.ts` only when `SWITCHYARD_SCREENSHOT_DIR` names a folder.

### Known limitations of writing

- A change from outside that falls in the same burst as an own write is shown in the lists but is folded into the own-write notice, so it is not announced.
- A staged line that differs from the committed one only in invalid UTF-8 bytes reads as a change of line endings only and offers no line choice (QA-002); whole-file actions work.
- Line choice is refused for renamed, copied and type-changed entries; use the whole file.
- In List mode, a very long folder part pushes the file name out of view (QA-063); Tree mode shows the name.
- Whole-file discard carries no hash (decision 3), so it also removes changes that another program made after the user looked.
- A hook that waits holds the writes of every tab of that repository, one at a time; no time limit ends a hook. The other tabs' checks keep running.
- Ticking Amend within about half a second of a commit can show the previous commit's message, because the commit state is read again a little later (QA-081).
- macOS has not been tried for the writes.

## Sync and branches (step 8)

Step 8 adds the quick writes of branches, tags and stashes and the network operations: fetch, pull, push, force push, push of a tag and delete on a remote. Network work is the first work that can take minutes, so it follows the rule for long operations in "Rules for later steps" (an answer at once, then progress and an end over the live connection); everything else answers in its own request like step 6's writes.

### Quick writes

`RefEndpoints` (`src/ZeusApps.Git.Server/Repositories/RefEndpoints.cs`) and `RefWriter` (Core) hold them. Each write runs in the repository's write queue and answers 204, 400 (not well formed), or 409 with the words to show (the two GET reads, `ref-name` and `branches/lost`, answer 200 and do not wait in the queue); the tab's lists are current when it returns, and the app's own write notice keeps the interface from announcing it as an outside change.

| Request | What it does |
| --- | --- |
| `GET /api/repositories/{id}/ref-name?kind=branch\|tag&name=` | git's verdict on a name (`valid`, `exists`, `reason`), for the prompt |
| `GET /api/repositories/{id}/branches/lost?name=&hash=` | the commits that deleting a branch would leave on no branch, tag or remote branch (count and the newest subjects) |
| `POST .../branches`, `/checkout`, `/checkout-remote`, `/rename`, `/delete` | create (optionally with checkout), check out, check out a remote branch as a tracking local branch, rename, delete (`force` after the question) |
| `POST .../tags`, `/tags/delete` | create (lightweight, or annotated with a message) and delete |
| `POST .../stashes`, `/stashes/pop`, `/apply`, `/drop` | stash staged, unstaged and untracked changes (ignored files stay), and pop, apply or drop `stash@{index}` |

Every way to check a branch out (double-click in the sidebar or on a graph label or commit dot, the context menus, the command panel) goes through `RefActions.checkout`. When the sidebar data shows that another worktree with a folder holds the branch (for a remote branch, the local branch of that name that tracks it), nothing is sent: a question names that worktree and offers to open it. Otherwise, also when that data is out of date or the folder is missing, git answers and its refusal is shown.

Every write that acts on something existing carries the hash that the interface showed, and `RefWriter.ExpectAsync` refuses with a "look again" sentence unless the reference resolves to exactly that object. Names are checked twice: `IsPlausible` refuses what git would read as something else (a leading `-`, `HEAD`, `@`, `@{`, control characters) before git is asked, and `git check-ref-format` with a lookup for an existing branch or tag gives the verdict that `ref-name` returns. A create or rename runs the same check again (`EnsureFreeAsync`), so a request that skips the prompt is refused the same way.

### SyncManager

`POST /api/repositories/{id}/sync` starts an operation and answers 202 with its ID at once; `SyncProgress` and `SyncFinished` follow over the live connection, as drafts do. `GET .../sync` says whether one runs (for a window that was reloaded or a connection that came back), and `DELETE .../sync/{operationId}` cancels, waits up to 5 seconds for the end and answers 204 (404 for an unknown ID).

- **One operation per repository.** `SyncManager` keeps one `ActiveSync` per repository (keyed by the git common folder, so all worktree tabs share it). A second start is a 409 "A network operation is already running in this repository."
- **It holds the write queue.** The operation runs inside the repository's write queue from start to end, so quick writes and commits wait behind it (the interface says "Waiting for push…"). Before it takes the queue, `CheckSyncAsync` plans the request (remote, branch, upstream, hash) and refuses with a sentence when it cannot run.
- **`/check` answers at once during a write.** The window returning to the foreground asks for a check; while the tab is writing (a network operation can last minutes) `CheckNowAsync` answers with no parts instead of waiting, because the write's own check follows it.
- **Messages.** Progress is sent at most ten times a second and at every change of phase (`ProgressThrottle`). Exactly one `SyncFinished` follows, with the outcome `done`, `upToDate`, `diverged`, `rejected`, `failed` or `cancelled`. The repository is free, and its lists are current, before the final message goes out, so a request that follows it is not refused. For `rejected` and for a finished `prepareForcePush` it carries the remote-tracking branch and its hash.
- **Cancel.** Cancelling the token ends git and everything it started (the process tree is killed, and the wait for the pipes after the kill is bounded). A cancel is also sent when the tab is closed and when the app stops.
- **Hosted-service stop.** `SyncManager` is a hosted service: `StopAsync` cancels what runs and waits, within the host's 3 second shutdown time, until each operation has sent its end. The token of the application's stopping also cancels them.
- **Pull** fetches with `--prune` and then only fast-forwards (`merge --ff-only --no-autostash`), whatever `pull.rebase` or `merge.autoStash` say; a branch with commits of its own and commits behind is `diverged` and nothing changes.
- **Force push** is two operations. `prepareForcePush` fetches only the remote branch that the push goes to, reports its hash and the commits that a force push would remove; the interface asks, and `forcePush` then runs `--force-with-lease` with that hash as the lease, so a remote that moved after the question refuses.
- **Progress parsing.** `ProgressParser` reads git's `--progress` lines from standard error (the pieces that end in `\r` or `\n`, delivered by `ProcessRequest.OnErrorSegment`): a phase with a percentage, the counting phases without one, and the same with a `remote: ` prefix. Progress lines are left out of the message that a failure shows.
- **Credentials.** Git runs with the user's own environment, so credential helpers (the keychain) and the ssh agent apply, with standard input closed and `GIT_TERMINAL_PROMPT=0`. There is no terminal to ask in: a passphrase must be in the ssh agent (see the limitation below). After five seconds without progress the status bar says that git may be waiting for a sign-in window.
- **URL redaction.** `UrlRedactor` removes the user info of any URL (`scheme://user:secret@host` becomes `scheme://host`) from every message that the server sends and every line that it logs for network work.

### The interface

- **`withSync`** holds, per tab, the running operation (`SyncRun`: kind, phase, percent, whether it is cancelling or quiet), the short word of the last good outcome, the notice above the graph, and the result of a finished check before a force push. The start's answer and the end can arrive in either order, so messages are matched by the tab and, until the ID is known, by the tab alone. A tab that found the operation through `GET sync` (another worktree tab started it) is matched by the operation ID, and sees its progress and its end. A cancel that was chosen before the ID was known goes out when the first message that brings the ID arrives.
- **`withRefWrites`** holds the quick writes that run in a tab (`branch`, `tag`, `stash`, `pop`, `apply`, `drop`), so a toolbar button can show that it works. It reads no lists: the notice of the app's own write makes the store read them.
- **The composite feature.** The app store is at the limit of 15 features, so `withReferences`, `withSync`, `withRefWrites` and (from step 10) `withIntegration` are joined by `signalStoreFeature` (`referencesAndSync` in `app.store.ts`); `withRefWrites` and `withIntegration` need `setNotice` from `withSync`.
- **Toolbar.** `layout/repo-toolbar` shows Fetch, Pull, Push, Branch, Stash and Pop from `toolbarState` (pure, in `state/toolbar-state.ts`): a button that cannot run is disabled and its reason is its hint, and the counts behind and ahead come from the checked-out branch's upstream. The store passes it the kind of the running operation as its own computed, so a progress message does not rebuild the toolbar or the command list. The Stash button also has a menu (stash with a message).
- **Prompt overlay.** `withOverlay` has a prompt kind (`askPrompt`) beside the question and the menu: a title, an optional name (checked against `ref-name` after a 200 ms pause in the typing; only the newest answer counts, and Enter before the answer waits for it), a message, a check box and a remote choice. It is shown in the same dialog as the question.
- **Rejected notice.** A push that the remote refused leaves a notice with Pull, Force push and Dismiss until the user acts or dismisses it; cancelling the force-push question keeps it. Force push runs `prepareForcePush`, and the question follows when its result arrives, once the open overlay (if any) is closed. The question names the commits that the remote branch will no longer have.
- **Status bar.** It shows the progress with Cancel, the sign-in hint and the outside-change notice. It never widens the window: the grid column is `minmax(0, 1fr)` and every item may shrink; the connection state and Cancel stay, the notice and the hint give way first, and the Git and app versions may be cut with an ellipsis (each has its full text as a title).
- **Mascot poses.** A push or a tag push waves the green flag (`push`) after 400 ms; fetch and pull swing the lantern (`reading`) after 400 ms; stash and pop play the `crate` reaction once (350 ms); a rejected push keeps the red signal (`problem`) until the notice is gone; the force-push question shows the still `forcePush` pose. Calm mode and reduced motion keep the poses still and play no crate. A force push and a delete on a remote show no pose.

### Known limitations of sync and branches

- The hash guard runs just before git, not inside it, so another program can change a reference in between (ANALYSIS-003); the lease of a force push is the one check that git itself enforces.
- A cancel cannot reach MSYS children whose parent ended on Windows, for example a hook that started `sleep` from a shell script; the wait after the kill is bounded and the operation still ends.
- A cancelled git may leave a lock file (`index.lock` or a reference lock) in the repository.
- Popping or applying a stash returns staged changes as unstaged (there is no `--index`).
- Pull only fast-forwards; a diverged branch changes nothing until the user chooses Pull and merge or Pull and rebase (step 10).
- A passphrase-protected SSH key should be in the ssh agent. If it is not, ssh may ask and wait in the starting terminal, only on macOS and only when the app was started from a Terminal; Cancel ends it. On Windows the app has no console (it is a `WinExe` and git runs without a window), so git fails with ssh's message instead.
- macOS has not been tried for step 8.

## Merging and rebasing (step 10)

Step 10 adds merge, fast-forward and rebase by dragging one branch onto another, Pull and merge and Pull and rebase for a diverged branch, and finishing or aborting a merge or rebase in the app, whoever started it. `IntegrationRunner` and `OperationReader` (Core) hold the git work, `IntegrationEndpoints` (Server) the requests. Every write answers in its own request, like step 6's.

### Endpoints

| Request | What it does |
| --- | --- |
| `GET /api/repositories/{id}/integration?source=&target=` | what the drop menu may offer for two branches, from reads only |
| `POST .../integrate` | `fastForward`, `merge` or `rebase` for a source and a target, each with the hash that the interface showed |
| `GET .../operation` | the merge or rebase in progress (`kind` is null when none) |
| `POST .../operation/continue`, `/abort`, `/resolve` | continue, abort, and stage one conflicted file |
| `POST .../open-in-editor` | open one conflicted file in the system's default application |

Writes run in the repository's write queue. A bad request is a 400 and a refusal is a 409 with the words to show, as for step 6. A merge or rebase that stops on conflicts is not a failure: `integrate` and `continue` answer 200 with `state: "conflicts"` and the number of conflicted files. `abort` and `resolve` answer 204.

### The drop menu's read

A side is a local branch or a remote-tracking branch such as `origin/feature`. The read answers both hashes, `contained` (the source is already in the target), `canFastForward` (the target is an ancestor of the source) and one choice for each action. A choice says whether it is available, which local branch it changes, whether that branch is checked out here, and the worktree that holds it elsewhere (its folder, its name and the open tab's ID, if any); an action on a branch that another worktree holds is not run. Fast-forward and merge change the target and need it to be local; rebase changes the source and needs it to be local; nothing is offered when the source is already in the target. For rebase, `pushedCommits` is how many of the source's own commits a remote-tracking branch contains (`rev-list <source> --not <target>` less the same with `--remotes`); the interface asks a question first when it is above zero.

### Commands

None of them uses `--autostash` or opens an editor. Every write refuses unless both branches still resolve to the hashes that were shown, and refuses while a merge or rebase is in progress.

| Action | Command |
| --- | --- |
| Fast-forward | check out the target if needed (`RefWriter.CheckoutBranchAsync`), then `git merge --ff-only --no-autostash <source>` |
| Merge | check out the target if needed, then `git merge --no-ff --no-edit --no-autostash <source>` |
| Rebase | check out the source if needed, then `git rebase --no-autostash <target ref>` |
| Pull and merge | fetch, then `git merge --no-ff --no-edit --no-autostash @{upstream}`, or `--ff-only` when the branch has no commits of its own |
| Pull and rebase | fetch, then `git rebase --no-autostash @{upstream}` |
| Continue a merge | `git commit --no-edit --cleanup=strip` |
| Continue a rebase | `git rebase --continue` |
| Abort | `git merge --abort` or `git rebase --abort` |
| Mark resolved | `git --literal-pathspecs add -- <path>` after the marker check |

Git runs these with `GIT_EDITOR=:`, git's own "no editor" value, which beats `core.editor`. `true` does not work: with Git for Windows' `mingw64` executable it fails as "cannot spawn". A check out and the merge that follows it are one queue slot; when the check out works and the merge is refused, the branch stays checked out and the message says so. A command that fails with no conflicts while a merge or rebase has started (a hook refused it) says that the operation is still in progress.

### The state of a merge or rebase

`OperationReader` reads the worktree's git folder. `rebase-merge/` (`head-name`, `onto`, `msgnum`, `end`) and `rebase-apply/` (`next`, `last`; not when `applying` is there, which is a `git am`) come before `MERGE_HEAD`, because a rebase that stopped on a merge has both and is a rebase. A merge takes its branch names from the first line of `MERGE_MSG` when it is git's own message; otherwise only the merged commit is known. The count of conflicted files comes from `git ls-files -u`, each path once. Cherry-pick and revert are not reported.

The tab's check adds the state to its comparison, and a change in it (a start, an end, a new step, another count) is the change part `operation`, so a merge or rebase started in a terminal shows up through the watcher, which already reports every event in the git folder except `objects` and lock files. A state file that cannot be read for a moment, because git is replacing it, keeps the last state that was read, so the bar does not blink.

### Continue, abort and mark resolved

Continue is refused while files are conflicted. Mark resolved refuses a path that is not conflicted. Before staging, it reads the file and looks for a line that starts with `<<<<<<<` or `>>>>>>>` followed by a space or nothing, or a line that is exactly `=======`. When it finds one it answers 409 with `markers: true` and `mayForce: true`; the interface asks, and a confirmed request sends `force: true`. A file that cannot be read is a refusal with `mayForce` only. A missing file, a binary file (by the diff reader's rule) and a file above the diff reader's size limit are not read.

### Pull and merge, Pull and rebase

They are the sync kinds `pullMerge` and `pullRebase`, run by `SyncManager` like Pull. Planning refuses them with "A merge is in progress. Continue or abort it first." (or rebase) before the queue and before the fetch; plain Pull does not refuse. A repository that is up to date finishes as `upToDate`. When the command stops on conflicts, the outcome is `conflicts` with the count, and the merge or rebase is in progress. The user's choice decides, whatever `pull.rebase` and `pull.ff` say. The interface offers them in the notice of a diverged pull.

### Open in editor

The server decides what may be opened; the window host only opens it. `EditorLauncher` (Desktop, set as the `OpenInEditor` callback of the server as the folder dialog is) starts the file with the shell's default action on Windows and runs `open <path>` on macOS. Repository content is untrusted, so `EditorOpenPolicy` refuses unless all of these hold:

- the path is inside the working tree and not the folder itself;
- on Windows the path has no `:` (an alternate data stream);
- no part of it is `.git`;
- the file is conflicted at that moment;
- no part below the working tree is a link, and the file exists;
- the type would not run instead of open: on Windows the extensions in `PATHEXT`, the usual defaults of `PATHEXT`, and a fixed list of scripts and installers; on macOS a fixed list (`.app`, `.command`, `.tool`, `.terminal`, `.workflow`, `.sh`, `.pkg`, `.dmg`, `.jar`, `.webloc` and others); and on macOS any file with an execute bit.

The names are compared without regard to case, and on Windows trailing dots and spaces are ignored. A refused type answers "This file type would run, not open. Open it from your editor." A launcher failure is a 409 "The file could not be opened".

### The drag

`layout/branch-drag` listens to pointer events on the whole document, in the capture phase; it does not use HTML drag and drop, which the window host uses for folders from the file manager, and pointer events behave the same in WebView2 and WKWebView. A branch in the sidebar or a label in the graph that carries `data-drag-branch` starts a drag when the main button of a mouse or a pen (not touch, and no Ctrl, Cmd, Shift or Alt) has moved 4 px. Then the component sets pointer capture on the document element, shows a small label that follows the pointer, marks the local branches that carry `data-drop-branch` (all but the dragged one), highlights the one under the pointer, and scrolls the lists that carry `data-drag-scroll` when the pointer is within 32 px of their top or bottom edge (at most 18 px a frame). Escape, a pointer cancel, a lost capture, the window losing focus, a drop on no branch and the component's destruction end it, and every end removes the marks, the label, the animation frame and the attribute on `body`. The click that follows a drop is swallowed once, so the row under the pointer is not selected. A drop only asks `RefActions.drop` for the menu; nothing runs until a menu entry is chosen.

### The interface

- **Store.** `withIntegration` (`state/with-integration.ts`) holds the operation of each tab, the tabs where a write runs, and the options read for the open branch menu. It is a member of the `referencesAndSync` composite (`withReferences`, `withSync`, `withRefWrites`, `withIntegration`), because the app store is at the limit of 15 features; it needs `setNotice` from `withSync`. Every write of the feature goes through `keepGitsWords` (`state/notice.ts`), which clears the tab's notice, runs the work and keeps git's own words as the notice when it fails; `withRefWrites` uses the same helper. A write is followed by a new read of the operation, so the bar changes without waiting for the change message.
- **Menus.** The drop menu is built from the read; the branch menus of the sidebar and the graph (right click, or Ctrl+click) read the options against the checked-out branch in both directions, so the same entries are there without a drag.
- **Operation bar.** `layout/operation-bar` shows the merge or rebase in progress with its step and its conflicted files. Continue is disabled while files are conflicted, and Abort asks first.
- **Conflicted files.** The file list's conflicted group has Open in editor and Mark resolved.
- **Mascot.** `merge` plays once after a merge or fast-forward, `conflict` is held while the active tab has conflicted files and outranks every other pose, and `signalGreen` plays once when the last file is resolved.

### Known limitations of merging and rebasing

- A `git am` started in a terminal is not shown or refused; finish it there.
- The lists of types that would run are fixed lists; a type that is not on them and has no execute bit on macOS can be opened by its default application, but only when it is a conflicted file.
- Fast-forward and merge run by the branch's name, and rebase onto the target's full reference, after the hash check, so another program can move a reference in between (as in step 8). Merge and fast-forward also refuse when a tag of the same name would win over the branch.
- A rebase cannot be cancelled half way, and a long one holds its request until it ends; Abort afterwards returns everything.
- The default application for a file type may not be the user's editor.
- macOS has not been tried for step 10.

## File icons (step 6a)

The file list and the diff header show the Material Icon Theme 5.41.0 icons (MIT), a popular icon set for VS Code. The version is pinned in `ui/package.json`; an update is a deliberate change.

### Files

- **Icons and notices.** `angular.json` copies the package's 1,261 SVG files and its `LICENSE` to `file-icons/` in the build output (the license file has no extension, so the local server does not serve it as a file: a request for `/file-icons/LICENSE` gets the app page), and `ui/scripts/file-icons.mjs` (run by `npm run build`, after `ng build`) writes `file-icons/NOTICE.txt`, which names the set and its version. The icons are static files of the local server. The whole folder is embedded in the server assembly, so the package carries the license text and the notice. The notice is also served as `/file-icons/NOTICE.txt`; the license text, which has no extension, is only inside the assembly.
- **The rules script.** `file-icons.mjs` turns the set's `material-icons.json` (455 kB, with paths) into `file-icons/rules.json`: icon names only, lower-case keys, the file name, extension, language, folder and open folder tables, the `light` overrides, and a table from extensions to language IDs. That table lists the extensions that VS Code's built-in languages declare and that the set has no rule for (`mpp`, `mxx`, `jslintrc`, `jsfmtrc`, `brs`, `yaml-tmlanguage`). The script fails when a section is missing from the set's rules, when two rules differ only in case and name different icons, when the language table names a language ID the rules lack, and when a rule names an icon without an SVG file. `ui/scripts/file-icons.test.mjs` tests the checks for a missing section, a missing SVG file and an unknown language ID, and `ui/e2e/file-icon-rules.spec.ts` checks the policy examples of the spec against the built `rules.json`.
- **The resolver.** `iconFor(path, kind, mode, rules)` in `ui/src/app/core/file-icons/file-icon-rules.ts` compares the lower-cased path. A file tries its parent folder with its name (`.devcontainer/devcontainer.json`), its exact name, each extension from the longest compound one (`a.b.ts` tries `b.ts`, then `ts`), the language of the last extension, and then the generic icon. A folder tries its parent folder with its name (`.github/workflows`), its name (the open or closed form), and then the plain folder. In light mode the light table is tried first at each step. It depends on the path only, and gives null until the rules have loaded.
- **The store feature.** `withFileIcons` (`ui/src/app/state/with-file-icons.ts`) holds the rules and exposes `fileIconFor`, which follows the visible color mode, a previewed theme of the other mode included. `FileIconService` only fetches `file-icons/rules.json`. A failed load lasts for the session and is not retried: rows keep an empty box. Rows call `fileIconFor` only for the rows they draw, and `app-file-icon` draws a 16 px box with an `img` for `file-icons/<name>.svg`, or an empty box.
- **When it loads.** Nothing is requested at startup. `loadFileIcons()` runs once, from the details panel when its list is ready (a list with rows or, in All files, folders: also on a commit or comparison without changes) and from the diff view when a diff is open. An icon is requested when a row that shows it is drawn, and the browser keeps it in memory, so no icon comes from the server twice while the app runs.
- **The cache header.** The local server sends `Cache-Control: no-store` on every response except a successful (200) response for an `.svg` under `/file-icons/`, which gets `private, max-age=86400`: those files change only with the app. `rules.json`, a missing icon and every other `.svg` stay `no-store`. A .NET test covers it.

### Measured sizes

The initial bundle of the interface is 772,219 B (772.22 kB, raw) with the icons, +3.11 kB over the 769,113 B build before them (the store feature, the resolver and the component; the rules are not in it). The 1,261 SVG files are about 1.04 MB, and `file-icons/` is 1.42 MB with `rules.json` (383 kB, 50 kB compressed, which the browser loads once). The folder is embedded in the server assembly like the rest of the interface; against step 6's package, the package grew by 1,519,616 B unpacked and about 318 kB zipped (measured).

### Known differences from VS Code

The resolver matches VS Code 1.151.0 for everything that the set's rules express without the cases below (a simulation over 28,828 cases in both modes). That comparison ran before the rules for the parent folder were added; those rules were checked separately.

- VS Code also detects languages by file name and pattern: `Jenkinsfile.prod` gets the groovy icon and `OCamlMakefile` the makefile icon. It also takes the extension of a dot file on a longer name, so `x.babelrc`, `x.eslintrc`, `x.gitignore` and nine more get the JSON, git or settings icon where the resolver shows the generic one. These are 19 cases in each mode.
- In light mode `*.pdm.toml` shows `toml_light` in VS Code (a tie that the later rule in its style sheet wins) and `pdm` here.
- Languages detected from the content, such as a shebang line, are not used.

## Commit message drafts (step 7)

A draft is long work, so `POST /api/repositories/{id}/drafts` (`amend`) answers 202 with a `draftId` at once, and the result arrives over the live connection as `DraftReady` (`id`, `draftId`, `summary`, `description`), `DraftFailed` (`id`, `draftId`, `message`) or `DraftCancelled`. `DELETE .../drafts/{draftId}` cancels, waits up to 5 seconds for the draft to end (its process is killed at once, so this is normally a few milliseconds) and answers 204; the final event follows if the wait ran out. Every started draft ends with exactly one event, and the tab is free before that event is sent. A failure's message holds no exception text, path or account detail, and a cancel that arrives after the answer was read still gives `DraftCancelled`. One draft runs per tab (a second start is a 409), a draft reads the repository and does not use the write queue, and closing the tab cancels it. `GET /api/draft/clients` (with `refresh=true` to look again) lists Claude Code and Codex with `installed`, `signedIn`, `version` and the words to show, plus the user's `chosen` client and the `selected` one (the choice, or the first installed). `PUT /api/draft/client` sets the choice. The instructions are preferences (`draftInstructions`, and `draftInstructionsByRepository` keyed by git's common folder, so worktrees share them) with `GET`/`PUT /api/draft/instructions` and `/api/repositories/{id}/draft-instructions`, at most 4000 characters each.

`DraftInputBuilder` builds the standard input: one embedded prompt (which asks for no trailers such as `Co-authored-by` unless the instructions do), the instructions, the current branch name (or a note that HEAD is detached, so the instructions can ask for a ticket id from it), the last 10 subjects, and the staged diff (with Amend, `HEAD^` or the empty tree against the index). Lock, `linguist-generated`, minified and binary files are listed by name and counts; other files go in whole, in the diff's order, while they fit in about 100 kB, and the rest are listed with a note that the diff is partial. The patch is read with no path list, so a changed text file above 1 MB is diffed like any other and its hunk is sent when it fits; the sections of the files that are sent are read at most 8 MB, and the sections of listed-only files are read past without being kept. `ProgramLocator` finds `claude` and `codex` (`PATH`, the usual folders, and on macOS the login shell once); a Windows `.cmd` runs through `cmd.exe /d /s /c` with a line that holds only plain arguments. Each client is a thin `IDraftClient` (arguments, sign-in check, answer parsing); `DraftRunner` runs it in an empty temporary folder with a two-minute limit, kills the process tree on cancel, removes the folder, and discards a draft when the client reports a tool or a command. Output of the clients and their sign-in checks is never logged or returned.

**Draft kinds.** A draft is a commit message or a stash message. Both start on the same endpoint, `POST /api/repositories/{id}/drafts`, with `kind` set to `commit` (the default) or `stash`, and both end with the same `DraftReady`, `DraftFailed` or `DraftCancelled` events. The kind only changes how the input is built and how the answer is cut: a stash answer is one line. The clients, the runner, the time limit, the empty folder and the discard rules are shared, so Claude Code and Codex behave the same for both kinds. The prompts are two embedded files with the same policy (no tools, no trailers, plain text): `DraftPrompt.md` for a commit and `StashDraftPrompt.md` for a stash. A stash draft does not use the user's commit-message instructions, the recent subjects or the branch name.

**Stash input.** `DraftInputBuilder.BuildStashAsync` describes the working tree against `HEAD` (staged and unstaged together) and the untracked files that are not ignored, with the same budget and listing rules as a commit draft. It never changes the repository. Git is pointed at a private copy of the index (`GIT_INDEX_FILE`) and marks the untracked files intent-to-add there (`git add -N`), so its own diff describes them like any new file. The empty blob that `add -N` writes goes to a temporary object folder (`GIT_OBJECT_DIRECTORY`), with the repository's own objects as the alternate (`GIT_ALTERNATE_OBJECT_DIRECTORIES`, quoted when the path holds the separator). The index copy and the object folder are removed afterwards, also after a failure or a cancel; git writes loose objects read-only, so the read-only attribute is cleared first. At most the first 1,000 untracked files (in git's order) are given to git; with more, the input says it is partial. Cancel ends git during every step, and the draft's two-minute limit covers reading the changes as well as the client.

**One draft per tab.** A tab runs one draft at a time, of either kind; a second start answers 409. The interface disables both Draft buttons while one runs, with the reason "A commit message draft is running in this tab." or "A stash message draft is running in this tab.". The raccoon thinks only for a stash draft in the stash prompt; the commit box has its own colored border for a commit draft.

## Author pictures (step 8g)

The graph's commit nodes and the details panel show a small picture of each author and co-author. The server finds, fetches and caches the pictures. The interface never asks an outside address, so the page's `img-src 'self' data:` stays as it is.

### Sources

`Core/Avatars/AvatarSources` turns an email into a source. These are pure functions with no HTTP. The email is trimmed and lowercased first; an email without `@` has no source. The first rule that fits wins:

1. A known agent, by exact email: Claude is `noreply@anthropic.com` and Codex is `noreply@openai.com`. The Codex identity is the trailer in Codex's own commit policy (`openai/codex`, `codex-rs/ext/git-attribution/src/world_state.rs`: `Co-authored-by: Codex <noreply@openai.com>`). A name alone never matches. The lookup names the agent, and the interface shows its built-in picture. No request is made.
2. A GitHub noreply email with an account id, `<digits>+<name>@users.noreply.github.com`: `https://avatars.githubusercontent.com/u/<digits>?s=60&v=4`. The request holds the id, not the email.
3. Any other email: `https://gravatar.com/avatar/<sha256 hex>?s=60&d=404`. The hash is the SHA256 of the normal form. A 404 means "no picture".

No other service is asked. The older noreply form without digits (`<name>@users.noreply.github.com`) has no id, so it goes to Gravatar.

### The cache

The cache is `avatars/` in the data folder (`DataFolder.AvatarsFolder`). A picture is `<key>.img` with `<key>.json` beside it (content type, when it was fetched, and whether there is a picture). The key is the SHA256 hex of the normal form, so no email is in a file name, an address or a log line. Files are written under a temporary name and renamed, and the `.json` is written last, so a missing or damaged `.json` is no answer.

- A picture is good for 7 days and a "no picture" answer for 1 day. After that, the old answer is still served and one fetch runs in the background (stale while revalidating).
- A failed request (no network, the 8-second timeout, any status other than 200 and 404, a body that is not an image or is over 1 MB) stores nothing. The same email is not asked again for 10 minutes; this is kept in memory only.
- The time comes from `TimeProvider`.

### Endpoints

Both are behind the session cookie, like every endpoint.

- `GET /api/avatars/lookup?email=<email>` answers `{ "kind": "picture", "key": "<key>" }`, `{ "kind": "agent", "agent": "claude" | "codex" }` or `{ "kind": "none" }`. It waits for the cache or the outside request. While `AuthorPictures` is off, or without a data folder, it answers `none` and asks nothing.
- `GET /api/avatars/<key>` answers the cached picture with its content type and `Cache-Control: private, max-age=3600`, or 404 for an unknown or malformed key.

The preference `authorPictures` (on by default; an older `preferences.json` reads as on) is part of `/api/preferences`.

### What leaves the app

Only `gravatar.com` and `avatars.githubusercontent.com`, only for the authors that the interface asks about, and only while pictures are on. A request carries the picture's own address (the hash or the account id) and the user agent `Switchyard/<version>`. It has no cookie, no credentials and nothing about the repository. One `HttpClient` makes all of them, built from `AvatarOptions.Handler` (tests replace it, as `UpdateOptions.Handler`). At most 4 requests run at once, and the requests for one email share one task.

### Known limitations

- A person who adds a Gravatar later appears only after a day, when the "no picture" answer expires.
- The older GitHub noreply form without an id goes to Gravatar and usually has no picture.
- A failed lookup answers `none`, the same as a missing picture. The server asks again on the next lookup after 10 minutes, so how soon the person's picture appears depends on when the interface asks again.
- Pictures are not removed from the disk when they are turned off.
- Checked on Windows only. The code uses `Path` and `DataFolder` and nothing that is specific to Windows; a real Mac has not tried it.

## Releases and updates

How a release is made, signed and checked is in [releases.md](releases.md); how a user installs and updates is in [installation.md](installation.md). This is how the code is arranged.

**Layout.** An installation holds the launcher (`switchyard.exe`, a self-contained single file and a windowed program, so no console flashes), `installation.json`, `current.json` (`version`, `previous`, `pending`), `versions/<version>/` and `licenses/`, and creates `leases/` and `updates/`. The launcher is `VersionLauncher` in Core: it starts `versions/<selected>/switchyard.exe` with the same arguments, sets `SWITCHYARD_LAUNCHED_BY=1` in its environment and waits for it. `--after <pid>` as the first arguments makes it wait at most 30 seconds for that process first and is not passed on.

**Selection.** `current.json` is only replaced as a whole (temporary file, then rename). Every change to it, and the move of a verified folder into `versions/`, and cleanup, run under `InstallationGate`, a machine-wide mutex named after the install folder. Selecting a version as `pending` also deletes that version's `.started` marker, in the same write. A version holds a shared lease on `leases/<version>.lock` while it runs; cleanup takes the exclusive lease before it deletes a folder, so a running version is never removed.

**Readiness.** A version of an installed release writes its `.started` marker when the interface reports ready. The launcher waits up to 60 seconds (an injected clock in tests) for it. Exit or timeout first gives the fallback described in releases.md. A start that throws (a damaged program file) is the same as an early exit. A version that exits with 75 under the launcher only handed its folder to a running window: it stays pending and nothing is recorded. Without the launcher the hand-over exits with 0, so scripts see 0.

**Development build or release.** `scripts/package.ps1` marks a release at build time (`SwitchyardRelease=true`, not with `-AllowDirty`, `-TrialFeed` or `-TrialKey`), and `Directory.Build.props` puts the mark into the metadata of every assembly (`AppInfo.IsMarkedRelease`). `Installation.Detect(Environment.ProcessPath)` is non-null only when the executable sits in `versions/<v>/` beside a `release.json` of that version, two folders below an `installation.json`. `RunningCopy` (Core) combines the two: a copy is a release only with both, and every other copy is a development build.

| | Release | Development build | Trial-feed package |
| --- | --- | --- | --- |
| Default data folder | `ZeusApps.Git` | `ZeusApps.Git.Development` | `ZeusApps.Git.Development` |
| Title and icon | plain | marked | marked |
| Update checks | official feed | none | its own feed |
| Shortcut in the user's Start menu | first start | none | none |
| Start marker for the launcher | yes | yes, in an installation | yes |

The start marker depends on the installation alone, because the launcher needs it from every version it starts. The server gets the installation (`LocalServerOptions.Release`) only for a release and a trial-feed package, and reports `development` and the title in `/api/info`.

**The update check and install** (`Server/Updates/`). `ReleaseFeed` asks `GET https://api.github.com/repos/zeusapps/switchyard/releases/latest` (8 seconds, drafts and prereleases ignored, `Retry-After` and the rate-limit headers kept), checks that the four files are at the official download address and the description's signature against the key built into the running version (`docs/release-signing-key.pub.pem`, embedded in the server assembly), and that the version is stable and newer. `ReleaseInstaller` downloads, checks the hash, extracts only `versions/<version>/` and checks every file, then `Installation.InstallStaged` moves the folder in and selects it under the gate. `UpdateManager` keeps the state, runs the check once a day (time of the last attempt and the last signed offer, with its bytes and signature so that it is verified again at load, are in `updates.json` in the data folder), and tells the interface about each change with `UpdatesChanged` over the live connection. The preference "Check automatically" is `automaticUpdateChecks` in the preferences, on by default.

Endpoints, all behind the session cookie: `GET /api/updates`, `POST /api/updates/check`, `POST /api/updates/install` (202; `DELETE` cancels), `POST /api/updates/notes` (opens the notes page of the current offer in the browser) and `POST /api/updates/restart`. Restart now starts the launcher with `--after <this process> --data-dir <this data folder>` and closes the window the normal way, so preferences and tabs are saved. It answers 409 with a sentence while any tab's write queue or network operation runs. The question about a typed commit message is asked by the interface, which holds the drafts.

**Tests never reach a network.** `UpdateOptions` (a property of `LocalServerOptions`) holds the repository, the public key, the HTTP handler and the launcher and window callbacks. Tests give it an in-memory handler (`FakeFeed`), a key pair made inside the run and recording callbacks. These are not settings of the user.

**Interface.** `withUpdates` (joined with `withAppInfo`, because `signalStore` takes at most 15 features) holds the state; the status bar shows the notice; the update panel (`layout/update-panel`) is an overlay of the command panel's kind. "Check for updates" and "Turn automatic update checks off/on" are commands. Whether Restart now is blocked is computed from the store's own record of writes and network runs (`update-restart.ts`), and the server checks again.

### Known limitations of releases and updates

- The launcher never updates itself and is 74 MB untrimmed.
- If the start marker cannot be written, a healthy new version is stopped after 60 seconds and undone.
- Restart now when the old window does not close within 30 seconds: the launcher starts the new version anyway, which hands its folder to the old window and exits; the update stays pending until the next real start.
- Windows only. macOS releases are step 13.

## Versions and builds

The assembly version is `Version` from `Directory.Build.props` plus the commit, for example `0.1.0 (58dc2e5)`, or `0.1.0 (58dc2e5, modified)` when the working tree has uncommitted changes or untracked files that are not ignored (`Directory.Build.targets`). Without git or outside a checkout it is the plain version. `scripts/build.ps1` produces the self-contained `win-x64` folder and zip.

### Packaged size

Measured on Windows on 2026-12-18 with `./scripts/build.ps1 -OutputDirectory <folder outside the checkout>`, which restores in locked mode and publishes `win-x64` self-contained without the `.pdb` files (the same command at every commit, each of the older ones in a detached worktree). The whole look-and-feel change (`e3f8e2a`, the start of step 5, to the current tree) added 1,627,606 bytes (1.43%) to a package of about 110 MiB, and 358,904 bytes (0.70%) to the zip. Phase 4 (`aacae86` to `aaaeca6`: the mascot's home, the steam moves and the app icon) added 135,126 bytes (0.12%), and 114,030 bytes (0.22%) to the zip. The current tree is `aaaeca6` with the later style edits, which changed no file size:

| | `e3f8e2a` | `aacae86` | current | Step added | Phase 4 added |
|---|---:|---:|---:|---:|---:|
| Folder total (339, 339 and 340 files) | 114,167,020 bytes | 115,659,500 bytes | 115,794,626 bytes | 1,627,606 bytes | 135,126 bytes |
| Zip (`Optimal`) | 51,101,767 bytes | 51,346,641 bytes | 51,460,671 bytes | 358,904 bytes | 114,030 bytes |
| `ZeusApps.Git.Server.dll` (holds the interface) | 2,852,352 bytes | 4,343,808 bytes | 4,380,160 bytes | 1,527,808 bytes | 36,352 bytes |
| `switchyard.exe` | 162,304 bytes | 162,304 bytes | 195,072 bytes | 32,768 bytes | 32,768 bytes |
| `switchyard.dll` | 48,128 bytes | 48,128 bytes | 80,896 bytes | 32,768 bytes | 32,768 bytes |
| `switchyard.ico` (new file) | none | none | 32,214 bytes | 32,214 bytes | 32,214 bytes |
| `ZeusApps.Git.Core.dll` | 206,336 bytes | 207,360 bytes | 208,384 bytes | 2,048 bytes | 1,024 bytes |

No other file changed size. The interface is embedded uncompressed in the server assembly, so its growth is the packaged growth: the server assembly grew by 1.53 MB, which is the new theme chunks (about 1.33 MB) plus the larger startup bundle (+181 kB). Outside the server assembly the folder grew about 100 kB: the icon accounts for about 96 kB (32 kB more in each of the two program files, whose images and managed `switchyard.dll` both grew by exactly 32,768 bytes, plus the 32 kB `switchyard.ico` copied next to the program) and Core for 2 kB. The zip grows less than the folder because the theme scripts compress well. The version string of the current tree read "modified" (it had uncommitted files); that does not change the size.

## Testing the window

`--no-window` runs only the server and prints the connect address, for Playwright. `--smoke-test` opens the real window, waits until the interface reports ready over the live connection, closes it and exits with 0, or 1 after 30 seconds. CI runs it on Windows and macOS, and the first runs passed on both. It shows that the window opens and connects, not how it looks. On macOS, CI also runs `scripts/macos-window-check.ps1`: it asks System Events for the window's position, sends one key press, and checks that the interface reported input (the line "The interface received input" in the app's log). If the hosted machine refuses System Events access, the script says why in a CI warning and the input check stays open until the trial on a real Mac. In the first run it was not refused: the script found the window on the main screen and the interface received the key press. Playwright uses the installed Edge on Windows and WebKit on macOS. The app has run on macOS in CI and was tried by hand on a real Mac (Apple silicon, Claude Code) on 2026-12-19; its follow-up is step 7b.

## Window host trial

Tried on Windows 11 with InfiniFrame 0.62.1 on .NET 10 (before Photino replaced it; the checks that depend on the library, such as the folder dialog, still have to be repeated with Photino), in a real window that was started by a throwaway program outside the repository. The program served a test page from its own local address and used the app's own window host class (then `InfiniFrameWindowHost`, now `PhotinoWindowHost`) to show it. The page and the program are not part of the product. Display scaling was 150 percent.

| Checked | Result |
|---|---|
| Folder dialog | The app's `PickFolderAsync` opened the system folder dialog (window class `#32770`, with the title that was passed). Closing the dialog from outside, as a cancel does, made the call return null. Choosing a folder was **not** tried, because it needs a person. |
| HTML drag and drop inside the page (`draggable`, `dragstart`, `dragenter`, `dragover`, `drop`, `dragend`) | Worked in the real window: the drop received the dragged data and the source received `dragend`. The input was sent through the browser's debugging port, so it was real browser drag handling in the real window, but not the operating system's drag loop. |
| HTML drag and drop with the real mouse | **Not done.** The test would have moved the user's mouse, and another program's window covered the test window, so the check that the pointer is over the test window stopped it before any input was sent. |
| Dragging a file from Explorer onto the window | **Not tried**; it needs a person. |
| Temporary files path | `SetTemporaryFilesPath` moves the WebView2 user data: after a run, the `EBWebView` folder was inside the data folder under `webview`, and no new folder appeared in the library's default location under the system temporary folder. |
| Window size and position | The library works in physical pixels and per-monitor scaling. A window saved at one display scale is restored at the same logical size on a screen with another scale. |

### Hand trial with Photino on Windows

The user tried the app's window host with Photino on Windows, in a Debug build, with a temporary trial panel (since removed). macOS was not tried then; it was tried on 2026-12-19.

- **Folder dialog:** it opened, the chosen folder's path came back, and Cancel returned no path.
- **HTML drag and drop from Explorer:** the drop zone highlighted while hovering and the page did not navigate away. A file, a folder and mixed items were each listed with their name, kind and size, and the `dataTransfer` type was `Files`.
- **No real path is exposed to the page:** `fullPath` was `/<name>`, `file.path` was not exposed, `webkitRelativePath` was empty, and `chrome.webview.getFileSystemPath` was not available.

Consequence: dropping a folder from Explorer cannot open it as a repository through the webview. The folder dialog is how repositories get opened. Dragging inside the app (for example branches, roadmap step 10) is unaffected. Catching a drop in the window host is an open question for roadmap step 2.

### Things that are easy to get wrong

- **The WebView2 runtime must be checked before the window library is called.** When it finds no runtime, the library downloads a setup program into the current folder and runs it, waiting without limit. The app asks the loader for the runtime first (`WebViewRuntime`) and stops with a message that says where to get the runtime. Tests and trials never reach the library's installer path.
- **Photino creates the native window only when `WaitForClose` starts.** The screens can be asked, and the saved position applied, only in the window-created handler; before that the library throws "The Photino window hasn't been initialized yet". The window's minimum size is in physical pixels on Windows, so the host asks for 800 by 500 logical units times the display scale.
- **The main thread must be an STA thread.** In a trial without `[STAThread]` the window opened but never loaded its page.
- **A GUI program is not waited for by a shell.** On Windows `switchyard` has no console: start it with `Start-Process -Wait -PassThru` to get its exit code. With `--no-window`, the connect address is printed only when standard output is redirected.

### Step 2 trial (Windows, 2026-12-10)

The user tried roadmap step 2 in the real window on Windows, with their own repositories.

- **Passed:** the folder dialog (choose and cancel); the graph, its scrolling and the details; the sidebar, including worktrees opening in tabs; search; live refresh from a commit made in a terminal; tabs, including reorder and restore after a restart; a second launch bringing the window to the front, both from a shortcut and from a terminal with a folder that then opened as a tab; a plain folder reported as not a repository; a separate data folder running separately.
- **Problems found, fixed in this round:** the open shortcut did nothing (it now listens in the capture phase and reads the physical key); the details panel did not scroll (it now scrolls on its own); a worktree whose tab was closed did not open again from the sidebar; the open button in the tab bar was not aligned with the tabs; and a quoted folder argument that ends with a backslash, as PowerShell tab completion writes it, arrived with a stray quote (on Windows the argument now loses a single trailing quote and trailing separator, which also cleans the path a second launch forwards).
- **macOS:** tried on a real Mac on 2026-12-19; what that trial left open is in [the macOS checklist](roadmaps/macos-checklist.md).
