# Analysis report: browse-openspec-changes / Analysis 1

## Review target

- Reviewer / role: independent subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.358 (from the ledger, not observed by the reviewer) / subagent, auto mode / `claude-opus-5-6`
- Date: 2026-12-30T21:52:41Z (time of the second identity record)
- Change root / assignment: `openspec/changes/browse-openspec-changes` / Analysis 1
- Task and requirement references: [tasks](../tasks.md); [design](../design.md) D4, D10, D14, D16; [delta spec](../specs/openspec-changes/spec.md); [ledger](ledger.md)
- Scope and relevant neighboring paths: `src`, `tests`, `ui/src`, `ui/e2e`, `docs/architecture.md` as changed since the baseline. Neighbors read: `LinkFiles.cs`, `VersionFiles.cs`, `WorktreeLinks.cs`, `DraftManager.cs`, `file-list.ts`, `with-changes.ts`, `keymap.ts`, and the main specs `changed-files`, `command-panel` and `keyboard-operation`
- Baseline commit: `9bc82ef`
- Implementation identity: `head=9e0d681 baseline=9bc82ef files=67 diff=1341bd1c9f5c untracked=23/d90ce49e05e7`
- Before/after identity: the summary line is the same before the first step and after the last one. No unexpected edit.
- Prior reports / rechecked findings: none

## Analysis performed

No test, build or benchmark was run. Every finding is a reading of the source unless it says otherwise.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Identity | `review-identity.ps1 -Baseline 9bc82ef -Paths src tests ui/src ui/e2e docs/architecture.md`, before and after | The summary lines above | Passed |
| Duplication, backend | Read `OpenSpecFiles.cs` beside `LinkFiles.cs`, `VersionFiles.cs` and `WorktreeLinks.cs` | ANALYSIS-004, 008 | Done |
| Duplication, interface | Read `openspec-list` beside `file-list`: code, rows, templates, styles | ANALYSIS-005 | Done |
| Complexity and architecture | Read the owner and the life of the watch, the store feature, the key map and the actions | ANALYSIS-001, 002, 003, 006, 007, 009, 012 | Done |
| Performance | Followed each trigger to its requests and git processes in the code | ANALYSIS-002, 003, 010 | Hypotheses. Nothing was timed |
| First bundle | Counted characters in a production build that was already in the ignored output `ui/dist` | See question 7 | The build was not made by the reviewer. Its tie to the reviewed identity is not proven |
| Tests | Read the new and changed .NET, unit and browser tests | ANALYSIS-011 | Read only |

## Findings

No critical finding. Six warnings, six suggestions. By the reviewer's proposal none blocks the merge. ANALYSIS-001 and ANALYSIS-006 need a decision of the PM before the archive.

### ANALYSIS-001: The new default key `A` silently covers a user's own `A`

- Severity: warning. Not blocking, but decide before the merge.
- Related task / requirement: 2.7, D14; main spec `keyboard-operation`, "The user's own keys"
- Locations: `ui/src/app/layout/overlays/keymap.ts` 153-158 (`clash`), 196-232 (`withUserKeys`), 273-274; `ui/e2e/keyboard-operation.spec.ts` 159; `openspec/changes/archive/2026-12-29-operate-by-keyboard/trial-keymap.json`; `docs/roadmaps/v1.md` 597
- Observation: A plain single key of a panel wins over the same key of the whole window, and `withUserKeys` gives no notice for it. The rule is older than this change and is written in the architecture notes. The new part is the letter. The trial layout in the repository gives `A` to "main view", and the roadmap says that this layout is in use on trial. With it, `A` in the file list or the diff now shows All files. It no longer goes to the main view. The file list is the usual place to press it. The browser test changed its own copy of the layout from `A` to `X`; the trial file was not changed. The ledger records the rule, but not that the trial layout is hit.
- Proposed improvement and benefit: Tell the user about this effect. For a lasting fix choose one: (a) the notice of the key file names a key that a panel's default covers; or (b) a key of the user's file wins over a panel's default of the same letter. Way (a) is the smaller one. Then a new default letter cannot break a key file without a word.
- Behavior-preservation risks: (a) also reports `T`, `F`, `V`, `M` and `O` where a file uses them, so the notice can appear for a file that was silent. (b) changes a written rule and a scenario of the main spec.
- Evidence type: source observation
- Verification / measurement plan: One case in `keymap.spec.ts`: a user entry `panel-main: ["A"]` gives the notice (a) or the command (b).
- Relationship: none

### ANALYSIS-002: Folders that no row shows are read at every notice

