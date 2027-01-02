# Analysis report: act-on-uncommitted / analysis-003

## Review target

- Reviewer / role: analysis-003 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 (the installed command line, read in analysis-001; the session's own version is not shown) / subagent / claude-opus-5-6
- Date: 2027-01-01 (UTC)
- Change root / assignment: `openspec/changes/act-on-uncommitted` / analysis-003, the changes since analysis-002
- Task and requirement references: task 2.4, design decision 6, [keyboard-operation](../specs/keyboard-operation/spec.md), [ignoring-files](../specs/ignoring-files/spec.md)
- Scope and relevant neighboring paths: `git diff 902b2d1 -- ui docs`; beside it every dialog that uses `app-dialog-keys`, `_controls.scss`, `with-overlay.ts`, `ref-actions.ts`
- Baseline commit: `566b787`
- Implementation identity: `head=d6170e0 baseline=566b787 files=30 diff=29db931bec00 untracked=0/e3b0c44298fc`
- Before/after identity: the same summary line before and after. No unexpected change
- Prior reports / rechecked findings: [analysis-001](analysis-001.md), [analysis-002](analysis-002.md); none rechecked

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| The width of the buttons | Source reading; a probe in WebKit for Windows and in Edge, on a plain page with the same rules | [probe](evidence/analysis-003/press-probe.mjs), [output](evidence/analysis-003/press-probe-output.txt) | ANALYSIS-061. In Edge no press missed. Every dialog with these hints uses `button-plain`, so the two spaces are equal in all of them |
| The delayed return of the focus | Source reading | `overlays.ts`, `returnFocus` | No finding. It acts only while the dialog itself has the focus. In a closed dialog it does nothing. When the content changed, it takes the `autofocus` of the new content |
| `held` from an earlier dialog | Source reading | `overlays.ts`, `holdFocus` | No finding. Each press sets it again when a control of the dialog has the focus. An element that is gone or disabled is not used |
| `primaryConfirm` | Search | `ref-actions.ts:209` | It still has one user, the push to a branch of another name. There the focus stays on "Cancel" on purpose |
| The kept room | Search | `keys-in.ts`, `dialog-keys.ts`, the e2e specs | Nothing is left in the code. The completion note of step 10h in `docs/roadmaps/v1.md` still tells of it, as history |
| "Ignore" has the focus | Source reading | `actions.ts`, `overlays.html` | No finding. It uses the option that exists, and a held Enter does not confirm |

## Findings

### ANALYSIS-061: In WebKit a press on "Cancel" can click nothing, because the button moves

- Severity: warning. **Needed**
- Related task / requirement: 2.4, design decision 6
- Locations: `ui/src/app/layout/overlays/overlays.ts`, `holdFocus`; `ui/src/app/layout/keyboard/dialog-keys.ts`, the comment in the styles
- Observation: Design decision 6 holds only when the pressed button takes the focus: then it gains what the other button loses. WebKit does not give the focus to a button that is pressed. The dialog gets it, so the other button loses its Enter hint and nothing gains. "Cancel" moves 18 px to the right between the press and the release. In the probe, a press on the left 16 px of its 78 px clicked nothing. The app runs in WebKit on macOS. The new browser test "a press at the left edge of a button reaches it" covers this case, and QA's run in WebKit left a failure folder for it. The hosted checks run that test in WebKit too. No wrong button is clicked. With the kept room this did not happen.
- Proposed improvement and benefit: In `holdFocus`, give a pressed button the focus by hand: find `button:enabled` at the target of the event, call `preventDefault()` and focus it. This makes WebKit do what Edge does, so the rule of decision 6 holds in both. In the probe no press missed with it in either browser. About three lines, and no second rule for the width.
- Behavior-preservation risks: On macOS a pressed button of a dialog then keeps the focus, as on Windows. `preventDefault` on the press does not stop the click. Nobody selects the text of a button. Limit it to buttons, so that fields and text stay as they are.
- Evidence type: measured result on a plain page with copied rules, not in the app; WebKit for Windows, not a real Mac
- Verification / measurement plan: the existing test at the left edge, in WebKit and in Edge, and the specs of the dialogs in WebKit.
- Relationship: none

## Re-verification

### Run analysis-004, 2027-01-01 (UTC)

- Target: `head=e263052 baseline=566b787 files=31 diff=27a20f14b960 untracked=0/e3b0c44298fc`, the same before and after. The sections above describe the older target `d6170e0`.
- Read: `git diff d6170e0 -- ui docs`, with the newest part that is not committed.
- Probe: a plain page with the code of `holdFocus` and `returnFocus`, [probe](evidence/analysis-003/ring-probe.mjs), [output](evidence/analysis-003/ring-probe-output.txt). In Edge it ran to its end. In WebKit it stopped half way, because the probe closed its own dialog with Escape.

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-061 | `diff=27a20f14b960` | By reading: a press with the left button on an enabled button focuses it and stops the browser's own move of the focus. So the pressed button gains what the other one loses, in both engines. The probe of analysis-003 missed no press with this form. I did not run the test at the left edge; the ledger has it as passed in WebKit | verified |

#### The questions of the assignment

- **A lost release.** The state can stay on, and it then does little.
  - Release outside the window: `mouseup` reaches the document, and `returnFocus` listens there. This is right.
  - Dialog closed, or content changed, during the press: the state then names a control that is gone. No button matches it, and the next release clears it.
  - Another window takes the focus during the press, or a native menu on a Mac keeps the release: the hint stays on its button while Enter does nothing, until the next click anywhere. This is rare and needs no code.
- **Place and size.** The state is in the right place: the hints need it and `Overlays` sets it. `held` in `Overlays` and `DialogPress.held` are not the same: the first has to outlive the release, for a text field that waits. I see nothing to take away.
- **The global rule.** It reaches only dialogs. `data-held` is set at one place, on a control of the one dialog. It has to be global, because the controls belong to other components. Its condition is too wide, see ANALYSIS-062.
- **A simpler rule.** I have none that I am sure of. Leaving the focus on the dialog and giving it back at the next key looks shorter. It fails for the command panel, whose field handles the arrow keys itself and would miss the first one.

#### ANALYSIS-062: Two controls show a ring while the mouse is down in another field

- Severity: warning. **Needed**; one word
- Related task / requirement: 2.4, "A click on a dialog keeps the focus"
- Locations: `ui/src/styles.scss:58`; `ui/src/app/layout/overlays/overlays.ts`, `holdFocus`
- Observation: `data-held` is set on every press that is not on a button, also on a press that moves the focus to another control. The hints ask whether the dialog itself has the focus, and the ring does not. With the focus in one field of the draft settings, a press in the second field shows both rings until the release, so during a whole drag that selects text there. The same happens with a checkbox or a list of choices.
- Proposed improvement and benefit: `dialog:focus [data-held]` in place of `dialog [data-held]`. The ring then has the same condition as the hints. A lost release also leaves no second ring once the focus moves.
- Behavior-preservation risks: none found. In the probe a press on the text keeps its ring with both rules.
- Evidence type: measured result on a plain page: two rings as built in Edge and WebKit, one ring with the proposal in Edge. Not tried in the app
- Verification / measurement plan: hold the mouse down in the second field of the draft settings and look for one ring.
- Relationship: none

#### ANALYSIS-063: A text field gets the focus back without its ring after a selection

- Severity: warning. **Needed**; one expression
- Related task / requirement: 2.4, "A click on a dialog keeps the focus"
- Locations: `ui/src/app/layout/overlays/overlays.ts`, `returnFocus`, `focusVisible`
- Observation: With text of a prompt selected, its field waits, and the release clears the press state. The next click starts with the focus on the dialog, so it sets no press state. `focusVisible` is then false, and the field takes the focus with no ring. Before the press it had one. At `e263052` the call had no `focusVisible`, so the newest part brought this.
- Proposed improvement and benefit: Leave `focusVisible` undefined when there is no press state: `ringed ? ringed.hasAttribute("data-held") : undefined`. The browser then decides, and it shows a ring on a text field.
- Behavior-preservation risks: a button never waits, so this path is for text fields and for the `autofocus` fallback. That fallback could then show a ring on a button.
- Evidence type: measured result on a plain page in Edge: no ring as built, the ring with the proposal. Not tried in WebKit or in the app
- Verification / measurement plan: in the test "nothing changes while the mouse is down", look at the ring of the field also after the last click.
- Relationship: none

#### ANALYSIS-064: The effect in `DialogKeys` does not see the press when its button starts disabled

- Severity: suggestion. Can wait
- Related task / requirement: 2.4
- Locations: `ui/src/app/layout/keyboard/dialog-keys.ts`, the effect in the constructor and `pressed`
- Observation: `pressed` returns for a disabled button before it reads `press.held()`. The effect of such a button, such as the one that confirms a prompt with an empty name, then depends on nothing and never runs again. The hint is still right today, because the effect of "Cancel" starts a render, and every `DialogKeys` looks again after a render.
- Proposed improvement and benefit: Read `press.held()` in the first line of `pressed`. Each effect then does its own work.
- Behavior-preservation risks: none found.
- Evidence type: source observation
- Verification / measurement plan: the existing tests.
- Relationship: none

### Run analysis-005, 2027-01-01 (UTC)

- Target: `head=8f9bda8 baseline=566b787 files=34 diff=16f082906368 untracked=0/e3b0c44298fc`, the same before and after.
- Read: `git diff 8f9bda8 -- ui docs`, the whole focus handling in `overlays.ts`, `dialog-keys.ts`, the windows of the dialog, and the key handler in `keyboard/keys.ts`.
- Probe: a plain page with the code of `holdFocus`, `returnFocus`, `giveBack` and `cycleFocus`, in Edge and in WebKit, [probe](evidence/analysis-003/enter-probe.mjs), [output](evidence/analysis-003/enter-probe-output.txt). It ran to its end. It is not the app itself.

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-064 | `diff=16f082906368` | The effect and the signal `DialogPress` are gone. `look` reads the focus and `data-held` from the page, at each move of the focus and after each render | gone with the effect |

#### One rule or a pile of cases

It is one rule now. The pressed button never takes the focus, so the hint has no reason to move. One mark (`data-held`) and one condition (the dialog itself has the focus) carry the hint, the ring and Enter. A lost release does no harm any more: the hint stays and Enter works, so the known limit of analysis-004 is gone. One special case is left, and it hides a fault: ANALYSIS-065.

| Part | Verdict |
| --- | --- |
| The special case of a `select` | Can go. The general form in ANALYSIS-065 replaces it |
| The focus effects of the three windows | Can go. The focus after every render does their job: ANALYSIS-067 |
| `data-held` with the two ring variables | Stays. The rings differ from dialog to dialog, and the mark is the only state |
| `untabbed`, about 10 lines | Stays. Without it a click on a scrolling part moves the focus there. `preventDefault` in its place stops the selection of text |
| The focus after every render | Stays. A click now leaves the focus on a control that the same click can remove or disable |
| `pointer-events: none` on disabled buttons | Stays. A disabled button sends no press to the handler. Its cost is in the ledger |

I know no sound design with clearly fewer parts that keeps text selectable in both engines. I looked at three:

- Stop every press with `preventDefault`: no text can be selected.
- Give the focus back at once, during the press: in Edge a drag then selects nothing, as dev-012 found.
- Leave the focus on the dialog and give it back at the next key: the field of the command panel handles its keys itself and misses the first one.

#### The faults that the assignment names

- **Focus taken from outside, or a fight with the opening.** None found. The handler acts only in an open dialog, and only when nothing has the focus or a disabled control of the dialog has it. At the opening it runs before the dialog is open. At the closing the content is gone, so it finds no control.
- **Enter twice or not at all.** Twice: no, each form submitted once in the probe. Not at all: yes, in the command panel. Worse, Enter reaches a button that refuses it. Both are ANALYSIS-065.
- **`tabindex`.** It comes back at the release, at the end of a drag and at the next press. All of them are fixed text in the templates, so Angular does not write them again. After a lost release the part is out of the Tab order until the next press or release. This is rare and needs no code.
- **A stale `data-held`.** It goes with its element, and the next press on another control replaces it. I found no path where an old mark gets Enter.
- **A press that a component has taken.** `holdFocus` leaves it alone and the focus does not move. This is right.

#### ANALYSIS-065: Enter during a press skips the control's own handler, and can confirm a removal that loses work

- Severity: warning. **Needed**; it replaces code and adds none
- Related task / requirement: 2.4; "Key hints in dialogs": the hint does not stand on a button that Enter does not press
- Locations: `ui/src/app/layout/overlays/overlays.ts`, `cycleFocus`, the branch for Enter; `removal-window.html:41` and `cleanup-window.html:60` (`keepFromEnter`); `command-panel.html`, the field
- Observation: While the dialog has the focus, `cycleFocus` focuses the held control and lets the browser go on. The `keydown` of that control never runs.
  - The buttons that remove worktrees refuse Enter in their `keydown` when work would be lost. With such a button focused by Tab, and the mouse down on text, Enter presses it. No hint warns, because the button shows none.
  - The field of the command panel runs its choice in `keydown`. After the user selects text of the panel, the first Enter does nothing.
- Proposed improvement and benefit: Pass the key to the held control in every case, and let its own handler decide. This one line replaces the special case of the `select`:
  `if (back && !back.dispatchEvent(new KeyboardEvent("keydown", event))) event.preventDefault();`
- Behavior-preservation risks: low. The copy goes up to the dialog once more, and `cycleFocus` ignores it there, because its target is the control. `Keys` leaves Enter alone in a dialog. A copied key presses no button by itself, so nothing runs twice.
- Evidence type: measured result on a plain page, the same in Edge and WebKit. As built, the refusing button was clicked and the panel did nothing. With the proposal, the button was not clicked, the panel ran once, and the plain button, the form field and the `select` each acted once. Not tried in the app
- Verification / measurement plan: in the removal window of a worktree with changes, press Tab to the button that removes, hold the mouse on the text and press Enter: nothing is removed. In the command panel, select text and press Enter: the marked choice runs.
- Relationship: none

#### ANALYSIS-066: After a selection, Tab starts from the first control

- Severity: suggestion. Can wait; best done with ANALYSIS-065
- Related task / requirement: 2.4
- Locations: `ui/src/app/layout/overlays/overlays.ts`, `cycleFocus`, the part for Tab
- Observation: While text of a prompt is selected, the dialog keeps the focus and the hint stays with the field. Tab then goes to the first control of the dialog and not to the one after the field. Enter and Tab so start from different places.
- Proposed improvement and benefit: Call `giveBack()` for Tab too when the target is the dialog. The branch is then the same for both keys.
- Behavior-preservation risks: the selection of the text goes at Tab. It does so today too when Tab reaches a field.
- Evidence type: measured result on a plain page in both engines: the first control as built, the next one with the proposal
- Verification / measurement plan: in a prompt, select text and press Tab.
- Relationship: ANALYSIS-065, the same branch

#### ANALYSIS-067: Two mechanisms give the focus to the dialog's own control

- Severity: suggestion. Can wait
- Related task / requirement: simplification
- Locations: `removal-window.ts:61-66`, `cleanup-window.ts:68-73`, `create-window.ts:108-113`; `overlays.ts`, the focus after every render and `giveBack`
- Observation: Three windows each have an effect that focuses `[autofocus]` when their phase changes. The new focus after every render does the same, because a change of phase removes the focused control. In `overlays.ts`, the choice of the dialog's own control stands twice with different rules: only one of them passes over a disabled control and falls back to the first enabled button.
- Proposed improvement and benefit: Remove the three effects, about 15 lines with their imports. Put the choice into one small method that both places use.
- Behavior-preservation risks: three checks of the focus in `removal-window.spec.ts` mount the window without `Overlays`; the ones after a change of phase need the effect, so they would have to go to a test with the dialog. When the phase changes while the mouse is down on text, the focus comes at the release.
- Evidence type: source observation
- Verification / measurement plan: the browser tests of the removal, cleanup and creation windows.
- Relationship: none

#### ANALYSIS-068: A drag from the text to a place outside the dialog closes it

- Severity: suggestion. Can wait; older than this change
- Related task / requirement: "The mouse does not move Enter in a dialog", which names a drag too
- Locations: `ui/src/app/layout/overlays/overlays.ts`, `outside`
- Observation: After a press in the dialog and a release beside it, the browser sends the click to the dialog itself. `outside` takes this for a click beside the dialog and closes it. A user who selects text and overshoots the edge loses what was typed in a prompt. QA saw the same for a release on the backdrop and found that it does not come from the new handlers.
- Proposed improvement and benefit: Note in the first line of `holdFocus` whether the press was on the dialog itself, and close only then. This adds three lines.
- Behavior-preservation risks: none found. A click beside the dialog still closes it.
- Evidence type: measured result on a plain page: from text it closes in Edge and WebKit, from a field in Edge only
- Verification / measurement plan: type a name in a prompt, drag from the field to a place beside the dialog: the dialog stays.
- Relationship: none

#### Limits of this run

- I ran one probe and none of the suites. QA has them.
- WebKit ran on Windows. Nothing ran on macOS.

### Run analysis-006, 2027-01-02 (UTC)

- Target: `head=8f9bda8 baseline=566b787 files=35 diff=42ae43b3f307 untracked=0/e3b0c44298fc`, the same before and after.
- Read: `git diff 8f9bda8 -- ui docs`, the templates of every dialog, the key matching of Angular, and the three requirements of the spec delta.
- Probe: a copy of the built app outside the repository, in Edge and in WebKit, [probe](evidence/analysis-003/refusal-probe.mjs), [output](evidence/analysis-003/refusal-probe-output.txt). The request that removes a worktree was stopped and counted. A cleanup by QA deleted the folders of a first run, so I ran the probe again in folders of another name. Only the second run counts.

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-065 | `diff=42ae43b3f307` | In the app, both engines: with the mouse down on text, Enter on the button that refuses it sends no removal. By reading: the held control gets the key in every case, and the special case of the `select` is gone. Enter with Shift still passes, with the mouse or without it: ANALYSIS-069 | verified |
| ANALYSIS-066 | `diff=42ae43b3f307` | By reading: Tab gives the focus back first and then goes on from that control | verified |
| ANALYSIS-068 | `diff=42ae43b3f307` | By reading: `beside` needs the press and the release on the dialog itself. Every press sets it anew, so no old value is used | verified |
| ANALYSIS-067 | `diff=42ae43b3f307` | The focus after every render no longer looks for `[autofocus]`. So the effects of the three windows have a job of their own | withdrawn |

#### The questions of the assignment

- **Enter on a refused removal.** Plain Enter is refused on every path: on the button, during a press, and as a repeat. Enter with Ctrl or Alt does nothing in both engines. Enter with Shift removes: ANALYSIS-069.
- **A control that is disabled or removed.** A repeated Enter presses no button, because `cycleFocus` stops it. A field of a prompt handles the key before that: this is QA-082, which is deferred. The mark `data-held` goes before the focus moves, so Enter cannot come back to an old control. The effects of the windows run after it and still win.
- **The plan for QA-081.** To give a lost focus always to the dialog is right, and it is simpler. I tried it in the probe with a changed copy of the script, in both engines. After "Draft" by Enter no hint stands, a second Enter closes nothing, and the name field takes the focus when the draft arrives. I found no fault. Two things to keep: the line that removes `data-held`, and the early return while the dialog has the focus. The cost: a keyboard user presses Tab once to go on, and Tab starts from the first control.
- **`data-pressing` and `untabbed`.** Both end at the release anywhere, at the end of a drag and at the next press. A closed dialog or a changed content does not matter: the listener is on the document. After a lost release, the first click into the name field of a prompt still worked in both engines.
- **The cases with their own line.** I take these to be the look at the place of a disabled button, and the fields during a drag.
  - The fields need their line. Only it stops Edge from moving the focus into a field during the drag.
  - The disabled button needs something: a double click on it selects its name. One line of style can do it in place of the code: ANALYSIS-071.
- **The three requirements.** They fit the code. One sentence says too much: ANALYSIS-072.

#### ANALYSIS-069: Shift+Enter confirms a removal that refuses Enter

- Severity: warning. **Must be fixed before the merge**: work is lost by a key that the window promises to refuse, and no hint warns. It is older than this change
- Related task / requirement: 2.4; "Key hints in dialogs"
- Locations: `ui/src/app/layout/overlays/removal-window.html:41` and `cleanup-window.html:60`; `keepFromEnter` in `removal-window.ts:115` and `cleanup-window.ts:125`
- Observation: `(keydown.enter)` of Angular matches Enter only without a modifier. With Shift held, `keepFromEnter` does not run, and the browser presses the button.
- Proposed improvement and benefit: Listen to `(keydown)` in both templates, and ask in `keepFromEnter` for `event.key === "Enter"` too. No new part is needed.
- Behavior-preservation risks: low. Space still presses the button, as today.
- Evidence type: measured result in the app, both engines: Shift+Enter on "Remove and lose this work" sent the removal, with and without the mouse down. The cleanup window has the same code; I did not try it
- Verification / measurement plan: Shift+Enter on the button that removes, in both windows: nothing is removed. Extend the test "Enter while the mouse is down does not run a removal that refuses Enter".
- Relationship: ANALYSIS-065

#### ANALYSIS-070: A press on a disabled checkbox takes Enter away

- Severity: warning. **Must be fixed before the merge**: it breaks the new requirement in the way that the user reported, and the fix is one word at two places
- Related task / requirement: "The mouse does not move Enter in a dialog"
- Locations: `ui/src/styles.scss`, `dialog button:disabled`; `overlays.ts`, `onDisabled` in `holdFocus`
- Observation: The two rules for disabled controls name only buttons. The windows for cleanup, removal and creation have checkboxes that can be disabled. A press on one sends no event, so nothing holds the control. In the cleanup window with no worktree chosen, a click on the checkbox for the branches gives the focus to the dialog. The hint goes from "Cancel" and does not come back. A disabled checkbox in the list gives the focus to the list.
- Proposed improvement and benefit: Write `:disabled` in place of `button:disabled` at both places.
- Behavior-preservation risks: none found. A disabled checkbox has no tooltip.
- Evidence type: measured result in the app, both engines. With `dialog :disabled { pointer-events: none; }` the hint stayed and "Cancel" had the focus after the release. The change in `holdFocus` stands on reading. The checkbox in the list was disabled by the probe
- Verification / measurement plan: one more row in the table of mouse actions: the cleanup window with nothing chosen, a press on the checkbox for the branches.
- Relationship: QA-072

#### ANALYSIS-071: One line of style can replace the look at the place of a disabled button

- Severity: suggestion. Can wait until after the merge: the code works
- Related task / requirement: simplification
- Locations: `overlays.ts`, `onDisabled` in `holdFocus`
- Observation: Each press compares its place with the box of every disabled button. This is there because a double click or a drag from such a button selects text.
- Proposed improvement and benefit: `dialog :has(> button:disabled) { user-select: none; }` starts no selection there. About six lines go.
- Behavior-preservation risks: the other text in the same row cannot be selected while the button is disabled. Disabled checkboxes need the same.
- Evidence type: measured result on a plain page in Edge only: no selection by a double click or a drag from the button, and a drag in the text still selects. The WebKit part did not run
- Verification / measurement plan: the table of mouse actions in both engines.
- Relationship: ANALYSIS-070

#### ANALYSIS-072: The first new requirement forbids what the second one asks for

- Severity: suggestion. Not a condition for the merge, but best done with it, because the archive copies the text into the specs
- Related task / requirement: the spec delta, "The mouse does not move Enter in a dialog" and "Enter does not pass to another action"
- Locations: `specs/keyboard-operation/spec.md`
- Observation: The first requirement says that only a click into a field or on certain buttons moves the focus. A click that takes away or disables the control with Enter moves it too, as the second requirement expects.
- Proposed improvement and benefit: Add to the first one: "unless the click takes away or disables the control that has Enter". With the plan for QA-081, the second one can say that Enter goes to no other button.
- Behavior-preservation risks: none; text only.
- Evidence type: source observation
- Verification / measurement plan: read both again.
- Relationship: QA-081

#### Limits of this run

- I ran one probe, a second time after the cleanup, and none of the suites. QA has them.
- On a Mac, a menu of the system can keep the release of a right press. The next press ends the state, so this needs no code. Nothing ran on macOS.

## Assessment and limitations

State after run analysis-006. The older text of this section spoke of the first target only.

- The rule is simple and in the right place: the mouse does not move Enter. I know no sound form with clearly fewer parts that keeps text selectable in both engines.
- ANALYSIS-069 and ANALYSIS-070 must be fixed before the merge. ANALYSIS-071 can wait. ANALYSIS-072 is a change of text.
- A release that gets lost leaves the focus on the dialog. The hint stays, Enter works, and the next press ends the state. This needs no code.
- I ran one probe in each run and none of the suites. QA has them.
- WebKit ran on Windows. Nothing ran on macOS.
