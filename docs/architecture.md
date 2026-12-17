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
| `src/ZeusApps.Git.Core` | process runner, git version check, repository reading (`Repositories/`: identity, history, references, stashes, worktrees, status, search, `GraphLayout`), preferences, app name and version | nothing but .NET |
| `src/ZeusApps.Git.Server` | local server, access rules, live hub, the open repositories (`Repositories/`: `RepositoryManager`, `RepositoryTab`, endpoints, change watching), the embedded interface | Core, ASP.NET Core |
| `src/ZeusApps.Git.Desktop` | the `switchyard` executable: startup, shutdown, single instance, window host | Server, the window library |
| `ui/` | Angular interface and its browser tests (`ui/e2e`) | |
| `tests/` | xUnit tests | |

All projects target `net10.0`, so that Windows-only calls cannot slip in. Only Desktop references the window library, behind `IWindowHost`. The window host is replaceable: it opens a window, shows native dialogs and loads an address, and holds no product logic. The library is Photino, pinned to an exact version (`Photino.NET` 4.0.16). The trial below was made with InfiniFrame, which Photino replaces because InfiniFrame never starts the macOS event loop. The library's own log is switched off, because it prints the connect address, and its defaults for certificate errors and browser permissions are switched off too.

The display name, Switchyard, is defined once in `AppInfo` and sent to the interface. The executable is `switchyard`; namespaces and the data folder stay `ZeusApps.Git`.

## Connecting the window

1. The server listens on `127.0.0.1` with a free port.
2. The host opens `/connect?token=...`. The token works once and expires after 60 seconds.
3. The server answers with an HTTP-only, `SameSite=Strict` cookie whose name contains a random ID of the run (cookies are shared between ports of one address), and redirects to `/`.

Every endpoint needs that cookie unless it is marked `PublicEndpoint`. Only the connect exchange and the embedded interface files are marked public; a request that matches no endpoint needs the cookie too. The server also checks `Host`, `Origin` and fetch metadata, and sets a content security policy that allows only the app itself. Secrets live in memory and never in logs or process arguments. The live connection accepts only WebSockets without negotiation.

## Data

Preferences are one JSON file in the data folder (`ZeusApps.Git` under local application data, or `--data-dir`), with the logs and the webview's files. The interface saves them through the server, because the port, and so the browser's own storage, changes at every start. Unknown fields written by a newer build are kept. Known limitation: on macOS the webview keeps its own data (cookies, cache, local storage) in the user's Library folder, not in the data folder, so deleting the data folder does not clear it.

## Repositories

The backend owns the open repositories; the interface mirrors them (decision 1 of the change that built this, `browse-repository-graph`).

