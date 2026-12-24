# Analysis report: rename-tabs / analysis-001

Result: 7 findings. One warning (ANALYSIS-001: a click that leaves the text field is lost). Six suggestions.

## Review target

- Reviewer / role: Claude Code subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.357 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-23T23:31Z
- Change root / assignment: `openspec/changes/rename-tabs` / analysis-001
- Task and requirement references: tasks 1.1-3.1 in [tasks.md](../tasks.md); [worktree-tabs](../specs/worktree-tabs/spec.md); [repository-tabs](../specs/repository-tabs/spec.md); Fix 1 in the History of the [ledger](ledger.md)
- Scope and relevant neighboring paths: `src`, `tests`, `ui/src`, `ui/e2e`, `docs/architecture.md`. Neighbors read: `PreferencesStore.cs`, `DraftManager.cs`, `OpenRepository.cs`, `OperationReader.cs`, `overlays.ts`, `context-menus.ts`, `command-panel.ts`, `app.store.ts`, `with-integration.ts`, `with-mascot.ts`, `diff-view.ts`, `commit-box.ts`
- Baseline commit: `79093f6`
- Implementation identity (before): `head=b39650a baseline=79093f6 files=33 diff=d69f466fe299 untracked=0/e3b0c44298fc`; tracked diff SHA-256 `d69f466fe299063d927edad9b80034b7f6393db0577a4342126a214d12c64c26`; no untracked file
- Before/after identity: the same summary line and the same SHA-256 after the analysis. No unexpected change.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Text field: save twice, steal or trap the focus | Reading; a probe on the built app (see ANALYSIS-001) | `commitRename` clears `renaming` before it sends, so a later call finds nothing. Enter pressed twice sent 1 request. | No double save, no trap. A click that leaves the field is lost: ANALYSIS-001 |
| Rename state against pushes, closed tabs, a failed save | Reading of `with-repositories.ts` and `app.store.ts` | A push keeps the same `renaming` value. A failure sets only the message, so it does not disturb a new typing. | Correct. One handover that can go: ANALYSIS-005 |
| One place for labels, equal names | Reading of `TabGroups.cs`, `RepositoryManager.cs`, `tab-bar.ts`, `actions.ts` | The server makes every label. The parent folder for equal folder names is still decided in the interface, in two places. | ANALYSIS-003 |
| Duplication of colors and names | Reading of `Preferences.cs`, `RepositoryManager.cs`, `DraftManager.cs` | Two converters and three copies of one update | ANALYSIS-002 |
| Fix 1: missed cases, repeated requests | Reading of the check, the key, the page's reads and the mascot's effects | See "Assessment" | No finding on the product code |
| Test of Fix 1: hang, wrong reason | Reading | Every wait has a 10 s limit, and `finally` releases the held command. | It cannot hang. One missing assertion: ANALYSIS-006 |
| Architecture document | Comparison with the code | "Given names", "Typing a name" and the operation part match. The list of the group's menu does not. | ANALYSIS-007 |
| Performance | Reading | A push of the list compares each tab with each saved name. The lists are short. | No finding. Not measured |

No suite was run. QA runs them.

## Findings

### ANALYSIS-001: A click that leaves the text field saves the name, but the click itself is lost

- Severity: warning
- Related task / requirement: 2.1; "Type a name in place" (leaving the field saves), "Repository tabs" (Switch: the user clicks a tab)
- Locations: `ui/src/app/layout/tab-bar/name-field.ts:28-32` (pointer listener) and `:49-51` (`left`)
- Observation: The field ends at `pointerdown`. The page is drawn again before the button is released. The field is about 105 px wider than a short label, so everything to its right moves left under the pointer. The press and the release then hit different elements, and the browser sends no click to either. So the user types a name, clicks another tab, the name is saved, and the tab does not open. A second click is needed.

  Measured on the built app, with a group (`Main`, `one`) and three single tabs, while a name is typed in `one`:

  | Action, button held for 100 ms | No field open | Field open, Edge | Field open, WebKit for Windows |
  | --- | --- | --- | --- |
  | Click the next tab on the right | the tab opens | **nothing** | not tried |
  | Click a tab on the left of the field | not tried | the tab opens | the tab opens |
  | Click Open repository (`+`) | 1 request | **no request** | **no request** |
  | Click the close button of the typed tab | the question shows | **nothing** | **nothing** |
  | Right click the next tab on the right | not tried | **the menu of the tab after it opens** | the menu of that tab opens |

  In Edge the click on the next tab was lost in 8 of 8 tries (held for 0, 60, 100 and 150 ms, at a quarter and at the middle of the tab). The tab stood at x = 473 while typing and at x = 368 after it.
