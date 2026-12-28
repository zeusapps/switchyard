# Analysis report: operate-by-keyboard / 1

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-28 02:25 UTC
- Change root / assignment: `openspec/changes/operate-by-keyboard` / Analysis 1, final review of the finished change
- Task and requirement references: [tasks](../tasks.md) A.1 to D.1, [design](../design.md) decisions 1 to 22, [keyboard-operation spec](../specs/keyboard-operation/spec.md)
- Scope and relevant neighboring paths: `src`, `tests`, `ui`, `docs/architecture.md`; the neighbors read are the store features for changes, writes and diffs, and the write path of stage and unstage in `RepositoryWriter.cs`
- Baseline commit: `9c79b06`
- Implementation identity: `Summary: head=a20cf59 baseline=9c79b06 files=82 diff=d3122f69e607 untracked=23/44267847e4bb`
- Before/after identity: the same summary line before and after the analysis; no unexpected difference
- Prior reports / rechecked findings: [qa-001.md](qa-001.md) read for context; no finding rechecked

Paths below without a root are under `ui/src/app/`. Line numbers are those of the reviewed working tree.

## Analysis performed

"Probe" means a temporary unit test that ran the real classes in a scratch copy of `ui` outside the repository. The copy had no `.git`. The probes are not in the repository.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| 1. Is a key data? | Read every `keydown`, `event.key` and key text outside `keys.ts` and `keymap.ts` | The other handlers only move inside a control or are a surface's own Escape or Enter. Badges, menus, command panel, hints, strip and shortcuts screen read the map | Done. The foundation holds: a changed key reaches every text. Gaps are in what the key file accepts: ANALYSIS-004 |
| 2. One handler | Read; 3 probes | Capture for chords and bubble for single keys is sound. Text fields, buttons and scroll bars keep their keys | Done. ANALYSIS-002, 003, 010, 014 |
| 3. Commands | Read; 1 probe | "Can it run, and why not" stands in three places | Done. ANALYSIS-005, 006, 009 |
| 4. Cursor rules | Read; 3 probes; a trial of repeated `git add` and `git reset` in a disposable repository | One race. Timers are cleared and old reads are dropped | Done. ANALYSIS-001, 007, 011 |
| 5. Key file | Read `KeyFile.cs`, `KeyMapEndpoints.cs`, `withUserKeys`; `KeyFileTests` and `PreferencesTests` | Size limit of 256 KB, bad JSON and bad entries are handled. The path comes only from the data folder. The file is never overwritten. The server checks the form and the interface checks the meaning, so no rule is there twice | Done. No safety problem. ANALYSIS-004 for the meaning |
| 6. Performance: keys | `lookup` timed in Node with the 61 default entries | About 42 microseconds for one stroke with two places. A user file with 2,000 keys for one command takes 72 ms, once | Done. No finding |
| 6. Performance: arrows and badges in 2,000 files | Read | Only the cursor's row has badges. The cursor search is one pass over the rows | Read only. No measurement: that needs a browser, which this assignment excludes |
| 6. Performance: diff | Probe in jsdom | See ANALYSIS-008 | Done, with a synthetic file |
| 6. First bundle | Each changed file minified alone, base against now | About 59 kB more. See ANALYSIS-015 | Estimate. No production build was run |
| 7. Tests | Read the new specs and the changed expectations | They check behavior. The table is repeated only for the `Mod+G` series, in two small lists. The changed expectations follow recorded decisions. No weakened expectation found | Done for unit and .NET tests; browser specs read as diffs only |
| Targeted unit tests | `quiet.ps1 npx ng test --watch=false --include ...` for keyboard, keymap, actions, shortcuts, file list, diff view, details panel and shared, in the scratch copy with the probes | 23 files, 483 tests, 11 of them probes | Passed |
| Targeted .NET tests | `quiet.ps1 dotnet test -c Release --no-build --no-restore --filter "FullyQualifiedName~KeyFileTests\|FullyQualifiedName~PreferencesTests"` | 26 tests | Passed, with the existing build |
| Browser tests, full suites | none | none | Not performed: excluded by the assignment |

## Findings

### ANALYSIS-001: A stroke between the two list reads stages or unstages another file

