# Analysis report: operate-by-keyboard / 6

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-28 18:56 UTC
- Change root / assignment: `openspec/changes/operate-by-keyboard` / Analysis 6, review of Builds 12 and 13
- Task and requirement references: [tasks](../tasks.md) E.1 to E.3; [design](../design.md) decisions 4, 6, 16 and 20; [spec](../specs/keyboard-operation/spec.md)
- Scope and relevant neighboring paths: `git diff 41bccf7 HEAD -- src tests ui docs/architecture.md`; read beside it: `navigation.ts`, `badge-room.ts`, `row-keys.ts`, `line-choice.ts`, the styles of the file list and the toolbar, `trial-keymap.json`
- Baseline commit: `9c79b06`
- Implementation identity, before: `Summary: head=b67f2b1 baseline=9c79b06 files=94 diff=f246e4168e0b untracked=0/e3b0c44298fc`
- Before/after identity: the same summary line after the analysis
- Prior reports / rechecked findings: none rechecked. Related: ANALYSIS-010 and ANALYSIS-014 of [analysis-001.md](analysis-001.md), QA-141 of [qa-008.md](qa-008.md)

## Verdict

The foundation holds. A window's single key does not run in a text field, behind a dialog or in a menu, and the keys are read in one place.

There are 9 findings: 3 warnings and 6 suggestions. No finding is critical.

| ID | Severity | In short |
| --- | --- | --- |
| ANALYSIS-101 | warning | With a single leader, `G` and then `Ctrl+P` pushes |
| ANALYSIS-102 | warning | The key of the main view can still land where the arrows do nothing |
| ANALYSIS-103 | warning | One requirement of the spec forbids what its own new scenario asks for |
| ANALYSIS-104 | suggestion | A panel's key can silently take F6, F1 or Shift+F10 |
| ANALYSIS-105 | suggestion | A strip can list one second key twice |
| ANALYSIS-106 | suggestion | A held single key types into the field that it opened |
| ANALYSIS-107 | suggestion | After a step from the list, the marks point at a change, but Space stages the file |
| ANALYSIS-108 | suggestion | Two ways to write `aria-keyshortcuts`, and the new one is not in its format |
| ANALYSIS-109 | suggestion | Small leftovers |

## Analysis performed

"Probe" means a temporary unit test in a scratch copy of `ui` outside the repository. The copy had no `.git` and is deleted. All runs were on Windows, in jsdom.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Unit tests of the target | `../scripts/quiet.ps1 npx ng test --watch=false` with `--include` for `layout/keyboard/*.spec.ts` and the specs of the key map, the shortcuts screen, the actions, the diff's keys, the commit box and the badge room | 10 files, 194 passed | Targeted only |
| Single keys, series, clashes | Reading and 5 probes | Section 1; findings 101, 104, 105, 106 | done |
| Keycaps | Reading, a search of every use, 1 probe | Section 2; findings 108, 109 | Real widths not measured |
| Panels | Reading and 1 probe, before and after a trial fix | Section 3; finding 102 | A real mouse click not tried |
| Marks after a step | Reading | Section 4; finding 107 | done |
| Architecture text | Comparison with the code | Section 5 | done |
| Browser tests, full suites, app build, a Mac | none | none | Not performed: excluded by the assignment |

## Answers to the scope

### 1. The single keys of the window

| Question | Answer | Evidence type |
| --- | --- | --- |
| Text fields | No single key runs there. The templates have only `input`, `textarea` and `select` for typing, and the handler covers all three and editable elements. The field for a tab's name is left out by itself | reading; existing tests |
| Dialog, menu, command panel, prompt | No single key runs, and a field keeps its letters | existing tests |
| A series is open | The second key goes to the series only, but the other rule breaks: see ANALYSIS-101 | probe |
| "A panel's own single key wins there" | Right for letters: without it a user could not give F, V, T or M to the window at all. For function keys it hides a clash: see ANALYSIS-104 | probe |
| Two window commands with one key, also as a leader | Named as a clash, both ways | existing tests |
| Held key | A held window key runs once. A held leader does not start or end anything. One gap: ANALYSIS-106 | existing tests; probe |
| The other system's modifier | It makes the stroke a chord, so a single key does not match | reading |
| Keys read in one place | Yes. The other key handlers of the views only move, or belong to a dialog, a field or a drag | reading |
| The trial key file | No fault, read as on Windows and as on a Mac | probe |

### 2. Keycaps

