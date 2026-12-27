# Tasks

## 1. Measure before

- [x] 1.1 Write a script or test helper that generates the repository of design decision 7 locally, with no network, and measure before any change: the backend's memory with three worktree tabs loaded, the time until a commit shows in all three, the number of `git log` runs for it, and the worktree list runs and time at a start with 15 tabs. Verify by the recorded numbers with how each was measured.

## 2. Share the history

- [x] 2.1 Split the snapshot into the shared part and the tab's own part (design decisions 1 and 5). Verify with the existing tests of the history, the graph and the search: all pass unchanged.
- [x] 2.2 Give the tabs of one repository the same shared part when their input is equal, with one read at a time for each input (decisions 2 and 3). Verify with tests: a commit in one worktree is read once and shows in both tabs; a second tab opens without a read; a read that fails is not kept; a waiter that cancels does not end the read of another.
- [x] 2.3 Keep a tab with a detached commit of its own correct (decision 2). Verify with tests for both scenarios of the requirement "A tab with commits of its own".
- [x] 2.4 Free the shared part when no tab uses it (decision 4). Verify with a test that closes one of two tabs and then both, and with the removal of a worktree during a shared read.
- [x] 2.5 Check that each tab keeps its own HEAD, status, selection and place. Verify with a test of two worktrees on different branches and with a browser spec for the scenario "The place in the list stays".

## 3. The worktree list at the start

- [x] 3.1 Share one reading of the worktree list among the tabs of one repository when the session is restored (decision 6). Verify with a test that counts the runs for several tabs of one repository.

## 4. Proof

- [x] 4.1 Measure again as in 1.1 and record both sets of numbers in `docs/development.md`. Verify that one `git log` run serves the three tabs and that the memory target of decision 7 is met; stop and report if it is not.
- [x] 4.2 Describe the shared history in `docs/architecture.md`. Verify by reading it against the code.
- [x] 4.3 Run the full .NET suite, the interface unit tests, the browser specs of tabs, worktrees, the graph, the search and the refresh, and the format check. Verify that all pass and name them in the handoff.
- [x] 4.4 Update the status of step 9d in `docs/roadmaps/v1.md`, with its completion note and the numbers; verify that the row links the change.
