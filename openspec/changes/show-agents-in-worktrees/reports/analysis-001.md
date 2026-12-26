# Analysis report: show-agents-in-worktrees / Analysis 1

## Review target

- Reviewer / role: Analysis 1 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 (from `claude --version`) / subagent, auto mode / `claude-opus-5-6`
- Date: 2026-12-26 18:35 UTC
- Change root / assignment: `openspec/changes/show-agents-in-worktrees` / Analysis 1, the final review
- Task and requirement references: tasks 1.1-1.5, 2.1-2.4 and 3.1 in [tasks.md](../tasks.md); decisions 1-9 in [design.md](../design.md); [spec.md](../specs/agent-sessions/spec.md)
- Scope: `src/ZeusApps.Git.Core/Agents/`, `src/ZeusApps.Git.Server/Repositories/AgentEndpoints.cs`, the changes in `LocalServer.cs` and `RepositoryManager.cs`, the changes in `ui/src`, `tests/` and `ui/e2e`, the new text in `docs/architecture.md`. Neighbors: `ProgramLocator.cs`, `ProcessRunner.cs`, `RepositoryOpener.cs`, `with-mascot.ts`, `graph-view.ts`, `context-menus.ts`, `sidebar.ts`, `person-picture.ts`, `with-author-pictures.ts`
- Baseline commit: `31e5b52`
- Implementation identity before: `head=39eb1a8 baseline=31e5b52 files=42 diff=e3c7a76abea3 untracked=17/4b87480bd506`
- Identity after: the same line. No unexpected change
- Prior reports / rechecked findings: none
- Out of scope by a PM note during the review: the present icons, and task 2.5. The note at the end answers the PM's question about the pictures

Bell Tower's program was not run and its data folder was not read. Its source was read at `a9b9163`.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| One reader, one rule | Read every use of the list | Only `AgentSessionReader.Parse` parses the output and says what a readable session is. The interface judges only the look and the words, in `agent-sessions.ts` | Met. One leftover second look at the folder: ANALYSIS-004 |
| Reuse | Read `ProgramLocator`, `ProgramCommand`, `ProcessRunner` | The search on `PATH`, the start and the end of the process tree are the existing ones | Met. No second way to run a process |
| Three-place search | Source; timing of the process scan | The scan runs only when the first two places have no program. It took 8 ms (7-23) with 390 processes. It opens each process named `bell-tower` to read, takes the path of its program file and closes it. It does not write to a process, signal it or end it. .NET asks for the right to read the process's memory, because it finds the path through the module list | Good. Two switches for one system rule: ANALYSIS-003 |
| `SWITCHYARD_BELL_TOWER` | Source; comparison with `ui/e2e/fake-clients.ts` | See "The variable" below | Keep it |
| Cost of a read | Bell Tower's source; own measurements | The stand-in leaves out the most expensive part | ANALYSIS-001 |
| Keep, limit, one read at a time | Source; `AgentSessionReaderTests` | The server shares one read and keeps it for 3 s. The interface's own guard (`running`) also covers the git reads that follow in the endpoint, which the server does not share. So the two guards are not one job done twice | Good. The size of the limit: ANALYSIS-001 |
| What the interface renders again | Source | See "Rendering" below | No finding. Hypothesis, not measured |
| State and shared words | Source | The sessions live once, in `agents` of `with-agents.ts`. The row and the tab use one component and one hover text. Both questions use `workingLine` | Met |
| Nothing interrupts the user | Search for sound, notification, question and stop in the change | None. Both questions open without waiting for the list | Met |
| Keys on the badge | Source of the badge and of the window's key handlers | The badge stops keys that belong to the window | ANALYSIS-002 |
| Clients | Source | One list and one rule. The only text for each client is its name | Met |
| Platforms | Source | On macOS the search ends before `PATH`, the login shell and the processes are looked at. The variable comes first, so the stand-in works there too | Met by source. Not run on macOS |
| Tests | `./scripts/quiet.ps1 dotnet test tests/ZeusApps.Git.Tests -c Release --no-build --no-restore --filter "FullyQualifiedName~AgentSession"`, with the variable set to a missing path | 12 passed, 0 failed, 0 skipped, on Windows | The test of a command that hangs moves an injected clock. Its 30 s waits only stop a hung test. The helper's mode is chosen by the program's name, like its mode for a version of the app |

