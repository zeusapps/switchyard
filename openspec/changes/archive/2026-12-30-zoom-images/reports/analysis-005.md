# Analysis report: zoom-images / 5 (recheck of ANALYSIS-041, the new key map entries)

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-29 19:04 UTC
- Change root / assignment: `openspec/changes/zoom-images` / recheck of ANALYSIS-041, the wording of the WebKit limit, and the two new default keys for zoom in
- Task and requirement references: [tasks](../tasks.md) 1.4 and 2.1, [design](../design.md) decision 2, [code-diff-view spec](../specs/code-diff-view/spec.md): "The zoom starts fresh", "Zoom by keyboard and for a screen reader"
- Scope and relevant neighboring paths: `ui/e2e/image-zoom.spec.ts`, `overlays/keymap.ts`, `overlays/keymap.spec.ts`, `diff-view/raster-view.spec.ts`, the zoom texts of `docs/architecture.md`. Neighbors read: `ui/src/app/shared/platform.ts`, `keyboard/keys.ts`, `keyboard/keycaps.ts`, `overlays/shortcuts.ts`, `ui/e2e/keys.ts`
- Baseline commit: `930f0ca`
- Implementation identity: `Summary: head=621df51 baseline=930f0ca files=16 diff=7595c35cd373 untracked=9/e5e8f330bc7e`
- Before/after identity: the same summary line before and after; no unexpected difference
- Prior reports / rechecked findings: [analysis-004.md](analysis-004.md): ANALYSIS-041

Paths without a root are under `ui/src/app/layout/`. Line numbers are those of the reviewed working tree.

## Analysis performed

The runs used copies outside the repository, one worker, `scripts/quiet.ps1`, on Windows only. The browser was headless Edge, with a disposable data folder and repositories that the spec created.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS-041 | `image-zoom.spec.ts` on the built app, and again with the served script changed so that the next file keeps the zoom | See the re-verification | Verified |
| The WebKit wording | Read against the measurement of analysis-004 | `docs/architecture.md` line 58: at 1.25 "not always exact", also for a size of whole pixels, in some windows and after a resize; no such fault at 1, 1.5, 1.75 and 2. The comment in `image-zoom.spec.ts` says the same in short | True to the measurement |
| Do other keys resolve as before? | Script: 15,328 made key events (key codes, characters, all sets of modifiers, both systems) through the key map of the baseline and through this one | Only events of the number pad's plus get another name. For real events of that key the old name was empty, and no entry of the old map matches it. The only new matches are the zoom commands, in the diff | No existing key resolves in another way |
| `NumpadAdd` in the key map's model | Read, and the same script | See "The name NumpadAdd" | It fits as an ordinary named key; ANALYSIS-051 on its place |
| The new tests | Read | See "The new tests" | Sound |

## Findings

No critical finding and no warning. One suggestion.

### ANALYSIS-051: The name of one key is given outside the function that names the keys

- Severity: suggestion
- Breaks agreed acceptance or safety: no
- Related task / requirement: 1.4
- Locations: `overlays/keymap.ts` 58-60; `ui/src/app/shared/platform.ts` 14-16 and 18-30
- Observation: `keyName` in `platform.ts` says that it gives the name of a pressed key as the key map writes it. It already has a table of keys that are named by their place, and one special case of the number pad. The new name is a condition in `strokeOf`, the only caller of `keyName`. So the naming rule now stands in two files, and `keyName` alone still answers "+" for this key.
- Proposed improvement and benefit: One entry in the table `PLACED`, `NumpadAdd: "NumpadAdd"`, with the comment. The condition in `strokeOf` goes. One owner of the names, and one line less.
- Behavior-preservation risks: None found. The table is read before the character, so the result is the same with every modifier.
- Evidence type: source observation
- Verification / measurement plan: `keymap.spec.ts`, `platform.spec.ts`, `raster-view.spec.ts`

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-041 | `diff=7595c35cd373` | `fitted` asks for no transform again, with no condition. With the zoom kept for the next file, the test of the other keys fails at that check: a transform where it expects none. In analysis-004 the loosened form passed in the same trial. As built, this test, the pointer, the icon, the keys and the changed version pass (5 of 5) | **verified** |

- The icon test opens the first picture with `open` and then clicks the icon, so `fitted` never sees a picture that fits at 100%. It still checks the level of 100% and the drawn width of 24.
- The developer's added point is right: the app makes a new view for each file, so a break of only the component's reset does not show in the browser. In analysis-004 such a break passed with both forms of `fitted`. The unit test "starts fitted again for another file" covers that reset.

## The name NumpadAdd

A special name is needed: "+" joins the parts of a key, so the map cannot write it as a character. After `strokeOf` it is an ordinary named key, like Escape or PageUp:

- **Parsing:** `canonical`, `kindOf`, `lookup` and the series treat it as one name. It is a single key that types, so `keys.ts` leaves it to a text field with no new rule.
- **Display:** "Num +" is one keycap, also inside a series. The buttons and the command panel show the first key, "=". The shortcuts screen shows all three, and its filter finds "num +".
- **The key file:** `NumpadAdd` is read in any case of letters, with modifiers too. Each default key can be read back from the file. "Open key file" writes every command with its keys, so the user sees the name there. "Num +", as the screen shows it, is not a key for the file; the file then gives the ordinary sentence that it cannot be read.
- **`keyMapProblems`:** no fault on either system. A key file that gives `NumpadAdd` or `Shift+=` to another command of the diff is told that it is the key of zoom in, unless the file also changes zoom in.
- **macOS:** the same name and the same text. The browser's code for the key is the same there. Checked by the script with the Mac's rules only, not on a Mac.
- **`ui/e2e/keys.ts`:** takes the first key of a command, so nothing changes.

## The new tests

- `keymap.spec.ts`: the test covers the name, the reading and the text of the key, and the three keys of zoom in with "=" first, which the buttons show. It can fail.
- `raster-view.spec.ts`: the cases for Shift with "=" and for the number pad's plus can fail, because the old map finds nothing for them. The case for the pad's minus passes on the old code too. It guards what was already right, as the developer says.
- The test of the text field checks a general rule that `keys.spec.ts` already has, and the browser spec presses the same three keys again. This is the pattern of the deferred ANALYSIS-009, not a new finding.

## Assessment and limitations

- ANALYSIS-041 is verified. The WebKit wording is right. The two new keys change no other key.
- ANALYSIS-051 can wait.
- Not verified: a real number pad, a real Mac, a keyboard layout that types "+" on another key (by reading: such a key is named by its place, as every punctuation key is since step 10a).
- Not done, because QA does it: the behavior of the keys in the app, and the full suites. The unit tests were read, not run.
- Unexpected writes: none. The copies are not in the repository. `README.md`, `design.md` and `tasks.md` carry the PM's edits, which are not part of the target.
