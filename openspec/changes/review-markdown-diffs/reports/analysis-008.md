# Analysis report: review-markdown-diffs / Analysis 8

## Review target

- Reviewer / role: independent specialist / code-analyzer.
- Client / version / mode / model (resolved ID): Claude Code 2.1.347, subagent in auto mode, `claude-opus-5-5` (role default, no override).
- Date: 2026-12-15, 09:55 to 10:20 UTC.
- Change root / assignment: `openspec/changes/review-markdown-diffs` / Analysis 8, recheck of Build 16.
- Task and requirement references: [tasks 2.2 to 2.4 and 3.3](../tasks.md); [design decisions 2 and 5](../design.md); [Passages in document order, Structured blocks and Move between rendered changes](../specs/markdown-diff-view/spec.md); [ledger from the Analysis 7 triage](findings.md#analysis-7-triage).
- Scope and relevant neighboring paths: `ui/src/app/layout/diff-view/markdown-preview.ts`, `markdown-preview.spec.ts` and line 50 of `docs/architecture.md`. Neighbors read: `markdown-inline-view.*`, `markdown-block-view.*`, `diff-view.ts`, `ui/src/app/state/with-diff.ts`.
- Baseline commit: `3eb2b871a8a1ada5387ab06e7aa608a91f733770`.
- Prior reports / rechecked findings: [Analysis 7](analysis-007.md), [QA 7](qa-007.md); ANALYSIS-121 with QA-121, ANALYSIS-122, ANALYSIS-104, QA-103, PM-010, ANALYSIS-082, and regression for ANALYSIS-081, 083, 084, 085, 090, 101, 102, 103, PM-011 and PM-013.

### Identity before analysis

Command: `./scripts/review-identity.ps1 -Baseline 3eb2b871a8a1ada5387ab06e7aa608a91f733770 -Paths docs,scripts,src,tests,ui`.

```text
HEAD: 4efdacb896e346bdc6e3a3571b537a31ccddaf23
Baseline: 3eb2b871a8a1ada5387ab06e7aa608a91f733770
Paths: docs scripts src tests ui
Manifest (A added, M modified, D deleted, ? untracked):
  ? ui/src/app/layout/diff-view/markdown-change-label.scss
  ? ui/src/app/layout/diff-view/markdown-change-label.ts
  M docs/architecture.md
  M ui/e2e/markdown-diff-view.spec.ts
  M ui/src/app/layout/diff-view/diff-view.html
  M ui/src/app/layout/diff-view/diff-view.scss
  M ui/src/app/layout/diff-view/diff-view.ts
  M ui/src/app/layout/diff-view/markdown-block-view.html
  M ui/src/app/layout/diff-view/markdown-block-view.scss
  M ui/src/app/layout/diff-view/markdown-block-view.ts
  M ui/src/app/layout/diff-view/markdown-inline-view.html
  M ui/src/app/layout/diff-view/markdown-inline-view.scss
  M ui/src/app/layout/diff-view/markdown-inline-view.ts
  M ui/src/app/layout/diff-view/markdown-preview.spec.ts
  M ui/src/app/layout/diff-view/markdown-preview.ts
Tracked diff SHA-256: c9809dd9fde77aa32c952745545890273dc8d721127ac80b25e14209b48f2953
Untracked file SHA-256:
  3dbd17aab4909478ff2da33628547c7e659fbf59ccbaa412c211bcaa286e869f  ui/src/app/layout/diff-view/markdown-change-label.scss
  b862139a892608dd20964fa20828635e355fbda7870a8deb95434a9912f1c7ed  ui/src/app/layout/diff-view/markdown-change-label.ts
Summary: head=4efdacb baseline=3eb2b87 files=15 diff=c9809dd9fde7 untracked=2/d20475bfad60
```

### Identity after analysis

```text
Summary: head=4efdacb baseline=3eb2b87 files=15 diff=c9809dd9fde7 untracked=2/d20475bfad60
```

The hashes match the before identity and the expected value.

## Verdicts

| Finding | Verdict |
| --- | --- |
| ANALYSIS-121 with QA-121 | Verified for every reported input. The same change makes a split or merged list worse when one of its items is also edited: ANALYSIS-141 |
| ANALYSIS-122 | Both reported inputs verified. The new placement rule puts another kind of removal too high: ANALYSIS-142 |
| ANALYSIS-104 (round 2) | Verified |
| QA-103 (round 2) | Verified |
| PM-010 (round 3) | Verified |
| ANALYSIS-082 (round 3) | Verified for every listed case |
| ANALYSIS-102 | The listed item and row cases verified. A removed item whose nested item survives is now out of place: ANALYSIS-142 |
| ANALYSIS-081, 083, 084, 090, 101, 103 | Verified |
| ANALYSIS-085 | Verified by source |
| PM-011, PM-013 | Verified |

**New: two warnings, both regressions from Build 16.** No critical finding.

## Analysis performed

All probes ran on Windows only, in Node 24.13.0, on read-only copies in a disposable folder outside the repository, with synthetic documents. The random pairs in the threshold check also used sentences from this repository's own documentation. "Build 15" is the source copy left in scratch storage; it differs from the target only by the Build 16 changes and fails the new Build 16 spec cases as expected, but its hash could not be checked. "Build 14" is the bundle used in Analysis 7.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Existing model spec | Copy bundled with esbuild, scratch runner over the repository's `@vitest/expect` | 58 of 58 pass; Build 15 passes 54 of 58 | Not the project's test run, which QA 8 owns |
| Assigned and neighboring inputs | About 90 synthetic pairs, line kinds from real `git diff --no-index -U1000000` with isolated configuration | Re-verification, ANALYSIS-141, 142 | |
| Pairing invariants | Generator rebuilt with the Analysis 7 method; 3,080 documents with one to three line edits | Table 1 | The Analysis 7 generators were deleted, so all builds were rerun. Compare within a table, not with the Analysis 7 counts |
| Sections beside lists | Generator rebuilt; 1,500 documents, half with one task also ticked, real Git kinds | Table 2 | Edits are chosen to hit this case |
| Section inside a list without blank lines | 100 documents per shape, real Git kinds | Table 3 | New, because Table 2 has only lists separated by blank lines |
| Removed content whose neighbor moves up | 150 documents per shape, real Git kinds | Table 4 | New, for question 2 |
| Thresholds | 96 unrelated pairs, 16 further length combinations, 5,958 random pairs, 5,400 gain or loss pairs | Question 3 | |
| Cost | Node timing, three runs each, Analysis 7 shapes | Table 5 | QA 8 used the machine at the same time |
| Feasibility | Two scratch changes run through the spec copy and all generators | ANALYSIS-141, 142 | Evidence only, not a proposed patch |

Table 1. Documents of 3,080 that break each rule:

| Rule broken | Baseline | Build 14 | Build 15 | Target |
| --- | ---: | ---: | ---: | ---: |
| False task state change | 247 | 450 | 1 | 1 |
| Unchanged text shown twice | 727 | 233 | 15 | 25 |
| Removed text out of old order | 495 | 211 | 33 | 33 |
| Unchanged text inside a marked passage | 1,340 | 486 | 15 | 25 |
| Any of these | 1,424 | 580 | 34 | 44 |
| Changed line not shown | 0 | 0 | 0 | 0 |

The 10 added cases are paragraphs of several lines that are now whole rewrites, the accepted threshold limitation. All 33 order cases are a passage removed between two lists that merge, also accepted. When edits may also move a nested item to another parent (3,174 documents), wrong task states are 28 in the target and 29 in Build 15.

Table 2. Documents of 1,500 that break each rule:

| Rule broken | Baseline | Build 14 | Build 15 | Target | With both scratch changes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Change stop with nothing changed in it | 0 | 491 | 491 | 0 | 0 |
| Unchanged text shown twice | 622 | 171 | 168 | 168 | 86 |
| Removed text out of old order | 306 | 241 | 241 | 241 | 241 |

The baseline marks these items Added instead of giving an empty stop. My numbers disagree with the developer's zero for "shown twice". All 168 are a list split or merged by the section while one of its items is also ticked (ANALYSIS-141).

Table 3. A section added inside, or removed from inside, a list without blank lines. Documents of 100 that show unchanged text twice:

| Other edit in the same list | Build 14 | Build 15 | Target | With the ANALYSIS-141 change |
| --- | ---: | ---: | ---: | ---: |
| Split, none | 0 | 0 | 0 | 0 |
| Split, one task ticked | 40 | 40 | **69** | 0 |
| Split, one item reworded | 47 | 47 | **73** | 0 |
| Merge, none | 100 | 100 | 0 | 0 |
| Merge, one task ticked | 47 | 47 | **67** | 43 |
| Merge, one item reworded | 44 | 44 | **71** | 30 |

Table 4. Documents of 150 where a removed passage stands above unchanged content that it followed in the old document:

| Edit | Baseline | Build 14 | Build 15 | Target | With the ANALYSIS-142 change |
| --- | ---: | ---: | ---: | ---: | ---: |
| An item is deleted and its nested items stay | 0 | 0 | 0 | **150** | 0 |
| The heading between two lists and the next item are deleted | 0 | 0 | 0 | **150** | 0 |
| The heading between two lists is deleted and an item below is reworded | 0 | 0 | 0 | **150** | 0 |

Table 5. Time for one preview:

| Input | Analysis 7, Build 15 | Build 15, rerun | Target |
| --- | --- | --- | --- |
| 1,000 paragraphs, one edit | 47–61 ms | 45–60 ms | 44–61 ms |
| 2,500 paragraphs, one edit | 244–262 ms | 233–236 ms | 238–255 ms |
| 4,999 paragraphs, one edit | 921–932 ms | 934–984 ms | 959–981 ms |
| 200 × 200 items, 15 words | 351–354 ms | 319–332 ms | 320–334 ms |
| 200 × 200 items, 40 words | 706–714 ms | 657–696 ms | 656–662 ms |
| 200 × 200 rows, 8 columns | 887–958 ms | 798–814 ms | 763–795 ms |
| 200 × 200 items, 200 words | 3,034–3,114 ms | 2,982–3,071 ms | 2,999–3,130 ms |
| 200 × 200 items, 600 words | 9,325–9,466 ms | 8,530–8,718 ms | 8,354–8,613 ms |
| 201 × 201 items, 15 words | 7 ms | 5 ms | 5–6 ms |
| 2,000 × 2,000 paragraphs in one gap | 176–180 ms | 165–210 ms | 168–178 ms |
| 2,400 paragraphs, every second removed | not run | 152–155 ms | 148–170 ms |

Build 16 adds no measurable cost.

## Answers to the assigned questions

1. **`trimmed`.**
   - **Content:** no changed line with text was lost in any generated document.
   - **Code:** blank lines inside or at the end of a closed fence, inside indented code, and in code inside a list item still mark the block. Blank lines at the end of an unclosed fence now show as a source excerpt after the block.
   - **Quotes and tables:** results around them are the same as in Build 15.
   - **What can disappear:** a blank line added or removed between two untouched items, when another item of the same list also changed. Input: `- a one / - b two / - c three / - d four five`, adding a blank line after the first item and changing `five` to `six`. Build 15 gave two stops, the target gives one. The reader loses only a spacing change that looks the same in both versions. This is the class of the deferred ANALYSIS-106, which **became worse**, so I raise no new finding. Design decision 2 says never to omit a change silently, so it belongs in the trial notes.
   - **Alone:** the same blank line as the only change marks the whole list as one Changed stop, and Source then opens at the first line of the list.
   - **Other users of the ranges:** Source navigation and the refresh position use only the start line of a stop, which did not move. The final-newline excerpt does not use block ranges. Nothing else relied on the old ends.
2. **`contextEnd`.** It can place a removal above content it used to follow, see ANALYSIS-142. It cannot place one under another parent, because it only returns a position among the siblings being assembled.
3. **Thresholds.**
   - **Unrelated text:** all 96 pairs show whole old then whole new in both directions, against 2 fragmented in my Build 15 rerun. None of the 16 further combinations from 8 to 140 words is fragmented. Two of 96 three-word paragraphs are, harmlessly: they keep the one word "branch".
   - **Random pairs:** of 4,986 pairs with at least eight words on the shorter side, none is fragmented. Build 15 fragmented 4.
   - **Gains and losses:** of 5,400 pairs that only gain or lose text, or also change one word, 2 become whole rewrites.
4. **`linkNodes` and equal text.** Correct for plain, bold and nested emphasis links, in cells and in paragraphs, with one or two links. When two links both change, each now shows its own destinations, which is better than before. **ANALYSIS-105 became slightly worse:** its matching now also applies when the text is unchanged. `See [a](x.md) and [b](y.md) now.` to `See a and [b](z.md) now.` no longer shows any old destination. It needs a link removed and another changed in one paragraph, so it can stay deferred.

## Findings

### ANALYSIS-141: A section inserted into a task list repeats the whole list when one of its items is also edited

- Severity: warning. Regression from the ANALYSIS-121 fix when the edit is in the first part; pre-existing in the other shapes.
- Related task / requirement: 2.2, 2.4. Breaks Passages in document order ("unchanged context once"), Structured blocks ("leave unaffected siblings unmarked"; "the old and new task states are visible").
- Locations: `ui/src/app/layout/diff-view/markdown-preview.ts:322`–326 (`pairByContext` gives up when a list has two owners) and 405–422 (`overlappingGapKey`).
- Observation:

  ```text
  - [ ] a one / - [ ] b two / - [ ] c three
  ->
  - [x] a one / - [ ] b two / (blank) / ## More / (blank) / - [ ] c three
  ```

  Expected: one list where "a one" changes from unchecked to checked, then the added heading, then "c three": two stops.

  Actual: the complete old list as Removed, with "b two" and "c three" in it, then the new list with "a one" Added, the heading, and "c three" again. The task is not shown as a state change.

  Build 15 paired the two lists only because both ranges reached the blank line of the second change. With the trimmed range the new list no longer touches that change, so the keys differ and the lists stay unpaired.
- Likelihood: moderate to low. It needs one commit that splits or joins a list and also ticks or edits an item in it. That is plausible in a tasks file. Splitting a list without another edit is correct. Nothing is lost, but a long list is repeated in full.
- Proposed improvement and benefit: when a list shares context lines with several lists, pair it with the one that shares most, the first on a tie. The prototype adds about 17 lines. Split lists then never repeat text in Table 3, and Table 2 falls from 168 to 86. The rest are merges where the second old list also changed.
- Behavior-preservation risks: an edited item in the second half shows as Removed in the first list and Added in the second, as it already does for a short list. Limit the rule to lists, so that a split paragraph keeps its fallback.
- Evidence type: measured model results with real Git kinds, and the prototype (58 of 58 spec cases).
- Verification / measurement plan: one unit case with the input above.
- Relationship: side effect of the ANALYSIS-121 fix.

### ANALYSIS-142: A removed item whose nested item survives is shown above the item it followed

- Severity: warning. Regression from the ANALYSIS-122 fix. Baseline, Build 14 and Build 15 are correct.
- Related task / requirement: 2.2. Breaks Passages in document order ("Removed passages SHALL be rendered in place") and the Deletion between surviving blocks scenario ("in their original positions").
- Locations: `markdown-preview.ts:550`, the condition `lines[low] >= removed.end` in `contextEnd`.
- Observation:

  ```text
  - one / - two / (nested) - child   ->   - one / (nested) - child
  expected: one with child, then two (removed)
  actual:   two (removed), then one with child
  ```

  ```text
  - a / (blank) / ## Gone / (blank) / - b1 / - b2   ->   - a / - b2
  expected: the merged list, then Gone (removed), then the old list with b1 (removed)
  actual:   the old list with b1 (removed), then the merged list, then Gone (removed)
  ```

  In the second input the removed item also stands before its own removed heading. The rule sends a removed block before the new block that holds its first surviving line. It does not check that the same new block also holds the content before it. Every document in Table 4 fails.
- Likelihood: low to moderate. Removing a task but keeping its notes or subtasks, or removing a heading and the first item under it, are ordinary edits, though not frequent ones. The removed text is readable but in the wrong place, which misleads the reader about where it was.
- Proposed improvement and benefit: delete that condition, so that a removal whose previous and next surviving lines are in one new block always goes after it. Table 4 falls to 0, and both ANALYSIS-122 inputs stay correct.
- Behavior-preservation risks: none found. Tables 1 and 2 do not change.
- Evidence type: measured model results with real Git kinds, and the prototype (58 of 58 spec cases).
- Verification / measurement plan: one unit case with both inputs.
- Relationship: side effect of the ANALYSIS-122 fix; touches ANALYSIS-102.

## Re-verification

Corrected target for every row: `head=4efdacb … diff=c9809dd9fde7 untracked=2/d20475bfad60`.

| Finding ID | Independent evidence | Outcome |
| --- | --- | --- |
| ANALYSIS-121, QA-121 | All three Analysis 7 inputs and the five QA 7 shapes give only the real stops, with no untouched item marked. Empty stops in Table 2: 491 to 0. | Verified; side effect ANALYSIS-141 |
| ANALYSIS-122 | Both inputs show in old order. | Verified as reported; side effect ANALYSIS-142 |
| ANALYSIS-104 | Plain, bold and nested emphasis links in a cell show both destinations, alone and beside another changed cell. | Verified |
| QA-103 | Text added after, before and in up to three places stays inline, in both directions. | Verified |
| PM-010 | The Analysis 7 input and every unrelated pair of eight words or more show whole old then whole new. Separate word edits stay inline. | Verified |
| ANALYSIS-082 | Line append, first item removed, list followed by a removed or added passage at the end of the file: unchanged text once. | Verified for the listed cases |
| ANALYSIS-081 | A list before a removed paragraph stays unmarked, in the middle and at the end. | Verified |
| ANALYSIS-083 | A relabelled parent shows its children once and keeps the nested task change. | Verified |
| ANALYSIS-084 | Two lone rewrites with the same old text are two paired stops. | Verified |
| ANALYSIS-085 | Templates unchanged; break points only in long cells and destinations. | Verified by source |
| ANALYSIS-090 | Both destinations show beside a changed word. | Verified |
| ANALYSIS-101 | A line added under a task is the only stop, with no state change. | Verified |
| ANALYSIS-102 | Removed items and rows stay between their siblings. | Verified as reported; see ANALYSIS-142 |
| ANALYSIS-103 | The repeated sentence gives two stops with inline edits. | Verified |
| PM-011 | The three edits beside an unmarked item are paired and in order. | Verified |
| PM-013 | A reworded task that gains or loses subtasks stays one item, in both directions. | Verified |

Deferred items: ANALYSIS-106 became worse (question 1) and ANALYSIS-105 became slightly worse (question 4). ANALYSIS-107 is unchanged since Analysis 7. The others did not change.

Line 50 of `docs/architecture.md` matches the thresholds and the block ranges. Its sentence on removals describes the intended placement, which ANALYSIS-142 breaks.

## Assessment and limitations

The four assigned problems are fixed. The two new findings are side effects of those fixes.

I recommend fixing ANALYSIS-142 before the trial build, because it deletes one condition and is wrong every time the shape occurs. ANALYSIS-141 can be fixed with it or listed in the trial notes. With both scratch changes together, all 58 spec cases pass, Table 4 is zero and no rule in Tables 1 and 2 gets worse. When edits also move nested items to another parent, one more document of 3,174 shows a wrong task state and one more is out of order.

Decision needed: the user approved one more round before the trial, and that round is used. Whether to fix these first or to try the build with them listed is for the user.

Limitations:

- Windows only; nothing was run on macOS. The model code is platform-independent, but that was not tested.
- No browser, build, format check or project suite was run by this analyzer.
- Timings are from Node, not the browser worker.
- The generators do not produce code fences or quotes; those were checked by hand-written inputs only.
- The only write in the repository was this report.
