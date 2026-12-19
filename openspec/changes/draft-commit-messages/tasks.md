# Tasks

## 1. Server: clients and drafts

- [ ] 1.1 Program resolution and sign-in checks for Claude Code and Codex on Windows and macOS (design decision 2), with unit tests and no account details in output or logs.
- [ ] 1.2 The shared prompt and the diff budget: lock, generated, minified and binary files by name and counts, about 100 kB of whole files, the partial note, the last 10 subjects, Amend input, both instruction texts (decisions 1, 4).
- [ ] 1.3 The two adapters behind one interface: command lines from decision 1, standard input only, empty temporary folder removed afterwards, answer parsing, discarding a draft that used a tool or ran a command, cancel by killing the process tree, two-minute timeout.
- [ ] 1.4 Endpoints and live events: start, cancel, client status; one draft per tab; preferences for the client and instructions (decisions 3, 5). Endpoint tests.

## 2. Interface

- [ ] 2.1 The commit box: Draft and Cancel, the reason when Draft is unavailable, filling the fields, the replace question, failure messages.
- [ ] 2.2 The client and instructions dialog, and command panel entries for Draft, choosing the client and editing instructions.
- [ ] 2.3 The mascot: thinking during a draft and the ticket reaction (mascot delta), in calm mode and reduced motion as specified.

## 3. Acceptance

- [ ] 3.1 Release build with 0 warnings, format, .NET and interface suites, the affected browser specs in Edge and WebKit for Windows (developer); the full browser suite once, in QA. Live drafts with both clients on Windows and the no-traces check. Map every scenario to evidence; screenshots of the commit box states in both themes.
- [ ] 3.2 Update `docs/architecture.md` (drafts, adapters, budget) and add the macOS client-finding check to the friend's checklist.
- [ ] 3.3 Trial package and trial script for the user, with the choices above.
- [ ] 3.4 After the user's approval, merge into the local `main` without a push. Update step 7's status in `docs/roadmaps/v1.md` and verify its links.
