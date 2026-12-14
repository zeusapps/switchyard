# Design

## Context

See proposal.md for the motivation and the specs for the required behavior. Step 2 left these pieces to build on (see [architecture](../../../../docs/architecture.md)):

- `GitClient` runs git with argument lists, can stream output, and runs reads with `GIT_OPTIONAL_LOCKS=0`. `GitCommands` holds the argument lists.
- The commit summary is read on demand (`GET /api/repositories/{id}/commits/{hash}`) and gives the parents. Nothing about a commit's files is read yet.
- The change watcher runs cheap checks after file events and sends `RepositoryChanged(id, version, parts)` with `graph`, `sidebar` and `status`. The status check compares `git status --porcelain=v2` output.
- The details panel shows the summary only. The uncommitted changes row is drawn but cannot be selected. The main view shows the graph or a tab's problem.
- `AppStore` is made of `with<Name>` features keyed by repository ID. Preferences keep unknown fields.
- The content security policy is `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'`. A worker loaded from the app itself is allowed; WebAssembly is not.

## Goals / Non-Goals

**Goals:**
- One reading model of "a set of changes" (a commit, a stash, a working tree group, a comparison) that step 4 reuses for Markdown and step 6 extends with staging.
- Git decides what changed. The interface does not compute its own line diff.

**Non-Goals:**
- Caching file lists or diffs in the backend. Commits are immutable and each read is a short git process; the interface keeps what it has shown.
- Encodings other than UTF-8. Other text is decoded with replacement characters (known limitation).

## Decisions

### 1. A change target names what is compared

Every changes and diff request carries a target, one of:

| Target | Left side | Right side |
|---|---|---|
| `commit` (hash) | first parent, or the empty tree for a root commit | the commit |
| `stash` (hash) | the stash's first parent (the commit it was made on) | the stash's working tree commit, plus its untracked files commit (third parent) when there is one |
| `unstaged` | the index | the working tree, plus untracked files |
| `staged` | `HEAD`, or the empty tree before the first commit | the index |
| `compare` (base, other, sinceSplit) | `base`, or the merge base of the two when `sinceSplit` | `other` |

Conflicted files are part of the `unstaged` answer, flagged from `git status` (`u` entries), and their diff is the working tree file against `HEAD`, which shows the conflict markers.

The backend accepts only full hashes (40 or 64 hexadecimal characters) for commits, so no request value can become a git option or a revision expression. The interface always has full hashes from the snapshot. Paths are passed after `--`.

*Alternative:* one endpoint per kind. Rejected, because the list, the diff and the refresh rules are the same for all of them, and step 6 adds actions per target, not new readers.

### 2. Listing changed files

One `git diff` (or `git diff-tree --root -r` for a root commit) per side pair with `--raw --numstat -z -M -C --no-ext-diff --no-textconv` (see decision 12 for `-C`) and the target's two sides. `--raw` gives the old and new mode, the old and new blob IDs and the status letter with the rename score; `--numstat` gives the line counts and `-`/`-` for binary files. `-M` turns on rename detection with git's default similarity, also in `diff-tree`, which does not detect renames by default. The two records for one file are joined by path.

