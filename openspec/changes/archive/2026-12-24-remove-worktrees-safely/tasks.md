# Tasks

## 1. Removal

- [x] 1.1 Read what a removal would lose, and what makes it impossible; tests with real git for "Say what will be lost" and "Not removable here"
- [x] 1.2 Delete a folder without following links; tests with a real junction and symbolic links at several depths, whose targets are compared file by file
- [x] 1.3 The check for files in use, with the adapter for Windows; tests with an open file, a running program and a current folder
- [x] 1.4 The removal in the order of design decision 2, with a stop at every step; the branch; tests for each failure
- [x] 1.5 Marks of finished worktrees and the removal of several; tests
- [x] 1.6 After the first build: the last look after the folder is set aside, files hidden from git, the deletion of a merged branch when the local `main` is behind, and a new pushed branch that is not finished; tests

## 2. Interface

- [x] 2.1 Menus, the question, and the messages with Try again; unit tests
- [x] 2.2 Marks in the sidebar and the cleanup window; unit tests
- [x] 2.3 Browser tests in Edge and WebKit; pictures of the question, the marks and the window in light and dark
- [x] 2.4 After the trial: green checkmarks beside the checked, safe lines of the question, and an exclamation mark beside work that would be lost; unit and browser tests, pictures in light and dark
- [x] 2.5 After the trial: one choice in the cleanup window to delete the merged branches of the chosen worktrees; unit and browser tests, pictures in light and dark

## 3. Acceptance

- [x] 3.1 Update `docs/architecture.md`
- [x] 3.2 QA and code analysis of the finished change, with the full browser suite once
- [x] 3.3 PM: trial package and trial script; Mac items on `docs/roadmaps/macos-checklist.md`
- [x] 3.4 PM: update the status and the notes of step 9a in `docs/roadmaps/v1.md`
