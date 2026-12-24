# Tasks

## 1. Server

- [x] 1.1 Pull takes a branch: moved with git's local fetch when no worktree has it, with a merge in its worktree otherwise; tests with real git for the scenarios of "Pull any branch" and "Pull a branch of another worktree"
- [x] 1.2 Update all branches as one network operation with a result for each branch; tests for its scenarios
- [x] 1.3 Push, the check before a force push and the force push take a branch; tests for "Push any branch"
- [x] 1.4 Fast-forward by drag moves a target that is not checked out without a checkout; tests for the changed scenarios of `branch-integration`

## 2. Interface

- [x] 2.1 Branch menu and command panel: Pull, Push, Check out and pull; notices and questions name the branch and offer Check out; unit tests
- [x] 2.2 The behind count as a button; the menu beside Pull with Update all branches and its result; the wording of the drop menu; unit tests
- [x] 2.3 Browser tests of the new routes in Edge and WebKit; pictures of the branch menu, the toolbar menu and the result notice in light and dark

## 3. Acceptance

- [x] 3.1 Update `docs/architecture.md`
- [x] 3.2 QA and code analysis of the finished change, with the full browser suite once
- [x] 3.3 PM: trial package and trial script; Mac items on `docs/roadmaps/macos-checklist.md`
- [x] 3.4 PM: update the status and the notes of step 8h in `docs/roadmaps/v1.md`
