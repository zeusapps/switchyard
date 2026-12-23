# Tasks

## 1. Server: groups, marks and removed worktrees

- [x] 1.1 Group key, project name, short names and Main for each tab, and one order function used by open, close, restore and reorder; unit tests for each scenario of "Grouped tabs", "Short names" and "Group order"
- [x] 1.2 Remember the common folder and the main worktree of open tabs in preferences; tests that older preferences load and that entries of closed tabs are dropped
- [x] 1.3 Report a removed worktree, also halfway removed and removed while the app was closed; tests with real git in temporary repositories
- [x] 1.4 Number of changed files for each tab, with the first check after the start and after an open; tests with the injected clock and change source
- [x] 1.5 Read of the changed files of a repository's worktrees; tests that it leaves the index unchanged and skips a missing folder

## 2. Interface: tab bar and messages

- [x] 2.1 Groups in the tab bar: project name, short names, mark with its text, light and dark; unit tests and `repository-tabs.spec.ts`
- [x] 2.2 Move a tab inside its group and a whole group, with the mouse and the keyboard; browser tests in Edge and WebKit
- [x] 2.3 Scroll the bar and bring the active tab into view; browser test with more tabs than fit
- [x] 2.4 Message for a removed worktree with Open main worktree and Close tab, and a command panel entry for the first; browser test that removes a worktree with git
- [x] 2.5 Project and worktree name in the close question and in the command panel; unit tests

## 3. Interface: sidebar and checkout

- [x] 3.1 Mark for uncommitted changes on worktrees in the sidebar; `sidebar.spec.ts`
- [x] 3.2 Offer to open the worktree that holds a branch, from every checkout route, remote branches included; unit tests for each route and one browser test

## 4. Acceptance

- [x] 4.1 Update `docs/architecture.md` where it describes the tab list, the checks and the preferences; checked in the code analysis
- [x] 4.2 QA and code analysis of the finished change, with the full browser suite once, pictures in light and dark
- [ ] 4.3 PM: trial package and trial script for the user; Mac items on `docs/roadmaps/macos-checklist.md`
- [ ] 4.4 PM: update the status and the notes of step 9 in `docs/roadmaps/v1.md`
