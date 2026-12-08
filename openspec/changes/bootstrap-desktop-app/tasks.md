# Tasks

## 1. Repository and workflow

- [x] 1.1 Adapt the agent roles, templates, delegation workflow, client agent files and `AGENTS.md` from Bell Tower; verify that a search finds no Bell Tower-specific commands, paths or rules
- [ ] 1.2 Add `.gitignore`, `.gitattributes`, `.editorconfig`, `global.json`, `Directory.Build.props` and the solution with the three projects and a test project; verify that `dotnet build` passes with warnings as errors
- [ ] 1.3 Create the Angular project in `ui/` with exact dependency versions and embed its production build in the server; verify that one `dotnet build` from a clean checkout produces both
- [x] 1.4 Add the PM role, the delivery loop with its user gates, and the Claude Code `PM` output style as the project default; verify that the links resolve and that a new Claude Code session reports the style as active

## 2. Core

- [ ] 2.1 Implement the process runner; verify with tests for large simultaneous output and errors, input, non-zero exit, and cancellation that ends child processes
- [ ] 2.2 Implement the git search and version check; verify with tests for `PATH`, standard locations, missing git and the macOS stub
- [ ] 2.3 Implement the data folder and preferences; verify with tests for defaults, round trip, an unreadable file and a separate data folder

## 3. Local server

- [ ] 3.1 Implement the loopback server, connect exchange, session cookie and request checks; verify with one test for each `local-server-access` scenario except the network one
- [ ] 3.2 Verify that the server's only listening address is `127.0.0.1` with a test that reads the bound addresses
- [ ] 3.3 Add the info, git check and preferences endpoints and the live hub; verify that tests cover success and a request without a credential for each
- [ ] 3.4 Add logging to the data folder; verify with a test that tokens and cookies do not appear in the log

## 4. Window

- [ ] 4.1 Implement the window host with Photino, including startup, shutdown and startup failure; verify on Windows that closing the window ends the process and the server
- [ ] 4.2 Save and restore window placement; verify the off-screen rule with unit tests and a restart by hand
- [ ] 4.3 Try the folder dialog and HTML drag and drop in the real window on Windows; record the results in `docs/architecture.md`
- [ ] 4.4 Add `--no-window` and `--smoke-test`; verify that the smoke test returns 0 normally and 1 when the interface cannot connect

## 5. Interface

- [ ] 5.0 Set up the NgRx `AppStore` with its app info, git status, preferences and connection features, and the services they call; verify each feature with unit tests that use fake services, and that no component calls HTTP or the live connection directly
- [ ] 5.1 Build the layout from separate components with resizable sidebar and details panel and the "no repository open" state; verify with Playwright, including resizing by keyboard
- [ ] 5.2 Add system, light and dark themes; verify switching and persistence with Playwright, and review screenshots of both themes
- [ ] 5.3 Show the app version, git version, missing-git message with "check again", and lost connection; verify each state with Playwright

## 6. Builds and CI

- [ ] 6.1 Add the build script that produces the self-contained Windows folder and zip with the commit in the version; verify by running the smoke test from a copy outside the repository, with .NET and Node.js removed from `PATH`
- [ ] 6.2 Add the CI workflow for Windows and macOS: locked restore, build, unit tests, Playwright, format check and smoke test, plus the on-screen and input check on macOS from design decision 6; verify locally that each command passes on Windows
- [ ] 6.3 Ask the user to approve creating the GitHub repository and its visibility, then push; verify that CI passes on both systems

## 7. Completion

- [ ] 7.1 Write `docs/architecture.md` and `docs/development.md` and update `README.md`; verify that the documented commands work as written
- [ ] 7.2 Ask the user to start the build on the work machine; record whether it runs
- [ ] 7.3 Record the window host decision and the macOS result in `docs/roadmaps/v1.md`, and set step 1 to done
