# Analysis report: group-worktree-tabs / 003

Result: 1 warning, 6 suggestions, no critical finding. A start with 15 tabs runs the same git commands as before. `docs/architecture.md` says what the code does, so the docs part of task 5.4 passes. Decide ANALYSIS-052 before the next trial, because it changes how the group names look in light themes.

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.357 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-23T16:32Z
- Change root / assignment: `openspec/changes/group-worktree-tabs` / analysis-003, task group 5
- Task and requirement references: tasks 5.1-5.4; design decisions 9 to 11 in [design](../design.md); "Group color", "Group menu" and "Close several tabs" in [specs](../specs/worktree-tabs/spec.md)
- Scope and relevant neighboring paths: the diff `a6fde59..62b65f9`; also `PreferencesStore`, `RepositoryTab`, `TabGroups`, `WorktreeReader`, `DraftManager`, `themes/color.ts`, `with-sync.ts`
- Baseline commit: `be0992e`
- Implementation identity (before): `head=62b65f9 baseline=be0992e files=71 diff=891df9d9dcaa untracked=0/e3b0c44298fc`; tracked diff SHA-256 `891df9d9dcaa071668e38b41c55699f3d942cb5cfa8a7ff5dc952cb93be50cfa`
- Before/after identity: the same summary line after the analysis. The folder `ui/qa004-probe/`, outside the scoped paths, is not from this analysis.
- Prior reports / rechecked findings: [analysis-001](analysis-001.md), [analysis-002](analysis-002.md); none rechecked. This diff makes no deferred finding worse.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Cost of a start with 15 tabs | Probe A | 142 git processes with and without group 5, the same commands. One more save of the preferences, only when a color is chosen. | No finding. One of the 4 old starts had 238 processes, from repeated checks; it does not concern this diff. |
| Cost of the menu and the panel | Probe B | One `git worktree list`, 105 to 157 ms, each time that the menu opens, or the command panel in a tab of a group. It does not block the menu. | No finding |
| Cost of the changes | Probe B | Open all with 14 worktrees: 1.9 s, 14 `rev-parse`, 1 save. Close 15 tabs: 19 ms, no git, 1 save. Choose a color: no git, 1 save. | No finding |
| Locks | Read | `gate` is held while the preferences lock is taken, never the other way: no change passed to `Update` takes `gate`. `opening` is taken before `gate`. No lock cycle. | The file is written while `gate` is held: ANALYSIS-053 |
| A tab that closes while its worktrees are read | Probe C | The closed group comes back. | ANALYSIS-051 |
| Saving a color, then sending the list | Read | The color is saved first, and the list reads it under `gate`. If the save fails, no list is sent and the old color stays. | No finding |
| Theme colors | Probe D | | ANALYSIS-052 |
| Growth of `RepositoryManager` | Line count | 417 lines at the base, 665 before group 5, 876 now | ANALYSIS-053 to 055 remove about 65 lines. No new class is needed for that. |
| Menu and command panel entries | Read `Actions.group`, `groupCommands` | Both use the same `Action` objects. The panel only adds the project to the titles. | No finding |
| Opening one repository and the worktrees | Read | `OpenAsync` and `OpenWorktreesAsync` share about 6 lines. One change for all tabs needs its own loop. | No finding |
| `docs/architecture.md` | Compared each changed paragraph with the code | The endpoints, the choice of a color, the active tab after a close and the menu agree with the code. | Passes. It does not describe the question for several tabs; see ANALYSIS-057. |

Not run: test suites, build, format, macOS. qa-004 owns the suites.

**The probes.** The server probes used copies of two existing builds, with `--no-window`, disposable data folders and repositories that the probe created. They ran through `scripts/quiet.ps1`. `GIT_TRACE2_EVENT` recorded each git process. The copies and repositories are deleted, and no process is left.

- **A.** Main and 14 linked worktrees as remembered tabs. 4 starts of this target, 4 of a build of `0cfaf64` (before group 5), in turns. The start took 5.3 to 5.8 s and 5.6 to 6.3 s. The older build was a self-contained one, so compare the git processes, not the times.
- **B.** One open worktree of 15: count, open all, choose a color, close all.
- **C.** Open all, then close the group's tab 100, 400 or 800 ms later.
- **D.** The project's own color functions, run on Switchyard's two themes and on all 65 VS Code themes of the package.

## Findings

### ANALYSIS-051: A group that closes while Open all worktrees runs comes back, and no tab is active