- Proposed improvement and benefit: End the typing after the press, not at its start. On a `pointerdown` outside, remember the press, and save after the `click` that follows (for example in a zero timeout after `pointerup` or `pointercancel`). `left()` must do nothing while such a press is active, because the button takes the focus at `mousedown`, also before the release. About 5 lines. One click then saves the name and does what the user clicked.
- Behavior-preservation risks: The save must still happen once. When the click opens a question, the focus change of the dialog can save first; `commitRename` already allows a second call. A press that ends outside the window must end the typing too (`pointercancel`, or the next focus change).
- Evidence type: measured result. The probe used a copy of the Release build of this worktree, made after the last change of the tab bar's sources, with no window, a disposable data folder and repositories that the probe created. It ran in headless Edge and in WebKit for Windows. The probe and its data were removed.
- Verification / measurement plan: In the browser test "leaving the field saves once", leave the field by a click on a tab to its right, with a pause between press and release, and expect that tab to be active and one request.
- Relationship: The ledger accepts that the other tabs move while typing. This finding is about the lost click, which the ledger does not mention.

### ANALYSIS-002: The third copy of "one value for each repository folder", and a second copy of the converter

- Severity: suggestion
- Related task / requirement: 1.1, 1.2
- Locations: `src/ZeusApps.Git.Core/Preferences.cs:162-229` (`GroupColorsConverter`, `GivenNamesConverter`); `src/ZeusApps.Git.Server/Repositories/RepositoryManager.cs:456-463`, `:497-508`, `:909-919`; `src/ZeusApps.Git.Server/Repositories/DraftManager.cs:227-243`
- Observation: The two converters have the same 30 lines; only the test of one value and the write call differ. The rule "leave out the entry of the same folder, then add the value under the normalized folder" stands in three methods: colors, names and draft instructions. The lookup by folder stands in three too (`ColorOf`, `NameOf`, `InstructionsOf`).
- Proposed improvement and benefit: One generic base converter with two small subclasses, and one pair of helpers (read and replace by folder) beside `RepositoryPath`. This removes about 40 lines, and the folder rule then has one place. Do it now, or when a fourth list is added.
- Behavior-preservation risks: Low. A damaged entry must still be left out alone, and a value that is not an object must still give null. `PreferencesTests` covers both for names.
- Evidence type: source observation
- Verification / measurement plan: The existing preferences, color, name and draft tests
- Relationship: none

### ANALYSIS-003: The rule for the parent folder is in two places, and this change had to edit both

- Severity: suggestion
- Related task / requirement: 2.1; "Same folder names" and "Renamed tab" in repository-tabs
- Locations: `ui/src/app/layout/tab-bar/tab-bar.ts:97-108` with `tab-bar.html:53`; `ui/src/app/layout/overlays/actions.ts:407`
- Observation: Both decide whether a single tab with its ordinary name shares its folder name with another such tab. Each got its own `renamed` test in this change. The next change of the rule can miss one, and the tab bar and the command panel would then name a tab differently.
- Proposed improvement and benefit: One pure function in `core/tab-name.ts` that says whether a tab needs its parent folder, used by both. About 6 lines less.
- Behavior-preservation risks: Low. Both use the same comparison today (lower case, single tabs only, no renamed tabs).
- Evidence type: source observation
- Verification / measurement plan: The existing tests of the tab bar and of the command panel
- Relationship: The duplication is older than this change; the second condition is new.

### ANALYSIS-004: The field keeps its own list of the app's shortcuts

- Severity: suggestion
- Related task / requirement: 2.1; "While the user types, keys SHALL NOT act on the app"
- Locations: `ui/src/app/layout/tab-bar/name-field.ts:55`, `:68-70`; `ui/src/app/layout/tab-bar/tab-bar.ts:136`, `:148-156`
- Observation: `TabBar.key` already has a branch that blocks these shortcuts and the browser's own action for them while an overlay is open. For the field it returns early, and the field then repeats the list (`f`, `o`, `p`, `w`, Ctrl+Tab, Ctrl+Page Up and Page Down). A new shortcut needs both lists.
- Proposed improvement and benefit: Let `TabBar.key` treat the field like an open overlay, with `p` included. The field then handles only Enter, Escape and Tab, and needs no platform import. About 4 lines less, and one list.
- Behavior-preservation risks: `Ctrl+P` is handled before the overlay branch, so the test for the field must come before it. The menu-only Tab rule must stay menu-only.
- Evidence type: source observation
- Verification / measurement plan: The browser test "while a name is typed the app takes no keys"
- Relationship: none

