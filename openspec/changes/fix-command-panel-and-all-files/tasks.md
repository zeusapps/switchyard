# Tasks

## 1. Fixes

- [x] 1.1 Command panel: remember whether the user moved the mark, keep the default mark while it is not moved, and keep the moved mark by id during a refresh (design decision 1). Unit tests for the four cases in the design.
- [x] 1.2 All files: on return from List or Tree, read the folders the user expanded along with the root and the changed folders (design decision 2). Unit tests for `syncFolders` after `forgetFolders`.
- [x] 1.3 Browser tests for both scenarios in Edge and WebKit for Windows; remove the wait for the branch commands from `overlays.spec.ts` that only hid the race.

## 2. Acceptance

- [x] 2.1 Release build with 0 warnings, format, .NET and interface suites, the affected browser specs (developer); the full browser suite once, in QA. Map every scenario to evidence.
- [x] 2.2 Trial package and a two-item trial script for the user.
- [ ] 2.3 After the user's approval, merge into the local `main` without a push. Update step 6b's status in `docs/roadmaps/v1.md` and verify its links.