- Severity: warning
- Related task/requirement: design decision 12; the ledger decision of 2026-12-28 01:17 that a stroke in between does nothing
- Locations: `layout/file-list/file-list.ts` 95-103 (`cursor`), 528 (`cursorTarget`), 561-595 (`followLeft`); `state/with-changes.ts` 299-315 and 351
- Observation: the unstaged and the staged list are read apart and shown apart. After the last unstaged file is staged, the unstaged list can arrive first. `followLeft` then waits, correctly. But the cursor's row is gone, so `cursor()` falls back to the first file of the other group, and `cursorTarget()` offers it. A second Space then writes that file.
  - Probe: files `a` unstaged and `other` staged; `a` is staged; only the unstaged list is read. The target is `staged: other`. Space would unstage it.
  - Probe, the other way: `s` is unstaged, and `x` and `y` are unstaged. The target is `unstaged: x`. Space would stage a file that the user has not reviewed.
  - There is a second, smaller gap. The mark "being written" ends with the answer of the write, and the lists are read after it. A second Space in that time repeats the write. For a deleted file `git add` then fails with exit code 128 (tried in a disposable repository), so the user would see an error for a stage that worked. The gap itself is read, not tested.
- Proposed improvement and benefit: `cursorTarget()` gives nothing while a move waits and its file is gone: `this.follow !== null && !this.fileKeys().has(this.follow.from)`. For the second gap, keep the target empty also while `follow` waits for a write that succeeded. The rule "no file is written unseen" then holds.
- Behavior-preservation risks: `follow` stays set when a file does not leave its group after a write (probe). A plain test of `follow !== null` would then block the key on that file until the cursor moves. Use the condition above, and end `follow` when the lists were read and the file is still there.
- Evidence type: test (first gap); reading and a Git trial (second gap)
- Verification/measurement plan: a unit test in `file-list.spec.ts` that asks for the target between the two lists, in both directions
- Relationship: none

### ANALYSIS-002: A series of a panel command ignores its panel

- Severity: warning
- Related task/requirement: A.3, A.5, A.6; requirement "One key map" (the place where the key runs)
- Locations: `layout/overlays/keymap.ts` 107-112 (`seriesOf`); `layout/keyboard/keys.ts` 35-44 (`series`) and 101 (`second`)
- Observation: `lookup` filters by place, but `seriesOf` does not. The defaults have series only for the window, so they are correct. The key file accepts a series for every command.
  - Probe: `"stage-cursor": "Mod+G S"` gives no fault. With the focus in the graph, the strip lists "Stage or unstage" twice, and S stages the file at the hidden cursor of the changed files list.
  - Probe: `"go-in": "Mod+K K"` and `"stage-diff-file": "Mod+K K"` give no fault, because they are for different panels. The strip in the diff lists both, and the handler always takes the first.
- Proposed improvement and benefit: keep the places of the stroke with the leader, and pass them to `seriesOf`, which filters in the order of the places as `lookup` does. One rule of places then holds for both kinds of keys.
- Behavior-preservation risks: low. The window's series stay as they are, because "window" is always one of the places.
- Evidence type: test
- Verification/measurement plan: a unit test in `keys.spec.ts` with a user series of a panel command, from its own panel and from another
- Relationship: ANALYSIS-010 is in the same function

### ANALYSIS-003: Behind a dialog the handler takes panel keys that the dialog's fields need

- Severity: warning
- Related task/requirement: A.3; requirement "Keys do not fight with typing" (only the keys of the open surface run)
- Locations: `layout/keyboard/keys.ts` 137-155 (`behind`), 141 and 154; `layout/overlays/prompt.html` 73
- Observation: `behind` looks the stroke up in all panels and stops the browser's action for each chord. No panel key can run there, so this only takes keys away. Probe: Alt+Down on a `select` in a dialog is stopped. That is the Windows key that opens the list, and the dialog that asks for a remote has such a list. By reading, Cmd+Up and Cmd+Down in a dialog's text area on a Mac are taken too.
- Proposed improvement and benefit: look up only `["window"]`. This is shorter and gives the keys back.
- Behavior-preservation risks: a panel chord that the browser also uses would reach the browser behind a dialog. None of the default panel chords does that on Windows, by reading. `open-menu` and the function keys are keys of the window, so they stay covered.
- Evidence type: test (Alt+Down); reading (Mac)
- Verification/measurement plan: a unit test in `keys.spec.ts`; Alt+Down on the remote list in a browser test if one exists for that dialog
- Relationship: none

### ANALYSIS-004: The key file accepts keys that never work