- Severity: warning, not blocking
- Related task / requirement: "Following the disk"; PM questions 3 and 4
- Locations: `ui/src/app/state/with-openspec.ts` 69-77 (`openFolders`), 128-131, 153-156
- Observation: `openFolders` takes every folder whose own fold is open. It does not look at the parents. Two kinds of folder stay in it: a folder below a parent that is closed, and a folder of a change that was archived, renamed or removed. The second kind gets a 404, a `console.error` and a failed entry at each read, until the tab closes or is not ready. So the requests for one notice grow with everything that was ever opened in the tab.
- Proposed improvement and benefit: Read only folders whose parents are all open. Drop the fold of a change that the new overview does not name any more. The cost of a notice is then the overview plus the folders in view.
- Behavior-preservation risks: Opening a parent must then also read the open folders below it. Without that they stay at "Reading the folder". The root rows have no parent fold of their own in the path, so the check needs their keys.
- Evidence type: source observation; the effect on speed is a hypothesis
- Verification / measurement plan: `with-openspec.spec.ts`: open a change and a folder in it, close the change, load again, and expect no request for either. A second case: the overview no longer names the change, and no request is sent for it. A third: open the parent again, and the folder below is read.
- Relationship: related to ANALYSIS-003

### ANALYSIS-003: Work is done for the mode while it is not shown

- Severity: warning, not blocking
- Related task / requirement: PM question 4
- Locations: `ui/src/app/state/app.store.ts` (`applyChange`, `refresh`, `checkActive`, the effects on `readyTab` and `entered`); `ui/src/app/state/with-openspec.ts` 114-132; `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs` 390-395
- Observation:
  - The `sidebar` notice, tab activation, foreground and reconnect call `loadOpenSpec` in every mode. That is right for the overview, which decides whether the mode is offered. But `load` also reads all open folders again. Entering the mode reads them once more, so the reads made outside the mode are lost work.
  - `ReadOpenSpecAsync` runs `ReadHeadAsync` (two git processes) before it looks for the folder. A checkout without an OpenSpec folder pays for both at each of these events, and the branch is then not used.
- Proposed improvement and benefit: Read the open folders only while the saved mode is OpenSpec. Look for the folder first, and ask git for the branch only when it is there. Most repositories then pay one look at the disk.
- Behavior-preservation risks: The files on disk can change between the look and the answer of git; the next notice corrects it, as today. The badge and the choice of the worktree's change stay the same. The entry into the mode must keep its read.
- Evidence type: source observation; the gain in time is a hypothesis
- Verification / measurement plan: Store unit test: with an open folder and mode `tree`, a `sidebar` notice sends the overview request only. Backend: count git processes for one overview read in a checkout without the folder; expect 0 from this read.
- Relationship: related to ANALYSIS-002

### ANALYSIS-004: The path check and the walk stand in two files

- Severity: warning, not blocking
- Related task / requirement: D4
- Locations: `src/ZeusApps.Git.Core/Repositories/OpenSpecFiles.cs` 147-192, 200-242, 246, 249-260, 278-279, 294-300; `src/ZeusApps.Git.Core/Repositories/LinkFiles.cs` 16-61, 70-122, 126, 129-140, 143-161, 164-165
- Observation: `Parts` is the same in both files except for its message. `IsGit` is the same, and `Exact` is the same as `Find`. The walk down the names, the loop of the listing, the walk of the read with `LinkView`, and the mapping of the exceptions are near copies. The refusal of a network target and of a target inside `.git` is written in both too. This is about 60 to 80 lines. It is the rule that keeps a request inside its folder, so a later fix in one file can miss the other. `VersionFiles` is reused correctly: the size limit, the binary check and the pictures are not copied.
- Proposed improvement and benefit: One internal helper that takes a root folder and a relative path. It holds the name check, the walk, the listing and the read. `LinkFiles` and `OpenSpecFiles` keep how they find the root, the order of their entries and their messages. One place for the rule.
- Behavior-preservation risks: The two messages differ and must stay. `LinkFiles` also reads a link to a file, with no path below it. The OpenSpec entries carry the target of a link; the others do not. The order of the entries differs.
- Evidence type: source observation
- Verification / measurement plan: `OpenSpecFilesTests` and the existing tests of `LinkFiles` pass without a change.
- Relationship: none

### ANALYSIS-005: The cursor keys of the file list are copied

