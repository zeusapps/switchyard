# Tasks

Each numbered group is one milestone for review (QA and code analysis).

## 1. Reading changes (Core)

- [x] 1.1 Implement the change targets and the changed-files reader (design decisions 1 and 2): commit, root commit, merge against its first parent, stash with its untracked files, unstaged with untracked and conflicted files, staged before and after the first commit, and compare with and without `sinceSplit`, including no common ancestor. Accept only full hashes. Verify with real-git tests for each target, a rename across folders with edits, a copy, a type change, a binary file, names with spaces, quotes and non-ASCII characters, an empty commit, a file both staged and unstaged, ignored files left out, and a merge stopped with a conflict.
- [x] 1.2 Implement the file diff reader with the whole file as context and its parser (decision 3): rebuilt old and new versions, rename with both paths, `-w`, untracked files through `--no-index`, missing final newline on either side, and the special kinds: binary with sizes, mode only, symbolic link, submodule, line endings only, empty file added and deleted. Verify with real-git tests for each case, a hunk at the start and at the end of a file, and a CRLF file whose content changed.
- [x] 1.3 Implement the size limits (decision 4): `tooLarge` with both sizes above 5 MB on either side, and `force`. Verify with real-git tests for a file just under and just over the limit, and for a working tree file over the limit.
- [x] 1.4 Extend the status check with the size and modification time of each changed and untracked file (decision 8). Verify with tests using an injected time provider that editing an already modified file gives a `status` notice, and that touching an ignored file gives none.
- [x] 1.5 Extend the read-only test from step 2 so that listing and diffing every target leaves the working tree, the index and the git folder unchanged.

## 2. Endpoints (Server)

- [x] 2.1 Add the changes and diff endpoints (decision 10) with the target as query fields. Verify with endpoint tests against a temporary repository for each target, a refused short hash or revision expression, a path after `--` that starts with a dash, git's message passed through on failure, a cancelled request that ends its git process, and a request without the credential refused.

## 3. Interface

- [x] 3.1 Add the `withChanges` and `withDiff` features, the second hash, swap flag and selectable uncommitted changes row in `withGraph`, the three new preferences, the two `RepositoryService` requests, and the `Highlighter` service (decision 9). Verify each feature with unit tests that use fake services, that unknown preference fields still survive, and that no component calls HTTP, the live connection or the worker directly.
- [x] 3.2 Build the file list in the details panel: path list and folder tree with joined single folders, kinds of change, previous paths, counts and binary marks, totals, the first-parent note for merges, untracked and conflicted marks, the working tree groups, empty and failure states, keyboard use and virtual rows. Make the uncommitted changes row selectable by mouse and keyboard. Verify the `changed-files` scenarios and the `commit-graph` uncommitted changes row scenarios with Playwright, and review screenshots of both modes in light and dark themes.
- [x] 3.3 Implement the pure row functions (decision 6): rows from lines for unified and side by side, folding with show more above, below and all, whole file, and changed words. Verify with unit tests for each, including runs of unequal length, a fold at the start and at the end of a file, adjacent changes with no fold between them, and a pair below the common-share threshold.
- [x] 3.4 Build the diff view in the main view (decision 6): header with paths, kind and what is compared, close and Escape back to the graph with its place kept, unified and side-by-side layouts with line numbers and markers, shared horizontal scroll, folds, whole file, ignore whitespace with the whitespace-only note, the special kinds, `tooLarge` with show anyway, previous and next file, copy path, copying code without numbers, and git's message on failure. Verify the `code-diff-view` scenarios except highlighting with Playwright, and review screenshots of both layouts and of the special kinds in light and dark themes.
- [x] 3.5 Add Shiki through its fine-grained modules with the JavaScript engine, the languages in decision 5 loaded on first use, a light and a dark theme, and the worker. Extend the contrast test to the theme colors on the diff backgrounds. Verify the highlighting scenarios with Playwright (including a block comment that starts above the shown context and a file with a script tag), that the size limit turns highlighting off with its note, that no `innerHTML` is used for file content, and record the production bundle size before and after in the developer's handoff.
- [x] 3.6 Build the comparison (decision 7): Ctrl+click and Cmd+click in the graph and the sidebar, the second row's mark, the panel header with both sides, swap, the since-split switch with the common ancestor named or unavailable, and the ways to end it. Verify the `commit-comparison` scenarios with Playwright on Windows (Ctrl) and in macOS CI (Cmd), and review screenshots in both themes.
- [x] 3.7 Apply refreshes (decision 8): working tree lists and the open working tree diff reread on `status` notices with the top line kept, the "no changes any more" note, and a closed diff or ended comparison when a hash is gone. Verify the `repository-refresh` scenarios of this change with Playwright, changing the repository from the test with git.

