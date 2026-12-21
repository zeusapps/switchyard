# Tasks

## 1. Records (PM)

- [x] 1.1 Add step 8a1 to `docs/roadmaps/v1.md` with the user's report and decision of 2026-12-21: leave the damaged repository as it is, and fix and test it through the 0.1.1 update.

## 2. Reading past broken refs (developer)

- [x] 2.1 Fixture helper for the tests: a throwaway repository with branches, remote branches, tags and a stash, and a way to break a ref with NUL bytes, with text garbage, or with a missing object (loose and packed).
- [x] 2.2 Find the broken refs (design decision 2), and add them to the repository snapshot (design decision 3). Core tests for the three damage cases, a packed broken ref, and a repository with no broken refs (empty list).
- [x] 2.3 History, search and commit lookup take the refs from one list and pass their object names to `git log` with `--stdin` (design decision 1). Core tests: each damage case reads the history and search without the broken ref. A normal repository gives the same commits in the same order as the old command. HEAD still works when unborn and when detached. Existing graph, search and sidebar tests stay green.

## 3. Repair and logging (developer)

- [x] 3.1 Repair endpoint for `refs/remotes/<remote>/HEAD` only (design decision 4). Server tests: repair to `main`, to `master`, removal when neither exists, 400 with nothing changed for a local branch, a tag, an unknown remote and a ref that is not broken, and git's message on failure.
- [x] 3.2 Logging of git failures in the endpoint wrappers and an exception handler in `LocalServer` (design decision 5). Server tests: a failing history read logs a warning with the repository's id, the command and the message. An unexpected exception logs an error and answers JSON. No log entry contains file contents or commit messages.

## 4. Interface (developer)

- [x] 4.1 `http.ts` and the services show the server's `error` message (design decision 6). Unit tests.
- [x] 4.2 The tab's "could not be read" state in the sidebar and the history pane, with Try again. Unit tests, and a browser test with a repository that cannot be read (for example a missing object) and a retry after the cause is fixed.
- [x] 4.3 The broken-refs notice with Repair only for a remote HEAD, and git's message when Repair fails. Unit tests, and browser tests: the notice names `origin/HEAD`, Repair clears it, and a broken local branch is named without Repair. Light and dark screenshots.

## 5. Version and documentation (developer)

- [x] 5.1 `Directory.Build.props` to 0.1.1. `docs/architecture.md`: how refs are read, broken refs and repair, and server error logging.

## 6. Acceptance

- [x] 6.1 Release build with 0 warnings, format check, the .NET and interface suites, and the affected browser specs (developer). The full browser suite once, in QA. Map every scenario to evidence.
- [x] 6.2 Real window on Windows (QA), with an isolated data folder and a throwaway repository with a NUL-filled `origin/HEAD`: the history shows, the notice and Repair work, and the log has the warning for an unreadable repository.
- [x] 6.3 Review by QA and the code analyzer.

## 7. Release and the update test (PM and user)

- [ ] 7.1 With the user's word: merge into `main` after a green Validate, tag `v0.1.1`, and paste the release notes. Verify the four public files, the hash and the signature as for 0.1.0.
- [ ] 7.2 The user updates the installed 0.1.0 from inside the app. Confirm with the user that 0.1.1 was offered and installed, that the status bar says 0.1.1, and that the damaged repository shows its history and the notice.