- Severity: warning, not blocking
- Related task / requirement: D10; the two step 10e requirements in `changed-files`
- Locations: `ui/src/app/layout/openspec-list/openspec-list.ts` 116-127, 144-171, 208-226; `ui/src/app/layout/file-list/file-list.ts` 488-545, 587-594, 811-814; `openspec-list.html` 11-12; `file-list.ts` 327-338
- Observation: Up, Down, Home, End and the page keys, "a key that cannot move still brings its row into view", the pause before a file shows, and the search for the next row that can hold the cursor are written twice. Four long expressions, such as the page size, are the same text. In sum this is about 60 to 90 lines. The scroll itself is shared (question 1). One small difference in behavior is there: the OpenSpec list says that it has the keyboard on every focus, also after a mouse click. The file list says so only for a focus that shows the ring, or at a key. After a click, a change of the size can therefore move the OpenSpec list to its cursor where the file list stays.
- Proposed improvement and benefit: A pure function beside `cursor-scroll.ts`: key, rows, position, page size and a test for "can hold the cursor" in, the new position out. Both lists use it. Move `SHOW_PAUSE` there too, so that one list does not import the other. Use one rule for `hasKeys`.
- Behavior-preservation risks: The file list has more cases: a cursor whose file is gone, and marks with Shift. They must stay outside the function. Left and Right differ for good reason and should stay apart.
- Evidence type: source observation
- Verification / measurement plan: The key cases of `file-list.spec.ts` and `openspec-list.spec.ts` pass. The `hasKeys` difference needs one case: click a row, scroll away, change the size.
- Relationship: none

### ANALYSIS-006: After the archive two main specs would contradict each other

- Severity: warning. A decision of the PM is needed before the archive.
- Related task / requirement: 2.4; delta `openspec-changes`, lines 257-267; main spec `command-panel`, "Finding an entry"
- Locations: `openspec/changes/browse-openspec-changes/specs/openspec-changes/spec.md` 257-267; `openspec/specs/command-panel/spec.md` (requirement at 20); `ui/src/app/layout/overlays/actions.ts` 1004-1009; `ui/src/app/layout/command-panel/command-panel.html` and `.scss`
- Observation: The main spec says that actions that cannot run now are not listed. The delta and the code list "Show OpenSpec" as unavailable, with its reason. The change has no delta for `command-panel`. The code is also a special case: it is the only entry of the panel that is shown and cannot run, and the template and the style got a new state for it.
- Proposed improvement and benefit: Choose one. (a) Add a MODIFIED requirement for `command-panel` with this exception. (b) Do not list the entry without the folder; the key `O` still says why. Way (b) removes the special push in `actions.ts`, the new state in the template and its style and test, and fits the main spec.
- Behavior-preservation risks: (b) changes an accepted scenario of the delta, "the entry is shown as unavailable". A user who searches for the mode by name then finds nothing in such a checkout.
- Evidence type: source observation
- Verification / measurement plan: (a) strict validation of the change. (b) The browser test "without the folder the command of the mode says why" keeps its key part only.
- Relationship: related to ANALYSIS-007

### ANALYSIS-007: The new entries push git actions out of the first 50

- Severity: suggestion
- Related task / requirement: PM question 8
- Locations: `ui/src/app/layout/overlays/actions.ts` 1004-1013 and the comment on `commands` (about 848-853); `ui/src/app/layout/command-panel/command-panel.ts` 32-40; `ui/e2e/branches.spec.ts` 351-366
- Observation: With nothing typed the panel draws the first 50 entries in the order in which they were built. The new entries stand before the git actions. In the test repository this moved a wanted action past the cut, so the test now searches for each action by name. The comment on `commands` says that what is done with the repository must not be pushed out. In a checkout without the folder, an entry that cannot run holds one of the 50 places. The panel still says how many more there are, and the main spec does not fix the order on an empty search. So no requirement is broken.
- Proposed improvement and benefit: Add the three entries after the git actions. The most used actions then stay in view on an empty search.
- Behavior-preservation risks: Only the order on an empty search changes. A search ranks by the title.
- Evidence type: source observation
- Verification / measurement plan: Put the old single check back into `branches.spec.ts` and run that spec.
- Relationship: related to ANALYSIS-006

### ANALYSIS-008: Two small helpers for the preferences are copied

- Severity: suggestion
- Related task / requirement: D4, the setting of the place
- Locations: `src/ZeusApps.Git.Core/Preferences.cs` 221-288; `src/ZeusApps.Git.Core/Repositories/OpenSpecRules.cs` 162-181; `DraftManager.cs` 226-244
- Observation: `TextMapConverter` is `GivenNamesConverter` without the check of a value, about 33 lines. `OpenSpecPlace.Stored` and `With` have the shape of the draft instructions' map: a value for each common folder, set or removed.
- Proposed improvement and benefit: One converter with an optional check. One helper for "a text for each repository". About 40 lines less.
- Behavior-preservation risks: A value of the wrong type must still be skipped and not fail the whole file.
- Evidence type: source observation
- Verification / measurement plan: The existing tests of the preferences.
- Relationship: none