- One function (`keyParts`) and one drawing (`app-keys`) serve every place. `keyText` is built on the same function. No copy is left.
- Every key has its word in the accessible name, on both systems. A series reads "Ctrl+G F".
- Cost: small, by reading. In the file list only the cursor's row, and a row that just had it, make badges, so 2,000 files change nothing. In a diff each drawn hunk has up to two badges, and only the rows near the view are drawn.
- The shortcuts screen has 81 groups with 136 caps, 545 elements in all (probe). Six strokes in its filter took 39 ms in jsdom. That is not a browser time.
- `badge-room.ts` needs no change, by reading. It measures the real width of `app-key-hint`, which now holds the caps, and it watches the badge and the row. The rule for the middle of the row therefore holds for any key. The hidden badges keep their size, as before.
- In the toolbar a badge is now about 13 px high in place of 11, because the caps have a border. The button is fixed in height and has room for it, by reading. A series is somewhat wider than its text was. QA should look at a narrow window.

### 3. The panels' entries

| Panel | What the key gives back | Right |
| --- | --- | --- |
| Sidebar | The tree, which keeps its own row; the filter when there is no tree | yes |
| Main view | The last part that had the focus, if the list of parts names it | **no**: ANALYSIS-102 |
| Changed files | The list, which keeps its own cursor | yes |
| Commit message | The summary or the description | yes |
| Tabs, toolbar | The control that had the focus last; the arrows work there | yes |
| Notice | The first offered action | yes |

An entry that is gone, or that is hidden, is not used: the panel's first entry is. A panel that is not shown is skipped by the walk, and a direct key says so. Evidence: reading and existing tests.

### 4. The marks after a step from the list

- They show after a step that is made while the lines of the diff do not have the focus.
- They go when the lines take the focus, when the diff closes, and when the cursor goes. Another file or a new read of the same file removes the cursor, so an old mark cannot stay on a wrong line.
- "Nothing is staged unseen" holds for the list. There Space and Delete act on the file under the list's cursor, which is shown. But the marks suggest something else: ANALYSIS-107.
- ANALYSIS-102 is the one path where Space acts in the diff while only the faint mark shows.

Evidence: reading.

### 5. Architecture text

"The keyboard (step 10a)" agrees with the code but for these places in `docs/architecture.md`:

| Line | Text | Code |
| --- | --- | --- |
| 317 | Every other key ends the series and runs nothing | Not so for Ctrl with a listed key: ANALYSIS-101 |
| 338 | The main view gives back the history, the diff's viewport or the rendered document | It also gives back the frame of the diff: ANALYSIS-102 |
| 304 | No command of the commit message has a single key | Function keys, Escape and the menu key are allowed |

The first two go away with the fixes. The third needs a few words.

## Findings

### ANALYSIS-101: With a single leader, `G` and then `Ctrl+P` pushes

- Severity: warning
- Related task / requirement: E.2; requirement "Key series": any other key ends the series and runs nothing
- Locations: `ui/src/app/layout/keyboard/keys.ts` 100-102
- Observation: the handler always removes the main modifier from the second stroke, because the leader `Ctrl+G` can still be held. A single leader holds no modifier. With the trial key file, `G` and then `Ctrl+P` runs one push, and the command panel does not open. `G` and then `Ctrl+F` runs a fetch and not the search. A bare `G` is easy to press by mistake, and `Ctrl+P` is the most common key of the app. A push cannot be taken back.
- Proposed improvement and benefit: remove only the modifiers that the leader has. Two lines replace one:

  ```ts
  const held = leader.key.split("+").slice(0, -1);
  const stroke = strokeOf(event, mac).split("+").filter((part) => !held.includes(part)).join("+");
  ```

  In the scratch copy, `G` and then `Ctrl+P` then ran nothing, `Ctrl+G` and then `Ctrl+P` still pushed, and all tests of `keys.spec.ts` passed.
- Behavior-preservation risks: `Ctrl+G` with Ctrl still held must go on to work. It does.
- Evidence type: probe, before and after the fix
- Verification / measurement plan: one case in `keys.spec.ts`
- Relationship: the same change also closes ANALYSIS-010 (deferred), by reading

### ANALYSIS-102: The key of the main view can still land where the arrows do nothing

