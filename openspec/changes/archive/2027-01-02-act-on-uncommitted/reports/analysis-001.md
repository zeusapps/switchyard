# Analysis report: act-on-uncommitted / analysis-001

## Review target

- Reviewer / role: analysis-001 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 (the installed command line; the session's own version is not shown) / subagent / claude-opus-5-6
- Date: 2027-01-01 (UTC)
- Change root / assignment: `openspec/changes/act-on-uncommitted` / analysis-001
- Task and requirement references: all tasks of [tasks.md](../tasks.md), [design.md](../design.md), [ignoring-files](../specs/ignoring-files/spec.md), [context-menus](../specs/context-menus/spec.md)
- Scope and relevant neighboring paths: the whole diff from the baseline with the untracked files; beside it `RepositoryWriter.cs`, `FileDiffReader.cs`, `FolderTree.cs`, `ChangeReader.cs`, `file-list.ts`, `details-panel.ts`, `app.store.ts`, `overlays.ts`, `_controls.scss`
- Baseline commit: `566b787`
- Implementation identity: `head=40aa295 baseline=566b787 files=20 diff=bdb4005dbbb5 untracked=4/ac964ccd1dc1`, as the assignment gives it
- Before/after identity: the same summary line before and after the analysis. No unexpected change
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| The write of `.gitignore` | Source reading; a probe with another program that appends to the file all the time | [probe](evidence/analysis-001/ignore-race.cs.txt), [output](evidence/analysis-001/ignore-race-output.txt) | ANALYSIS-002. Windows only. The load is artificial, so the counts are no rate of daily use |
| The menu that waits for its read | Source reading; a unit probe of `ContextMenus` | [probe](evidence/analysis-001/late-menu.spec.ts.txt), [output](evidence/analysis-001/late-menu-output.txt) | ANALYSIS-001. The probe expects no menu after a click or a key; two of its three cases fail, because the menu opens |
| One rule for "all" | Source reading of the panel, the headers and the menu | `actions.ts:580`, `file-list.ts:420-437`, `with-changes.ts:386` | ANALYSIS-004, ANALYSIS-007 |
| Cost in a large repository | Source reading of `ChangeReader` and its callers | see ANALYSIS-004 and ANALYSIS-005 | No time was measured, because QA ran its suites meanwhile |
| The rule for an ending and a folder, in two places | Comparison of `IgnoreWriter.Line` and `Actions.ignoreEntries` | both take the last part of the name, its last dot and a dot that is not the first character; both leave out a nested repository | No finding. They agree today. If they come apart, an entry that the backend does not know is a visible 400. Design decision 3 asks for the plain form in the interface, so the second copy has a reason |
| The style of the question buttons | Source reading of every ellipsis in the styles | `overlays.scss:37`, `_controls.scss:35` | No finding. The rule reaches only the two labels in the footer of a question. I found no other button of these mixins that cuts its label with an ellipsis |
| Link guards and path checks | Source reading | `FolderTree.At` and `ValidatePath` are reused | ANALYSIS-008 for the checks beside them |

## Findings

"Needed" means that I advise the fix in this change. "Can wait" means that nothing breaks without it.

### ANALYSIS-001: The menu of the uncommitted changes opens late, over what the user does by then

- Severity: warning. **Needed**
- Related task / requirement: 2.2, design decision 5
- Locations: `ui/src/app/layout/overlays/context-menus.ts:121-150`
- Observation: With a commit selected, the menu opens only after two reads. Four things drop a late menu: a newer menu, another tab, an open overlay, and a row that is gone. A click on a commit or typing in a field does not drop it. The menu then opens and takes the focus to its first entry, "Stage all". The next Enter or Space stages everything and ends a partial staging. `docs/architecture.md` says that the menu does not open when the user has gone on meanwhile, which is not so in these cases. The wait is as long as the reads, so it shows in a large repository.
- Proposed improvement and benefit: Count a press of the mouse or of a key as "gone on". `capture` already gets every `mousedown` before the rows do. Let it raise `asked`, and let a `keydown` listener do the same. No new state is needed.
- Behavior-preservation risks: The `mousedown` and the `keydown` that open the menu come before `open`, so they do not drop their own menu. A key that is held (Shift+F10) repeats; leave out events with `repeat`.
- Evidence type: measured result of a unit probe (the menu opened after a click on a commit and after typing in a field). The effect of the next Enter is read from `FocusMenu` in `overlays.ts` and was not tried in a browser.
- Verification / measurement plan: one unit test with a read that answers after a click and after a key.
- Relationship: none

### ANALYSIS-002: Adding the lines in the open file is safer than replacing the file, and is less code

- Severity: warning. **Needed**, as a decision of the PM: it changes design decision 4
- Related task / requirement: 1.1, design decision 4, "The ignore file stays as it was otherwise"
- Locations: `src/ZeusApps.Git.Core/Repositories/IgnoreWriter.cs:42-92`, `OpenRepository.cs:65-66` and `:235`, `tests/ZeusApps.Git.Tests/IgnoreWriteTests.cs:212-234`
- Observation: The writer makes a temporary file beside `.gitignore`, reads `.gitignore` again, compares, and replaces it. A line that another program adds between the comparison and the replacement is lost without a word. The probe shows this: 122 lines of the other program were gone after 166 writes of the app under constant load. The temporary file also stands in the checkout for a moment, where `git add -A` of an agent can take it. The replacement also loses the hidden attribute and the access rules, which the ledger holds as a known limit.
- Proposed improvement and benefit: The content only grows at its end, so no replacement is needed. Keep the check for a folder and a link. Then open the file once (`FileMode.OpenOrCreate`, `FileAccess.ReadWrite`, `FileShare.Read`), read it, and write only the added bytes at its end. Windows keeps other writers out while the file is open. In the probe this lost no line, made no second file and kept the hidden attribute. It removes the temporary file, the comparison, the copy of the Unix mode, the test hook in `OpenRepository` and its parameter: about 30 lines, and one known limit. One more try stays useful for a file that another program holds open.
- Behavior-preservation risks: A disk that is full in the middle of the write can leave a part of the added text; set the old length again on a failure. On macOS the share mode binds only programs that ask for it, so a very short window stays there, as today. Go to the end of the file just before the write. Keep the check for read-only, or change the test that expects that word.
- Evidence type: measured result for the lost lines, the temporary file and the attribute, on Windows, under artificial load; source observation for the rest
- Verification / measurement plan: the other tests of `IgnoreWriteTests` stay as they are. The test of the meanwhile write becomes one that holds the file open and expects a refusal with the file unchanged.
- Relationship: none

### ANALYSIS-003: A refusal is silent when another tab is in view

- Severity: suggestion. Can wait; it is one line
- Related task / requirement: "When the ignore file cannot be written"
- Locations: `ui/src/app/layout/overlays/actions.ts:510-516`
- Observation: `refused` leaves the message below the lists when another tab is active. If the first tab shows a commit, the user sees nothing there on coming back, until the uncommitted changes are selected.
- Proposed improvement and benefit: Notices belong to a tab already. Ask the tab of the write, `store.workingTreeSelected()[id]`, in place of `activeWorkingTreeSelected()`, and drop the comparison with `activeId`. One condition less, and the message waits in the right tab.
- Behavior-preservation risks: none found; the details panel is collapsed for all tabs at once.
- Evidence type: source observation
- Verification / measurement plan: a unit test of a refused write with another active tab; no unit test covers `refused` today.
- Relationship: none

### ANALYSIS-004: The menu does not take the shown lists while they are read again, and the headers and the panel do

- Severity: suggestion. Can wait
- Related task / requirement: 2.2, design decision 5
- Locations: `ui/src/app/state/with-changes.ts:385-389`; compare `actions.ts:1124` and `file-list.ts:420-437`
- Observation: `shownWorkingChanges` answers null while a refresh runs. The menu then starts two more reads beside the running ones and waits for them, when it opens and again when an entry is chosen. Each pair costs an index copy, two `git diff`, one `git status` and a look at every untracked file. Refreshes run often while an agent works. In All files the refresh also covers the open folders, so the time is longer. The header buttons and the command panel act on the same lists at once in that state.
- Proposed improvement and benefit: Remove `!reading.has(id)`. The lists on the screen then count for all three places, and the menu opens at once.
- Behavior-preservation risks: The lists can be a moment old, as they are for the headers. The questions still name the files.
- Evidence type: source observation; the time in a large repository is a hypothesis
- Verification / measurement plan: change the expectation in `with-changes.spec.ts:526-541`.
- Relationship: ANALYSIS-005

### ANALYSIS-005: With a commit selected, the lists are read a second time when an entry is chosen

- Severity: suggestion. Can wait; the PM decides
- Related task / requirement: 2.2, design decision 5
- Locations: `ui/src/app/layout/overlays/actions.ts:648-664`
- Observation: Design decision 5 asks for one read before the menu, and that "Discard all" lists what it read. The code reads again after the choice. Nothing shows during that read, so in a large repository a click seems to do nothing. The gain is small for "Discard all" and "Ignore": their question can stay open for any time, and the write then takes the files of that moment.
- Proposed improvement and benefit: Act on the shown lists, else on the lists that the menu was opened with. This removes the asynchronous branch, its error path, its check of the tab and two unit tests (`actions.spec.ts:1229` and `:1248`): about 10 lines of code.
- Behavior-preservation risks: "Stage all" leaves out a file that came while the menu was open. A new file that was deleted in that time can make git refuse, with its reason in the notice. Without the change, the second read covers both. Adapt the sentence in `docs/architecture.md`.
- Evidence type: source observation
- Verification / measurement plan: the unit tests of the menu.
- Relationship: ANALYSIS-004. Each of the two stands on its own

### ANALYSIS-006: `ignoreFiles` is a copy of `writeFiles`

- Severity: suggestion. Can wait
- Related task / requirement: 2.1
- Locations: `ui/src/app/state/with-writes.ts:126-154`
- Observation: The two methods have the same 12 lines: mark the entries, send, keep the reason, unmark. Only the request and the words of the action differ.
- Proposed improvement and benefit: One private function beside `begin` and `end` that takes the request as a function. About 10 lines less, and one place for the rule of a refused write.
- Behavior-preservation risks: `writeFiles` answers true for no files; keep that.
- Evidence type: source observation
- Verification / measurement plan: the existing unit tests of both methods.
- Relationship: none

### ANALYSIS-007: Small copies of one rule

- Severity: suggestion. Can wait; most of it is older than this change
- Related task / requirement: 2.2
- Locations: `file-list.ts:420-437` (two copies of "every file of a group as entries", which `Actions.all` has too); `with-changes.ts:83` and `app.store.ts:177`, `:384`, `:737` (the two targets of the uncommitted changes, now written four times); `actions.ts:542` (the cut of a long list after 8 names, beside the new `firstListed`, which cuts after 10)
- Observation: The change made a name for each of these rules and left the older copies.
- Proposed improvement and benefit: Export `WORKING_TREE` and use it in the store. Use `firstListed` for the question of "Discard". Give the two header handlers one helper for the entries of a group. About 8 lines less.
- Behavior-preservation risks: The question of "Discard" would name up to 10 files and not 8.
- Evidence type: source observation
- Verification / measurement plan: existing tests.
- Relationship: none

### ANALYSIS-008: Checks for requests that the app never sends

- Severity: suggestion. Can wait
- Related task / requirement: 1.1, the profile's "Scope of robustness"
- Locations: `IgnoreWriter.cs:150-153` and `:160-164`
- Observation: The writer refuses empty parts, a part `.` and, on Windows, a backslash. The paths come from git's own list, which has none of these. The other writers do with `ValidatePath` alone. A wrong line would also do no harm, because the file is the user's to correct.
- Proposed improvement and benefit: Remove the two checks and the test row `a//b`: 10 lines. Keep the check for a line end, which would add a second line.
- Behavior-preservation risks: only for a request that the interface does not make.
- Evidence type: source observation
- Verification / measurement plan: the other rows of the test.
- Relationship: none

## Re-verification

Not applicable: this is the first analysis of the change.

## Assessment and limitations

The structure fits `docs/architecture.md`: the backend builds the line, the write runs in the queue of the repository, and staging, stashing and discarding have no second path. I advise ANALYSIS-001 and ANALYSIS-002 in this change. ANALYSIS-002 needs the PM's decision, because it replaces a part of design decision 4. The others can wait.

- The probes ran on Windows, in a copy without `.git` outside the repository. Nothing ran on macOS.
- I did not run the .NET tests, the interface tests, the browser suite or the format check. QA has them.
- No time was measured.
- The proposals were not built into the app. The probe has only the write of ANALYSIS-002.