### ANALYSIS-009: The network check of the watch guards a rare path in one place only

- Severity: suggestion
- Related task / requirement: profile, "Scope of robustness"
- Locations: `src/ZeusApps.Git.Server/Repositories/OpenSpecWatch.cs` 102-114
- Observation: `OnNetwork` asks `DriveInfo` whether the target is a mapped network drive. Only the watch has this check. The reads go to the same drive. A `\\` target is refused before it gets here, in `OpenSpecFiles.Target`.
- Proposed improvement and benefit: Remove the method and name the case as a known limitation in one line. 13 lines less, and the use of `DriveInfo`, which is not checked on a Mac, goes too.
- Behavior-preservation risks: With a link to a mapped drive, the watch is then tried there. It may give no events or an error; the error path is already there.
- Evidence type: source observation
- Verification / measurement plan: Build and `OpenSpecWatchTests`. No test there names the network case today.
- Relationship: none

### ANALYSIS-010: An edit behind the link starts a full git check in each tab

- Severity: suggestion. "No change" is an acceptable answer.
- Related task / requirement: PM question 3
- Locations: `src/ZeusApps.Git.Server/Repositories/RepositoryTab.cs` 303-318, 479-482; `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs` 416-429
- Observation: An event from the target of a link goes through the same debouncer as every other event. So it runs the five reads of the git check (references, head, stashes, worktrees, status). Git reports nothing behind a link, so the check can find nothing new for this event. Several worktrees often link to one folder, and then each open tab does this.
- Proposed improvement and benefit: Where only the watch of the target had events, send the part `openspec` without the git check.
- Behavior-preservation risks: One more path in the tab beside the check. A burst with both kinds of events must still run the check.
- Evidence type: performance hypothesis. Not measured.
- Verification / measurement plan: Count the git processes for one edit at the target with one tab and with three tabs open. Act only when the count or the CPU time is visible in daily use.
- Relationship: none

### ANALYSIS-011: Some behavior is proved twice in the same depth

- Severity: suggestion
- Related task / requirement: profile, "Tests"; PM question 9
- Locations: `ui/e2e/openspec-mode.spec.ts` 320-356, 357-392; `OpenSpecRulesTests`; `OpenSpecFilesTests`; `OpenSpecEndpointTests` 17-54; `openspec-list.spec.ts`
- Observation: The profile asks for one test for each behavior. Three policies are proved in two layers:
  - which change is the worktree's own: all its cases in `OpenSpecRulesTests`, and again in the browser with a repository for each case;
  - the forms of the checkboxes and of the ledger: in `OpenSpecRulesTests`, and again in the browser;
  - the refused paths: in `OpenSpecFilesTests`, and again at the endpoint.
- Proposed improvement and benefit: Keep the cases at the rule. Keep one case from end to end for each, which proves the wiring. The browser spec gets shorter by several repositories.
- Behavior-preservation risks: Keep one case where the branch and not the folder decides, because the branch comes from git.
- Evidence type: source observation; the time saved is not measured
- Verification / measurement plan: Compare the cases one by one before a removal.
- Relationship: none

### ANALYSIS-012: Small leftovers

- Severity: suggestion
- Related task / requirement: simplification
- Locations and observations:
  - `openspec-list.ts` 68-81 and `ui/src/app/layout/keyboard/panels.ts` 69: the read-only list gives five members that do nothing, and `ListControls` got the optional `own`. Making the write members optional would say the same with less.
  - `ui/src/app/core/repository-service.ts`: no caller passes the `signal` of `openSpec` and `openSpecFolder`.
  - `src/ZeusApps.Git.Server/Repositories/OpenSpecEndpoints.cs` 34: `manager.Find(id)?` looks up a tab that `WithTab` already has.
  - `actions.ts` 708-711 and 1004-1009: when "Show OpenSpec" can run is written twice. Way (b) of ANALYSIS-006 removes most of it.
- Proposed improvement and benefit: Remove them when the files are open for another fix. Not worth a round of their own.
- Behavior-preservation risks: low
- Evidence type: source observation
- Verification / measurement plan: Build and the touched unit specs.
- Relationship: related to ANALYSIS-006

