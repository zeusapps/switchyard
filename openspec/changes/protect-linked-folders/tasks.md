# Tasks

## 1. Server: the check and its callers

- [ ] 1.1 Probe on Windows, in throwaway repositories with real junctions, what git does behind a junction at or above a committed path for: stash push, pop, apply, switch, fast-forward merge, merge, rebase, continue and abort of both. Record the result of each in `docs/architecture.md`; verify by the recorded table and the probe script's log in the handoff.
- [ ] 1.2 Add the check of design decisions 3 and 6 in `src/ZeusApps.Git.Core/Repositories`, reusing `FolderTree` and `LinkReader`; verify with tests on real junctions for: a junction in place of a committed folder, in place of a committed file, above a path that only an incoming commit has, a symbolic link (not refused), an ignored junction with no committed path (not refused), no link, and a folder that cannot be looked at.
- [ ] 1.3 Call the check in front of Stash, Pop, Apply and every check-out in `RefWriter`; verify with one test for each action that it is refused, that no stash is made or dropped, that the branch is the same, and that every file in the target is unchanged.
- [ ] 1.4 Call the check in front of Pull, the fast-forward of a named branch (in the worktree that holds it) and Update all branches in `SyncRunner`; verify that the branch does not move, that the target is unchanged, and that Update all branches still updates the other branches and names the refused one.
- [ ] 1.5 Call the check in front of fast-forward, Merge, Rebase, Continue and Abort in `IntegrationRunner` (decision 4); verify that no operation starts, that a stopped rebase is still stopped after a refused Abort with the changed file in the target intact, and that the Abort message has its extra sentence.
- [ ] 1.6 Measure the check on a repository of 20,000 committed files without links and record the time in `docs/architecture.md`; add the cache of decision 8 only when it is above about 100 ms. Verify by the recorded number.
- [ ] 1.7 Describe the rule, the message and the known limits in `docs/architecture.md`; verify that the text names every action of the spec.

## 2. Interface: the refusal is readable

- [ ] 2.1 Check in the app, with the real backend, that the refusal of Stash, Pop, check-out, Pull, Update all branches, Merge by drop, Rebase, Continue and Abort shows the whole message where that action shows a failure; change only a place that cuts or drops it. Verify with one browser spec in `ui/e2e` that makes a junction in a repository of the test (Windows only, skipped elsewhere) and covers a check-out, a stash and an Abort.
- [ ] 2.2 Take screenshots of one refusal in light and dark from that spec; verify that the files are in the change's `screenshots/`.
- [ ] 2.3 Change the refusal message to the text of design decision 6, with no advice of a symbolic link, in the check, its tests, the browser spec and `docs/architecture.md`, and take the two screenshots again; verify with the tests of the message for a check-out, an Abort and a link whose target cannot be read.

## 3. Integration

- [ ] 3.1 Run the format check, the .NET test classes of the touched code and the browser specs of the touched views in Edge; verify that all pass and name them in the handoff.
- [ ] 3.2 Update the status of step 9e in `docs/roadmaps/v1.md`, with its completion note and the macOS checklist item if one is needed; verify that the row links the change.