- **Repository model.** `RepositoryManager` (Server) keeps the list of open tabs, their order and the active one, saves them in preferences (`openRepositories`, `activeRepository`) and pushes the list over the live connection after every change and to every new connection. Each tab is a `RepositoryTab` with an ID that lives until the app ends, a state (`Ready`, `Missing`, `Error`, with git's own message) and, when ready, an `OpenRepository` (Core). Opening runs `git rev-parse` once to find the top folder, the git folder and the common folder; a bare repository, a git folder, a missing folder and a folder outside a working tree are refused. Two paths are the same tab when they are equal ignoring case. Folders arrive from the folder dialog (through a callback that Desktop fills; absent with `--no-window`), from the command line and a second launch, and by path from tests.
- **Snapshot.** A tab reads its history when the interface first asks for the graph, references or search, not when it opens. One `git log` over branches, remote branches, tags and `HEAD` (with the stashes merged in by time) gives the rows. The log is parsed as it arrives from git, decoded from UTF-8 in whatever pieces the pipe delivers (`CommitStreamParser`), so the whole output is never held; a hash, an author name and an email are one string each for the whole read, shared by the rows and by the rows that name them as parents. Before the log starts, `for-each-ref`, `HEAD`, `stash list` and `worktree list` run side by side and must all finish; `git remote` and `git status` run beside the log, and a failing command fails the read with git's message and ends the others. `GraphLayout` (Core, a pure function with its own unit tests) assigns each row a column, a colour and the lines to the next row; a line is one packed int (from column 13 bits, to column 13 bits, colour 3 bits, dashed 1 bit), also on the wire and in the interface. A column beyond 8,191 is drawn at 8,191 (known limitation, not a case that occurs). A row sends only what the graph shows: hash, author name and time, subject, body preview (200 characters), labels and its lines; parents and the committer time stay in the snapshot, and the details panel reads the commit summary. The result is one immutable snapshot with a version number. The interface asks for pages of 200 rows and quotes the version; a page for an older version answers 409 `staleSnapshot`. Snapshot reads use `GIT_OPTIONAL_LOCKS=0`, so they do not rewrite the index or trigger the watcher. The full message of a commit is read on demand for the details panel.
- **Search.** Author name, email and a hash prefix are matched in the snapshot; the message is matched with `git log -i -F --grep`. Each request is cancelled when the next key press arrives, which ends its git process.
- **Change watching.** Each ready tab has its own `FileSystemWatcher`s on its working tree, git folder and common folder (so a commit in one worktree notifies every open tab of that repository). Events under `objects` and `*.lock` files are dropped; the rest is collected until 300 ms of quiet, or at most 2 s after the first. Then cheap checks (`for-each-ref` and `HEAD`, `stash list`, `worktree list`, `status`, run at once) are compared with the last ones. A difference reads the snapshot again, reusing the check's references, `HEAD` and stashes instead of running them again (only if one was read) and sends `RepositoryChanged(id, version, parts)` with the parts `graph`, `sidebar` and `status`. A watcher error or overflow runs all checks, and so does the window coming back to the foreground (`POST /api/repositories/{id}/check`). A failed refresh keeps the last good snapshot and shows git's message on the tab.
- **Changed files and diffs.** A target is a commit, stash, staged or unstaged working tree, or a comparison of two commits. Git produces the file list and each file's whole-context patch; the backend parses raw status, counts, paths, line kinds and special kinds such as binary, mode-only and symbolic-link changes. A working-tree diff points `GIT_INDEX_FILE` at a temporary copy of the real index, because `git diff` may refresh index stat data even when `GIT_OPTIONAL_LOCKS=0`. Git can refresh this disposable copy without writing the user's index. A text diff larger than 5 MB is not read until the user asks to show it. Files larger than 1 MB or with lines over 5,000 characters are shown without syntax highlighting.
- **Raster image previews.** When a file diff is opened, the same authenticated response may include the old and new sides as base64 data with a media type verified from PNG, JPEG, GIF or WebP signatures. Each side is read independently and capped at 5 MiB; oversized, missing, unreadable or unsupported sides keep their size summary and have no preview. Blob sides are read by object ID and only for regular file modes. Working-tree sides are opened only after rejecting symlinks in every path component. The interface renders local `data:` image URLs in a checkerboard viewer, labels each side and size, and replaces a failed image decode with a per-side unavailable message. It does not interpret repository markup or request remote image content.
- **Highlighting and diff view.** Shiki runs in a web worker through its core and JavaScript regular-expression engine, without WebAssembly. File grammars load on first use; light and dark themes return both colors in one tokenization of the whole file. Tokens are rendered as text bindings, never inserted as HTML. The diff view is a fixed-row-height virtual list with unified and side-by-side layouts, line numbers, change markers, three context lines and folds for the remaining unchanged runs. Changed words are marked within replaced lines. The theme contrast test checks ordinary, added, removed and word-mark backgrounds.
- **Rendered Markdown diff.** Eligible Markdown text diffs offer Rendered and Source; the rendered preference is separate from the remembered source layout and whitespace filter. `markdown-it` parses both full sides in a lazily created module worker. The worker produces a bounded plain document model, which standalone components render with text bindings; repository HTML is disabled, links and images are inert, and no document URL or raw markup enters the DOM. A block ends at its last non-blank source line, so a blank separator that changes with a neighbor never marks an untouched item, and in a quoted numbered list a `>` separator added or removed between items stays unmarked in the same way while the list has another change. Passage pairing follows source context and order: blocks that contain the same surviving non-blank context line pair first, changed or not (when each side has a unique owner of it), then the remaining changed blocks inside each diff gap; a lone rewritten paragraph, heading, cell or row in a gap pairs however little text it keeps, blocks are scored by shared words both with and without their nested lists, so an item edited while it gains or loses nested items stays one item, and corresponding list items or rows pair in order next to unrelated additions, retaining removed structures, which stay between their paired siblings and surviving context lines (directly after a merged block they cannot sit inside), and ambiguous old/new groups. A list number is not a source difference: blocks are compared with their ordered-list numbers, the indentation that moves with the item's text column (never a tab or non-breaking space, never a space the number does not explain; a line with only spaces keeps them) and the box of a task that shows a task state set aside, so an item that only takes another number stays unmarked, and a list whose numbers are the only difference is one change with a note (a changed delimiter or marker style, a moved tab, a lazy continuation, a ticked box with no text is still a change), and the numbers shown are the new list's. Inside two numbered lists, and inside two paired numbered items, blocks are paired in this order: by surviving context lines (a separator of only `>` and spaces, and a line that only opens or closes a code fence, pair nothing there; separators after an item do not count when items are compared), then blocks that read the same, in order and as many as possible, matched from both ends first and never across another pair, then the blocks left between two pairs by shared words, whichever Git gap they are in, and, for the parts of an item only, as many old as new parts left between two pairs, in order; a list in which no item reads the same keeps the pairing by Git's gaps, and blocks that read the same pair their parts one to one. So an item inserted, removed or edited in a list with blank lines between its items is usually one change, its renumbered neighbors stay unmarked, and an item that gains, loses or shifts a paragraph shows only that paragraph. A block that Git did not flag, whose lines went to a block paired with an equal one, is shown as removed or added; one whose text is drawn elsewhere is not. Two items that swap across an unchanged item count as two moves. Identical lines that Git flags are a change only where the final newline differs. A passage marked Changed with nothing marked inside it (a re-aligned table, a blank line in a quote, a loose list made tight, a fence language, a table alignment, a code block whose versions differ only in whitespace they both show alike) carries a note under it that shows the old and new source as two labeled parts of real lines, centered on the first line that differs (blank lines and whitespace-only lines spelled out, a trailing space shown as a dot and a trailing tab as an arrow, spacing kept, a long line cut around its difference, omitted lines counted); inline excerpts and notes quote the file, never the form used for comparison. A table sets aside only a row that differs in its cell padding: a row whose formatting, image or text changed stays its own stop and the table's note, shared by its re-aligned rows, starts at it. A note is never a stop, is not copied, scrolls inside itself instead of wrapping, and for a list sits inside a frame that carries the change's outline and position; a task's first paragraph draws its own note. A final-newline difference is attached only to a passage that draws its own text, and to an earlier passage only when that passage ends the old or the new file, and otherwise, a code block included, becomes its own passage. Three differences are not marked and are accepted: a task box inside code that starts on the first line of a list item, `[x]` against `[X]`, and a space that moves from one side of a `>` to the other, in code and in quotes, only while both sides keep a space. Numbered lists count from the first number of their source on each side: the model gives every item its number (an item removed from the new version keeps its old number), as a validated integer. Matched paragraphs are compared word by word with the same tokenizer as the source view, then regrouped for reading: edits separated by at most two unchanged words of at most four characters merge into one removed run followed by one added run, and a paragraph of at least eight words that keeps less than 40% of its longer side's non-space characters and less than 65% of its shorter side's (so one that only gains or only loses text keeps its inline edits; 65% sits above the most a random unrelated pair kept, 58% in 2,000 generated pairs, and below the least a gain-only pair kept, 67% in 1,438) is shown as the whole old paragraph removed followed by the whole new paragraph added (constants in `markdown-preview.ts`, tests in `markdown-preview.spec.ts`; the thresholds were tuned against synthetic fixtures, not measured on real documents). Rendered shows a whole added or removed passage with the code view's single fill colour and a compact sign; words are marked only inside an edited paragraph. Each sign is centered on the passage's first text line, placed by two lengths that the passage kind sets (where that line starts and how tall it is), so it follows the text whatever the font size or margins; list items reserve one sign slot per level, so list markers stay in one column. The current change stays current while any part of it is in the document's visible area, so the scroll that Next, Previous, opening a file, Source or a refresh causes never changes it; once it has left the view, the first change in view (after it left above) or the last one (after it left below) becomes current, and with none in view it stays. An overview strip beside the scrollbar marks each stop, measured from the rendered element positions after every resize or content change. One passage is one navigation stop, and source navigation uses its line range, expanding folds or choosing the nearest visible line when filtering hides it. Preview input is capped at 1 MiB and 10,000 lines per side; output is capped at 10,000 nodes, alignment at one million cells per pair, and worker processing at five seconds. Exceeding a limit or a worker error leaves the diff in Source with a reason; the existing 5 MB diff confirmation still applies first.
- **Refreshing working-tree changes.** Each status refresh fingerprints Git's `--porcelain=v2` records together with the size and modification time of every changed or untracked file. The porcelain records catch index-only transitions such as staging an already modified file; file attributes catch content edits that leave the status record unchanged. No file contents are read for this check. When the fingerprint changes, the file list and open working-tree diff are reread, and the diff restores the top visible new-side line. If a staged or unstaged file is no longer changed, the open diff remains and says that there are no changes any more. Immutable commit, stash and comparison diffs are not reread; they close only when a selected hash disappears.
- **Single instance.** Desktop owns a named pipe whose name is a hash of the resolved data folder (`CurrentUserOnly`). A second launch connects, receives the owner's process ID (on Windows it calls `AllowSetForegroundWindow` with it), sends its folder, and exits with 0. The owner brings its window to the front (`SetForegroundWindow` on Windows, `activateIgnoringOtherApps:` through the Objective-C runtime on macOS, which a real Mac has not tried yet) and opens the folder through the code the folder dialog uses. A folder that cannot be opened is kept as `RepositoryOpenFailed` and sent to each new connection until the interface confirms it.
- **Startup order.** Desktop first tries to own the pipe, before the log is opened, so a second copy leaves no trace in the first copy's files. Then come the log, preferences, the window host object (before the server, so the server's folder dialog callback can reach it), the server (which restores the remembered tabs), the folder from the command line (added after the remembered tabs, so it becomes the active one), the pipe listener, and last the window or, with `--no-window`, the wait for standard input to close.
- **Photino's window lifetime.** The native window exists only between the start of `WaitForClose` and its return. The host keeps the window in a field that is set in the window-created handler and cleared when the message loop ends; `Close`, `BringToFront` and the folder dialog use it and do nothing (or refuse) while it is null, and native calls run on the window's thread through `Invoke`. Placement, screens and the saved bounds are touched only after creation and before closing. The closing handler saves the placement and never cancels the close.

