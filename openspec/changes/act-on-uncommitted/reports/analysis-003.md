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

## Assessment and limitations

The three rules are in the right place, and I found no simpler sound form. `preventDefault` on every press would be shorter, but it would stop the selection of text. ANALYSIS-061 is the only finding.

- One rare limit: when the user presses in the dialog and releases outside the window, the dialog keeps the focus until the next click. This needs no code.
- I ran one probe and none of the suites. QA has them.
- Nothing ran on macOS.