- Severity: warning
- Related task / requirement: E.1; design decision 16; the fault of QA-141
- Locations: `ui/src/app/layout/keyboard/panels.ts` 42-45 and 149-151; `ui/src/app/layout/diff-view/diff-view.html` 2
- Observation: the list of parts names the frame of the diff, `[data-testid="diff-view"]`. The frame can take the focus. By the rules of the browsers, a click on the path or on an empty place of the diff's header puts the focus there. The panel then remembers the frame. In the probe, the main view's key and the walk both went to the frame and not to the lines. There the arrows do nothing. Space still acts on the change at the cursor, and only the underlined line number marks it.
- Proposed improvement and benefit: remember nothing for the main view, as for the sidebar and the changed files, and delete the `main` line of `CONTENT`. The main view shows one content at a time, and `ENTRIES.main` already finds it in the right order. This removes a second copy of that list. In the scratch copy the key and the walk then went to the lines.
- Behavior-preservation risks: the last part of one unit test expects the rendered document while the lines are also there (`panels.spec.ts` 123-126). The real template never shows both, so that part goes. The other tests of `panels.spec.ts` and `navigation.spec.ts` passed.
- Evidence type: probe for the entry, before and after the fix; reading for the click and for Space
- Verification / measurement plan: one case in `panels.spec.ts` with the focus on the frame, in place of the removed part
- Relationship: QA-141

### ANALYSIS-103: One requirement forbids what its own new scenario asks for

- Severity: warning
- Related task / requirement: E.2; requirement "Keys do not fight with typing"
- Locations: `openspec/changes/operate-by-keyboard/specs/keyboard-operation/spec.md` 65, and 23 for a smaller case
- Observation: line 65 says that a key without a modifier runs only while the focus is in the panel of that key. The scenario "A key without a modifier for the whole window" below it asks for the opposite. Line 23 says that no two commands that can run in the same place have the same key. A window command and a panel's own command now can. The text becomes the standing spec when the change is archived.
- Proposed improvement and benefit: line 65 says that such a key does not run in a text field, and that a panel's key runs only in its panel. Line 23 gets the exception of decision 6. No code changes.
- Behavior-preservation risks: none
- Evidence type: reading
- Verification / measurement plan: `openspec validate --strict`
- Relationship: none. The file is the PM's

### ANALYSIS-104: A panel's key can silently take F6, F1 or Shift+F10

- Severity: suggestion
- Related task / requirement: E.2; decision 6; "The user's own keys"
- Locations: `ui/src/app/layout/overlays/keymap.ts` 148-153
- Observation: function keys count as single keys, so the new rule covers them too. `"next-file": "F6"` is taken with no notice, and in the changed files and the diff F6 no longer goes to the next panel. The same holds for `"toggle-tree": "F1"` and `"whole-file": "Shift+F10"`. Before Build 13 each was named as a clash. `"next-file": "Mod+P"` still is.
- Proposed improvement and benefit: let a function key and the menu key clash as a chord does. `typesNothing` already names them; Escape stays the exception. The user then hears of the lost key.
- Behavior-preservation risks: a key file that uses this on purpose gets a notice. The defaults and the trial file do not.
- Evidence type: probe for the missing notice; reading for the effect of F6
- Verification / measurement plan: one line in `keymap.spec.ts`

### ANALYSIS-105: A strip can list one second key twice

- Severity: suggestion
- Related task / requirement: E.2; requirement "Key series"
- Locations: `ui/src/app/layout/overlays/keymap.ts` 151; `ui/src/app/layout/keyboard/keys.ts` 124-130
- Observation: with `"stage-cursor": "X S"` and `"fetch": "X S"`, no clash is named. In the changed files the strip lists S twice, and the fetch can never run there. With `Mod+X S` the clash is named. The handler also leaves the window's entries out for a single key, but not for a series with a single leader.
- Proposed improvement and benefit: let the exception hold only when one of the two is a whole single key: `kindOf(one.key) !== "single" && kindOf(other.key) !== "single"` in place of the check of the first stroke. The length stays the same.
- Behavior-preservation risks: a panel's `G` beside a window's `G P` must stay allowed. By reading it does.
- Evidence type: probe for the fault; reading for the fix
- Verification / measurement plan: one line in `keymap.spec.ts`
- Relationship: the same function as ANALYSIS-104, so one fix can take both

### ANALYSIS-106: A held single key types into the field that it opened

- Severity: suggestion
- Related task / requirement: E.2; requirement "Keys do not fight with typing"
- Locations: `ui/src/app/layout/keyboard/keys.ts` 106-118
- Observation: the trial file gives C to the commit message. The first stroke moves the focus into the summary. If the key is still held when it starts to repeat, the repeats go to the summary as letters. In the probe, the repeat was not stopped in the field. A short press is not affected. The letters are visible and nothing else happens.
- Proposed improvement and benefit: none now. If the user meets it, remember the key that ran and stop its repeats until it is released. That adds a small state, so it needs the user's case first.
- Behavior-preservation risks: a letter that is held on purpose in a field must go on to repeat
- Evidence type: probe for the repeat that is not stopped; hypothesis for how often it happens
- Verification / measurement plan: the user's trial