## Interface

```
ui/src/app/
  app/          arranges the areas
  core/         ApiClient, RepositoryService (HTTP) and LiveConnection (SignalR): the only code that talks to the backend;
                themes/ holds the color themes (list, mapping, contrast, style sheet) and has no dependency on the store
  state/        AppStore, made of with-app-info, with-git-status, with-preferences, with-color-themes, with-connection,
                with-repositories, with-graph, with-references, with-changes, with-diff, with-search, with-overlay
                and with-mascot (search and overlay are joined in one feature because signalStore takes at most 15)
  layout/       tab-bar, workspace, sidebar, main-view, details-panel, graph, file-list, diff-view,
                git-missing, status-bar, command-panel, overlays and mascot
  shared/       resize-handle, theme-picker and mascot (MascotArt, the drawing): inputs and outputs only;
                menu-target, the directive that marks a menu item, and platform helpers
```

- Container components inject `AppStore`; presentational components use only `input()` and `output()`. The rules are decision 12 of the roadmap.
- The store's state is protected and derived values are `computed`. Each feature is independent: a failing git check shows its own state and does not stop the live connection, which also tells the backend that the interface is ready.
- The repository features hold per-tab data keyed by the repository ID, so switching tabs shows cached data at once. `withRepositories` mirrors the backend's tab list (a list is applied only when the live connection pushes it) and opens, closes, activates and reorders tabs through requests. `withGraph` holds the snapshot version, the row count, the cached pages, the selection and the top visible row. `withReferences` holds sidebar data and collapsed sections and folders. `withChanges` holds the selected target, file list and tree state; `withDiff` holds the open diff, folds and returned highlight tokens. `withSearch` holds the search box, matches and current result.
- **Keeping the place.** The graph remembers the selected hash and the hash of the top visible row. When a new snapshot arrives, it finds both by hash (`graph/lookup`) and scrolls so that the same commit stays at the top; at the very top it stays there so new commits show. A selection whose commit is gone is cleared, and the search runs again against the new snapshot. A tab in the background drops the part a notice names and reads it when it becomes active.
- **Graph (`layout/graph`).** A virtual list with a fixed row height (`@angular/cdk/scrolling`). Each row draws its own small SVG from the layout of its row; only rows near the visible area exist in the document. Columns: labels, graph, date, message. The uncommitted changes row is drawn above row 0 and connects to the `HEAD` row. The backend joins a local branch with its upstream at the same commit into one label.
- **Sidebar (`layout/sidebar`).** One tree of local branches (folders built from the names), remotes, worktrees, stashes and tags, with ahead and behind counts, a filter, and keyboard navigation. Choosing a branch, tag or stash jumps to its commit; a worktree opens as a tab. Collapsed sections and folders are saved per repository in preferences (`sidebar-state`).
- Preferences load before the first paint (an app initializer waits for them). A change applies at once and is saved after 300 ms without further changes, so a drag makes one request. A failed save shows "Settings not saved" in the status bar and keeps the running value; it is saved again with the next change or when the connection returns.
- Themes are CSS custom properties in `ui/src/styles/_tokens.scss`, adapted from WorkLog. "System" sets no attribute, so the style sheet follows the operating system by itself; light and dark set `data-theme` on the document. `color-scheme` makes native controls and scrollbars match. A unit test keeps text at a contrast of 4.5:1 or more.
- **Color themes.** `shiki/themes` supplies the list of IDs, names, modes and lazy loaders. The backend checks the form of `lightTheme` and `darkTheme` and keeps unknown IDs. For an unknown ID, a theme of the wrong kind or a failed load, the window uses Switchyard's built-in colors for that mode.
- **Startup color.** The interface build runs `mapTheme` for every bundled theme and reads Switchyard's two page colors from `_tokens.scss`. The server embeds this table separately from public assets. Only a signed-in document gets a temporary style for the saved mode, with a media query for system mode. Only colors from the build enter that style. The initializer removes it once the active theme is ready. The other mode loads in the background.
- **Theme mapping.** `mapTheme` blends transparent colors, derives missing colors and adjusts text lightness against the backgrounds in `color-pairs.ts`. Graph lanes reach 3:1 on graph rows and initials use whichever of black and white has higher contrast. `ThemeService` writes the mapped properties for both modes to one style element with the selectors of the built-in sheet. The content security policy already permits inline styles.
- **Syntax colors.** The worker receives each theme file once in a separate message before the first request that names it. Switchyard uses its existing GitHub replacements. For other themes the view corrects the token color on each actual line or word background. Preview changes reach the highlighter after 150 ms of stillness. `recolorDiffs` updates open diffs in place.
- Sizes and control styles are in one file, `ui/src/styles/_controls.scss`: custom properties for text (11, 12, 13 and 18 px), control height (24 px), corners (4 and 6 px) and spacing (4, 8, 12, 16 px), and the mixins for a plain button, a quiet button, an icon button, a switch group, a section heading and a text field. Components include the mixins and keep their own templates; rendered Markdown and code keep their own sizes, and the fixed row heights of the graph (26 px) and the diff (20 px) stay as they are. In the graph, a merge commit is a node of radius 5 without initials (it has more than one line leaving its own column), and a stash is a dashed dull node with a stash icon. In the details panel the summary card gives up height first (its expanded details shrink to a few lines, then the card scrolls) while the files keep a flex basis of half the panel, so the files keep half of it for any height of the summary; `coAuthorsOf` reads the `Co-Authored-By` lines of the message.
- The layout copes with a window smaller than the 800 by 500 that the host asks for: limits shrink in proportion, and the main view keeps room.
- The live connection retries with growing delays (0.5 s doubling up to 15 s) and never gives up. When it returns, the store reads the app info and git status again.