- Severity: warning
- Related task/requirement: A.6; requirements "The user's own keys" and "One key map" (the key and its text are the same)
- Locations: `layout/overlays/keymap.ts` 80-99 (`readKey`), 133-141 (`faultsOf`); `layout/file-list/file-list.ts` 426-437; `layout/diff-view/diff-view.ts` 1166; `shared/platform.ts` `keyName`
- Observation: three kinds of keys pass or get a wrong message.
  - Movement keys. Probe: `"next-file": "Down"` and `"previous-file": "Home"` give no fault. The list uses these keys first, so the command never runs from the list, but the badge and the shortcuts screen show the key.
  - Punctuation with Shift, for example `Mod+Shift+,`. Probe: no fault. This is the known limit QA-004.
  - Names of built-in object members. Probe: `Mod+constructor` is read as a key and the notice shows the source text of a function.
- Proposed improvement and benefit: add one fault to `faultsOf` for a movement key in a panel that moves by it. Name punctuation by a small table of physical keys in `keyName`; the two special lines for Backquote and Slash become rows of it, and the known limit goes away. Use a `Map` or `Object.hasOwn` for the two name tables.
- Behavior-preservation risks: with physical names, a punctuation key on another layout is the key at the US position, as letters are now. That is a choice for the PM. Only the movement fault and the `Map` are needed for this finding.
- Evidence type: test (what is accepted); reading (that the list wins)
- Verification/measurement plan: rows in the existing fault test of `keymap.spec.ts`
- Relationship: QA-004

### ANALYSIS-005: The command panel leaves out "Commit" when nothing is staged

- Severity: warning
- Related task/requirement: B.7; the ledger decision of 2026-12-28 01:17 that the command panel does the same as the key
- Locations: `layout/overlays/actions.ts` 861-863 against 629-636
- Observation: the key goes to the message when nothing is staged, and the reason shows there. The panel lists "Commit" only when a commit can run or a commit of the history is selected. Probe, with the focus last in the files and nothing staged: the key can run, and the panel has no such entry.
- Proposed improvement and benefit: list the entry when `this.command("commit").unavailable` is empty. The key and the panel then follow one rule.
- Behavior-preservation risks: `actions.spec.ts` expects no entry when the focus was in the message and nothing is staged. That stays true with this rule.
- Evidence type: test
- Verification/measurement plan: one more expectation in `actions.spec.ts`
- Relationship: an effect of ANALYSIS-009

### ANALYSIS-006: The buttons for the next and the previous file do not do what their command does

- Severity: warning
- Related task/requirement: C.2; the requirement that a command behaves the same from its button
- Locations: `layout/diff-view/diff-view.html` 31 and 35; `layout/diff-view/diff-view.ts` 859-866 (`goToFile`) and 1020-1032 (`navigate`); `layout/overlays/actions.ts` 903-904
- Observation: the key and the command panel call `goToFile`, which puts the cursor on the first change. The buttons call `navigate`, which only opens the file. The buttons carry the badge of the command.
- Proposed improvement and benefit: the buttons call the same function. If the mouse must not move the cursor, record that as a decision, as was done for the hunk buttons.
- Behavior-preservation risks: a clicked button has the focus and is inside the diff, so `goToFile` would move the focus into the lines. A user who clicks the button again is not affected. A user who presses Enter on it again is.
- Evidence type: reading
- Verification/measurement plan: a unit test in `diff-keys.spec.ts` that clicks the button and reads the cursor
- Relationship: none

### ANALYSIS-007: A refused stage of the whole file leaves a move behind

- Severity: suggestion
- Related task/requirement: C.4
- Locations: `layout/overlays/actions.ts` 666-672; `layout/diff-view/diff-view.ts` 873-875 and 1239-1242
- Observation: before the write, `keep()` notes that the next file lands on its first change. When the write is refused, the diff's own write clears this note, but the write from `Actions` clears only the list's part. Probe: after a refusal the note is still there, and the next file that is opened gets the cursor on its first change. Without a refusal it gets none.
- Proposed improvement and benefit: set the note after the write succeeded, or clear it where `stayed()` is called.
- Behavior-preservation risks: low
- Evidence type: test
- Verification/measurement plan: the probe as a unit test, if this is fixed
- Relationship: ANALYSIS-011

### ANALYSIS-008: The search for a row runs once for each changed line