### ANALYSIS-107: After a step from the list, the marks point at a change, but Space stages the file

- Severity: suggestion
- Related task / requirement: E.1; "Nothing is staged unseen"
- Locations: `ui/src/app/layout/diff-view/diff-view.scss` 774-807
- Observation: the marks are the same in both cases. The style's own comment calls the marked header "the header of the change that the keys act on". After a step from the list that is not true: Space stages the whole file under the list's cursor. Only the missing badges tell the difference. Nothing is lost, because staging can be taken back and Delete asks.
- Proposed improvement and benefit: after a step from the list, mark the cursor's line only and not the header of its change. This moves one rule out of the shared selector. The step is still seen.
- Behavior-preservation risks: the step must stay clearly visible, which was the reason for Build 12
- Evidence type: reading
- Verification / measurement plan: decide it with the next build. While this review ran, the PM changed decision 12: Space will stage the whole file from the diff too. The marks then no longer promise anything about Space, and this finding can be dismissed. What remains is the comment in the style and line 350 of `docs/architecture.md`, which name Space
- Relationship: task E.4

### ANALYSIS-108: Two ways to write `aria-keyshortcuts`, and the new one is not in its format

- Severity: suggestion
- Related task / requirement: E.3; design decision 4
- Locations: `ui/src/app/layout/keyboard/keycaps.ts` 38-44; `ui/src/app/layout/overlays/overlays.html` 110; `ui/src/app/layout/details-panel/commit-box.ts` 125-128
- Observation: the commit box writes "Control+Enter", as the attribute asks. The menus write the words, "Ctrl+G D", through the new pipe `keyWords`, which has no other use. In this attribute a space stands between two different shortcuts, so a series reads as two keys.
- Proposed improvement and benefit: one function in `keymap.ts` for the attribute, used by both, with nothing for a series. It replaces the pipe and the private method of the commit box, about 12 lines.
- Behavior-preservation risks: a menu entry with a series loses the attribute, and its keycaps are hidden from a screen reader. The command panel still names the key.
- Evidence type: reading
- Verification / measurement plan: the existing specs of the overlays and the commit box
- Relationship: beside ANALYSIS-014 (deferred). Its four badges that check the setting themselves are still there, and Build 13 had to touch each one. In Commit, Draft and Commands the words of the key are part of the button's accessible name, which was so before. `app-key-hint` would end both.

### ANALYSIS-109: Small leftovers

- Severity: suggestion
- Related task / requirement: E.1, E.3
- Evidence type: reading. None changes what the user sees.

| Where | What can go | Size | What removing it would break |
| --- | --- | --- | --- |
| `keymap.ts` 70-75 | `Meta` in the two lists of names, the Mac's signs and the Mac's order. No default key has it, and the key file cannot name it | 4 entries | nothing |
| `repo-toolbar.scss` 53-54 | `padding: 0` and `border: 0`: the badge itself has neither now | 2 lines | nothing |
| `file-list.scss` 275 | `padding: 0 1px` of the badge. It made the old padding smaller; now it adds some | 1 line | the badges get 2 px narrower |
| `keymap.ts` 138 and 140 | Two almost equal patterns for the keys that move. The second is the first with Tab | 1 line | nothing |
| `keys.ts` 127 | `mac ? entry.mac : entry.windows` is `keyFor(entry, mac)` | none | nothing |
| `keyboard-operation.spec.ts` from 389 | The sidebar's entry after the raccoon or the filter is also tested in `panels.spec.ts` 144 | about 20 lines | the check in a real browser |

- Proposed improvement and benefit: take these along when a build touches the file. They need no build of their own.
- Verification / measurement plan: the existing unit tests

## Re-verification

None assigned.

## Assessment and limitations

- Recommended before the next trial package: ANALYSIS-101, because the trial key file has exactly this case, and ANALYSIS-102, which removes code. ANALYSIS-103 is a change of two sentences by the PM.
- ANALYSIS-104 and 105 are one small change of one function. ANALYSIS-107 belongs to the next build.
- Not verified here: a browser layout with the new keycaps, a real mouse click on the diff's header, a held key in the real window, a screen reader, WebKit, and a Mac.
- Unexpected writes: none. The only file written in the repository is this report. The ledger was already changed before this analysis. The design, the spec and the tasks changed while it ran, for the next build; the two lines of ANALYSIS-103 are still the same.