## Mascot and outside changes

`withMascot` derives the pose from the active tab, connection, Git check, history and search, with the priority problem, reaction, reading, searching, napping (no repository open) and resting. Long reads and searches get their pose after 400 ms. A completed search with no results can trigger one shrug after 600 ms of quiet typing, and only once for each text and tab. A reaction ends when the window becomes inactive and is dropped during a move.

The place is separate from the pose. The wanted place is derived from one fact, whether a repository is open: home (the strip at the bottom of the sidebar) or the empty main view. The shown place follows it through a small state machine, `idle`, `leaving` (0.55 s) and `arriving` (0.7 s). Nothing waits for it. A new target cancels the timers and arrives at the newest place. The leaving part is skipped when the old place has disappeared (the empty main view), and there is no steam at the first display, in calm mode, with reduced motion or while the window is inactive. `layout/mascot` takes its place as an input and shows the figure and its steam, at home only the lantern while the figure is in the main view, or nothing, so at most one figure exists. `shared/mascot` (`MascotArt`) is the drawing, which knows only the pose and whether it may move. The steam is a separate drawing in plain colors, so it shares no paint with the figure.

The home strip is 130 px at the bottom of the sidebar, outside the scrolling list, and it is a size container: it is left out below 180 px of sidebar width or 270 px of height. The figure is 124 px wide at any sidebar width and 216 px in the main view. The status bar and details panel hold no mascot, and the status bar is 24 px high.