- Severity: warning
- Related task / requirement: 5.1; "Close several tabs", scenario "Close a group"
- Locations: `src/ZeusApps.Git.Server/Repositories/RepositoryManager.cs:487-499`
- Observation: `OpenWorktreesAsync` reads each worktree first and then adds the tabs. It does not look whether the group is still open. If the user closes the group meanwhile, the new tabs appear after the close.
- Measured (probe C): in all 3 starts the list was empty after the close. Then 14 tabs appeared, and `activeId` was null, so the window has tabs but none is active. A click on a tab repairs it. Opening 14 worktrees took 1.9 s in probe B, so the time for this is short but real.
- Proposed improvement and benefit: inside the lock, before the loop, return when no tab of the repository is left: `if (!tabs.Any(tab => SameRepository(tab, home))) return;`. One line.
- Behavior-preservation risks: none found. Closing only some tabs of the group still lets the others open.
- Evidence type: measured result
- Verification / measurement plan: repeat probe C. The list must stay empty.
- Relationship: none

### ANALYSIS-052: `laneText` is a second way to make a color readable, and it makes the project colors look alike in light themes

- Severity: suggestion
- Related task / requirement: 5.2; "Group color"; design decision 9
- Locations: `ui/src/app/core/themes/theme-mapping.ts:141, 156-164`; `ui/src/styles/_tokens.scss:87-95`; the existing rule is `correctColor` in `ui/src/app/core/themes/color.ts`
- Observation: every other text color and the lanes use `correctColor`. It changes only the lightness, so the hue and the strength of the color stay. `laneText` mixes the lane with the ink, which also makes it grey.
- Measured (probe D): both reach 4.5:1 in every theme. The table gives the smallest difference between two of the eight colors. A larger number is easier to tell apart; about 2 is the smallest visible step.

| Theme | `laneText` | `correctColor` |
| --- | --- | --- |
| Switchyard light | 4.2 | 8.7 |
| Light VS Code themes (21), median | 5.9 | 8.8 |
| Light VS Code themes, lowest | 4.2 | 8.2 |
| Switchyard dark | 7.1 | 7.1, the same colors |
| Dark VS Code themes (44), median | 7.1 | 7.1 |

- Proposed improvement and benefit: call `correctColor(lane, …)` with the backgrounds of `LANE_TEXT_ON` and `TEXT_CONTRAST`, and remove `laneText` (about 9 lines). The light tokens become `#1b72b4 #bb4c1a #337c3c #9a45cd #856c17 #d12a53 #2a797a #5063db`. One rule then owns all readable colors, and the projects are easier to tell apart.
- Behavior-preservation risks: the names look stronger in light themes. Design decision 9 and `docs/architecture.md` describe the mix with the text color, so both need new words. The ledger lists the greyer names as a choice for the user, so show the new colors in the trial.
- Evidence type: measured result
- Verification / measurement plan: the two existing contrast tests, with `correctColor` in place of `laneText`; new pictures in light.
- Relationship: none
- Answer to the question of one owner: today the rule has one owner, `laneText`. A test compares the fixed tokens with it, so both sources give the same result. This stays true after the change.

### ANALYSIS-053: The group colors can be saved with the tab list, not by a second save under the lock

- Severity: suggestion
- Related task / requirement: 5.1
- Locations: `RepositoryManager.cs:413-418, 757-803, 833-852`
- Observation: `ChooseColors` writes the preferences file while `gate` is held, so every request that needs the list waits for the disk. The normal save follows at once. The code needs its own error handling, and a group has no color when that save fails. Every lookup compares all keys with `AreSame`, although the keys are already normalized.
- Proposed improvement and benefit: keep the colors in the manager as a dictionary with `RepositoryPath.Comparer`, read at the restore. `ChooseColors` and `SetGroupColorAsync` change only this dictionary under `gate`. `Save` writes it with the tab list. This removes the second save, the `try` and `catch`, `ColorOf` and both `Update` calls, about 25 lines. A group then has its color even when a save fails.
- Behavior-preservation risks: a restore, an open and an open-all must still save after they group. They all do now. Copy the dictionary under `gate` for the save.
- Evidence type: source observation; the second save is measured (probe A)
- Verification / measurement plan: the two existing tests for colors
- Relationship: none

### ANALYSIS-054: The rule for closing a tab exists twice