### Measurements

Windows, git 2.51.0.windows.2, throwaway repositories with isolated configuration, no window. QA's tests ran on the same computer, so the numbers are higher than on a quiet one. Median, with the range in brackets.

| What | Time |
| --- | --- |
| The stand-in, `list` (12 runs) | 103 ms (78-663) |
| The four git reads that Bell Tower makes for one folder, 1 folder | 161 ms (145-196); an earlier series under more load: 244 ms (213-298) |
| The same for 3 folders | 435 ms (428-475) |
| The same for 7 folders | 1,320 ms (1,001-1,443) |
| `git worktree list --porcelain` in one repository | 60 ms (56-71) |

### The variable `SWITCHYARD_BELL_TOWER`

It is a sound seam and should stay in a released build.

- It is not the way the fake AI clients are named: those stand first on the backend's `PATH`. That way is not enough here. When a test has no stand-in, the search would go on to the usual folder and to the running processes, and find the user's Bell Tower. On macOS the search ends before `PATH`, so a stand-in on `PATH` would never be found.
- It fails safe: a path that does not exist means no Bell Tower, and the search does not go on.
- It costs one constant, one member and one branch. A user who sets it changes only which program is asked.

Two notes for the PM, not findings. Design decision 9 says "the same kind of override that the fake AI clients use"; the design should name the variable instead. The smoke test needs one line in `scripts/smoke-test.ps1` only, because `smoke-package.ps1` calls that script.

### Rendering

Source observation: each answer puts a new object into `agents`, also when nothing changed. So each read makes the sidebar's and the tab bar's templates check their bindings once. A worktree without a session keeps the same empty list, so its tab gets no new input. The words and the look are computed to equal text, so the page itself does not change.

Hypothesis: this costs a few milliseconds each 30 s, and the app already does the same after each change of the status. A comparison before the write would add code for no visible gain.

## Findings

### ANALYSIS-001: The pace and the limit rest on a stand-in that leaves out the real cost

- Severity: warning
- Related task / requirement: 1.5; design decisions 5 and 6 and the risk "A process start every 30 seconds"; "The badge stays current without load"
- Locations: `src/ZeusApps.Git.Core/Agents/AgentSessionReader.cs:21-23`; `ui/src/app/state/with-agents.ts:8`; `docs/architecture.md:225-230`
- Observation: `docs/architecture.md` says "Below 300 ms, so the pace is 30 seconds". The 100 ms are of the stand-in, which prints a file.
  - Bell Tower's `list` starts a launcher and then the program. For each different folder of its sessions it then runs four git commands, one after the other (`GitReader.ReadUncached`; five with a detached HEAD). A session has two folders when its working folder is not the one it was started in.
  - These git reads alone took 161 ms for 1 folder, 435 ms for 3 and 1,320 ms for 7. So a real read is above 300 ms from about 2 folders, and the design's own rule then asks for 60 s.
  - The limit is 3 s. At 150 to 190 ms for each folder, about 15 folders reach it, and fewer on a busy computer. Then the read ends as an empty list each time. The user sees no badge at all, and nothing tells this apart from "no Bell Tower". The roadmap notes that the user's sessions stay open for days, so many folders are likely.
  - The document also leaves out the app's own part: one `git worktree list` (60 ms) for each open project, in turn, whenever there is a session.
- Proposed improvement and benefit: change two constants and the text.
  - Set the pace to 60 s, as the design's rule says.
  - Raise the limit, for example to 10 s. No action and no question waits for the read, so a longer limit costs the user nothing, and it keeps the badge for many sessions.
  - Correct the paragraph "Time of one read": what the real command does, and the git reads for each open project.
  - At the trial, the user runs `Measure-Command { bell-tower list }` once with the full path of the launcher. The number then confirms or changes both constants.
- Behavior-preservation risks: a badge can be up to 60 s old. A command that really hangs blocks the next read for 10 s and not 3 s. Design decisions 5 and 6 name "about 3 seconds" and "about every 30 seconds", so the PM decides. The spec says "a few seconds" for the limit and "slow, regular" for the pace.
- Evidence type: measured result for the git reads and the stand-in; source observation for what Bell Tower runs. The total time of the real command is a hypothesis: nobody ran it.
- Verification / measurement plan: the measurement at the trial. The existing tests use the constants by name, so they stay valid.
- Relationship: none