The button keeps pointer focus where it was and also works by keyboard. The drawing is hidden from assistive technology, and every message says in text what the pose shows. A view too small for both the text and the drawing keeps only the text.

The existing debounced repository notice includes whether the history's commits or stashes changed, and the current file count when the working tree changed. First reads and reconnects do not make notices. Inactive tabs still drop stale data, and only the active tab contributes notices. A second burst joins the notice that is shown or waiting, keeping the newest file count; a count of zero is not named when something else changed, and a clean-up alone says that no uncommitted changes are left. The window holds one combined notice while inactive and displays it for ten seconds on return. A new burst can start a fresh ear perk. A problem pose takes precedence.

Motion uses only `transform` and `opacity`. Each pivot is in drawing coordinates, because with `transform-box: view-box` Edge and WebKit measure from the origin of those coordinates. At rest the drawing does nothing but wait for a timer: after a pause of 4.5 s (resting) or 6.5 s (napping) it starts the next gesture (a blink, the tail, an ear, a breath or a swing of the lantern; for the nap a breath and the drifting z), each lasting 0.3 to 1.6 s, and the attribute that starts it is cleared again. Reading and searching may animate until the work ends. The timer stops while the window is hidden or inactive and in calm mode or with the system's reduced-motion setting, and the global reduced-motion rule is not enough for an endless animation, so the drawing has its own.

