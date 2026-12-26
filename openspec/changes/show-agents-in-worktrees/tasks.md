# Tasks

## 1. Server: the list of sessions

- [x] 1.1 Find, read-only, where an installed Bell Tower puts `bell-tower` and the exact field names of `bell-tower list` that design decision 3 needs, from Bell Tower's repository (`D:\Code\ZeusApps.BellTower`: `docs/installation.md`, `ListCommand`, `SessionSummary`, `SessionIdentity`, `SessionState`). Do not run the user's Bell Tower. Record both in `docs/architecture.md`; verify by the recorded text.
- [x] 1.2 Add a mode to the test helper that stands in for `bell-tower list`: it prints a list from a file beside it, waits, or fails. Verify with the reader's tests of 1.3.
- [x] 1.3 Add the reader in `src/ZeusApps.Git.Core` (decisions 1 to 5): find the program, run the command with no window and a time limit, read the fields, and give each session its worktree. Verify with tests for: two clients, a session in a folder below a worktree, a session outside every worktree, unknown fields, an entry without a folder, an unknown activity, output that is not JSON, a command that fails, a command that hangs, no program, two reads asked at once, and the three places of the search with a program that is not on `PATH`.
- [x] 1.4 Add the endpoint that gives the sessions of the open projects' worktrees, with the short keep of decision 5. Verify with one endpoint test for a list and one for no Bell Tower.
- [x] 1.5 Measure one read with the stand-in and record the time and the pace in `docs/architecture.md`, with the rule, the source and the limits. Verify by the recorded number and text.

## 2. Interface: the badge

- [x] 2.1 Show the badge on the worktree row and on the tab, with the two looks and the hover text (decisions 3 and 7), and ask for the list at the pace of decision 6. Verify with unit tests for the look and the text, and with a browser spec in `ui/e2e` that uses the stand-in: a working session, an open session, a session that ends, and no Bell Tower.
- [x] 2.2 Add the line of decision 8 to the questions of Remove worktree and Discard all. Verify in the same spec: the line is there for a working session, absent for an open one, and the choices are unchanged.
- [x] 2.3 Verify in the same spec that a check-out and a stash run with no question where an agent works.
- [x] 2.4 Take screenshots in light and dark of: the worktree list and the tabs with both looks, the hover text, and the question of Remove worktree with its line. Verify that the files are in the change's `screenshots/`.

- [x] 2.5 Make the badge the built-in picture of the client (design decision 7 and the spec's requirement "The badge shows the client"), reusing the pictures and the component of the history. Verify with unit tests for one client, both clients, two sessions of one client and an unknown client, in the browser spec, and by new screenshots of task 2.4.

- [x] 2.6 Make `scripts/smoke-test.ps1` set `SWITCHYARD_BELL_TOWER` to a path that does not exist for the app that it starts (design decision 9), and say so in `docs/development.md` where the smoke test is described. Verify by reading the script and by a run of the script's own tests, if it has any; the smoke test itself is a visible check and is not run for this.

- [x] 2.7 Give the badge its three looks (design decision 7 and the spec's requirements "Three looks: works, waits for the user, open" and "The looks are quiet"): the shared moving border for working, the static amber corner mark for waiting, the plain subdued picture for open; and make an Escape on a badge with open text stop there. Verify with unit tests for each scenario of the two requirements, in the browser spec, with a test for the Escape, and by new screenshots in light and dark that show the three looks.

- [x] 2.8 Let the reason decide the waiting look and the hover text before the activity (design decision 7 and the scenario "An agent asks in the middle of its work"). The lines in the two questions still follow the activity. Verify with unit tests for a working session with each of the three reasons and with the reason done, and in the browser spec with the stand-in.

## 3. Integration

- [x] 3.1 Run the format check, the .NET test classes of the touched code, the interface unit tests and the browser specs of the touched views in Edge; verify that all pass and name them in the handoff.
- [ ] 3.2 Update the status of step 9b in `docs/roadmaps/v1.md`, with its completion note; verify that the row links the change.
