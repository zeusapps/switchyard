# Proposal

## Why

The window from step 1 is empty. This change delivers step 2 of the [version 1 roadmap](../../../docs/roadmaps/v1.md): open real repositories and look at their history as a graph. Steps 3 to 12 show their results in this view, so it comes first. It only reads, so it cannot damage a repository.

## What Changes

- Open a repository by choosing its folder, or with `switchyard <folder>` from a terminal. Each repository gets its own tab. Open tabs and the active tab come back after a restart.
- Switchyard runs once per user. Starting it again brings the running window to the front, and a folder given on the command line opens there as a tab *(decided by the user on 2026-12-09)*.
- A commit graph of local branches, remote branches, tags and `HEAD`, newest first. Lanes and merge lines are drawn. The columns are branch and tag labels, the graph, the date, and the message, which shows the subject and the start of the body. Large histories load in pages and draw only the rows on screen.
- A top row shows uncommitted changes with counts of changed, added and deleted files. Stashes appear in the graph as dull, dashed nodes linked to the commit they were made on *(requested by the user on 2026-12-09, with GitKraken screenshots as inspiration)*.
- A sidebar with local branches (ahead and behind their upstream), remotes, worktrees, stashes and tags. It has a filter. Choosing an entry selects its commit in the graph, and choosing a worktree opens it as a tab.
- The details panel shows the selected commit's message, author, committer, dates, hash and parents. Its changed files and diffs come with step 3.
- Search finds commits by message, author or hash. Matches are highlighted, and the user can move from one to the next.
- When anything changes the repository, such as a terminal, an agent or another worktree, the view refreshes on its own. The selection and scroll position stay where they were.
- A measured speed target on a clone of the public git repository, about 80,000 commits.

## Non-goals

- Changed files, diffs, working tree changes in detail, and comparing commits (step 3). Rendered Markdown diffs (step 4).
- Any command that writes: staging, committing, checkout, branches, tags, stashes, fetch, pull and push (steps 6 and 8). Creating and removing worktrees (step 9). Merging and drag and drop (step 10). Step 2 runs only reading git commands.
- Opening a repository by dropping its folder from Explorer or Finder. The webview does not give the path, and Choose folder covers the need. This is the roadmap's open question, answered "no" for version 1 unless the user asks for it.
- Bare repositories. They are refused with a message.
- Commit messages drafted by AI (step 7). Step 2 has no AI feature, so the parity rule does not apply.

## Capabilities

### New Capabilities

- `repository-tabs`: opening repositories, their tabs, remembered tabs and the errors when a folder cannot be opened
- `commit-graph`: the graph of commits with lanes, labels, columns, stashes, uncommitted changes, large histories, selection, the commit summary and search
- `repository-sidebar`: the lists of branches, remotes, worktrees, stashes and tags, their filter and their link to the graph
- `repository-refresh`: noticing changes made outside the app and showing them without losing the user's place

### Modified Capabilities

- `app-shell`: the desktop window becomes single-instance. A second launch focuses the running window and hands over a folder to open.

## Impact

- Core: readers for repository identity, history, references, worktrees, stashes and status. A pure lane-assignment function. All of them run the installed git through the existing process runner.
- Server: repository, graph, search and commit endpoints, and a repository watcher that sends change notices over the live connection. The folder dialog reaches the server through a callback that the desktop host supplies.
- Desktop: a single-instance channel, a command-line folder argument, and bringing the window to the front on Windows and macOS.
- Interface: new store features for tabs, references, the graph and search, plus tab bar, sidebar, graph, search and details components. New dependency: `@angular/cdk` for virtual scrolling, pinned to the Angular 21 version.
- Preferences gain the open tabs and the active tab. Unknown fields keep surviving older builds.
- The speed measurement needs a one-time clone of the public git repository from GitHub into a disposable folder outside this repository. This is an exception to the rule that only package registries are contacted, approved by the user on 2026-12-09.
- macOS: focusing the window and watching files are built for macOS, but are only checked in CI until the real-Mac trial at milestone C.
