# Analysis report: review-markdown-diffs / Analysis 10

## Review target

- Reviewer / role: independent specialist / code-analyzer.
- Client / version / mode / model (resolved ID): Claude Code 2.1.347, subagent in auto mode, `claude-opus-5-5` (role default, no override).
- Date: 2026-12-15, finished 15:40 UTC.
- Change root / assignment: `openspec/changes/review-markdown-diffs` / Analysis 10, review of Build 19 before push and merge.
- Task and requirement references: [tasks 2.3, 2.4 and 3.2](../tasks.md); [design decisions 2, 3 and 5](../design.md); [Passages in document order, Structured blocks, Safe and bounded preview](../specs/markdown-diff-view/spec.md); [ledger from the fourth Windows trial](findings.md#fourth-windows-trial).
- Scope and relevant neighboring paths: `markdown-preview.ts`, `markdown-block-view.{ts,html,scss}` in `ui/src/app/layout/diff-view/`, and the Rendered Markdown diff paragraph of `docs/architecture.md`. Neighbors read: `markdown-inline-view.*`, `markdown-change-label.ts`, `diff-view.ts`, `markdown-preview.spec.ts`, `PatchParser.cs`.
- Baseline commit: `2a9c64850837bcc150e709164fc741c0854665ec`. Its product files equal `c683f97`, which is called "before" below.
- Prior reports / rechecked findings: [Analysis 8](analysis-008.md), [Analysis 9](analysis-009.md); QA-104, QA-142 and PM-016 as far as the model and the source show.

### Identity before analysis

Command: `./scripts/review-identity.ps1 -Baseline 2a9c64850837bcc150e709164fc741c0854665ec -Paths docs,scripts,src,tests,ui`.

```text
HEAD: 2a9c64850837bcc150e709164fc741c0854665ec
Baseline: 2a9c64850837bcc150e709164fc741c0854665ec
Paths: docs scripts src tests ui
Manifest (A added, M modified, D deleted, ? untracked):
  M docs/architecture.md
  M ui/e2e/markdown-diff-view.spec.ts
  M ui/src/app/layout/diff-view/markdown-block-view.html
  M ui/src/app/layout/diff-view/markdown-block-view.scss
  M ui/src/app/layout/diff-view/markdown-block-view.ts
  M ui/src/app/layout/diff-view/markdown-preview.spec.ts
  M ui/src/app/layout/diff-view/markdown-preview.ts
Tracked diff SHA-256: 6749d3b6ff9ee711208f824cf70d408c893daffc8ca71a17863cbb7b3943f804
Untracked file SHA-256:
Summary: head=2a9c648 baseline=2a9c648 files=7 diff=6749d3b6ff9e untracked=0/e3b0c44298fc
```

### Identity after analysis

The same command gives the same tracked diff hash and the same summary line:

```text
Summary: head=2a9c648 baseline=2a9c648 files=7 diff=6749d3b6ff9e untracked=0/e3b0c44298fc
```

## Verdict

**Do not merge this target yet.** The comparison that ignores list numbers also hides real changes. Two critical findings show an edited document with "0 of 0" changes: changed indentation in code that is indented with tabs inside a list item, and a ticked empty task box. Before this change both were marked.

| Finding | Severity | Blocks the merge |
| --- | --- | --- |
| ANALYSIS-171 Changed indentation inside list items can disappear | critical | Yes |
| ANALYSIS-172 A ticked empty task box can disappear | critical | Yes |
| ANALYSIS-173 Excerpts show source text that is not in the file | warning | Yes, in the same round |
| ANALYSIS-174 A formatting-only row edit loses its mark and its stop | warning | Yes, unless the user accepts it |
| ANALYSIS-175 A repeated old list shows wrong numbers | warning | No; small, worth taking in the same round |
| ANALYSIS-176 A final-newline change is no longer shown after a re-aligned table or a number-only list | warning | No; one condition, same round |
| ANALYSIS-177 Two kinds of note explain nothing | suggestion | No |
| ANALYSIS-178 More than 200 renumbered or re-aligned siblings in one run are all shown twice | suggestion | No |

Pairing is sound and did not get worse. Cost and safety are fine.

## Analysis performed

All probes ran on Windows only, in Node 24.13.0, on copies in a disposable folder outside the repository, with synthetic documents. Line kinds come from real `git diff --no-index -U1000000` with isolated configuration, except in the rebuilt Analysis 8 line-edit generator and the cost cases, which write them directly.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Existing model spec | Copy bundled with esbuild, scratch runner from Analysis 8 | 91 of 91 pass | Not the project's test run, which QA 10 owns |
| Direct inputs | 51 hand-written pairs, most through both versions | Findings | |
| Pairing regression | Analysis 8 generators, rebuilt for the two versions | Table 1 | |
| Hidden changes | New generator with numbered lists, tabs, code in lists, quotes, tables, task boxes, loose lists. One edit per document. Both sides are also rendered with plain `markdown-it`, and list start numbers removed. If that output differs, the preview must have at least one stop | Table 2 | Empty task boxes are not generated; they were checked by hand |
| Cost | Node timing, three runs after one warm-up, both versions, order swapped for the main cases | Table 3 | QA 10 used the machine at the same time |
| Feasibility | One scratch copy with the corrections for 171 to 174 and 176 | Findings | Evidence only, not a proposed patch |
| View and architecture text | Source inspection | Questions 5 and 6 | No browser was run |

Table 1. Documents that break each pairing rule:

| Generator | Rule broken | Before | Target |
| --- | --- | ---: | ---: |
| 3,174 line edits | Unchanged text shown twice / inside a marked passage | 162 / 383 | 162 / 383 |
| | Removed text out of old order | 137 | 137 |
| | False task state | 12 | 12 |
| 3,077 line edits with blank lines | Shown twice / inside a marked passage | 136 / 318 | 136 / 318 |
| | Out of order / false task state | 94 / 7 | 94 / 7 |
| 800 sections beside lists | Shown twice / out of order | 97 / 135 | 97 / 135 |

Table 2. Documents that break each rule, one edit per document:

| Rule broken | Tabs in 30% of blocks, 6,000: before | Target | With the scratch correction | No tabs, 6,000: before | Target | With the scratch correction |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Rendering differs, no stop at all** | 0 | **21** | 0 | 0 | 0 | 0 |
| Same rendering, source differs, no stop at all | 0 | 87 | 0 | 0 | 73 | 0 |
| Changed block without mark or note | 1,164 | 0 | 0 | 1,221 | 0 | 0 |
| Excerpt shows `N.` instead of a number | 0 | 120 | 0 | 0 | 177 | 0 |
| Out of order / false task state | 95 / 37 | 95 / 37 | 95 / 37 | 118 / 44 | 118 / 44 | 118 / 44 |

"Shown twice" is equal in both versions without tabs (1,568). With tabs the target has 21 fewer, and those are the 21 hidden changes, because the old and new code are no longer both shown.

Table 3. Measured time for one preview in Node, and size of the result:

| Input | Before | Target |
| --- | --- | --- |
| 2,400 numbered items with blank lines, all numbers change | 778–853 ms, 2,399 stops, 2.0 MB | 482–560 ms, 1 stop, 1.3 MB |
| 1,500 items with the same text, all numbers change | 298–314 ms | 183–191 ms |
| 200 items without blank lines, all numbers change | 271–275 ms | 276–286 ms |
| 1,200 table rows, every second one re-aligned | 45–51 ms | 47–55 ms |
| 45 list levels, 5,445 lines, outer number changes | 508–558 ms | 296–303 ms |
| 1,000 long items, 853 KB, one edit | 188–213 ms | 113–125 ms |
| 2,000 paragraphs in one quote, one edit | 256–261 ms | 20–28 ms |
| 3,300 code fences, every language changes, 9,900 lines | 87–94 ms, 1.4 MB | 99–115 ms, 3,300 notes, 2.0 MB |
| 9,900 items, all numbers change, then refused for the node limit | 7.8–8.0 s | 4.3–4.4 s |

## Answers to the assigned questions

1. **Can it hide a real change? Yes.** See ANALYSIS-171 and ANALYSIS-172.
   - Safe in these checks: changed nesting, a number that gains a digit and turns code into a paragraph, text that only looks like a number, code indented with spaces inside a list, a changed delimiter or marker, and renumbered items with several paragraphs.
   - Hidden: tab-indented code in a list item, spaces around `>` in code, empty task boxes. A changed lazy continuation, tabs turned into spaces, and `[x]` to `[X]` render the same but also leave no stop.
2. **Notes.** In the model every Changed block without an inner mark now has a note, in every generated document. No block got both a note and an inline excerpt for the same difference. Two gaps remain (ANALYSIS-177), and a note can miss the change that matters in a long re-aligned table (ANALYSIS-174).
3. **Pairing is unchanged.** Every count for omitted or doubled text, order and task state equals the version before, apart from the hidden changes above.
4. **Cost is bounded and mostly lower**, because the model no longer splits the whole document once per paragraph. Notes do not count toward the 10,000 nodes. They need no own limit: a note has at most 8 lines of about 90 characters per side, and one comes at most once per block that has a source range. The worst case I found adds 0.5 MB. The cost of drawing 3,300 notes in the browser was not measured.
5. **Safety is fine.** The start number is checked to be an integer from 0 to 999,999,999. The only new style value is a width computed from a digit count. The new attributes carry line numbers, internal IDs and fixed text. Note text is bound as plain text. A note can show an image address as inert text, while the inline excerpt replaces it with "image source omitted". That breaks no requirement, but the two explanations follow different rules.
6. **Structure.**
   - **Numbers are counted in the view** from each item's change kind. That repeats knowledge the model has and is wrong for one kind of list, see ANALYSIS-175.
   - **Frame around lists:** sound. It repeats seven conditional bindings on two elements. Framing every list would remove them, but that touches the layout and is not worth it before the merge.
   - **Two explanations:** notes and inline excerpts are two mechanisms for one job. They do not overlap in practice. Merging them belongs to a later change.
   - **Architecture text:** right on the whole, but wrong in three places until the findings are fixed. It says the indentation that is set aside is the one that follows the numbers (171), that every Changed passage without a mark carries a note (177), and that the note shows the old and new source, while inline excerpts show `N.` (173). Decision 2 in `design.md` still says "the same excerpt" where the code uses a note.

## Findings

### ANALYSIS-171: Changed indentation inside list items can disappear

- Severity: critical. Blocks the merge. Regression from Build 19.
- Related task / requirement: 2.3, 2.4. Breaks Code blocks ("the old and new code are readable as literal code with indentation intact"), Formatting or destination only, and design decision 2 ("Never silently omit a change otherwise").
- Locations: `ui/src/app/layout/diff-view/markdown-preview.ts:263`–279 (`comparableLines`, `LEAD`) and 648 (`sameSource`).
- Observation: the comparison removes the item's text column from the number of leading characters and stops at zero. A tab counts as one character, so one, two or three tabs inside `1. ` all become zero. In this list, the last code line moves into the `if`:

  ````text
  1. step

  <tab>```py                      <tab>```py
  <tab>if x:                      <tab>if x:
  <tab><tab>a()           ->      <tab><tab>a()
  <tab>b()                        <tab><tab>b()
  <tab>```                        <tab>```
  ````

  Expected: one Changed code block with both versions, as before. Actual: no mark, no stop, "0 of 0". The same happens in a bullet list and in code indented with tabs.

  The same rule also leaves these without any stop, although the rendering is the same or nearly so: nested lists converted from tabs to spaces, `  foo` to `foo` as a continuation line, and code lines `> > x` to `>>  x`. The last one does change the shown code.
- Likelihood: low to moderate. It needs tab-indented Markdown with code in a list. It is wrong every time that shape occurs, and the reader is told there is nothing to review.
- Proposed improvement and benefit: set indentation aside only where it follows a number, which is what the architecture text says. Two lines may differ in their leading characters only if the text column of the enclosing item differs too and neither contains a tab. The scratch version is one function of about 10 lines. It brings both "no stop" rows in Table 2 to zero, and no other count changes.
- Behavior-preservation risks: with tabs, or with spaces split by nested quote signs, an item whose number gains a digit stays unmarked only if its continuation lines did not move. Otherwise it is marked with a note, which is safe.
- Evidence type: measured model results.
- Verification / measurement plan: one unit case with the code above and one with `- a / <tab>- b` to `- a / (two spaces)- b`.
- Relationship: side effect of the QA-104 fix.

### ANALYSIS-172: A ticked empty task box can disappear

- Severity: critical by the rule for hidden changes. Rare. Blocks the merge, because it belongs in the same correction as ANALYSIS-171.
- Related task / requirement: 2.4. Breaks Nested tasks ("the old and new task states are visible").
- Locations: `markdown-preview.ts:273` (the box is set aside when followed by the end of the line) and 226 (a task is recognized only when a space follows the box).
- Observation: `- [ ]` with an indented child `- sub`, changed to `- [x]`, gives no stop. The item shows the text `[x]` unmarked. The same happens when a separate paragraph follows. Before, the box was marked inside the text. The comparison ignores a box that the model does not treat as a task, so no state change is reported either. `[x]` to `[X]` is also unmarked, but both mean ticked.
- Proposed improvement and benefit: ignore a box only where the model treats it as a task. Changing `(?=\s|$)` to `(?=\s)` is enough; the scratch version gives one stop again.
- Behavior-preservation risks: none found in the spec copy.
- Evidence type: measured model results.
- Verification / measurement plan: one unit case.
- Relationship: side effect of the QA-104 fix.

### ANALYSIS-173: Excerpts show source text that is not in the file

- Severity: warning. Should be fixed in the same round. Regression from Build 19.
- Related task / requirement: 2.3. Breaks "a concise note with its old and new source" and "a concise source excerpt".
- Locations: `markdown-preview.ts:655` passes the normalized text to `mergeInline`, which prints it at 767–769. The unit test at `markdown-preview.spec.ts:884` expects it.
- Observation: for the first paragraph or heading of a list item, the reader sees the internal comparison text. Removing a trailing space from a ticked task shows:

  ```text
  file:   3. [x] alpha beta
  shown:  old source: "N. [ ] alpha beta "; new source: "N. [ ] alpha beta"
  ```

  The number is replaced by `N`, the ticked box is shown as empty, and the indentation of later lines is missing. A delimiter change shows `"N. a"` to `"N) a"`.
- Likelihood: moderate. Any spacing, delimiter or heading-style edit on a numbered item shows it. It appears in 297 of 12,000 generated documents.
- Proposed improvement and benefit: keep the normalized text for comparison only and pass `sourceLinesOf(...)` to `mergeInline`. One line.
- Behavior-preservation risks: a renumbered item that also has a spacing edit shows both numbers, which is true. Only the test at line 884 must change; the other 90 cases pass.
- Evidence type: measured model results.
- Verification / measurement plan: correct the existing test to the real source.
- Relationship: side effect of the QA-104 fix.

### ANALYSIS-174: A formatting-only row edit loses its mark and its stop

- Severity: warning. Blocks the merge unless the user accepts it. Regression from Build 19.
- Related task / requirement: 2.3, 2.4. Breaks "Marks SHALL identify the smallest meaningful changed unit", Formatting or destination only ("the affected location is marked"), and "Each labeled change SHALL be one stop".
- Locations: `markdown-preview.ts:668`–673 (every row without a marked cell is unmarked) and 372 (`fingerprintOf` compares cells by text only).
- Observation: the rule meant for re-aligned rows also catches rows whose formatting or image changed.
  - `| Done | one |` to `| **Done** | one |`, next to another edited row: two stops before, one now. The formatting change is only in an unmarked note under the table, which Next change never reaches.
  - The same edit in a table that is also re-aligned: the note starts at the header and stops after eight lines. From the eighth line on, the reader gets only "3 more lines not shown". Nothing says that a word became bold.
  - An image replaced in a cell behaves the same way.
- Likelihood: moderate. Making a cell bold or code while editing another row is ordinary, and formatters re-align the table at the same time.
- Proposed improvement and benefit: unmark a row only when its old and new source are equal after removing the spaces around `|` and collapsing the rest. Leave the lines of a marked row without a marked cell in the table's note, so the note still explains it, and start the note at such a row if there is one.
- Behavior-preservation risks: re-aligned rows stay unmarked as intended. The scratch version of the first part keeps the row as its own stop and fails no existing spec case.
- Evidence type: measured model results.
- Verification / measurement plan: one unit case with both inputs.
- Relationship: side effect of the QA-142 fix.

### ANALYSIS-175: A repeated old list shows wrong numbers

- Severity: warning. Does not block on its own. Makes the accepted ANALYSIS-141 worse.
- Related task / requirement: 2.4, 3.2. Breaks "A numbered list SHALL count from the first number its source gives".
- Locations: `markdown-block-view.ts`, `itemNumbers`.
- Observation: when a list is split and edited in one commit, the old list is shown in full. Only its deleted items are marked Removed; the surviving ones have no change kind. The view counts those two groups separately, so `4. a / 5. b / 6. c` with the first item edited shows 4, 4, 5. Before, the items counted upward without a repeat.
- Proposed improvement and benefit: give every item its own number in the model when the list is parsed (first number plus position). A paired item keeps its new number and a removed item its old one. This removes `itemNumbers`, `oldNumberStart` and the rule in the view that depends on change kinds, about 15 lines. The smallest alternative is to count straight up when the list's side is `old`.
- Behavior-preservation risks: the marker width must then come from the item numbers. Paired lists keep their current numbers.
- Evidence type: model output measured; the view's counting was run as a copy of its function, not in a browser.
- Verification / measurement plan: extend the existing start-number unit case with one split list.
- Relationship: side effect of the PM-016 fix; touches ANALYSIS-141.

### ANALYSIS-176: A final-newline change is no longer shown after a re-aligned table or a number-only list

- Severity: warning. Does not block on its own.
- Related task / requirement: 2.3; design decision 2.
- Locations: `markdown-preview.ts:556`–563 (`addEndingDifference` adds its text to the last changed block); in `markdown-block-view.html` the `list`, `quote` and `table` cases never draw a block's own inline text.
- Observation: a formatter that re-aligns the last table and adds the missing final newline gave a separate "old ending / new ending" block before, because the rows carried the marks. Now the table itself is marked, so the text goes to the table, where the view does not draw it. The same holds for a number-only list at the end of the file. Quotes already had this gap.
- Proposed improvement and benefit: attach the text only to kinds that draw it, and otherwise add the separate block. One condition; the scratch version restores the block for both inputs, and no existing spec case fails because of it.
- Behavior-preservation risks: one more stop in these documents, as before.
- Evidence type: measured model results, and source observation for the view.
- Verification / measurement plan: one unit case.
- Relationship: side effect of the QA-142 fix.

### ANALYSIS-177: Two kinds of note explain nothing

- Severity: suggestion. Does not block.
- Locations: `markdown-block-view.html`, the first paragraph of a task (`taskParagraph`), and `noteLine` at `markdown-preview.ts:729`.
- Observation:
  - The model adds a note to a task such as `- [ ] ![a](x.png)` when only the image address changes, but the template for a task's first paragraph never draws notes. The passage is marked Changed without explanation, as before this change.
  - A trailing tab and a trailing space both show as `·`, so a note can show two equal texts. The same applies to whitespace-only lines of equal length.
- Proposed improvement and benefit: draw the paragraph's note in the task case, and show a trailing tab as `→`. After ANALYSIS-171 is fixed, more tab differences reach the notes, so the second part is worth taking with it.
- Evidence type: measured model results; source observation for the template.
- Relationship: remainder of QA-142.

### ANALYSIS-178: More than 200 renumbered or re-aligned siblings in one run are all shown twice

- Severity: suggestion. Does not block. Existing limit of `monotonePairs`, not worse than before.
- Locations: `markdown-preview.ts:407`.
- Observation: 203 numbered items without blank lines, all renumbered, give 404 stops: every item Removed and Added. A 205-row table gives 412 stops when it is re-aligned. At 200 and below there is one stop. The new rules promise one mark in both cases.
- Proposed improvement and benefit: for the next change to the rendered model, pair equal comparison texts from both ends of the gap before the scored pairing. Until then it is one line in the known limitations.
- Evidence type: measured model results.
- Relationship: the fallback limit also mentioned in ANALYSIS-107.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| QA-104 | `diff=6749d3b6ff9e` | An item inserted at the top is the only stop, also with nested lists, quotes and a number that gains a digit. A number-only list is marked once | Verified in the model; side effects ANALYSIS-171 to 173 |
| QA-142 | `diff=6749d3b6ff9e` | No Changed block without a mark or note in the generated documents (1,164 and 1,221 before) | Verified in the model; side effects ANALYSIS-174 and 176, remainder ANALYSIS-177 |
| PM-016 | `diff=6749d3b6ff9e` | Lists count from their first source number, also after a changed start | Verified in the model; exception ANALYSIS-175. The drawing belongs to QA 10 |

## Assessment and limitations

The approach is right: compare a normalized text, show the real one. The defects come from normalizing too much (171, 172), showing the normalized text (173), and clearing row marks too broadly (174). All are local. The pairing core does not need to change.

Recommendation: one short round for ANALYSIS-171 to 174, with 175 and 176 in it because they are small, then a recheck of these IDs and the generators. With the scratch corrections for 171 to 174 and 176 together, 90 of 91 spec cases pass, and the remaining one asserts the text that ANALYSIS-173 reports. No generated document is left without a stop, and no pairing count is worse than before this change.

Decision needed: if the user prefers to merge without another round, ANALYSIS-171 and 172 should still be fixed first. The others could be listed as known limitations.

Limitations:

- Windows only; nothing was run on macOS.
- No browser, build, format check or project suite was run by this analyzer. Statements about the view come from its source.
- Timings are from Node, not the browser worker.
- A numbered item with a task box shows only its box, so a renumbered task shows no number at all. This was so before, and no finding is raised.
- The only write in the repository was this report.