### Windows trial follow-up (2026-12-12)

- [x] 3.8 Reduce diff row height, starting at 20 px. Verify line numbers, code, controls, virtual scrolling and refresh in both layouts. Update diff-specific test and probe assumptions without changing graph rows.
- [x] 3.9 Add whole-file scrollbar change markers per decision 13. Verify distant additions, removals, paired replacements, file switching, whitespace changes and refresh in both layouts and themes. Review screenshots and recheck the 100,000-line case.
- [x] 3.10 Correct Show more below and Show more above. Test that below line 39 reveals 40–59, and above line 462 reveals 442–461. Cover repeated clicks, both ends, short gaps, Show all and both layouts with unit and browser tests.
- [x] 3.11 Add Expand all and Collapse all in tree mode. Check nested and joined folders, working tree groups, keyboard access, retained selection and open diff. Recheck previous and next file navigation.
- [x] 3.12 Make the horizontal scrollbar visible and draggable on Windows when code overflows. Test dragging and horizontal wheel input in both layouts, including overflow on only one side, synchronized movement from either pane, and independent vertical scrolling. Check trackpad compatibility on macOS and record a Windows trial with the MX Master 3 thumb wheel separately from browser tests.

### Raster image previews (2026-12-13)

- [x] 3.13 Add bounded raster previews to the existing diff response (decision 14). Verify with real git that the correct bytes come from each side of commits, comparisons, staged, unstaged, untracked and stash changes. Check added, deleted and renamed images, the per-side limit, unsupported data, link handling and read-only behavior.
- [x] 3.14 Show labeled image previews alongside the binary sizes. Verify the raster image scenarios with browser tests, including decode failure, file navigation, working tree refresh, comparison direction and both themes. Review screenshots and update the architecture record.

### Second Windows trial (2026-12-13)

- [x] 3.15 Put the file-list badge inside the preview status label. Verify shared background, padding and vertical alignment in both themes and matching symbols and colors through navigation, including added, modified, deleted and renamed files.
- [x] 3.16 Collapse commit details by default and scroll expanded details independently (decision 15). Verify mouse and keyboard operation, hash copy and parent navigation, retained file selection and scroll, and at least half the panel left for files at normal desktop sizes. Use a disposable 22-line message with 14 files and a co-author, plus the 120-line small-window case.
- [x] 3.17 Use the full preview width for a single added or deleted image. Check both directions, label and size, proportions, small images, modifications, decode failure and narrow windows.
- [x] 3.18 Separate and widen whole-file markers beside the vertical scrollbar. Check non-overlap, dragging, marker alignment, horizontal reach and virtual scrolling in both layouts and themes, including overlay behavior where available. Review screenshots of all four refinements.

- [x] 3.19 Add a vertical divider between the old and new code panes. Verify the divider and fixed gutters across changed, unchanged and one-sided rows, both themes, resizing and horizontal and vertical scrolling. Check that long lines remain readable to their ends, with no divider in unified mode. Review screenshots.

## 4. Speed, trial and completion

- [x] 4.1 Add the measuring script and probe (decision 11) and measure the targets on Windows in a release build. The script measures the file list for two 5,000-file commits: one that adds the files and one that modifies every file, such as a reformat (ANALYSIS-001, added 2026-12-11). Verify that the result, with the machine described without identifying details, is recorded in `docs/architecture.md`, and that any missed target is reported to the PM before work continues.
- [x] 4.2 Hand trial on Windows in the real window with one of the user's own repositories, read-only: commits, a merge, a stash, the working tree while editing a file in an editor, a comparison of two branches with and without the since-split switch, both layouts, both list modes, a binary file and a large file. Record the results in `docs/architecture.md`. The PM reviews screenshots before acceptance.
- [x] 4.3 Update `docs/architecture.md` (change targets, diff reading with the private index copy, highlighting, the diff view, refresh of working tree changes; correct the sentence that says reads never rewrite the index; add known limitations for stale stat data in the index, many un-ignored untracked files in the status check, and `core.splitIndex`, from analysis-001) and `docs/development.md` (the measuring script). Verify that the documented commands work as written.
- [x] 4.4 Confirm that CI passes on Windows and macOS, including the Cmd+click comparison test on WebKit.
- [x] 4.5 Update `docs/roadmaps/v1.md`: set step 3 to done and record the measured result and anything the trial moved to a later step.
