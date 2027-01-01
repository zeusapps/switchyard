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

Not applicable: no finding was assigned for a recheck.

## Assessment and limitations

The three rules are in the right place, and I found no simpler sound form. `preventDefault` on every press would be shorter, but it would stop the selection of text. ANALYSIS-061 is the only finding.

- One rare limit: when the user presses in the dialog and releases outside the window, the dialog keeps the focus until the next click. This needs no code.
- I ran one probe and none of the suites. QA has them.
- Nothing ran on macOS.