### Mascot startup size

The Windows production interface grew from 683,926 raw bytes at `aacae86` to 716,200 bytes (`ng build` "Initial total": main 709.94 kB and styles 5.35 kB; 165.17 kB estimated transfer), an increase of 32,274 bytes (4.7%). The drawing is part of the main bundle: a deferred chunk saved 12.8 kB of startup code at the cost of 8.5 kB overall and an empty button until it arrived, so it was removed. The steam, the lantern and the home strip are templates and styles in the same bundle.

### Mascot processor time

Measured on Windows on 2026-12-17 in the real desktop window (the foreground window, WebView2, a Release build), with a disposable Git repository (resting at home, nothing selected) and with an empty data folder (napping, no repository open). The probe summed the processor time of Switchyard and its WebView2 process tree at both ends of each sample, 15 s apart (18.1 to 19.4 s including the process queries), with nobody touching the window. "Moving" is the gestures started by the timer, "still" is calm mode, and "absent" is the mascot removed from the page. Three samples each; each mode was a fresh start. The figures are the median in milliseconds of processor time per sample, with the range.

| Mascot | Moving | Still | Absent |
|---|---:|---:|---:|
| Resting at home (124 px) | 781 ms (609-1375) | 156 ms (47-469) | 141 ms (78-313) |
| Napping in the main view (216 px) | 1,391 ms (1,234-1,438) | 234 ms (0-234) | 203 ms (156-344) |