### ANALYSIS-002: A badge with the focus takes the window's shortcuts away

- Severity: warning
- Related task / requirement: 2.1; design decision 7
- Locations: `ui/src/app/shared/agent-mark/agent-mark.ts:47-51`; the handler that loses its key: `ui/src/app/layout/graph/graph-view.ts:34` and `:416`
- Observation: the badge stops every key but Tab. The search of the history listens for Ctrl+F (Cmd+F on a Mac) on the document, after the badge. So with the focus on a badge, Ctrl+F does not open the search. A click on a badge gives it the focus, so the user meets this without using the keyboard to get there. Ctrl+P still works, because the tab bar listens before the badge.
- Proposed improvement and benefit: let keys with Ctrl or Cmd pass: `if (event.key === "Tab" || event.ctrlKey || event.metaKey) return;`. The tree around the badge already ignores these keys (`sidebar.ts`, `keydown`), so nothing else changes.
- Behavior-preservation risks: none found. The arrow keys, Enter and Space stay with the badge.
- Evidence type: source observation
- Verification / measurement plan: click a badge, press Ctrl+F, and see the search open. Task 2.5 changes this component anyway.
- Relationship: none

### ANALYSIS-003: Two switches say on which system Bell Tower is searched for

- Severity: suggestion
- Related task / requirement: 1.3; design decision 2
- Locations: `src/ZeusApps.Git.Core/Agents/BellTowerLocator.cs:22-23`, `:75` and `:86`; `tests/ZeusApps.Git.Tests/AgentSessionReaderTests.cs`, the last test
- Observation: `BellTowerEnvironment.Supported` says whether the system is Windows. `BellTowerEnvironment.Path.Platform` says it too, and the search on `PATH` follows that one. The macOS test has to set both. After the check of `Supported`, line 86 still chooses a file name for a system that is not Windows, which the app never reaches.
- Proposed improvement and benefit: remove `Supported`, check `search.Platform != HostPlatform.Windows`, and use `Name + ".exe"`. One member and one branch go, and an environment can no longer contradict itself.
- Behavior-preservation risks: none on Windows and macOS. The variable is still read before the check, so the stand-in works on both.
- Evidence type: source observation
- Verification / measurement plan: `AgentSessionReaderTests`; its macOS test then sets only the platform
- Relationship: none

### ANALYSIS-004: The folder of a session is judged in two places

- Severity: suggestion
- Related task / requirement: 1.3; the design's goal "one rule for what a readable session is"
- Locations: `src/ZeusApps.Git.Core/Agents/AgentSessionReader.cs:102-108` and `:137-154`
- Observation: `Parse` leaves out an entry whose folder is not a full path. `ByWorktree` then catches path errors for each session and leaves the session out again. After the first check, only a folder with a NUL character or one longer than about 32,000 characters can still raise an error (tried with `Path.GetFullPath`). Bell Tower takes the folder from a real session, so neither occurs.
- Proposed improvement and benefit: remove the `try` and `catch` in `ByWorktree` (about 8 lines). The rule then stands only in `Parse`.
- Behavior-preservation risks: with such a folder the request would fail. The interface then shows no badge and writes the error to its console, which is the rule for a list that cannot be read.
- Evidence type: source observation, with a check of `Path.GetFullPath` on six odd paths
- Verification / measurement plan: `AgentSessionReaderTests` and `AgentSessionEndpointTests`
- Relationship: none

### ANALYSIS-005: The rule for "the window is in use" has a second copy

- Severity: suggestion
- Related task / requirement: 2.1; design decision 6
- Locations: `ui/src/app/state/with-agents.ts:41-59`; `ui/src/app/state/with-mascot.ts:195` and `:244-251`
- Observation: both files hold the same test (visible and with the focus), the same three listeners and the same three removals.
- Proposed improvement and benefit: one small function in `ui/src/app/core`, for example `watchWindowUse(destroyed, changed)`, which adds and removes the three listeners and calls `changed(inUse)`. Each file loses about 8 lines, and a later correction for one engine is made once.
- Behavior-preservation risks: the mascot reacts only when the value changes, and the reader keeps its own check of `pace`. Both stay where they are.
- Evidence type: source observation
- Verification / measurement plan: the unit tests of both store features
- Relationship: none