- Severity: suggestion
- Related task / requirement: 5.1; "Close several tabs", "Repository tabs"
- Locations: `RepositoryManager.cs:343-367` and `369-403`
- Observation: both methods remove tabs, choose the next active tab, dispose, raise `TabClosed` and save. Only the choice of the next tab differs.
- Proposed improvement and benefit: let `CloseAsync(string id)` check that the tab exists and call the other method. Use one rule there: list the tabs that stay, first those after the active one, then those before it from near to far. Take the first of the same repository, else the first. About 18 lines less. The `DELETE` route stays, because many tests use it.
- Behavior-preservation risks: one case changes. When the user closes the last tab of a group, the tab before it in the group becomes active. Today the next project does. Both are a neighbor, as the spec asks. If the user prefers today's result, leave this finding.
- Evidence type: source observation
- Verification / measurement plan: the existing tests for closing one and several tabs
- Relationship: none

### ANALYSIS-055: The worktree list can be read in the common folder, without a search for a readable tab

- Severity: suggestion
- Related task / requirement: 5.1; "Open all worktrees"
- Locations: `RepositoryManager.cs:434-455`
- Observation: `ReadUnopenedWorktreesAsync` looks for a ready tab, checks each one for removal, and else opens the main worktree. The last step does not work for a bare repository, because a bare folder has no `.git` entry. If all open tabs of a bare repository are removed worktrees, Open all worktrees stays off although others exist.
- Measured: `git worktree list --porcelain` gives the same output in the common folder as in a worktree, for a normal and for a bare repository.
- Proposed improvement and benefit: if `home.CommonFolder` exists, run the existing `WorktreeReader.ReadAsync` there. About 15 lines less, and the bare case works.
- Behavior-preservation risks: it needs a git client, so each read also runs `git --version`. A removed tab is no longer found by this read; its own checks find it.
- Evidence type: the git output is measured; the bare case is a source observation
- Verification / measurement plan: the existing test for Open all worktrees
- Relationship: none

### ANALYSIS-056: `GroupColorsConverter` protects against a file that no version writes

- Severity: suggestion
- Related task / requirement: 5.1
- Locations: `src/ZeusApps.Git.Core/Preferences.cs:121, 145-180`
- Observation: 34 lines read the map by hand, so that a value that is not a number does not make the whole file unreadable. `tabRepositories`, `sidebarStates` and `draftInstructionsByRepository` have no such protection. Only a number outside 0 to 7 needs a guard, because it is an index into an array.
- Proposed improvement and benefit: remove the converter. Filter the range in `PreferencesStore.Normalize`, as it does for `tabRepositories`. About 30 lines less.
- Behavior-preservation risks: a later version must not write another type under the name `groupColors`, or this version would start with default preferences and keep a copy of the file. The other maps have the same rule. If you want that protection, keep the converter.
- Evidence type: source observation
- Verification / measurement plan: the existing test, without its `"red"` entry
- Relationship: none

### ANALYSIS-057: Closing one tab and closing several use two kinds of question

- Severity: suggestion
- Related task / requirement: 5.3; "Close several tabs"
- Locations: `ui/src/app/layout/overlays/actions.ts:142-152`; `overlays.html:3-19`; `overlays.ts:38-41, 53-55, 138-142`; `app.store.ts:463-467`
- Observation: one tab has its own overlay kind, template and confirm method. Several tabs use the general `askConfirmation`. Two behaviors exist only for one tab: the question closes when its tab is gone, and the mascot stays with the question until the tab is gone. A question for several tabs stays open with an old number when the tabs close in another way. This does no harm, because the server passes over unknown IDs.
- Proposed improvement and benefit: ask both through `askConfirmation`, with an optional list of tab IDs. The question closes when none of them is open, and the hold of the mascot uses the same list. This removes the overlay kind `question` and its template, about 25 lines.
- Behavior-preservation risks: the browser tests use `confirm-close` for one tab. This is a larger change than its gain for this step, so it can wait.
- Evidence type: source observation
- Verification / measurement plan: `overlays.spec.ts`, `repository-tabs.spec.ts`, `mascot.spec.ts`
- Relationship: if it waits, add one sentence about the question for several tabs to the "Overlay" paragraph of `docs/architecture.md`

## Re-verification

None assigned.

## Assessment and limitations

- Fix ANALYSIS-051: it is one line. Decide ANALYSIS-052 before the trial. ANALYSIS-053 to 056 remove about 90 lines together and can wait. ANALYSIS-057 should wait.
- The times come from one Windows computer under the quiet limits, while QA used the same computer. Use them to compare only.
- Not measured: the drawing time of the menu, memory, macOS. The bare case of ANALYSIS-055 was not tried in the app.
- No unexpected writes. Triage belongs to the orchestrator.
