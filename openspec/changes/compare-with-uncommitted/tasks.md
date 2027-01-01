# Tasks

## 1. Backend

- [x] 1.1 Add the target to `ChangeTarget`, `ChangePlan` and the two readers, and to the endpoints (design decisions 1 to 3). Verify with .NET tests on real repositories for every scenario of "Comparison with the files as they are now", a rename, a deleted file, a picture and a conflicted file.

## 2. Interface

- [x] 2.1 Take the row of the uncommitted changes as a side of a comparison, in both orders, by mouse and by the keys that compare today (decision 4). Verify with unit tests of the state.
- [x] 2.2 Show the comparison in the details panel with the switch for the split, without "Swap" and without actions that write. Verify with unit tests.
- [x] 2.3 Follow the disk (decision 5). Verify in the browser spec.
- [x] 2.4 Add the entry to the menus. Verify with unit tests for a clean and a changed working tree.

## 3. Proof

- [x] 3.1 Add a browser spec for every scenario of the two spec files, with real git. Verify that it passes in Edge.
- [x] 3.2 Take screenshots in light and dark of the comparison with its diff. Verify that they are in the change's `screenshots/`.
- [x] 3.3 Update `docs/architecture.md`, and the status of step 10j in `docs/roadmaps/v1.md` with its completion note. Verify that the row links the change.
