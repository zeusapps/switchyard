# Tasks

## 1. The cursor stays in view

- [ ] 1.1 Add a browser spec in `ui/e2e` for the four scenarios of "The cursor stays in view": a working tree with more unstaged files than the list shows and a commit message of many lines; the list scrolled to its end and the message cleared; the list made shorter while the keyboard is on it; a selected commit whose details expand and collapse. Run it on the unchanged code (design decision D1). Verify that it fails there because the row of the cursor ends below the bottom edge of the list; if it passes, stop and report to the PM.
- [ ] 1.2 Make the list measure its height again when its own size changes, and bring the row of the cursor back into view while the keyboard is on the list (decisions D2 and D3). Verify that the spec of 1.1 passes in Edge.
- [ ] 1.3 Run the format check, the interface unit tests, and in Edge the browser specs of the views that hold the file list: `changed-files`, `all-files`, `sticky-group-headers`, `stage-and-commit-files`, `commit-message-drafts`, `keyboard-operation` and `keyboard-scenario`. Verify that all pass and name them in the handoff.

## 2. Records

- [ ] 2.1 Update the status of step 10e in `docs/roadmaps/v1.md`, with its completion note; verify that the row links the change.
