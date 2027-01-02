# Analysis report: tidy-keys-and-selectors / analysis-001

## Review target

- Reviewer / role: crew:code-analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2027-01-02 10:15 UTC
- Change root / assignment: `openspec/changes/tidy-keys-and-selectors` / analysis-001
- Task and requirement references: tasks 1.1-1.4 and 2.1-2.4 in [tasks.md](../tasks.md), decisions 1-6 in [design.md](../design.md), [spec delta](../specs/keyboard-operation/spec.md)
- Scope and relevant neighboring paths: the diff of `ui` and `docs` against the baseline; the untracked `ui/e2e/key-badges-screenshots.spec.ts` and `ui/scripts/check-boundaries.test.mjs`. Neighbors: `keymap.ts`, `keycaps.ts`, `key-hint.ts`, `with-preferences.ts`, and the style files of `ui/src/app`
- Baseline commit: `34dac73`
- Implementation identity before: `head=86d37dd baseline=34dac73 files=55 diff=98f2436278da untracked=2/a9ca38c5fcb8`
- Identity after: `head=86d37dd baseline=34dac73 files=55 diff=98f2436278da untracked=2/a9ca38c5fcb8`. No difference.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Words and badges | Read the diff, `keycaps.ts`, `key-hint.ts` and the three views | The four copies, `commandsKey`, `draftKey`, `commitKey` and the unused `Keycaps` imports are gone | Clean. No style rule in the three views still aims at `app-keys` |
| Parts | Compared every `data-part` in the templates with the selectors in product code | 12 names. Each has a template and a selector. `notice` stands on 8 elements, the same 8 as the old list | No name without a use |
| Test ids in product code | Searched all files of `ui/src`, not only `.ts` | No hit in `.ts`; 6 rules in two `.scss` files | ANALYSIS-001 |
| Optional calls | Searched for optional calls on the store and the panels service; read the types of the members | The ten calls are gone. Four fallbacks stay | ANALYSIS-002 |
| Check script | Read the script, its test and `package.json` | `npm test` runs the script and its test | Sound for `.ts`. ANALYSIS-001 for styles |
| Specs | Read the diff of all specs | 17 specs got members | See the answers below |
| Documentation | Compared the new part of `docs/architecture.md` with the code | The list of parts is right | One sentence is not true for styles: ANALYSIS-001 |
| Performance | Reading only | Hypothesis: the four badges and the pipe cost nothing that a user sees | Not measured, and no measurement is needed |

## Findings

### ANALYSIS-001: Two style files of the app still select by a test id, and the check does not read them

- Severity: warning
- Related task / requirement: 2.1, 2.2, 2.4; design decisions 4 and 5
- Locations: `ui/src/app/layout/overlays/overlays.scss:37,42,44`; `ui/src/app/layout/file-list/file-list.scss:278,283,286`; `ui/scripts/check-boundaries.mjs:14-20`; `docs/architecture.md:365`
- Observation: Six rules select by a test id. The red look of the confirm button of a question comes from `[data-testid="confirmation-confirm"]`. The layout of a linked file's row comes from `link-target` and `entry-type`. The check reads only `.ts` files, so it passes. The plan counted only `.ts` files. `docs/architecture.md` now says that test ids are for the tests only, and that the check fails when a source file of the app selects by one. Both sentences are false for these files. The rules are older than the change; the false statement is new. A renamed test id would remove the danger color of a question without a failing check.
- Proposed improvement and benefit:
  1. In `overlays.html:47`, set `[class.danger]` when the question is not a primary one, in place of `[class.primary]`. The rules `.confirm` and `.confirm.danger` already hold the same two looks. Remove the two rules on `confirmation-confirm`. This is two rules less.
  2. Give Cancel, the target of a linked file and the tag of the entry type a class, and use it in the other four rules.
  3. Let the check read `.scss` files too for the rule on test ids. This is one condition in `sources`.
  - The smaller choice: keep the styles, and say in `docs/architecture.md` that the rule and the check cover the code and not the styles. This leaves the rule half done.
- Behavior-preservation risks: The look of the questions and of a linked file's row in "All files" must stay. `ui/e2e/uncommitted-menu.spec.ts:264` expects the class `primary`, and must change with point 1. `.link-target` already styles folder rows in another way, so the file row needs another class name.
- Evidence type: source observation
- Verification / measurement plan: The check fails on the tree before the style edit and passes after it. Run the browser specs of the questions and of the links in "All files".
- Relationship: none