### ANALYSIS-006: The test helper is copied under another name by three pieces of code

- Severity: suggestion
- Related task / requirement: 1.2
- Locations: `tests/ZeusApps.Git.Tests/FakeBellTower.cs:15-25`; `tests/ZeusApps.Git.Tests/FakeInstallation.cs:50-55`; `tests/ZeusApps.Git.Tests/RemovalTestSupport.cs:140-149`
- Observation: each lists the helper's files, leaves out or keeps the `.pdb`, and gives the program its new name. The change adds the third copy.
- Proposed improvement and benefit: give `CopyHelper` an optional program name and call it from the other two places. About 12 lines go.
- Behavior-preservation risks: `CopyHelper` does not overwrite today, and the other two do. The shared form should overwrite.
- Evidence type: source observation
- Verification / measurement plan: the test classes that use the three
- Relationship: none

### ANALYSIS-007: The pace is tested twice

- Severity: suggestion
- Related task / requirement: 2.1; the profile's rule "One test per behavior"
- Locations: `ui/e2e/agent-sessions.spec.ts:74-84`; `ui/src/app/state/with-agents.spec.ts`, the first test
- Observation: the browser test "gets its badge at the next regular read" moves the page's clock by 30 s until a badge shows. The unit test already checks the regular read, and the browser test before it already checks that a read shows a badge. Task 2.1 does not ask for this browser test.
- Proposed improvement and benefit: remove the browser test (12 lines, and one start of a page for each engine).
- Behavior-preservation risks: the scenario "A session starts while the app is open" is then covered by two tests together and not by one.
- Evidence type: source observation
- Verification / measurement plan: none needed beyond the two remaining tests
- Relationship: none

## Note for task 2.5: the pictures of the clients (not a finding)

**Reuse.** The pictures are assets at `agent-pictures/claude.svg` and `agent-pictures/openai.svg`. The map `AGENT_PICTURES` in `ui/src/app/state/with-author-pictures.ts` names them by `claude` and `codex`, the same words that a session's `client` has. So the badge needs no new asset and no new names. No request leaves the computer for them.

**The component.** `app-person-picture` can draw a badge picture as it is: give it `[pictureFor]` as a constant function that returns `AGENT_PICTURES[client]`, `[name]`, `[size]="16"` and no `email`. It then asks the backend nothing. It gives the light round background that the dark glyph needs, it prevents the browser's own dragging of an image, which would disturb the dragging of a tab, and it falls back to initials for a client that is not known. Do not pass the store's `pictureFor`: it looks up emails, and it is null while the user has author pictures off. These pictures are built in, so that setting should not hide the badge.

**What stands in the way in the present badge:**

- `AgentMark` stands in `shared/`, `PersonPicture` in `layout/person-picture`, and the map in `state/`. The simplest order: move `AgentMark` to `layout/`, where both of its users are, and the map to `core/agent-sessions.ts`.
- The host is a fixed square of 16 by 16 pixels with one drawing. Two clients need two pictures, so the width has to follow the content. Keep one host, so that there is one stop for Tab and one hover text.
- `look` is one value for all sessions. It has to be one for each client: group the sessions by client and call `agentLook` for each group. `agentLook`, `sessionLine` and `workingLine` need no change.
- `PersonPicture` hides what goes over its edge. The small mark for "works" has to stand beside it in the badge, not inside it.
- The styles for the disc, bolt, frame and prompt sign go. The rules for forced colors have to move to the small mark.
- In `sidebar.html` the outer `@if (store.agentsAt(...); as agents)` is always true, because an empty list counts as true. A `@let` with one `@if` says the same.

## Re-verification

None. This is the first analysis.

## Assessment and limitations

The change is small, stays inside its places and reuses the program search and the process runner. The reader, the state and the words each exist once. Nothing in it interrupts the user. ANALYSIS-001 matters most: with many open sessions the badge could be missing all the time, without a sign. ANALYSIS-002 is one line. The other five make the code smaller and can wait.

Not done: a run of the real Bell Tower, a measurement of the interface's rendering, a run on macOS, a browser test (QA runs them), and the full .NET suite. My temporary folder is removed, and no process of mine is left. No file besides this report was written.

Decision needed: the pace and the limit in ANALYSIS-001, because both numbers stand in the design.
