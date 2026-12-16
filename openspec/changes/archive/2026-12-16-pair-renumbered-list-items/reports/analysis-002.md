# Analysis report: pair-renumbered-list-items / Analysis 2

## Review target

- Reviewer / role: independent specialist / code-analyzer.
- Client / version / mode / model (resolved ID): Claude Code 2.1.348, subagent in auto mode, `claude-opus-5-5`.
- Date: 2026-12-16, probes finished 13:00 UTC.
- Change root / assignment: `openspec/changes/pair-renumbered-list-items` / Analysis 2, recheck after fix round 1, plus regression.
- Task and requirement references: [tasks 1.1 to 1.4](../tasks.md); [design decisions 1 to 3](../design.md); [Passages in document order](../specs/markdown-diff-view/spec.md); [triage and Build 2](findings.md#build-2).
- Scope and relevant neighboring paths: `ui/src/app/layout/diff-view/markdown-preview.ts` (called "the model"), its spec, and the Rendered Markdown diff paragraph of `docs/architecture.md`.
- Baseline commit: `3aeeb192633e4c2c48e259db1874e26d273a5a68`, called "before". "Build 1" is `diff=179897fff7d8`.
- Prior reports / rechecked findings: [Analysis 1](analysis-001.md), ANALYSIS-001 to 006 and 008.

### Identity before and after

Command: `./scripts/review-identity.ps1 -Baseline 3aeeb19 -Paths docs scripts src tests ui`. The summary was the same before and after, and equals the expected one.

```text
HEAD: 3aeeb192633e4c2c48e259db1874e26d273a5a68
Baseline: 3aeeb192633e4c2c48e259db1874e26d273a5a68
Paths: docs scripts src tests ui
Manifest (A added, M modified, D deleted, ? untracked):
  M docs/architecture.md
  M ui/e2e/markdown-diff-view.spec.ts
  M ui/src/app/layout/diff-view/markdown-preview.spec.ts
  M ui/src/app/layout/diff-view/markdown-preview.ts
Tracked diff SHA-256: aae9586dc4146bed77fef0fcc9bdff22ccfc6a48c9b249e5af6f99d4b04db6a8
Untracked file SHA-256:
Summary: head=3aeeb19 baseline=3aeeb19 files=4 diff=aae9586dc414 untracked=0/e3b0c44298fc
```

## Verdict

**I see a reason to block the merge: ANALYSIS-021, 022 and 024.** The reported inputs of Analysis 1 are all fixed, and nothing is hidden. But each of the three gives more stops than before this change in plausible documents. The first two also mark text that did not change, and the last two break agreed scenarios. All have small fixes.

| Finding | Severity | Blocks | Likelihood in ordinary documents |
| --- | --- | --- | --- |
| ANALYSIS-021 `markWhole` marks unchanged text as removed or added | warning, new in Build 2 | Yes | Moderate: a heading put into a numbered list together with an edit, or a paragraph of an item joined or split |
| ANALYSIS-022 Nested bullets and quotes of an item that goes from 9 to 10 are shown twice | warning, since Build 1 | Yes, breaks the scenario "Renumbered list" | Low to moderate |
| ANALYSIS-024 A rewritten paragraph beside another edited one takes two stops | warning, new in Build 2 | Yes, breaks the scenario "Heavily rewritten paragraph" | Moderate |
| ANALYSIS-023 An unchanged last passage is marked when text is appended to a file without a final newline | suggestion, older than this change | No | Low to moderate |

A scratch version fixes these three. It removes 4 lines and adds 21, and passes all 183 cases of the model spec. No document has more stops than in the target.

## Analysis performed

Windows only, Node 24.13.0, Git 2.51.0, on copies in a disposable folder outside the repository, with synthetic documents and line kinds from real Git diffs with isolated configuration.

| Area | Method | Outcome / limitation |
| --- | --- | --- |
| Earlier findings | The exact inputs of Analysis 1, on before, Build 1 and target | Re-verification |
| Standard comparison | 48,000 new different pairs, same generator and categories as Analysis 1 | Table 1 |
| Extended comparison | 24,000 more pairs that also join, split, fence and style paragraphs, use two-line paragraphs and cut final newlines | Table 1 |
| Read-back | The drawn result is read back as the old and the new document, and missing and repeated text are counted separately | Nothing newly missing |
| Direct inputs | 16 for `markWhole` and final newlines, 21 for items that gain a digit | Findings |
| Model spec | Scratch copies of the target and of 7 variants | 183 of 183 for the target |

The runs use hash-based seeds. The 72,000 pairs contain no duplicate, within or across runs.

Table 1. Numbers are documents.

| | Build 1 | Target | Scratch fix |
| --- | ---: | ---: | ---: |
| **Standard (48,000)** | | | |
| No stop, or text newly missing | 0 | 0 | 0 and 1 |
| Marked Changed without mark or note, newly | 393 | 0 | 0 |
| Fewer stops than before | 3,467 | 3,627 | 3,680 |
| More stops than before | 332 | 2,093 | 2,016 |
| Any false replacement (before: 3,435) | 3,018 | 843 | 845 |
| More false replacements than before | 159 | 5 | 5 |
| Old passages newly out of order | 48 | 17 | 11 |
| Without a numbered list (10,718): differs from before | 100 | 0 | 0 |
| **Extended (24,000)** | | | |
| More stops than before | 105 | 3,544 | 466 |
| Without a numbered list (5,573): differs from before | 30 | 5 | 5 |

The last 5 all have a changed final newline and follow design decision 3, as expected. One stop inside another, or one counted twice, did not occur.

### What is still worse than before

The 2,093 documents of the standard comparison with more stops:

| Group | Documents | Example | Breaks an agreed scenario |
| --- | ---: | --- | --- |
| Two paragraphs of an item swapped or shifted | 1,870 | Item `A, B` becomes `B, A`: A removed, B changed with a note, A added. 3 stops instead of 2 false replacements | No. Design decision 2 asks for it. The generator does this far more often than authors do |
| A rewritten item in a quoted list, and other quoted cases | 122 | `> 3. Create page summary open` becomes `> 3. Deploy load port`: removed and added, 2 stops instead of 1 | No. An unquoted list always did this. Low likelihood |
| Nested parts shown twice | 31 | ANALYSIS-022 | **Yes** |
| Rewritten paragraph beside an edited one | 24 | ANALYSIS-024 | **Yes** |
| Unchanged blocks marked | 22 | ANALYSIS-021 | **Yes**, see the finding |
| Several edits at once, 15 of them with a moved item | 24 | `Install, Read, Run` without blank lines becomes `Run, Install (edited), Read`: 4 stops instead of 3, because "Run" and "Read" are equally good pairs and the wrong one is kept | No. The scenario "Item moved" has no second edit. Low likelihood; with five items the result is 3 |

More false replacements remain in 5 of 48,000 documents, all after an item was moved or removed. Accept them.

## Findings

### ANALYSIS-021: `markWhole` marks unchanged text as removed or added

- Severity: warning. A regression of Build 2. Blocks.
- Related task / requirement: 1.1; "SHALL show unchanged context once".
- Locations: `markdown-preview.ts`, `matchBlocks`, lines 530 to 534; `markWhole`, line 537.
- Observation: the rule marks every block that Git did not flag and that has no partner. Such a block is not always lost; often its text is drawn elsewhere.

  | Edit | Before | Target |
  | --- | ---: | ---: |
  | Put a heading between items 2 and 3 of 4, and edit item 2 | 2 stops | **4**: items 3 and 4 are shown as removed, and again unmarked in the second list |
  | The reverse: remove the heading, so that two lists merge, and edit item 2 | 2 | **4**: items 3 and 4 are shown as added |
  | Join two paragraphs of an item by deleting the blank line | 1, with a note | **3**, without the note: both old paragraphs removed, the joined one added |
  | Split a paragraph of an item with a blank line | 1, with a note | **3**, as above |

  In the last two rows Git reports one blank line, and the same edit in a bulleted item still gives 1 stop with a note. In the extended comparison 3,067 documents have more stops than before only for this reason.
- `markWhole` does not double a stop. It does draw text twice (first row).
- Likelihood: moderate. Dividing a list of steps with a heading and splitting a long paragraph are ordinary edits.
- Proposed improvement and benefit: mark a block only in the case it was made for, when the block that holds its unchanged lines was paired with another one by text. In ANALYSIS-005 that is so; in the four rows it is not. About 6 lines more. If the PM prefers less code, remove `markWhole` and accept ANALYSIS-005, as Analysis 1 advised.
- Behavior-preservation risks: a paragraph of an item that is put into a code fence is drawn only as added code, as before this change. Build 2 also shows the old paragraph as removed. Text is newly missing in 1 of 48,000 and 1 of 24,000 documents for this reason; the text itself is on screen, as code.
- Evidence type: measured result.
- Verification / measurement plan: two unit cases: the first and the fourth row. The existing case for ANALYSIS-005 stays.

### ANALYSIS-022: Nested bullets and quotes of an item that goes from 9 to 10 are shown twice

- Severity: warning. Present since Build 1; I missed it in Analysis 1, and the rule I proposed there has it too. Blocks.
- Related task / requirement: 1.1; scenario "Renumbered list"; "numbers that gain a digit" in the task.
- Locations: `markdown-preview.ts`, `pairBlocks`, lines 735 to 737.
- Observation: when an item's number gains a digit, its nested lines move by one column and Git flags them. The item and its nested list are paired by text, but the bullets inside the nested list go back to Git's gaps, which do not fit. A spaced list starting at 8:

  ```text
  Old: 8. Fix the build   9. Deploy it (- first part, - second part)   10. Tell the team
  New: 8. Fix the build   9. Fresh idea   10. Deploy it (same bullets)   11. Tell the team
  ```

  Both bullets are shown as added and as removed: 5 stops, where 1 is right. Before this change there were 3.

  | 12 spaced items, one inserted | Before | Target | Scratch fix |
  | --- | ---: | ---: | ---: |
  | One-line item before item 9, all items with bullets | 3 | **5** | 1 |
  | Same, all items with a quote of two paragraphs | 3 | **5** | 1 |
  | At the top, only item 9 has bullets | 15 | **5** | 1 |
  | At the top, only item 9 has a table | 15 | **5** | 2 |

  Nested numbered lists, code and paragraphs are right. The table keeps the one extra stop accepted in step 4.
- Likelihood: low to moderate. It needs a spaced list of ten or more items, and nested bullets or a quote in the one item that gains the digit.
- Proposed improvement and benefit: when two blocks read the same (`sameSource`), pair their children one to one. Equal text has equal parts, so no matching is needed. One condition. This is not the position rule of ANALYSIS-003, which paired items with different text.
- Behavior-preservation risks: none measured. No document got more stops, and 99 of 72,000 got fewer.
- Evidence type: measured result.
- Verification / measurement plan: one unit case with the example above.

### ANALYSIS-024: A rewritten paragraph beside another edited one takes two stops

- Severity: warning. A regression of Build 2. Blocks.
- Related task / requirement: 1.1; scenario "Heavily rewritten paragraph" ("at a single change stop").
- Locations: `markdown-preview.ts`, `matchBlocks`, mode "parts", line 519.
- Observation: no insertion is needed. One step has two paragraphs; a word changes in the first and the second is mostly rewritten. Before this change: 2 stops. Now 3, because the rewritten paragraph is one removal and one addition. With two rewritten paragraphs and a third one kept: 2 before, 4 now. The same edit in a bulleted item, or of the second paragraph alone, still gives one stop for it.
- The cause: all parts of an item are now matched together, so two changed paragraphs are no longer "the only one of their kind", and a mostly rewritten one shares too few words to be found. I named this effect as a risk in ANALYSIS-003 and accepted it there. That was wrong, because it breaks this scenario.
- Likelihood: moderate. The generator rarely rewrites two paragraphs of one item, so its count is low.
- Proposed improvement and benefit: after the pairing by words, where as many old as new paragraphs are left between two pairs, pair them in order. Position is then the only information left. About 12 lines in mode "parts". Swapped and shifted paragraphs keep their correct result, because what is left there lies on different sides of a pair.
- Behavior-preservation risks: 6 of 72,000 documents get more false replacements than in the target; none gets more stops.
- Evidence type: measured result.
- Verification / measurement plan: one unit case with a word edit in the first and a rewritten second paragraph, 2 stops.

### ANALYSIS-023: An unchanged last passage is marked when text is appended to a file without a final newline

- Severity: suggestion. Older than this change. Does not block.
- Related task / requirement: design decision 2, "unless the final newline differs there".
- Locations: `markdown-preview.ts`, `sameSource`, line 725; `endsWithoutNewline`, line 787.
- Observation: `1. Alpha` / `2. Beta`, without a final newline in either version, gains `3. Gamma`. Item 2 is marked Changed without a mark or note, because it ended the old file and does not end the new one. The final newline of the file did not change, so no note explains it. A plain paragraph does the same.
- The new condition itself is correct for lists and quotes that end the file: the result equals the one before in every direct input.
- Likelihood: low to moderate, in files that editors save without a final newline.
- Proposed improvement and benefit: require also that the two files differ in their final newline. One condition; the spec still passes. It reaches documents without numbered lists, so it is a decision for the PM, not part of this fix round by default.
- Evidence type: measured result.

## Re-verification

Target for all rows: `diff=aae9586dc414`. Stops are given as before / Build 1 / target.

| Finding ID | Independent evidence | Outcome |
| --- | --- | --- |
| ANALYSIS-001 | Insert at top and remove the last of two: 4 / 3 / 2. Swap: 4 / 3 / 2. Newly unexplained marks: 0 of 48,000 | Verified |
| ANALYSIS-002 | Gains a paragraph: 4 / 4 / 2. Loses one: 5 / 3 / 2. Gains code: 4 / 4 / 2. Gains two bullets: 4 / 5 / 3 | Verified for the reported inputs; nested parts see ANALYSIS-022 |
| ANALYSIS-003 | Shifted paragraphs: 4 / 4 / 4, with 0, 3 and 0 false replacements. Gamma is unmarked again | Verified for the input; the rule causes ANALYSIS-024 |
| ANALYSIS-004 | Rewritten quote and nested quote: 2 / 4 / 2. No document without a numbered list differs in 10,718 | Verified |
| ANALYSIS-005 | 2 / 1 / 2, and all text is shown | Verified for the input; the fix causes ANALYSIS-021 |
| ANALYSIS-006 | `monotonePairs` takes a score function; the sort and the crossing check are gone | Verified |
| ANALYSIS-008 | See below | Verified, except for two sentences that depend on 021 and 022 |

**2 or 3 stops in Build 1.** Both measurements are right; the inputs differ. My list has two items, so nothing holds Git's comparison in place and it flags every line (`-+ -+ -+ -+`). The developer's list has five, so Git keeps the second paragraphs as context (`-+++++   -+   -+   -+  ----`) and Build 1 already gave 2. The new unit case "inserted at the top and the last is removed" therefore does **not** guard my example. The case "a two-paragraph item moves" does guard the rule: with the old condition put back, that case and the one with shifted paragraphs fail. No further test is needed.

**Simplicity.** The code fits its job. The two modes "items" and "parts" differ only in what happens when nothing reads the same, and one shared function is better than two. The score function removed a duplicate. I have no structure finding. If the three fixes make `matchBlocks` hard to follow, moving the steps for mode "parts" into a function is enough.

**Cost.** Unchanged: 4 to 15 ms for 200 lines and about 110 to 120 ms for 2,000, as before this change.

**Architecture paragraph.** It agrees with the code, including the fallback and the `>` line that Analysis 1 missed. Two sentences need the fix round: "its renumbered neighbors stay unmarked" is not true for ANALYSIS-022, and "a block that Git did not flag and that finds no partner is shown as removed or added" describes ANALYSIS-021.

## Assessment and limitations

- Recommendation: one more small developer round for ANALYSIS-021, 022 and 024, with four unit cases and the corrected sentences. Then a short recheck of these three.
- Decisions for the PM: narrow `markWhole`, or remove it and accept ANALYSIS-005; whether to take ANALYSIS-023 along.
- The scratch version is evidence, not a reviewed patch.
- Windows only. No browser, project build, format check or project suite was run, because QA owns them. The model spec ran on scratch copies.
- Counts compare versions on generated documents with several edits each. They are not rates for real documents. Likelihoods are my judgment.
- The only write in the repository was this report.