### ANALYSIS-002: Four fallbacks stayed after their optional calls went

- Severity: suggestion
- Related task / requirement: 2.3; design decision 6
- Locations: `ui/src/app/layout/overlays/actions.ts:236`; `ui/src/app/layout/keyboard/dialog-keys.ts:55`; `ui/src/app/layout/keyboard/side-panels.ts:25` (two)
- Observation: `this.store.keyLayout() ?? KEY_LAYOUTS[0].id` guards a value that is always a string. `with-preferences.ts:39,106` gives the default, and `layoutOf` in `keymap.ts:351` already handles an unknown name. The `!!` before `keyHints()`, `sidebarCollapsed()` and `detailsCollapsed()` turns a boolean into a boolean. Each stood only for the missing member of a partial store, which is what this change removes.
- Proposed improvement and benefit: Remove `?? KEY_LAYOUTS[0].id` and the three `!!`. In `dialog-keys.ts` the computed value then only repeats the store's signal, so `hints` can be `this.store.keyHints`. Four dead branches go.
- Behavior-preservation risks: None in the app. `KEY_LAYOUTS` stays imported in `actions.ts`, which uses it at line 241.
- Evidence type: source observation
- Verification / measurement plan: The build checks the types. Run the unit specs of the actions, the side panels and the dialogs that show keys.
- Relationship: none

### ANALYSIS-003: The place "graph" has two selectors for one part

- Severity: suggestion
- Related task / requirement: 2.1; design decision 4
- Locations: `ui/src/app/layout/keyboard/keys.ts:15`
- Observation: The selector is `app-graph-view, [data-part="graph"]`. Only `graph-view.html:70` carries that part, and it is always inside `app-graph-view`. The second half can never match by itself. Decision 4 says that a component's selector is used where it names the part. The change rewrote this line and kept both halves. No unit spec has the part outside `app-graph-view`.
- Proposed improvement and benefit: Use `app-graph-view` alone, as the lines for the file list and the sidebar do. One of the four uses of this part goes.
- Behavior-preservation risks: None found. `closest` finds the component from every element inside the graph.
- Evidence type: source observation
- Verification / measurement plan: Run `keys.spec.ts` and the browser spec `keys-and-hints`.
- Relationship: none

## Re-verification

Not applicable. There are no earlier findings.

## Assessment and limitations

The change meets its aim with little code. The badge and the pipe are the existing ones, and the product code gets smaller in each view. Fix ANALYSIS-001 before the close, or correct the document. ANALYSIS-002 and ANALYSIS-003 are one-line edits that fit in the same round.

Answers to the questions of the assignment:

- **Half done.** The fallbacks of ANALYSIS-002, the second selector of ANALYSIS-003 and the styles of ANALYSIS-001. I found no unused import, no computed value without a reader and no dead style rule.
- **Names of the parts.** They are written in one way: lower case with hyphens, and short where one word is enough. The repeated strings are fine at this size. At most three code files name one part. They can go wrong in one way: someone renames a part in a template or in one of the files and misses another. The unit specs build their own pages and would not see a wrong template. The browser specs of the keys walk the real page. So I propose no constants.
- **The check.** For `.ts` files it is sound. It finds every form that the code had, also the built selector of the old list of notices. `dataset.testid` and `getAttribute("data-testid")` pass it, but no product code has them, so they need no rule. Honest code fails only when a comment holds the text `[data-testid`. No file has such a comment, and the message names the file. The folder argument is fair: one value, and the test runs the script as `npm test` does.
- **The stores of the specs.** The repeated defaults do not hurt now. In 16 specs they are one to three short lines. In `actions.spec.ts` 13 stores repeat the same two OpenSpec members, most of them with the two panel members. For a later step only: one constant inside that file would make the next new member one edit there. It is not a defect of this change.
- **`docs/architecture.md`.** The list of parts, the notices and the active tab agree with the code. The sentence on test ids and the check does not agree for the styles (ANALYSIS-001).

One more observation, without a finding: the tooltip "name (key)" of a button is now written by hand in four places of the templates and once in `tab-bar.ts`. The change added one of them, as the plan says. Step 10o, one definition for each command, is the place for it.

Limitations:

- I ran no test, no build and no browser. All findings come from reading and from text searches.
- The searches and one short read-only scan of the file texts ran without `scripts/quiet.ps1`.
- I did not check that each new store member is read by the code of its spec.
- I did not compare the pictures. QA does that.
- No unexpected write was seen.