## Answers to the PM's questions

1. **D10.** Copied: the cursor keys (ANALYSIS-005). Shared: the scroll and size piece `cursor-scroll.ts`, the row marks, the icons and the frame and rows of the style. The scroll and size piece is one piece of code for both lists. Its behavior is the same except for the `hasKeys` input. In the two `*-rows.ts` files only the two texts of the note rows repeat; the row models differ for good reason. The new style file holds almost nothing that repeats.
2. **D4.** `VersionFiles` is reused, not repeated. `LinkFiles` is repeated (ANALYSIS-004). Inside this change the reads are sound: the listing and the file read go through `Parts` and `Find`, and the overview, which takes no path, goes through `Find`. The setting has its own check, `OpenSpecPlace.Problem`, which is stricter and gives a sentence for each reason.
3. **`OpenSpecWatch`.** Sound. The tab owns it. It is made in `StartWatching`, moved by `Follow` before an overview read when the target changed or events were lost, and released in `StopWatching`. A flag under the lock stops a late `Follow`. The reading found no way for it to outlive its tab or to be set up twice. A burst gives one notice after 300 ms of quiet, or every 2 s while it goes on. One notice costs one overview request and one request for each open folder; the archive counts as a folder only when it is open. One read runs at a time, and everything that asks meanwhile gives one more. See ANALYSIS-002 and ANALYSIS-010 for the cost.
4. **Reads of the interface.** A notice with both `sidebar` and `openspec` gives one read. At the start with OpenSpec as the saved mode there is one read, because the preferences are loaded before the tabs. Foreground reads by itself and also asks the server to check; a missed change then gives a second read, which is by design. `focus` and `visibilitychange` can both fire for one return to the window and then give one read more; that pair is older than this change. Old answers are dropped by their number. The requests are not aborted. The waste is in ANALYSIS-003.
5. **`actions.ts` and `navigation.ts`.** The commands have the shape of their neighbors, except the unavailable entry (ANALYSIS-006). The switch from OpenSpec to Tree before the wait in `goUncommitted` is one small function for the command and the app's own move, and the wait needs the new list to be drawn. It is acceptable where it is. The key `A` winning is a rule of the key map and no special case; its effect is ANALYSIS-001.
6. **Preferences.** Sound. An older build reads the unknown mode as List and writes List back when it saves, so the mode is lost there. The places survive, because unknown settings are kept. This build reads an older file with the defaults.
7. **First bundle.** The list, its rows, template and style, and the store feature are in the first bundle, because `DetailsPanel` imports the list statically. Counted in an existing build: at most about 16,000 characters for the list and 2,400 for the store feature, of 1,170,744 in the main file. That is under 2 %. The store feature cannot load later, because it decides whether the mode is offered. The list could, but no component loads later today, and the keyboard code expects the list right after one draw. Proposal: leave it. The budget is older than this change and is a task of its own. QA's measurement of base and target has priority over this count.
8. **Command panel.** The cut at 50 and the count of the rest are as the main spec describes. The spec does not fix the order on an empty search. The unavailable entry is against the spec (ANALYSIS-006), and the place of the new entries can be better (ANALYSIS-007).
9. **Tests.** Double proofs: ANALYSIS-011. No .NET test waits on the clock; the watch tests use injected sources and an advanced time. `openspec-list.spec.ts` waits for the real pause of 100 ms, where `file-list.spec.ts` uses fake timers. Two claims have no test that the reading found: the list stays usable while the archive is read, and the OpenSpec list keeps its cursor's row in view after a change of its size. By the profile a gap alone is no reason for a fix round.

**Windows and macOS.** No hard assumption of Windows was found. The name rules for Windows are behind `OperatingSystem.IsWindows()`. `DriveInfo` for a folder and file events behind a symbolic link are not checked on a Mac; the architecture notes say so for the events.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| none | first analysis | none | not applicable |

## Assessment and limitations

The change is in good shape. The watch, the reads of one tab, the preferences and the shared scroll are sound. The best value for a fix round is in ANALYSIS-002 and ANALYSIS-003 (small, in one file each) and ANALYSIS-004 (one place for a safety rule). ANALYSIS-005 and ANALYSIS-008 can wait for the next change of those files.

- Decisions needed: ANALYSIS-001 (tell the user, and which rule) and ANALYSIS-006 (spec delta or no entry).
- Not performed: tests, builds, timing, a check on macOS, a check in a real window.
- Line numbers in long files are from the reviewed identity. Where a line is not given, the name of the function is.
- Unexpected writes: none. The only write is this report.
