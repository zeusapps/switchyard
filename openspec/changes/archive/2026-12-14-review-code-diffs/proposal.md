# Proposal

## Why

Step 2 shows the history, but not what any commit changed. This change delivers step 3 of the [version 1 roadmap](../../../../docs/roadmaps/v1.md): see the files a commit, a stash or the working tree changed, and read their diffs. Reviewing an agent's work starts here. Step 4 (rendered Markdown diffs) builds on this diff view. Like step 2, it only reads, so it cannot damage a repository.

## What Changes

- The details panel lists the changed files below the commit summary, with their kind of change (added, modified, deleted, renamed, copied, type changed), the old path of a renamed file, and counts of added and removed lines. The list is shown either as a path list or as a folder tree, and the choice is remembered.
- A merge commit lists its changes against its first parent, and says so. The first commit of a history lists all its files as added.
- A stash lists the changes it saved against the commit it was made on, including the untracked files it saved.
- The uncommitted changes row becomes selectable. It lists the working tree changes in two groups, unstaged and staged, with untracked and conflicted files marked. The lists stay up to date as the working tree changes.
- Choosing a file opens its diff in the main view in place of the graph, as GitKraken does. Closing the diff returns to the graph where it was. The diff can be shown unified or side by side, and the choice is remembered.
- The diff has syntax highlighting for common languages, line numbers for both sides, changed words marked within changed lines, three lines of context around each change, and buttons that show more of the unchanged lines or the whole file. Whitespace changes can be ignored.
- Binary files, very large diffs, mode changes, symbolic links, submodule commits and changes to line endings only are described in words instead of shown as broken text.
- Two commits can be compared: Ctrl+click (Cmd+click on macOS) a second commit in the graph, or a second branch, tag or stash in the sidebar. The details panel then lists the files that differ between them, with a swap of the two sides and a switch to show only the changes made since they split.
- Files of an open diff move with the previous and next buttons, so a whole commit can be read without going back to the list.

## Windows trial follow-up (2026-12-12)

- Make long lines reachable with a visible horizontal scrollbar and horizontal wheel input, including the MX Master 3 thumb wheel, in both diff layouts.

- Fit more code on screen, show the positions of changes beside the scrollbar in Whole file mode, and make each context button reveal lines next to the block the user is reading.
- Add Expand all and Collapse all to the changed-files tree. Keep the previous and next file buttons as they are.
- On 2026-12-13 the user chose before-and-after previews for common raster images in step 3. Keep the binary sizes visible alongside the previews.

## Second Windows trial (2026-12-13)

The user approved four refinements for step 3. Match preview status badges to the file list and retain the full label. Collapse commit details by default and keep the files visible during expansion. Give a single added or deleted image the whole preview width. Place the whole-file marks beside the vertical scrollbar in their own wider strip.

## Non-goals

- Rendered Markdown diffs, word-level marks inside rendered passages, and previous and next change within a diff (step 4). Markdown files show as source code in this step.
- Visual accents in the details panel, a command panel, and the mascot (step 5). This step lays the panel out clearly but leaves the look and feel round to step 5.
- Staging, unstaging and discarding by file, hunk or line, and committing (step 6). Working tree lists and diffs here are read-only.
- Opening a file in an editor (step 10), resolving conflicts in the app (step 11), and comments on diff lines (step 12).
- Comparing a commit with the working tree, blame, file history, vector image rendering and image editing.
- AI features. This step has none, so the Claude Code and Codex parity rule does not apply.

## Capabilities

### New Capabilities

- `changed-files`: the list of changed files for a commit, a merge, a stash and the working tree, shown as a path list or a tree, and how it stays current
- `code-diff-view`: the diff of one file in the main view: unified and side-by-side layouts, syntax highlighting, changed words, context, whitespace, special files, large diffs, and moving between files
- `commit-comparison`: choosing two commits, branches, tags or stashes and listing what differs between them

### Modified Capabilities

- `commit-graph`: the uncommitted changes row can be selected, the details panel then shows the working tree changes, and a selected commit has collapsible details
- `repository-refresh`: a refresh keeps the open diff and the comparison, and updates working tree lists and diffs

## Impact

- The existing file diff response can carry bounded PNG, JPEG, GIF and WebP previews for the versions being compared. No extra server route is needed.

- Core: readers for changed files and file diffs, for commits, stashes, the working tree and two commits, with a parser for git's machine-readable change list and its patch output. They run the installed git through the existing process runner, read-only.
- Server: endpoints for changed files and for one file's diff; working tree lists are refreshed through the existing change notices.
- Interface: new store features for changed files and the open diff, a file list component (path list and tree), a diff view component (unified and side by side, virtual rows), and selection of a second commit in the graph and sidebar. New dependency: Shiki for syntax highlighting, with only the languages listed in the design, loaded when first needed and run off the main thread.
- Preferences gain the file list mode, the diff layout and the whitespace setting. Unknown fields keep surviving older builds.
- No platform-specific code. Ctrl+click becomes Cmd+click on macOS, which the browser tests check on WebKit in CI. A trial on a real Mac waits for milestone C.
