# Analysis report: review-markdown-diffs / Analysis 7

## Review target

- Reviewer / role: independent specialist / code-analyzer.
- Client / version / mode / model (resolved ID): Claude Code 2.1.347, subagent in auto mode, `claude-opus-5-5` (role default, no override).
- Date: 2026-12-15, 09:18 to 09:30 UTC.
- Change root / assignment: `openspec/changes/review-markdown-diffs` / Analysis 7, recheck of Build 15.
- Task and requirement references: [tasks 2.2 to 2.4 and 3.3](../tasks.md); [design decisions 2 and 5](../design.md); [Passages in document order, Structured blocks and Move between rendered changes](../specs/markdown-diff-view/spec.md); [ledger from the Analysis 6 triage](findings.md#analysis-6-triage).
- Scope and relevant neighboring paths: `ui/src/app/layout/diff-view/markdown-preview.ts`, `markdown-preview.spec.ts` and line 50 of `docs/architecture.md`. Neighbors read: `markdown-block-view.*`, `markdown-inline-view.*`, `markdown-change-label.ts`.
- Baseline commit: `3eb2b871a8a1ada5387ab06e7aa608a91f733770`.
- Prior reports / rechecked findings: [Analysis 6](analysis-006.md), [Analysis 5](analysis-005.md), [QA 6](qa-006.md); ANALYSIS-081 to 085, 090, 101 to 104, PM-010, PM-011, PM-013, QA-103.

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
Tracked diff SHA-256: 11d4f2b5887ee30fadf60802e7a61202a8e6a81ff11d9b97ed9ab5eb9b07a699
Untracked file SHA-256:
  3dbd17aab4909478ff2da33628547c7e659fbf59ccbaa412c211bcaa286e869f  ui/src/app/layout/diff-view/markdown-change-label.scss
  b862139a892608dd20964fa20828635e355fbda7870a8deb95434a9912f1c7ed  ui/src/app/layout/diff-view/markdown-change-label.ts
Summary: head=4efdacb baseline=3eb2b87 files=15 diff=11d4f2b5887e untracked=2/d20475bfad60
```

### Identity after analysis

```text
Summary: head=4efdacb baseline=3eb2b87 files=15 diff=11d4f2b5887e untracked=2/d20475bfad60
```

The full output matches the before identity and the expected value.

## Verdicts

| Finding | Verdict |
| --- | --- |
| ANALYSIS-101 | Verified |
| ANALYSIS-102 | Verified for the reported items and rows. Placement beside a block without a unique partner is wrong, and partly regressed: ANALYSIS-122 |
| ANALYSIS-103 | Verified |
| ANALYSIS-104 | Still failing in part: a link inside bold or emphasis in a cell |
| PM-013 | Verified |
| QA-103 | Verified, but its threshold change breaks PM-010 |
| ANALYSIS-082 (round 2) | Every listed case verified. The class still fails at the end of a list: ANALYSIS-121 |
| ANALYSIS-084 (round 2) | Verified |
| ANALYSIS-081, 083, 085, 090 | Verified. The end-of-file variant of 081 is in ANALYSIS-121 |
| PM-010 | **Failing again**, regression from Build 15 |
| PM-011 | Verified |

## Analysis performed

All probes ran on Windows only, in Node 24.13.0, on read-only copies in a disposable folder outside the repository. "Baseline" is `3eb2b87`. "Build 14" is the bundle QA 6 left in scratch storage. It reproduces the Analysis 6 results for ANALYSIS-101 and 103, but its source hash could not be checked.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Existing model spec | Copy bundled with esbuild, run through a scratch runner over the repository's `@vitest/expect` | 53 of 53 pass; the same spec against the baseline model passes 36 of 53 | Not the project's test run, which QA 7 owns |
| Pairing and placement | About 80 synthetic pairs, line kinds from real `git diff --no-index -U1000000` with isolated configuration, three models compared | ANALYSIS-121, 122, 104 | |
| Pairing invariants | Generator rebuilt from the Analysis 6 description; 3,059 documents with one to three line edits, kinds built from the edits | Table 1 | The Analysis 6 generator was deleted, so all models were rerun. Compare within the table, not with the Analysis 6 counts. |
| Sections beside lists | 1,500 generated documents where a heading or paragraph is added or removed next to a list, half with one task also ticked, kinds from real git | Table 2 | Edits are chosen to hit this case, so the rate is not a rate for real documents |
| Rewrite threshold | 8 short by 6 long unrelated synthetic paragraphs, both directions, 96 pairs | PM-010 | |
| Cost | Node timing, three runs each, same shapes as Analysis 6 | Table 3 | QA 7 used the machine at the same time |
| Feasibility | Three scratch changes run through the same spec copy, probes and generators | ANALYSIS-121, 122 and PM-010 | Evidence only, not a proposed patch |
| Line 50 of `docs/architecture.md` | Read against the code | Matches the current rules | The threshold sentence must follow any PM-010 fix |

Table 1. Documents of 3,059 that break each rule:

| Rule broken | Baseline | Build 14 | Target |
| --- | ---: | ---: | ---: |
| False task state change | 199 | 395 | 0 |
| Unchanged text shown twice | 861 | 187 | 11 |
| Removed text out of old order | 53 | 28 | 1 |
| Unchanged text inside a marked passage | 594 | 45 | 10 |
| Any of these | 1,179 | 485 | 11 |

All 11 are whole or nested lists with no surviving line, which is the deferred case. No document failed a rule that it passed in Build 14. When edits may also move a nested item to another parent (3,094 documents), false task states are 216, 410 and 11.

Table 2. Documents of 1,500 that break each rule:

| Rule broken | Baseline | Build 14 | Target | With the ANALYSIS-121 and 122 changes |
| --- | ---: | ---: | ---: | ---: |
| Change stop with nothing changed in it | 699 | 702 | 702 | 0 |
| Unchanged text shown twice | 484 | 216 | 216 | 123 |
| Removed text out of old order | 50 | 50 | 193 | 172 |

The 172 left are mostly a passage removed from between two halves of a list that are now one list. It cannot stand inside that list and is shown after it.

Table 3. Time for one preview:

| Input | Analysis 6, its target | Build 14, rerun | Target |
| --- | --- | --- | --- |
| 1,000 paragraphs, one edit | 51–66 ms | 50–74 ms | 47–61 ms |
| 2,500 paragraphs, one edit | 263–276 ms | 255–265 ms | 244–262 ms |
| 4,999 paragraphs, one edit | 922–981 ms | 953–985 ms | 921–932 ms |
| 200 × 200 items, 15 words | 166–265 ms | 173–187 ms | 351–354 ms |
| 200 × 200 items, 40 words | not run | 340–358 ms | 706–714 ms |
| 200 × 200 rows, 8 columns | 552–610 ms | 438–460 ms | 887–958 ms |
| 200 × 200 items, 200 words | 1,422–1,524 ms | 1,563–1,606 ms | 3,034–3,114 ms |
| 200 × 200 items, 600 words (886 KB) | 4,317–4,589 ms | 4,666–4,762 ms | 9,325–9,466 ms |
| 201 × 201 items, 15 words | 7–9 ms | 7–8 ms | 7 ms |
| 2,000 × 2,000 paragraphs in one gap | 155–168 ms | 197–214 ms | 176–180 ms |

## Answers to the assigned questions

1. **Crossing pairs.** Context pairs and similarity pairs cannot cross. Lone pairs of different kinds in one gap can: an edited heading and paragraph that swap places with no blank context line. The reader sees each edited once, in the new order, and nothing is lost. The real weakness in `slotStart` and `slotEnd` is a neighbor with no pair at all, see ANALYSIS-122.
2. **Unchanged blocks without a unique owner.** None was lost: an unpaired unchanged old block is not emitted and its new copy always is. Repeated lines are correct. Cells of an unchanged row stay unpaired and show once. The side effects are that such a block no longer holds removals in place (ANALYSIS-122), and that it is duplicated when a blank line makes it count as changed (ANALYSIS-121).
3. **Better of two scores.** It agrees with the design, and no new wrong pair was found. It doubled the scoring cost.
4. **Share of the shorter side.** Yes, a real rewrite now alternates, see PM-010.
5. **Destinations in cells.** Correct for a link directly in the cell, including a new link on existing text, and unchanged cells stay plain. It fails for a link inside bold or emphasis, see ANALYSIS-104.

**The developer's 25 ms.** That measurement did not reach the ordered pairing. With 200 new items that share no words with the old ones and no kept item, the two lists score under 0.3, stay unpaired and their items are never compared: 16–45 ms here. One kept item in the same list gives 676–749 ms.

## Findings

### ANALYSIS-121: Adding or removing a section after a list marks its untouched last item Changed

- Severity: warning. Pre-existing: the baseline shows the item as Added. Missed in Analysis 5 and 6.
- Related task / requirement: 2.2, 2.4. Breaks Structured blocks ("leave unaffected siblings unmarked"), Move between rendered changes (a stop for something that did not change) and, in the third input, Passages in document order ("unchanged context once").
- Locations: `ui/src/app/layout/diff-view/markdown-preview.ts:236`–241 (`changedKind`), 397–412 (`overlappingGapKey`).
- Observation: the parser's range for a list item includes the blank line after it. When Git adds or removes that blank line together with the next section, the item counts as changed.

  ```text
  - one / - two    ->   - one / - two / (blank) / Next.
  ```

  Kinds `  ++`. Expected one stop, "Next." added. Actual two stops: "two" is Changed with nothing marked in it, then "Next.". The reverse input, removing a last paragraph after a list, does the same with kinds `  --`.

  ```text
  - one / (blank) / Middle. / (blank) / - two   ->   - one / - two
  ```

  Kinds ` --- `. Expected one stop. Actual: the merged list, then the old list with "one" again as Removed, then "Middle.".

  Adding a section at the end of a task list, or a heading in the middle of one, is an ordinary edit in OpenSpec files.
- Proposed improvement and benefit: do not count a block as touched when the only changed line inside it is a blank separator and the change continues outside the block. Use the same test in both locations. The prototype adds 8 lines and replaces 2. False stops fall from 702 to 0.
- Behavior-preservation risks: a blank line added between two items must stay visible. It does in the prototype, because that change lies wholly inside the item.
- Evidence type: measured model results with real Git kinds, and the prototype (53 of 53 spec cases).
- Verification / measurement plan: one unit case with the first and third inputs.
- Relationship: remaining part of ANALYSIS-082, and the end-of-file variant of ANALYSIS-081.

### ANALYSIS-122: A removed passage moves below its neighbors, or the old version follows the new, when a neighbor has no unique partner

- Severity: warning. The first input is a regression from Build 15; the second is pre-existing.
- Related task / requirement: 2.2. Breaks Passages in document order ("Removed passages SHALL be rendered in place"; "the reader SHALL see both versions in order").
- Locations: `markdown-preview.ts:492`–505 (`assemble`: only paired siblings bound the slot).
- Observation: a list merged from two lists, or a paragraph split in two, has no unique owner and stays unpaired. `assemble` then skips it and places the removal before the next paired block.

  ```text
  old: ## One / (blank) / - alpha / (blank) / ## Two / (blank) / - bravo
  new: - alpha / (blank) / - bravo
  Build 14: One (removed), list, Two (removed)
  actual:   list, One (removed), Two (removed)
  ```

  ```text
  old: alpha one / keep two / keep three          (one wrapped paragraph)
  new: alpha ONE / keep two / (blank) / keep three
  expected: the old paragraph, then the new ones
  actual:   the new ones, then the old paragraph
  ```

  Showing both versions of a split paragraph is the accepted fallback. The order is the defect. In Table 2, removals out of order rose from 50 in Build 14 to 193.
- Proposed improvement and benefit: bound the slot by surviving context lines as well as by pairs: a removal goes before the new block that holds the next surviving old line. The prototype adds 13 lines and replaces 5. Both inputs then show in order, and the one ordering failure in Table 1 disappears.
- Behavior-preservation risks: the ANALYSIS-001 and 102 cases must keep passing; they do in the prototype.
- Evidence type: measured model results with real Git kinds, and the prototype (53 of 53 spec cases).
- Verification / measurement plan: one unit case with both inputs.
- Relationship: ANALYSIS-102 fixed the paired case. Fix ANALYSIS-121 first, because it removes the duplicate lists from this class.

### PM-010 (existing ID): A short paragraph rewritten into a longer one alternates fragments again

- Severity: warning. Regression from the QA-103 change in Build 15.
- Related task / requirement: 2.3, 3.3. Breaks Passages in document order ("A paragraph that is mostly rewritten SHALL be shown as the whole old paragraph … followed by the whole new paragraph"; "not as alternating fragments").
- Locations: `markdown-preview.ts:682`–690 (`kept / shorter`).
- Observation: a few shared words are a large share of a short paragraph, however different the long one is.

  ```text
  old: Users can export the report from the main menu at any time.
  new: The export command was removed in this release because it wrote files outside the
       repository. Open the report in the viewer instead, choose Print from the main window, and
       keep the PDF next to the change so that reviewers can find it at any later time.
  actual: [-Users can][+The] export [-the ][+command was removed … Open the ]report [+in the
          viewer instead, choose Print ]from the main [-menu at any][+window, … any later] time.
  ```

  Build 14 shows the whole old paragraph, then the whole new one. The reverse direction fails the same way. Of 96 unrelated pairs, Build 14 fragmented 0 and the target fragments 6.
- Proposed improvement and benefit: judge by the longer side as before, and make an exception only when the shorter side survives almost whole, which is what QA-103 is about. The prototype rewrites the whole paragraph when less than 40% of the longer side and less than 75% of the shorter side is kept. All 96 pairs are whole again and the QA-103 tests pass. The developer should tune the 75%.
- Behavior-preservation risks: a paragraph that gains much text and also changes many of its own words becomes a whole rewrite.
- Evidence type: measured model results with real Git kinds, and the prototype (53 of 53 spec cases).
- Verification / measurement plan: one unit case with the input above, expecting parts `[removed, added]`.
- Relationship: round 2 of PM-010 fails. Conflicts with the current QA-103 fix.

### ANALYSIS-104 (existing ID): The old destination is still missing when the link in a cell is bold or emphasized

- Severity: warning.
- Related task / requirement: 2.3, 2.4; Formatting or destination only.
- Locations: `markdown-preview.ts:558`–580 (`mergeInline` compares destinations of top-level nodes only, and cells have no source text for the fallback), 529.
- Observation: `| **[x](old.md)** | 1 |` to `| **[x](new.md)** | 1 |` now marks the cell Changed, but shows only `destination: new.md` and marks nothing inside. The same link in a paragraph shows a source excerpt. Expected: old and new destinations.
- Proposed improvement and benefit: when the visible text is equal, let `mergeInline` use the existing `markChangedDestinations`, which already looks inside nested nodes.
- Behavior-preservation risks: the plain-link cell and paragraph cases must keep their excerpt and change mark.
- Evidence type: measured model result; the fix was not prototyped.
- Verification / measurement plan: add the bold input to the existing cell test.
- Relationship: remaining part of ANALYSIS-104.

## Re-verification

Corrected target for every row: `head=4efdacb … diff=11d4f2b5887e untracked=2/d20475bfad60`.

| Finding ID | Independent evidence | Outcome |
| --- | --- | --- |
| ANALYSIS-101 | The task input gives one stop and no state change. The removed note and repeated text forms are correct. 0 false states in Table 1. | Verified |
| ANALYSIS-102 | Both item inputs show in place; the row case passes in the spec. | Verified for paired siblings; ANALYSIS-122 for the rest |
| ANALYSIS-103 | Two stops with inline edits for the repeated sentence, and two for repeated full rewrites. | Verified |
| ANALYSIS-104 | Plain link alone and beside another changed cell show both destinations. Bold link does not. | Still failing in part |
| PM-013 | One item with an inline edit and only the new children Added, in both directions, beside an unrelated item and with a ticked task. | Verified |
| QA-103 | Gain, loss and gain in three places stay inline. | Verified; side effect in PM-010 |
| ANALYSIS-082 | Paragraph line append, prepend and removal, lazy quote line, first list item, first quote paragraph and only table row all show unchanged text once. | Listed cases verified; the class still fails through ANALYSIS-121 |
| ANALYSIS-084 | Lone rewrites are one stop: plain, hard-wrapped, as a heading, beside a changed list, and twice in one document. | Verified |
| ANALYSIS-081 | Spec case passes. With the removal at the end of the file the last item is Changed. | Verified as reported; variant in ANALYSIS-121 |
| ANALYSIS-083 | Relabelled parents show children once and keep the nested task change. | Verified |
| ANALYSIS-085 | Templates are unchanged since Analysis 6; break points only in long cells and destinations. | Verified by source |
| ANALYSIS-090 | Spec case passes; also correct for a bold link beside a changed word. | Verified |
| PM-010 | Grouping and the equal-length rewrite work. Short to long and long to short do not. | Still failing |
| PM-011 | Edited items pair beside unrelated additions, in order. | Verified |

Deferred items: **ANALYSIS-107 became worse**. Scoring each pair twice doubled the cost of large gaps, and 200 by 200 items of 600 words now take 9.3 to 9.5 s in Node against the five-second limit, up from 4.7 s. The result is the safe Source fallback, and the input is unrealistic. 200 by 200 items of 40 words stay under one second. The others are neither fixed nor worse.

## Assessment and limitations

The pairing core is now sound. Deleting the fingerprint pass removed the invented task changes and nearly all duplicated text. What remains is at the edges: which blank lines belong to a list, where a removal goes when its neighbor has no partner, and one threshold.

I recommend one more correction before acceptance, for PM-010, ANALYSIS-121, ANALYSIS-122 and the rest of ANALYSIS-104. The first three were prototyped together: all 53 spec cases pass, and the Table 1 count goes from 11 to 14 only because three paragraphs become whole rewrites under the 75% example value.

Decisions needed: PM-010 failed its second round, and ANALYSIS-082 still has an open case of its class. Under the ledger's rule both go to the user.

Known limitation, not raised as a finding: when an item is edited and a new item is inserted between it and its unchanged nested item, the old item pairs with the inserted one and can show a wrong task change. Input: `- [x] A one / - c` to `- [x] A two / - [ ] B new / - c`, with `c` nested. Build 14 does the same.

Limitations:

- Windows only; nothing was run on macOS. The model code is platform-independent, but that was not tested.
- No browser, build, format check or project suite was run by this analyzer.
- Timings are from Node, not the browser worker.
- The only write in the repository was this report. The analyzer's probe folder was deleted.
