# Analysis report: pair-renumbered-list-items / Analysis 1

## Review target

- Reviewer / role: independent specialist / code-analyzer.
- Client / version / mode / model (resolved ID): Claude Code 2.1.348, subagent in auto mode, `claude-opus-5-5`.
- Date: 2026-12-16, probes finished 12:10 UTC.
- Change root / assignment: `openspec/changes/pair-renumbered-list-items` / Analysis 1, milestone review.
- Task and requirement references: [tasks 1.1 to 1.4](../tasks.md); [design decisions 1 to 3](../design.md); [Passages in document order](../specs/markdown-diff-view/spec.md); Build 1 in the [ledger](findings.md#build-1).
- Scope and relevant neighboring paths: `ui/src/app/layout/diff-view/markdown-preview.ts` (called "the model"), its spec, `changed-words.ts`, the new browser test and the Rendered Markdown diff paragraph of `docs/architecture.md`.
- Baseline commit: `3aeeb192633e4c2c48e259db1874e26d273a5a68`, called "before".
- Prior reports / rechecked findings: ANALYSIS-191, 192 and 201 in [Analysis 12](../../archive/2026-12-16-review-markdown-diffs/reports/analysis-012.md) and [Analysis 13](../../archive/2026-12-16-review-markdown-diffs/reports/analysis-013.md).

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
Tracked diff SHA-256: 179897fff7d84de801cbaacbea7c0ad35ae64455a8095283c311f1f8b88176df
Untracked file SHA-256:
Summary: head=3aeeb19 baseline=3aeeb19 files=4 diff=179897fff7d8 untracked=0/e3b0c44298fc
```

## Verdict

**A fix round is needed before the milestone closes.** Insertions, removals and word edits in one-paragraph items work as specified. Three ordinary edits beside an insertion do not, and the cause is in how the parts of a paired item are matched.

| Finding | Severity | Fix before closing | Likelihood in ordinary documents |
| --- | --- | --- | --- |
| ANALYSIS-001 An unchanged paragraph is marked Changed with no explanation | warning | Yes | Moderate in spaced lists whose items have two paragraphs |
| ANALYSIS-002 An item that gains or loses a paragraph beside an insertion shows its unchanged text as removed and added | warning | Yes | Moderate in spaced lists |
| ANALYSIS-003 Parts paired by position give false replacements (PM question 1) | warning | Yes, same fix as 002 | Low |
| ANALYSIS-004 The `>` rule changes quotes without numbered lists (PM question 2) | warning | Yes, small | Low |
| ANALYSIS-005 A removed item can disappear when items repeat the same text | warning | No, known limitation | Very low: 1 of 48,000 |
| ANALYSIS-006 A second table search and a check that cannot fail | suggestion | Take along | Not a runtime matter |
| ANALYSIS-007 Lists over 200 items with two separate edits fall back | suggestion | No, known limitation | Very low |
| ANALYSIS-008 The architecture paragraph claims slightly too much | suggestion | With the fix | Not a runtime matter |

One scratch version fixes 001 to 004 and 006 together. It removes 29 lines and adds 21, and passes all 176 cases of the model spec.

## Analysis performed

Windows only, Node 24.13.0, Git 2.51.0, on copies in a disposable folder outside the repository, with synthetic documents. All line kinds come from real `git diff --no-index` with isolated configuration and the whole-file context option the product uses.

| Area | Method | Outcome / limitation |
| --- | --- | --- |
| Generated comparison | 48,000 different document pairs with 1 to 3 edits, in four runs | Table 1 |
| Directed comparison | Spaced numbered list, one item inserted, one other item edited; 300 pairs per kind of edit | Table 2 |
| Hidden changes | The drawn result is read back as the old and as the new document and compared with each source | ANALYSIS-005. Formatting-only edits were not generated |
| Final newline | 4,332 pairs from 19 last blocks and 6 openings | Re-verification |
| Alternatives | 13 scratch versions of the model, each run against the model spec | Findings |
| Cost | Lists of 200, 2,000 and 9,990 lines, spaced and tight, five kinds of change | Table 3 |
| Browser test and screenshots | Source reading only | QA and the PM own the runs |

**Random source.** My first runs used seeds whose sequences overlapped, so their nearly equal counts did not confirm each other. I do not use those counts in Table 1, seeded from a hash and compared the runs: the 48,000 pairs contain no duplicate, within or across runs.

Table 1. Generated comparison. "Mostly numbered" documents centre on numbered lists. "Mixed" ones hold numbered, bulleted and task lists, quotes, code and tables. Numbers are documents.

| | Mostly numbered (24,000) | Mixed (24,000) | Scratch fix, both (48,000) |
| --- | ---: | ---: | ---: |
| No stop at all | 0 | 0 | 0 |
| **Removed text newly missing** (005) | 0 | 1 | 1 |
| **Marked Changed without mark or note** (001; before: 0) | 214 | 146 | 0 |
| Fewer stops than before | 2,141 | 1,136 | 3,377 |
| More stops than before | 130 | 181 | 253 |
| **More false replacements than before** (003) | 101 | 60 | 6 |
| Any false replacement, before and target | 1,819 and 1,719 | 1,551 and 1,220 | 2,629 |
| Old passages newly out of order (002) | 38 | 18 | 5 |

A false replacement is a paragraph shown as replaced by another, with less than half of their words shared, although one of the two texts stands unchanged elsewhere in the other version.

Table 2. Average stops for one insertion plus one edit in another item. "Right" is 2.

| Edit in the other item | Before | Target | Scratch fix |
| --- | ---: | ---: | ---: |
| No edit (right is 1) | 9.77 | 1.00 | 1.00 |
| A word | 9.96 | 2.00 | 2.00 |
| **Gains a second paragraph** | 10.10 | 3.33 | 2.03 |
| **Gains a code block** | 9.73 | 3.31 | 2.00 |
| **Gains a nested list of two** (right is 3) | 10.11 | 4.25 | 3.00 |
| Two-paragraph items, one loses its second | 2.68 | 2.53, and 48 of 300 show ANALYSIS-001 | 2.19 |
| Two-paragraph items, a word in either paragraph | 2.01 and 2.19 | 2.00 and 2.14 | 2.00 and 2.14 |

## Findings

### ANALYSIS-001: An unchanged paragraph is marked Changed with no explanation

- Severity: warning. A regression: 0 documents before, 360 of 48,000 now.
- Related task / requirement: 1.1; "an item whose only difference is its number SHALL stay unmarked" and "SHALL carry a concise note".
- Locations: `markdown-preview.ts`, `pairBlocks`, line 730 (`sameSource`).
- Observation: the rule treats lines that are identical in both files, but that Git flags, as a real change, because formerly only a final newline caused this. Pairing by text now joins items across Git's gaps, so identical lines are flagged for another reason.

  ```text
  Old: 1. Install the tools / Use the installer    2. Read the guide / It is on the wiki
  New: 1. Fresh idea / Think about it              2. Install the tools / Use the installer
  ```

  With blank lines between all parts, "Use the installer" is outlined as Changed and is a stop of its own: 3 stops instead of 2. Moving one two-paragraph item does the same. The delta scenario "Item moved in a spaced list" therefore fails for such items.
- Proposed improvement and benefit: keep the exception only for what it was made for. Identical lines count as a change only if exactly one of the two blocks ends its file without a final newline. One condition and a one-line helper; brings 360 to 0.
- Behavior-preservation risks: the final-newline note. All spec cases pass and the note is shown exactly once in all 4,332 ending pairs.
- Evidence type: measured result.
- Verification / measurement plan: one unit case with the example; the existing check for unexplained changes catches it.

### ANALYSIS-002: An item that gains or loses a part beside an insertion shows its unchanged text as removed and added

- Severity: warning. The result is better than before, but it misses design decision 2 ("an edited item its own edit").
- Related task / requirement: 1.1; scenario "Edit beside an insertion in a spaced list".
- Locations: `markdown-preview.ts`, `pairBlocks`, lines 741 and 742.
- Observation: the parts of a paired item are paired one to one only when their number and kinds match. Otherwise they go back to Git's gaps, which are the wrong ones for this item. Insert a step at the top of three spaced steps and add a paragraph to "Read the guide":

  ```text
  +3. Read the guide
  +   It is on the wiki
  -   Read the guide
  ```

  That is 4 stops instead of 2, and the old paragraph stands after the new one. If the item loses its second paragraph instead, the reader sees "It is on the wiki" replaced by "Read the guide".
- Proposed improvement and benefit: see ANALYSIS-003; one rule solves both.
- Behavior-preservation risks: see ANALYSIS-003.
- Evidence type: measured result, Table 2.
- Verification / measurement plan: two unit cases: an item that gains and an item that loses a paragraph beside an insertion.

### ANALYSIS-003: Parts paired by position give false replacements

This answers PM question 1.

- Severity: warning. A regression: 161 of 48,000 documents show more false replacements than before.
- Related task / requirement: 1.1; "no item is shown as a replacement of a different one".
- Locations: `markdown-preview.ts`, lines 84 and 85, 543, 740 to 742.
- Observation:
  1. **Not correct for shifted or swapped paragraphs.** An item `Alpha, Beta, Gamma` that becomes `Beta, Gamma, Delta` while another item is inserted shows three replacements: Alpha to Beta, Beta to Gamma, Gamma to Delta. Before, Alpha was removed, Delta added and Gamma unmarked. Gamma is even a line that Git reports as unchanged.
  2. **It reaches items the new pairing did not touch.** The same happens when the item was paired by context and the insertion is elsewhere in the list.
  3. **Correct for replaced paragraphs**, where position is the only information, and trivially for equal items.
  4. **The name and comment are not true.** `pairedByText` also holds pairs made from context and from shared words.
- Proposed improvement and benefit: drop the position rule. Match the parts of such an item with the rule the list already uses: context lines, then equal text, then shared words, inside the sections and not Git's gaps. In code, `matchBlocks` gets the parts with the same flag, sections stay in use even when no part is equal, and the word score also serves several paragraphs in one section. `sameStructure` disappears. Marking only the equal pairs is simpler still, but it fails two of the new unit cases.
- Behavior-preservation risks: two paragraphs that were both rewritten completely become removed and added text instead of two replacements. A swapped or shifted item can have one more stop (3.2 instead of 3.0 on average), each of them true.
- Evidence type: measured result. New false replacements fall from 161 to 6 documents.
- Verification / measurement plan: one unit case with the three-paragraph example. Rename the set to what it means, for example items whose parts are matched by text.

### ANALYSIS-004: The `>` rule changes quotes without numbered lists

This answers PM question 2.

- Severity: warning. It is outside the plan: the design keeps "every other result of step 4 as it is".
- Related task / requirement: 1.1; design goals and non-goals.
- Locations: `markdown-preview.ts`, `anchorLines`, line 147.
- Observation: the new case "the list is inside a quote" needs the rule, because an item in a quote ends with its `>` separator line and is then paired by it. But the rule applies to the whole model. A quote of two paragraphs, both rewritten, had 2 stops and now has 4: the whole quote removed, then added. Nested quotes behave the same, and a list inside a quote can fall apart into the old and the new list.

  | Documents without any numbered list (11,024) | More stops | Fewer stops |
  | --- | ---: | ---: |
  | Target | 35 | 6 |
  | Rule limited to numbered items | 0 | 0 |

  - **Code:** blank-looking `>` lines inside a code block no longer anchor it. I found an effect only for a quoted fence whose marker and all other lines change.
  - **Placement of removals** (`contextEnd`, `assemble`): no harm measured. Old passages are out of order in fewer documents than before.
- Proposed improvement and benefit: skip such lines in `pairByContext` only when numbered items are paired; one condition. `anchorLines` returns to its former text.
- Behavior-preservation risks: the wide rule also avoids some false replacements in quotes. That gain is real but unplanned, and it costs the stops above. If the PM prefers to keep it, the design must say so.
- Evidence type: measured result.
- Verification / measurement plan: one unit case with the rewritten two-paragraph quote, 2 stops.

### ANALYSIS-005: A removed item can disappear when items repeat the same text

- Severity: warning, because a change is hidden. Does not block.
- Related task / requirement: 1.1; the first risk in the design.
- Locations: `markdown-preview.ts`, `pairEqualItems`; `assemble`, `if (old.block.change !== "removed") continue`.
- Observation: old items `Same step` and `Same step / Same step`, new items `Same step / Same step` and `Fresh idea`. The second old item is paired with the first new one, as they are equal. The first old item, which Git did not flag, is left without a partner and is not drawn. The reader sees 1 stop, the added item; before there were 2.
- The developer's statement that nothing is hidden for repeated text does not hold for this input.
- Likelihood: very low, 1 of 48,000, although the generator repeats text on purpose. Text is also missing in 73 of the documents before the change, and in 62 now.
- Proposed improvement and benefit: no code. Add one line to the known limitations.
- Evidence type: measured result.

### ANALYSIS-006: A second table search and a check that cannot fail

- Severity: suggestion.
- Related task / requirement: 1.1; "two mechanisms for one job" in the project facts.
- Locations: `markdown-preview.ts`, lines 449 to 451 and 466 to 477; `monotonePairs`, line 423.
- Observation:
  1. The longest-common-subsequence block is `monotonePairs` with a score of 1 for equal text. Passing the score as a function replaces 12 lines with 1 and gives **identical output in all 40,000 documents compared** (the two first runs, which hold 20,000 different documents each). `changed-words.ts` and `tokenAlignment` work on text offsets and are not worth sharing.
  2. The sort and the `return null` for crossing context pairs never act. Context lines keep their order on both sides and a pair needs a unique owner, so these pairs cannot cross. A version that throws there never threw in 48,000 documents.
- Proposed improvement and benefit: about 13 lines less. The matching from both ends stays; it is what keeps long lists cheap.
- Behavior-preservation risks: none measured.
- Evidence type: measured result and source observation.
- Verification / measurement plan: the existing spec.

### ANALYSIS-007: Lists over 200 items with two separate edits fall back

- Severity: suggestion. Accept it.
- Related task / requirement: 1.1; design decision 1, which sets this bound.
- Locations: `markdown-preview.ts`, line 466.
- Observation: matching from both ends covers one edit. With two edits far apart, the items between them go to the table, which stops at 40,000 pairs. A spaced list of 1,000 items with an insertion at the top and a removal at the end gives 2,000 stops, as before the change.
- Proposed improvement and benefit: no code; one line in the known limitations.
- Evidence type: measured result.

### ANALYSIS-008: The architecture paragraph claims slightly too much

- Severity: suggestion.
- Related task / requirement: 1.4.
- Locations: `docs/architecture.md`, Rendered Markdown diff.
- Observation:
  - The sentence about the accepted `>` difference is now true in both points of ANALYSIS-201.
  - "An item inserted, removed or edited ... is one change and the renumbered items stay unmarked" fails for ANALYSIS-001 and 002. It becomes true with the fix.
  - It also needs at least one item that reads the same. If every later item is edited too, the code falls back to Git's gaps and the paragraph does not say so.
  - The paragraph still says that any surviving non-blank line pairs blocks. Lines of only `>` no longer do.
- Proposed improvement and benefit: correct the last two points together with the code.
- Evidence type: source observation and measured result.

## Correctness of the section logic

| Point | Result |
| --- | --- |
| No pairing crosses another | Holds. New passages are in source order in all 48,000 documents |
| Order of removals and additions | Removed items keep their place. The remaining disorder is inside an item (ANALYSIS-002) |
| Sections beside context pairs | Correct: every pair counts as a border |
| Fallback when no item is equal | Keep it for lists. In a trial of 10,000 mostly numbered documents, always using sections raised those with more false replacements than before from 41 to 112 |
| Moved item | 2 stops for one-paragraph items; 3 for items with more paragraphs (ANALYSIS-001) |

Table 3. Time for one preview in milliseconds, one measurement after a warm-up, before and target. "No preview" means that the 10,000 node limit rejects the document in both versions.

| List | 200 lines | 2,000 lines | 9,990 lines |
| --- | ---: | ---: | ---: |
| Spaced, insertion and removal at the ends | 8 and 16 | 137 and 152 | 2,040 and 2,285, no preview |
| Spaced, each tenth item edited too | 8 and 7 | 155 and 147 | 1,976 and 1,954, no preview |
| Tight, insertion and removal at the ends | 242 and 9 | 613 and 192, no preview | 3,448 and 3,322, no preview |

The new code adds no cost worth acting on. All times are below the five-second limit.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-192, case 1 | `diff=179897fff7d8` | 300 generated lists: 1.00 stop on average, before 9.77 | Verified for an insertion. Edits inside another item: ANALYSIS-001 and 002 |
| ANALYSIS-191, remainder (task 1.2) | same | 4,332 ending pairs: the note sits on a passage that ends neither file in 0, before in 1,144. It is shown exactly once in each | Verified. The `endsFile` rule matches decision 3 |
| ANALYSIS-201 (task 1.4) | same | Plain quote, nested quote and code give no stop; the form that loses its space gives one | Verified |

## Assessment and limitations

- Recommendation: one developer round for ANALYSIS-001 to 004, with 006 and 008 taken along, and four or five unit cases. Accept 005 and 007 as known limitations.
- Decision for the PM: whether the `>` rule stays limited to numbered items (ANALYSIS-004). I recommend that.
- The scratch version is evidence, not a reviewed patch. The correction needs its own check.
- Windows only. No browser, project build, format check or project suite was run, because QA used the checkout. The spec ran on scratch copies.
- Counts depend on the generator, which puts several edits in small documents and repeats text often. They compare versions; they are not rates for real documents. Likelihoods are my judgment.
- The only write in the repository was this report.
