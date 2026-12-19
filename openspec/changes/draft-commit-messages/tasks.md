# Tasks

## 1. Server: clients and drafts

- [x] 1.1 Program resolution and sign-in checks for Claude Code and Codex on Windows and macOS (design decision 2), with unit tests and no account details in output or logs.
- [x] 1.2 The shared prompt and the diff budget: lock, generated, minified and binary files by name and counts, about 100 kB of whole files, the partial note, the last 10 subjects, Amend input, both instruction texts (decisions 1, 4).
- [x] 1.3 The two adapters behind one interface: command lines from decision 1, standard input only, empty temporary folder removed afterwards, answer parsing, discarding a draft that used a tool or ran a command, cancel by killing the process tree, two-minute timeout.
- [x] 1.4 Endpoints and live events: start, cancel, client status; one draft per tab; preferences for the client and instructions (decisions 3, 5). Endpoint tests.

## 2. Interface

- [x] 2.1 The commit box: Draft and Cancel, the reason when Draft is unavailable, filling the fields, the replace question, failure messages.
- [x] 2.2 The client and instructions dialog, and command panel entries for Draft, choosing the client and editing instructions.
- [x] 2.3 The mascot: thinking during a draft and the ticket reaction (mascot delta), in calm mode and reduced motion as specified.

## 2a. After the user's trial (design decision 8)

- [ ] 2a.1 A moving multicolored border on the message box and the Draft action while a draft runs; still under reduced motion.
- [ ] 2a.2 The branch name in the shared prompt, with the ticket hint, and no trailers unless the instructions ask; tests for both clients.
- [ ] 2a.3 One bordered message box with a split line, Draft and Commit inside at the bottom, a description that grows with its text, the keys shown (Ctrl+Shift+Enter drafts; Ctrl+Enter drafts when the box is empty), and Replace as the default of the replace question.

## 3. Acceptance

- [ ] 3.1 Release build with 0 warnings, format, .NET and interface suites, the affected browser specs in Edge and WebKit for Windows (developer); the full browser suite once, in QA. Live drafts with both clients on Windows and the no-traces check. Map every scenario to evidence; screenshots of the commit box states in both themes.
- [ ] 3.2 Update `docs/architecture.md` (drafts, adapters, budget) and add the macOS client-finding check to the friend's checklist.
- [ ] 3.3 Trial package and trial script for the user, with the choices above.
- [ ] 3.4 After the user's approval, merge into the local `main` without a push. Update step 7's status in `docs/roadmaps/v1.md` and verify its links.