- Severity: suggestion
- Related task/requirement: C.1 to C.3
- Locations: `layout/diff-view/diff-view.ts` 761, 773-779 (`rowOf`), 793-798 (`inView`), 827-836, 850-857, 932
- Observation: `rowOf` goes through all rows, and `inView` calls it. `keepPlace` and `placeCursor` call `inView` for each changed line until one is on the screen. The cost grows with the square of the length. Probe, one added file, scrolled near its end, cursor off the screen, in jsdom:

  | Changed lines | `keepPlace` | `placeCursor` |
  | --- | --- | --- |
  | 2,000 | 29 ms | 23 ms |
  | 10,000 | 1,338 ms | 371 ms |
  | 20,000 | 539 ms | 543 ms |

  The 10,000 row is not consistent with the 20,000 row; warm-up of the engine is a possible cause. Each number is one run.
- Hypothesis, not measured: at 100,000 lines, which is the size of the project's own large-file check, the same growth gives more than 10 seconds for one key. A real browser can differ.
- Proposed improvement and benefit: work out the first and the last visible row once, and take the first changed line among those rows. That needs one pass and no search for each line.
- Behavior-preservation risks: in the side-by-side view one row holds two lines, and a fold stands for many lines. Keep both cases.
- Evidence type: measurement (synthetic); hypothesis for 100,000 lines
- Verification/measurement plan: time F and V once in Edge on an added file of 100,000 lines, scrolled to the end, before and after. No new benchmark is needed.
- Relationship: none

### ANALYSIS-009: "Can it run, and why not" stands in three places

- Severity: suggestion
- Related task/requirement: A.1; design decision 1
- Locations: `layout/overlays/actions.ts` 561-644 (`command`), 706-747 (`whyNot`), 749-946 (the lists of the command panel)
- Observation: the panel's lists decide with their own conditions what is there. `command` decides again for about 20 commands, and `whyNot` guesses the reason for the rest from the fact that an entry is missing. Toggle tree, whole file, next and previous change, draft, commit and the panel commands have their condition twice, and their titles stand in `COMMANDS` and in `add(...)`. ANALYSIS-005 is a case where two copies already differ. `actions.ts` is also the file that grew most.
- Proposed improvement and benefit: for a command that has a key, the panel's list asks `command(id)` and leaves the entry out when it has a reason. The title comes from `commandOf`. This can be done command by command, starting with those that `command` already decides.
- Behavior-preservation risks: the order and the groups of the panel must stay. "Commit" and "Draft" have special cases for a panel that is not shown.
- Evidence type: reading
- Verification/measurement plan: the existing `actions.spec.ts` and `overlays.spec.ts`
- Relationship: ANALYSIS-005

### ANALYSIS-010: A series ends when a second modifier of its leader is still held

- Severity: suggestion
- Related task/requirement: A.5, A.6
- Locations: `layout/keyboard/keys.ts` 99-101
- Observation: only `Mod` is removed from the second stroke. Probe: with `"fetch": "Mod+Shift+G F"`, F with both modifiers still held ends the series and runs nothing. The defaults use only `Mod+G`, so they are not affected.
- Proposed improvement and benefit: remove the modifiers that the leader has, not only `Mod`.
- Behavior-preservation risks: a second key that is written with Shift must be compared first
- Evidence type: test
- Verification/measurement plan: one case in `keys.spec.ts`
- Relationship: ANALYSIS-002

### ANALYSIS-011: Two mechanisms wait for the same diff

- Severity: suggestion
- Related task/requirement: B.3, C.1
- Locations: `layout/keyboard/navigation.ts` 39-45 and 173-201; `layout/diff-view/diff-view.ts` 483-497 and 877-901
- Observation: go in looks for the diff every 20 ms, for up to 10 seconds. It then focuses it and sends the event `diffenter`. The view answers by setting `arriving`, which is a second wait for the same diff to be read.
- Proposed improvement and benefit: go in calls the registered diff controls, and only `arriving` waits. The event and one use of the timer go away.
- Behavior-preservation risks: the timer also stops when the user presses a key or clicks. `arriving` needs the same rule. The diff view must exist before the call.
- Evidence type: reading
- Verification/measurement plan: `navigation.spec.ts`, `diff-keys.spec.ts` and the scenario browser spec
- Relationship: ANALYSIS-007

### ANALYSIS-012: The panels are described in several places

