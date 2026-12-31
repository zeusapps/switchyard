# Tasks

## 1. Backend

- [ ] 1.1 Add the writer for `.gitignore` and its endpoint (design decisions 2 to 4). Verify with .NET tests on real repositories: every scenario of `ignoring-files` that concerns the file, both line ends, an empty and a missing file, a byte order mark, and git's own answer for each escaped name.

## 2. Interface

- [ ] 2.1 Add "Ignore" to the menu of untracked files, for one and for several (decision 3). Verify with unit tests.
- [ ] 2.2 Add the menu of the uncommitted changes in the graph, by mouse and by keyboard (decision 5). Verify with unit tests for each entry that is and is not available.
- [ ] 2.3 Add the question before all untracked files are ignored. Verify with a unit test.

## 3. Proof

- [ ] 3.1 Add a browser spec for the scenarios of the two spec files, with real git. Verify that it passes in Edge.
- [ ] 3.2 Take screenshots in light and dark of the two menus and the question. Verify that they are in the change's `screenshots/`.
- [ ] 3.3 Update `docs/architecture.md`, and the status of step 10k in `docs/roadmaps/v1.md` with its completion note. Verify that the row links the change.