### ANALYSIS-005: The handover of a project's typing to another tab serves a path that the user does not reach

- Severity: suggestion
- Related task / requirement: 2.1; "The tab closes meanwhile"
- Locations: `ui/src/app/state/with-repositories.ts:52-59` (`keptRenaming`)
- Observation: When the tab that a project's typing is tied to closes, the typing moves to another tab with the same `mainPath`. Tabs close only by a request of this one interface, and a click or a key for that first ends the typing. No test covers the handover.
- Proposed improvement and benefit: Keep `renaming` while its tab is in the list, else null. 4 lines less, and the state no longer depends on `mainPath`.
- Behavior-preservation risks: If a tab closes by a request that was already on its way, the typed project name is lost. The specification accepts this for a tab.
- Evidence type: source observation
- Verification / measurement plan: The existing unit test of `with-repositories`
- Relationship: none

### ANALYSIS-006: The test of Fix 1 does not check that the overlap happened

- Severity: suggestion
- Related task / requirement: Fix 1
- Locations: `tests/ZeusApps.Git.Tests/RepositoryTabFirstReadTests.cs:262`
- Observation: The test needs the overlapping check to have read the new state files with the old status. It waits for that check but does not look at its answer. Today the order is right, and the ledger says that the test fails without the fix. If a later change reads the state files earlier in the check, the overlapping check sees no operation. The last check then reports the start of the rebase, and the test passes also without the fix.
- Proposed improvement and benefit: Assert that the answer of `overlapping` contains `ChangeParts.Operation`. One line. The test then fails when its setup no longer makes the overlap.
- Behavior-preservation risks: none
- Evidence type: source observation
- Verification / measurement plan: Run this one test with and without the fix
- Relationship: none

### ANALYSIS-007: The architecture document's list of the group's menu lacks Rename project

- Severity: suggestion
- Related task / requirement: 3.1
- Locations: `docs/architecture.md:98` ("Context menus"); `ui/src/app/layout/overlays/actions.ts:128`
- Observation: The document lists the entries of the group's menu in order: the colors, then Open all worktrees, Fetch, and so on. The menu now has Rename project between the colors and Open all worktrees. A reader who follows the document gets a wrong order.
- Proposed improvement and benefit: Name Rename project after the row of colors.
- Behavior-preservation risks: none
- Evidence type: source observation
- Verification / measurement plan: Compare with the unit test "has its entries in order"
- Relationship: none

## Re-verification

None. This is the first analysis.

## Assessment and limitations

**The text field.** Enter, Tab and a click each lead to one save, because the state is cleared before the request. A field that is moved or removed has no next element for the focus, so it saves nothing. `afterEveryRender` takes the focus only when no element has it, so it does not take it from another control and it does not hold the user in the field. The other places that set the focus (the commit box, the diff view) look first whether the focus is free, or follow a user's action. The input method guard is right.

**The server.** The name is compared with the ordinary one under the same lock as the change. A failed write leaves the old value in memory, so the old label stays. Given names take no part in the comparison of equal names, as the specification says.

**Fix 1.** It covers the reported fault. The end of an operation always changes the key, so it is always sent. One case stays: a check overlaps the start, and before the next check another program resolves the conflict so that the status and HEAD are exactly as the first check read them. The page then keeps the older count until the next change. This needs a resolution within about two seconds of the start, so it is at most a one-line known limitation. The extra reads do not repeat by themselves: each needs a changed status or HEAD, the checks are at least 300 ms apart, and the read of the operation writes nothing in the git folder. An equal answer starts no reaction of the mascot.

**Recommendation.** Fix ANALYSIS-001 before the user's trial, because the trial will meet it at once. ANALYSIS-006 and ANALYSIS-007 are one line each. ANALYSIS-002 to ANALYSIS-005 are simplifications that can wait.

**Not performed.** No suite, no format check, no real window, no real input method, no Mac. No performance was measured. There were no writes in the worktree other than this report.