- Severity: suggestion
- Related task/requirement: A.2, B.1
- Locations: `layout/keyboard/keys.ts` 10-16; `layout/keyboard/panels.ts` 17-36; `layout/overlays/actions.ts` 579, 632, 656; `layout/keyboard/navigation.ts` 165
- Observation: `PANELS` and `ROOTS` both map an element to a panel, with other names and other selectors, and `actions.ts` asks with selectors of its own. Many selectors are `data-testid`, so a rename for a test would change the keys. The place "sidebar" has no command and no key.
- Proposed improvement and benefit: one table gives the element, the panel and the place. Remove the place "sidebar" until a key needs it.
- Behavior-preservation risks: the place "diff" is a part of the panel "main", so the table needs both columns
- Evidence type: reading
- Verification/measurement plan: `keys.spec.ts` and `panels.spec.ts`
- Relationship: none

### ANALYSIS-013: Opening the folders on the way to a file is written twice

- Severity: suggestion
- Related task/requirement: B.3
- Locations: `layout/keyboard/navigation.ts` 149-159; `layout/diff-view/diff-view.ts` 1020-1032; close to it `layout/file-list/file-list.ts` 228
- Observation: the first two are the same nine lines, with the same call to open the file after them.
- Proposed improvement and benefit: one method of the store that opens the folders and the file
- Behavior-preservation risks: low
- Evidence type: reading
- Verification/measurement plan: existing tests
- Relationship: none

### ANALYSIS-014: Small copies of the handler's and the badge's rules

- Severity: suggestion
- Related task/requirement: A.3, A.7
- Locations: `layout/tab-bar/name-field.ts` 113-115 with `layout/keyboard/keys.ts` 77 and 85; `layout/details-panel/commit-box.html` 43 and 48, `layout/tab-bar/tab-bar.html` 71, `layout/main-view/main-view.html` 128
- Observation: the name field looks chords up in the map itself, because the handler leaves this field out in two places. Four badges check the setting for key hints themselves and do not use `app-key-hint`.
- Proposed improvement and benefit: the handler treats the name field as it treats a dialog: it stops the browser's action and runs nothing. The badges use `app-key-hint` where their place allows it.
- Behavior-preservation risks: the commit box shows other text while it works, and the badge has other styles there
- Evidence type: reading
- Verification/measurement plan: `tab-bar.spec.ts`, `commit-box.spec.ts`, `key-hint.spec.ts`
- Relationship: ANALYSIS-003 changes the same function

### ANALYSIS-015: What this change adds to the first bundle

- Severity: suggestion
- Related task/requirement: D.1; the bundle budget
- Locations: the files in the table
- Observation: each changed file minified alone, now minus base. The sum is about 59 kB. The assignment gives 1.06 MB before and 1.11 MB now, with a budget of 1.00 MB, so the budget was passed before this change.

  | File | Added |
  | --- | --- |
  | `layout/overlays/actions.ts` | 13.2 kB |
  | `layout/diff-view/diff-view.ts` | 8.2 kB |
  | `layout/overlays/keymap.ts` | 7.1 kB |
  | `layout/overlays/shortcuts.ts` | 6.8 kB |
  | `layout/file-list/file-list.ts` | 4.4 kB |
  | `layout/keyboard/navigation.ts` | 4.2 kB |
  | `layout/keyboard/keys.ts` | 4.0 kB |

- Proposed improvement and benefit: the shortcuts screen is the one part that is needed only on request. A `@defer` block for it would take about 7 kB out. The app has no `@defer` now. The other windows of `overlays` are candidates for a change of their own, which is the way to get under the budget.
- Behavior-preservation risks: the first opening of the screen waits for a small file from the local server, and focus must go into the screen after it is there
- Evidence type: estimate; templates count as text here and not as compiled code
- Verification/measurement plan: compare the sizes that the production build prints
- Relationship: none

## Re-verification

| Finding | Prior report | Current evidence | Result |
| --- | --- | --- | --- |
| none assigned | | | |

## Assessment and limitations

- The foundation is right in its main point: a key is data, one handler runs it, and every text reads the map. The defects are at the edges of the foundation, where the user's key file goes past what the defaults use (ANALYSIS-002, 004, 010).
- ANALYSIS-001 is the most important finding, because it happens with the default keys and changes the index for a file that the user did not choose. No content is lost: stage and unstage can be undone, and a discard always asks.
- Six warnings: ANALYSIS-001 to 006. Nine suggestions: ANALYSIS-007 to 015. No critical finding.
- Not verified: how often the gap of ANALYSIS-001 is hit in the real app. The probe shows what happens in the gap, not how long it lasts.
- Minor, by reading, no finding: in the 100 ms after an arrow in the list, the next-file key still counts from the file that is open.
- Checks ran on Windows only. Mac behavior was read, not tried.
- ANALYSIS-016 to 020 are not used.