An endless animation costs far more than the same gesture started by a timer. The first version, with a gesture every 1.7 s, took a median of 3,656 ms resting and 5,563 ms napping; a gesture that is always running costs about 35% of a core in the component alone, and a pause costs nothing. The cost follows the display: each drawn frame takes about 2 ms of processor time over all processes (about 80% of it in the GPU process), so one second of motion costs about 350 to 400 ms on the 180 and 240 Hz displays measured, and a 60 Hz display should need about a third of that (not measured). The gestures are now 0.3 to 1.6 s long with 4.5 s (resting) or 6.5 s (napping) of stillness between them. Longer pauses are the lever if this proves too much: the napping figure at 216 px costs more for each second of motion than the resting one.

### App icon

The raccoon is the program file's icon (`ApplicationIcon`, from `src/ZeusApps.Git.Desktop/Assets/switchyard.ico`, which holds the 16, 24, 32, 48, 64 and 256 pixel images), the window's and the taskbar's, the page's and the one beside the name in the top bar (`ui/src/favicon.svg`, the simplified drawing, hidden from screen readers). The window library takes its icon from a file, so the build copies the `.ico` next to the program, also when publishing, and `PhotinoWindowHost` passes it only on Windows: the library has no window icon on macOS. A missing file leaves the default icon. The `.icns` file waits for the app bundle in step 13.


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
- An un-ignored working tree with 10,000 untracked files can add about 366 ms to a status check while the watcher records file attributes. Most repositories list far fewer untracked files.
- `core.splitIndex` has not been measured. Git may create a new `sharedindex.*` file in the repository when it refreshes the private index copy.

## Rules for later steps

- Reads are requests. They stop when the request stops.
- Writes and network commands are started by a request that returns at once. They belong to the repository's queue, keyed by git's common folder so that all worktrees share it, and report progress and results over the live connection. Cancelling a write is an explicit action.

## Versions and builds

The assembly version is `Version` from `Directory.Build.props` plus the commit, for example `0.1.0 (58dc2e5)`, or `0.1.0 (58dc2e5, modified)` when the working tree has uncommitted changes or untracked files that are not ignored (`Directory.Build.targets`). Without git or outside a checkout it is the plain version. `scripts/build.ps1` produces the self-contained `win-x64` folder and zip.

## Testing the window

`--no-window` runs only the server and prints the connect address, for Playwright. `--smoke-test` opens the real window, waits until the interface reports ready over the live connection, closes it and exits with 0, or 1 after 30 seconds. CI runs it on Windows and macOS, and the first runs passed on both. It shows that the window opens and connects, not how it looks. On macOS, CI also runs `scripts/macos-window-check.ps1`: it asks System Events for the window's position, sends one key press, and checks that the interface reported input (the line "The interface received input" in the app's log). If the hosted machine refuses System Events access, the script says why in a CI warning and the input check stays open until the trial on a real Mac. In the first run it was not refused: the script found the window on the main screen and the interface received the key press. Playwright uses the installed Edge on Windows and WebKit on macOS. The app has run on macOS in CI but has not been tried by hand on a real Mac; that trial is at milestone C.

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

The user tried the app's window host with Photino on Windows, in a Debug build, with a temporary trial panel (since removed). macOS was not tried; that waits for milestone C.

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
- **macOS:** the real-window parts are not verified yet; that waits for milestone C.
