# Tasks

Each numbered group is one milestone for review (QA and code analysis).

## 1. Reading a repository (Core)

- [x] 1.1 Implement opening a folder as a repository (design decision 2): top folder, git folder, common folder, bare and not-a-repository refusals, git's own message for other failures. Verify with real-git tests for a working tree, a subfolder, a linked worktree, a bare repository, a git folder, a missing folder and a plain folder.
- [x] 1.2 Implement the history reader (decision 3) with UTF-8 output, NUL-separated records and the body preview. Verify with real-git tests for merges, detached `HEAD`, an empty repository, a shallow clone, non-ASCII names and subjects, a long body cut to the preview, and notes left out.
- [x] 1.3 Merge stashes into the history as rows with only their base parent (decision 3a). Verify with real-git tests for one stash, several stashes, a stash with untracked files whose hidden commits are not shown, and a stash whose time is older than its base commit.
- [x] 1.4 Implement `GraphLayout` as a pure function (decision 4). Verify with unit tests for each case in decision 4, including stable colors, reused columns and stash rows.
- [x] 1.5 Implement the references, stash, worktree and status readers (decision 9 and decision 6's checks). Verify with real-git tests for ahead and behind counts, a gone upstream, annotated tags, stashes with their base commit, a missing worktree and a status count with staged, modified and untracked files.
- [x] 1.6 Implement the commit summary and the search query (decision 8). Verify with real-git tests for a match in the body only, a match by author email, a hash prefix and no match.
- [x] 1.7 Verify with one test that opening a repository and running every reader leaves its working tree and git folder unchanged (file list, sizes and modification times).

## 2. Repository endpoints and refresh (Server)

- [x] 2.1 Add the open-repositories model owned by the backend (decision 1): open by dialog and by path, activate, close, reorder, saved in preferences with unknown fields kept, and the tab list pushed over the live connection. Verify with endpoint tests for each `repository-tabs` scenario except the dialog and the command line, and a test that a request without the credential is refused.
- [x] 2.2 Add the `PickFolder` callback (decision 11). Verify with a test using a fake callback for a chosen folder and for cancel, and that without a callback the endpoint says the dialog is not available.
- [x] 2.3 Add the graph page, row-lookup, search, commit summary and references endpoints over the snapshot (decisions 3, 7 and 8). Verify with endpoint tests against a temporary repository, including a stale snapshot version.
- [x] 2.4 Add the repository watcher and change notices (decision 6). Verify with tests using an injected time provider: a commit, a new branch, an edited file, an ignored file that causes no reload, a burst that gives one notice, a commit in a second worktree that notifies both tabs, a failed refresh that keeps the last snapshot, and a deleted folder.

## 3. Window host (Desktop)

- [x] 3.1 Connect `IWindowHost.PickFolderAsync` to the server's callback. Verify on Windows by hand that choosing and cancelling in the real dialog opens or does not open a tab.
- [x] 3.2 Add the command-line folder argument and the single-instance pipe (decision 10). Verify with tests that a second start with the same data folder hands over the folder and exits 0, that a different data folder runs separately, and that the pipe is created for the current user only.
- [x] 3.3 Add `BringToFront` with the Windows and macOS adapters (decision 10). Verify on Windows by hand that a second launch restores a minimized window and brings it to the front over another app. On macOS, verify in CI that a second launch exits 0 and the folder opens as a tab, and record bringing to the front as unverified until milestone C.

## 4. Interface

- [x] 4.1 Add `@angular/cdk` pinned to the Angular 21 line, and the `withRepositories`, `withReferences`, `withGraph` and `withSearch` features with `RepositoryService` and the new live-connection handlers (decision 12). Verify each feature with unit tests that use fake services, and that no component calls HTTP or the live connection directly.
- [x] 4.2 Build the tab bar, the open actions (empty main view, tab bar, Ctrl+O and Cmd+O) and the tab states for missing folders and errors. Verify the `repository-tabs` scenarios with Playwright, opening repositories by path.
- [x] 4.3 Build the graph view (decisions 5 and 3a): virtual rows, the four columns with a resizable labels column, SVG lanes with initials nodes, joined local and remote labels with "+N", dashed stash rows, the WIP row with its counts, empty repository, selection by mouse and keyboard, and the commit and stash summary in the details panel with parents and copy hash. Verify the `commit-graph` scenarios except search and the measured target with Playwright, and review screenshots of the graph in light and dark themes, comparing the layout with the GitKraken screenshots.
- [x] 4.4 Build the sidebar: sections with counts, folders, ahead and behind, gone upstream, missing worktrees, filter, keyboard, and jumping to commits and worktree tabs. Verify the `repository-sidebar` scenarios with Playwright, and review screenshots in both themes.
- [x] 4.5 Build the search box and match navigation. Verify the `commit-graph` search scenarios with Playwright.
- [x] 4.6 Apply change notices and keep the place on refresh (decision 7), and check again when the window returns to the foreground. Verify the `repository-refresh` scenarios with Playwright, changing the repository from the test with git.

## 5. Speed, trial and completion

- [x] 5.1 Add the measurement script (decision 13), clone `github.com/git/git` into a disposable folder outside the repository, and measure the targets on Windows in a release build. Verify that the result, with the machine described without identifying details, is recorded in `docs/architecture.md`, and that any missed target is reported to the PM before work continues.
- [x] 5.2 Hand trial on Windows in the real window with one of the user's own repositories, read-only: open, tabs, restart, graph, sidebar, search, an outside commit from a terminal, and a second launch with a folder. Record the results in `docs/architecture.md`. The PM reviews screenshots before acceptance.
- [x] 5.3 Update `docs/architecture.md` (repository model, watcher, single instance, interface areas) and `docs/development.md` (the measurement script). Verify that the documented commands work as written.
- [x] 5.4 Confirm that CI passes on Windows and macOS, including the macOS second-launch check from 3.3.
- [x] 5.5 Update `docs/roadmaps/v1.md`: set step 2 to done, record the measured result and the second-launch behavior, and close the open question about dropping folders.
- [x] 5.7 Draw column changes with rounded corners (design decision 5, TRIAL-006, asked for by the user on 2026-12-10). Verify with unit tests of the line geometry and with screenshots in both themes of branches, merges, an octopus merge, a stash and a page boundary, reviewed by the PM.
- [x] 5.6 Speed and memory round before the trial (asked for by the user on 2026-12-10 after the 5.1 results). Run the independent git checks of the first read and the refresh in parallel, cut the memory of the backend snapshot and the interface's cached rows, and free the old snapshot sooner during a refresh, following the analyzer's investigation. Verify by rerunning `scripts/measure-graph.ps1` and the interface probe on the git/git clone on Windows in release: first rows, search and outside commit stay within decision 13 with headroom, and memory meets the budget recorded in decision 13. Update the numbers in `docs/architecture.md`.