- **Merge commit:** the left side is the first parent explicitly, so the list does not depend on `diff-tree`'s handling of merges.
- **Stash:** tracked changes from the stash's first parent to the stash commit. Untracked files from `git diff-tree --root -r` of the third parent, all marked untracked.
- **Unstaged:** `git diff` (index against working tree) plus the untracked files from `git status --porcelain=v2 -z --untracked-files=all`. Their line counts come from reading the file: binary when its first 8,000 bytes hold a NUL byte (git's own rule), otherwise its number of lines.
- **Staged:** `git diff --cached`.
- **Compare:** `git diff A B`, or with `sinceSplit` `git merge-base A B` first. No common ancestor is reported as such, and the interface disables the switch. With several merge bases git's first one is used, as `git diff A...B` does.

The answer is a list of entries (status, path, previous path, old and new mode, old and new blob IDs, added and removed counts or binary, untracked or conflicted flag) and the totals. The interface builds the tree from the paths. A list of 5,000 entries is a few hundred kilobytes, so it is sent whole.

### 3. Reading one file's diff with the whole file as context

A file's diff is one `git diff --no-color --no-ext-diff --no-textconv -M` over the target's sides with the file's paths after `--` (both paths for a rename, so rename detection sees them), and a context larger than any file (`-U` with the largest value git accepts, checked by the developer). With that context, the patch holds every line of the file once: unchanged lines as context, and the removed and added lines in place. Both versions of the file can be rebuilt from it, so one git process gives the changes, the hidden context for "show more" and the text to highlight. `-w` is added when whitespace is ignored. Untracked files use `git diff --no-index` against the null device, so they come in the same format.

The backend parses the patch into a header (old and new mode, blob IDs, rename, binary, the "no newline at end of file" marks) and the lines, sent as two parallel arrays: a string of line kinds (context, removed, added) and the texts. Line numbers follow from the kinds, so they are not sent.

Special cases are recognized in the backend and sent as a `kind` with what the interface needs to describe them (spec "Files that are not shown as text"):

- binary: git prints "Binary files differ"; the sizes come from `git cat-file -s` of the blob IDs, or the file's size for the working tree;
- mode only: the raw modes differ and the patch has no lines;
- symbolic link (mode `120000`): the patch's single line is the target;
- submodule (mode `160000`): the commit IDs from the raw entry;
- line endings only: the removed and added lines are equal once a trailing CR is ignored; the endings are named from the two sides;
- empty file added or deleted: no lines.

*Alternative:* send both blobs and diff them in the interface. Rejected: it would ignore the user's diff settings and filters, disagree with the file list on renames and whitespace, and need a diff algorithm in the interface that is fast on large files.

### 4. Size limits

A file's diff is read without being asked only when neither side is larger than 5 MB. The sizes are known before reading from the blob sizes (`git cat-file --batch-check` on the two blob IDs) or the working tree file. Above it, the answer says `tooLarge` with both sizes, and the interface offers "Show anyway", which repeats the request with `force`. 100,000 lines of ordinary code are about 4 MB, so the spec's long file is within the limit.

Highlighting is off for a file above 1 MB or with a line longer than 5,000 characters, and the diff says so. These are the usual cases where TextMate grammars get slow: minified and generated files.

### 5. Syntax highlighting with Shiki in a worker

Shiki highlights with the same TextMate grammars as VS Code, which matches what the user reads in their editor. It is used through its fine-grained modules (`shiki/core`, the JavaScript regular expression engine, and one import per language and theme), so the bundle holds only what is listed and needs no WebAssembly, which the content security policy does not allow.

- **Languages:** C#, TypeScript, JavaScript, JSON, HTML, CSS, SCSS, XML (also `.csproj`, `.props`, `.targets`, `.slnx`), YAML, Markdown, PowerShell, shell, Python, SQL, C, C++, Go, Rust, Java, TOML, INI, Dockerfile and diff. Each grammar is loaded the first time a file needs it. The file name decides the language; anything else is plain text.
- **Worker:** the highlighter runs in a web worker owned by a `Highlighter` service in `core/`. It highlights the old and the new version of the file as whole texts, so state such as an open block comment carries across hunks, and returns per-line tokens. The diff shows plain text first and colors lines when the tokens arrive. A newer request cancels the result of an older one.
- **Themes:** one light and one dark theme, as Shiki's dual themes, so a token carries both colors and the current theme picks one without highlighting again. The developer picks a pair whose colors keep a contrast of 4.5:1 on the diff's backgrounds (unchanged, added and removed); the existing contrast test is extended to them.
- **Rendering:** tokens are rendered as text in elements with property bindings. Nothing is set through `innerHTML`, so file content cannot become markup (roadmap decision 8).

*Alternative:* highlight.js. Smaller and synchronous, and its classes would map to the theme tokens, but its grammars are less accurate and it highlights line by line here, which breaks multi-line comments and strings. Prism has the same limits.

### 6. The diff view

The diff is a virtual list with a fixed row height on `@angular/cdk/scrolling`, as the graph is, so 100,000 lines cost no more than 40. Lines do not wrap, which keeps the row height fixed.

The rows are computed by pure functions with their own unit tests:

- **Rows from lines:** context, removed and added lines with their old and new numbers. For side by side, within each run of removed lines followed by added lines the n-th removed line faces the n-th added line, and the longer side faces empty cells.
- **Folding:** runs of unchanged lines farther than three lines from a change become one fold row. Each fold remembers how many lines the user has opened above and below it (20 at a time) or whether it is fully open. "Whole file" opens every fold.
- **Changed words:** for each pair of a removed and an added line, both are split into words, spaces and punctuation, and a word-level LCS marks the differing parts. Pairs with lines over 1,000 characters, or with less than a third in common, keep the whole-line mark only, because word marks there are noise.

The side-by-side layout is one list of row pairs, so both sides share the vertical scroll; both sides share one horizontal scroll offset. Line numbers and markers are drawn with `user-select: none`, so copying a selection takes only the code (spec "Copying from a diff").

When a diff is open, the main view shows the diff view instead of the graph. The graph view stays in the document, hidden, so it keeps its scroll position and needs no lookup when the diff closes.

### 7. Comparison selection

The graph's selection gains an optional second hash. Ctrl+click (Cmd+click on macOS, through the existing platform helper) on a graph row or on a sidebar branch, tag or stash sets it; the sidebar resolves the entry to its commit as it already does when jumping. The base is the side with the larger row index in the current snapshot, so the older one by graph position, and swap flips an explicit flag. The comparison target is built from these values (decision 1).

### 8. Refresh

Commits, stashes and comparisons are immutable, so their lists and diffs are never read again; the existing graph refresh only checks that the selected hashes still exist (spec "Keeping the user's place"), and ends the comparison or closes the diff when one is gone.

Working tree targets are read again after a `status` change notice. The status check alone misses one case: editing a file that is already modified does not change `git status --porcelain=v2` output. The check therefore also records the size and modification time of each file that status lists as changed or untracked, and a difference counts as a status change. It reads file attributes only, no content, so it stays cheap; the uncommitted changes row is unaffected.

After a reread, the open working tree diff keeps the new-side line number of the top row in view. When the file no longer has changes in its group, the diff stays open and says so (spec "Refreshing working tree changes").

### 9. Interface state

The store gains two features, following roadmap decision 12:

| Feature | Holds |
|---|---|
| `withChanges` | per tab: the current target (from the selection), its file list or git's message, the chosen file, collapsed folders; the file list mode |
| `withDiff` | the open diff (target and paths), its lines or special kind, folds, the whole-file and force switches, the highlight tokens; the layout and whitespace settings |

`withGraph` gains the second hash, the swap flag and the selectable uncommitted changes row. The file list mode, the diff layout and the whitespace setting are saved in preferences (`fileListMode`, `diffLayout`, `ignoreWhitespace`). `RepositoryService` gains the two new requests, and the `Highlighter` service owns the worker. Components stay presentational where they can: the file list and the diff rows take inputs and emit outputs; the details panel and the main view are the containers.

### 10. Endpoints

| Endpoint | Answer |
|---|---|
| `GET /api/repositories/{id}/changes?target=...` | the file list of decision 2 |
| `GET /api/repositories/{id}/changes/diff?target=...&path=...&oldPath=...&ignoreWhitespace=...&force=...` | the diff of decision 3, or `tooLarge` with sizes |

The target is passed as query fields (`kind`, `hash`, `base`, `other`, `sinceSplit`). Both endpoints are reads: they stop when the request is cancelled, so choosing another file ends the git process of the previous one. Git's error output comes back as the message the specs show.

### 11. Speed

No public repository is cloned for this step. A measuring script, like `scripts/measure-graph.ps1`, builds a temporary repository with a commit of 5,000 files, a 10,000-line C# file, a 100,000-line file and a 6 MB generated file, and reports:

- the file list of the 5,000-file commit, from the request to the first entries shown;
- the diff of the 10,000-line file, to the first lines shown and to highlighting done;
- the whole 100,000-line file scrolled from the top to the bottom, with the number of rows that showed no content once scrolling stopped.

The targets, for a release build on the user's Windows machine: the file list within 1 s, the first lines of the 10,000-line diff within 1 s and its highlighting within 3 s, and no row without content. The numbers are recorded in `docs/architecture.md`. No automated test has a time limit (project facts, Tests).

### 12. Accepted during group 1 (2026-12-11)

The developer's group 1 handoff reported these; the PM accepted them as consistent with the specs.

- **Reads against the working tree use a private copy of the index.** `git diff` against the working tree rewrites `.git/index` when a file's timestamp changed, even with `GIT_OPTIONAL_LOCKS=0` (git 2.51, reproduced). That is a write, and it could overwrite a staging another program just made (roadmap decisions 5 and 6). Such reads run with `GIT_INDEX_FILE` set to a temporary copy of the index. The read-only test failed without it.
- **Copies use `-M -C`.** `-M` alone never reports a copy, which the spec lists. With `-C`, git reports a copy when its source is also changed in the same diff, which is git's default copy detection.
- **The empty tree replaces `diff-tree --root`.** A root commit and a stash's untracked-files commit are diffed against the empty tree of the repository's hash kind (SHA-1 or SHA-256), so every target uses one code path.
- **Conflicted files come from the raw diff's unmerged entries**, not from `git status`. Untracked files still come from `git status`.
- **The common ancestor is always read for a compare target**, so the interface can disable the since-split switch while it is off. With no common ancestor, the list falls back to the plain comparison and says that since-split did not apply.
- **A binary file over the size limit is described as binary, not as too large.** Its first 8,000 bytes are checked with git's NUL rule. Only text over the limit is `tooLarge`.
- **Line texts are sent without a trailing CR.** Each side's endings are reported as LF, CRLF or mixed.
- **Further kinds:** `whitespaceOnly`, and `unchanged` for a file that no longer has changes in its target (the interface shows "no changes any more", spec "Refreshing working tree changes"). A pure rename or copy is text with no lines.
- **Paths that are empty, rooted or contain `..` are refused**, and git runs with `--literal-pathspecs`.

### 13. Windows trial refinements (2026-12-12)

- Use one horizontal scroll position for the bottom scrollbar, horizontal wheel and trackpad. In split mode let either pane drive both sides. Size the range for the wider side and keep the scrollbar reachable as virtual rows change. Respect macOS scrollbar visibility preferences. Verify actual input separately from programmatic scrolling.

- Start with 20 px diff rows, down from 26 px, keeping the code font size. Check readability in both themes. Keep the virtual viewport, scroll restoration, styles and measurement probe in agreement. Leave the graph row height alone.
- In Whole file mode, place a narrow overview beside the vertical scrollbar as in the supplied GitKraken example. Map changed runs to the full rendered row range for the selected layout. Keep isolated changes visible, distinguish additions from removals, and show both for replacements. Use the complete diff data, independent of which virtual rows are mounted. Avoid one DOM element per changed line. Preserve normal scrollbar input.
- Show more below takes the first 20 hidden lines following the upper block. Show more above takes the last 20 preceding the lower block. Clamp to the remaining gap and keep the adjacent context visible. Check repeated and mixed clicks and folds at file boundaries.
- Tree controls apply to all folder keys for the current target, including descendants hidden by collapsed parents. Preserve the open file and the previous and next file behavior.

### 14. Raster previews (user decision, 2026-12-13)

Keep the binary summary from decision 3. When the user opens a changed image, include optional image data for each available side in the same authenticated diff response. Use the actual versions selected by the change target, including the previous path on rename, the index for staged content and the current file for working tree content. The file list carries no image bytes. Keep reads cancellable and read-only.

Use the existing 5 MiB limit per side. Inspect the bytes for PNG, JPEG, GIF or WebP and supply only an allowed media type and encoded bytes. Never follow a link outside the working tree, embed repository markup or load an external URL. Render with ordinary image elements using the existing image policy. If a side is absent, invalid, oversized or unavailable, keep the size information and any usable preview on the other side. Other binary files retain their summary.

Label the two versions Before and After, fit them within the viewer, and make transparent content legible in both themes. Show the available version for an addition or deletion. Keep file navigation, layout preferences and working tree refresh behavior. Discard old previews and decode errors when the displayed data changes.

### 15. Second Windows trial (2026-12-13)

- Use the same status symbol, color and accessible meaning in the file list and preview header. Put the symbol and full text inside one padded label with a shared background and vertical centering. Preserve special descriptions such as untracked and conflicted.
- Show a selected commit's subject and compact summary by default. A keyboard-accessible disclosure reveals the message and metadata in an independently scrolling region. Keep the toggle reachable and leave at least half the details panel for changed files at normal desktop sizes. Preserve the selected file, its list position as far as the viewport allows and the open diff. Keep the full hash copy action and parent navigation accessible.
- For an added or deleted image give the single available side the entire preview row. Keep its label, size, transparency background and aspect ratio. Avoid enlarging a small original. Keep both sides for an ordinary modification, including the fallback when one image is invalid.
- Reserve a strip wider than the previous 7 px for whole-file marks beside the vertical scrollbar. Keep it outside the scrollbar's track and thumb, including with overlay scrollbars. Preserve proportional alignment, horizontal reach, ordinary scrolling and dragging in both layouts.

## Risks / Trade-offs

- [The whole-file context makes a one-line change in a large file send the whole file] → The 5 MB limit bounds it, and one request then serves show more, whole file and highlighting with no further reads.
- [A clean filter that changes the number of lines, such as Git LFS, makes the patch show git's view (the pointer file), not the file on disk] → This is what `git diff` shows in a terminal. LFS files are binary in practice and are described by size. Known limitation.
- [Shiki adds to the bundle] → Fine-grained imports and grammars loaded on first use; the measured bundle size is recorded in the tasks' verification.
- [The size and time check could miss an edit that keeps both] → Very unlikely within one file system time step; the foreground check and the next real change catch it.
- [Escape now does three things: close search, close the diff, end the comparison] → The focused element decides: the search box closes search, the diff view closes the diff, the graph ends the comparison.
- [`--no-textconv` and `--no-ext-diff` ignore a user's configured diff drivers] → They can be slow, interactive or produce output that is not a patch. The terminal's `git diff` still uses them.
