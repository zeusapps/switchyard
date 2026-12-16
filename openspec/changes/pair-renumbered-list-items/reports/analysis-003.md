# Analysis report: pair-renumbered-list-items / Analysis 3

**Nothing blocks the merge.** ANALYSIS-021, 022 and 024 are fixed on their exact inputs. In 72,000 new generated documents, no document lost all its stops, and the few with more missing text than before still draw that text in another passage.

Two warnings remain, and the PM must decide on them, because the scenario "Item moved in a spaced list" does not hold in these cases:

| Finding | Severity | Compared with before | Correction |
| --- | --- | --- | --- |
| ANALYSIS-031 Items with a fenced code block that change places are shown as replacements | warning | the same in the direct inputs | 1 line |
| ANALYSIS-032 The last item of a quoted list does not equal itself in another place (cause of QA-022) | warning | 1 stop more in two direct inputs | 1 line |
| ANALYSIS-033 An unchanged table in an item that goes from 9 to 10 is marked | suggestion | better | 1 condition |
| ANALYSIS-034 Remaining cases where an item gains a digit | suggestion | the same, or 1 to 2 stops more in quotes | none now |
| ANALYSIS-035 A joined paragraph can also be shown as removed | suggestion | 1 or 2 stops more, rare | none, text only |
| ANALYSIS-036 Two statements in the architecture paragraph, and the length of `matchBlocks` | suggestion | | text only |

The PM announced Build 3 as the last fix round. My recommendation is to take 031 and 032 if one more small build is acceptable, and otherwise to name both as known limitations. The limitation text in the architecture paragraph is wrong for 032 and needs a correction in either case.

## Review target

- Reviewer / role: code-analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.348, subagent in auto mode, `claude-opus-5-5`
- Date: 2026-12-16, 13:20 UTC
- Change root / assignment: `openspec/changes/pair-renumbered-list-items`, Analysis 3, final recheck after Build 3
- Task and requirement references: tasks 1.1 to 1.4; [design](../design.md) decisions 1 to 3; [delta spec](../specs/markdown-diff-view/spec.md), "Passages in document order"
- Scope: `ui/src/app/layout/diff-view/markdown-preview.ts` and its spec, `ui/e2e/markdown-diff-view.spec.ts`, `docs/architecture.md`
- Baseline commit: 3aeeb19
- Implementation identity, before: `head=3aeeb19 baseline=3aeeb19 files=4 diff=a28ad56e8446 untracked=0/e3b0c44298fc`. Tracked diff SHA-256 `a28ad56e8446c8d66b7855e82328ee5bbf16c8891bb5d52b920515a193df9cb9`. Manifest: the four files above, all modified. Untracked: none.
- After: the same
- Prior reports: [Analysis 1](analysis-001.md), [Analysis 2](analysis-002.md), [QA 2](qa-002.md), [ledger](findings.md)

## Analysis performed

Windows only, Node 24.13.0, Git 2.51.0, on copies in a disposable folder outside the repository. The documents are synthetic, and the line kinds come from real Git diffs with isolated configuration.

| Area | Method | Outcome / limitation |
| --- | --- | --- |
| Earlier findings | Exact inputs of Analysis 1 and 2 and of QA-021 and QA-022, on before, Build 2 and target | Re-verification |
| Generated comparison | 48,000 standard and 24,000 extended pairs. All are new: none occurs in the Analysis 2 set | Table 1 and 2 |
| New code | About 150 direct inputs: 9 to 10 with nested content, plain, in a quote, in two quotes and in a bullet; 60 swaps of neighbors; 11 edits of items with code, with and without a language | Findings |
| Crossing | A counter in a copy of `pairBounds`, over 72,000 documents | 0 crossing pairs at the in-order step |
| Final newline | 4,332 pairs of file endings | The note never sits on a passage that ends neither file (before: 1,144) |
| Performance | Lists of 200 to 9,990 items, also a list divided by a heading | No clear slowdown in single runs. 1,000 spaced items: 159 ms, before 133 ms |
| Model spec | 187 cases on a copy | Passed |
| Project build, format, project suites, browser | | Not run, QA owns them |
| AI-client parity | | Not applicable, no AI feature |

### Table 1: generated comparison with the version before

| | Build 2 | Target |
| --- | --- | --- |
| **Standard, 48,000** | | |
| No stop although the files differ / text newly missing | 0 / 1 | 0 / 0 |
| Newly unexplained marks | 0 | 0 |
| Fewer stops | 3,555 | 3,658 |
| More stops | 2,117 | 2,051 |
| Any false replacement (before: 3,405) | 834 | 837 |
| More false replacements than before | 8 | 9 |
| Newly out of order | 7 | 8 |
| No numbered list (10,827): differs from before | 0 | 0 |
| **Extended, 24,000** | | |
| No stop although the files differ / text newly missing | 0 / 0 | 0 / 3 |
| Newly unexplained marks | 5 | 5 |
| Fewer stops | 792 | 850 |
| More stops | 3,584 | 488 |
| No numbered list (5,602): differs from before | 5 | 5 |

- The 3 documents with missing text join paragraphs or put a fence around them. The old paragraph is not marked as removed, but its text is drawn in the new passage. Design decision 2 asks for this.
- I opened 2 of the 5 unexplained marks. In both, the last item pairs with itself and only its final newline differs. The ending note follows as its own passage.
- The 5 documents without a numbered list all change their final newline, which is design decision 3.
- The documents newly out of order all contain a moved item, or a gained or lost paragraph. Nothing is hidden in them. With the correction of ANALYSIS-031, 2 of the 8 remain.

### Table 2: documents with more stops than before

Each document is counted once, in the first group that fits.

| Group | Standard | Extended | Example | Likelihood | Scenario or decision |
| --- | --- | --- | --- | --- | --- |
| The edits include a paragraph that is swapped or shifted | 1,888 | 428 | Parts `A, B` become `B, A`: 3 stops instead of 2 false replacements | Low. The generator does this far more often than authors | Follows decision 2 |
| Quoted lists | 139 | 39 | `> 3. Draft timer` becomes `> 3. Flush signal`: removed and added, 2 stops instead of 1 | Low | 82 of the 139 are rewritten items and follow decision 2, as in an unquoted list. 24 come from ANALYSIS-032. I did not classify the other 33 further |
| Item moved, together with other edits or code | 10 | 3 | A three-item list whose last item with code moves to the top: 6 to 10 stops | Low to moderate | ANALYSIS-031 in the cases I opened |
| Paragraph or nested list gained or lost beside an insertion | 10 | 0 | An item loses four nested bullets: 5 stops instead of 3, one for each bullet | Low | Follows decision 2. Before, the whole item was shown as replaced |
| Marking rule | 3 | 13 | A paragraph is joined with the next one, which is also edited: 2 instead of 1 | Low | ANALYSIS-035 |
| Final newline | 0 | 5 | A heading is edited and the last paragraph gets a fence: 4 instead of 3 | Low | Follows decision 3 |
| Other | 1 | 0 | Item inserted, table row added and word edited: 7 instead of 6 | Low | Not examined |

### Answers about the new code

- **Marking rule.** It no longer marks a list divided by a heading or a paragraph split in two. One narrow case remains (ANALYSIS-035). A stricter rule, only for partners that were paired as equal, removes that case but newly loses text in 2 of the 48,000 standard documents. The current rule is the better choice.
- **One-to-one pairing in numbered lists.** The scope covers a numbered list in a quote or in a bullet, and nested bullets, quotes, code and tables in an item. The open cases are an item that is itself edited (ANALYSIS-034) and the note of a table (ANALYSIS-033). Without the scope, 2,102 of the 10,827 standard documents without a numbered list would differ from before, so the scope is right.
- **In-order pairing of leftover parts.** No pair crosses another. It adds false replacements in 3 documents net of 48,000.
- **Hidden change or double drawing.** No hidden change found. Double drawing only as in ANALYSIS-035.

## Findings

### ANALYSIS-031: Items with a fenced code block that change places are shown as replacements

- Severity: warning. Does not block: older than this change, every change is visible.
- Related task / requirement: 1.1; scenario "Item moved in a spaced list"; design decision 1.
- Locations: `markdown-preview.ts`, `pairByContext`, lines 398 to 422.
- Observation: each item has a text and a code block. Git keeps the fence lines of the first item as context for the second one, so the two items pair by a line that says nothing about them, before equal text is compared.

| Input, four spaced items with code | Before | Target | With the correction |
| --- | --- | --- | --- |
| Two neighbors change places | 4 stops, 2 false replacements | the same | 2, none |
| The last item moves to the top | 8 stops, 4 false replacements | the same | 2, none |
| The second is removed, another is inserted after the third | 4 stops, 2 false replacements | the same | 2, none |

- "Install the tools" is shown as edited into "Read every guide". Insertions, removals and edits of such items are correct.
- In a generated document with a single moved item, the target has 10 stops where the version before had 6, and two old paragraphs are drawn out of order.
- Likelihood: low to moderate. Steps with a code block are common in guides, but moving one is not.
- Proposed improvement and benefit: in numbered lists, let a line that only opens or closes a fence pair nothing, as a `>` line does already. This extends one regular expression; it must also accept a language after the fence, such as `bash`.
- Behavior-preservation risks: an item whose only surviving line is a fence no longer pairs by it. No direct input got worse.
- Evidence type: measured result, on a scratch copy.
- Verification / measurement plan: one model case, two neighbors with code that change places, 2 stops.
- Relationship: I missed this in Analysis 1 and 2. The false replacements were in the counts, but I did not trace them to the fences.

### ANALYSIS-032: The last item of a quoted list does not equal itself in another place

- Severity: warning. Does not block: nothing is hidden.
- Related task / requirement: 1.1; scenarios "Item moved in a spaced list" and "Renumbered list"; design decision 1.
- Locations: `markdown-preview.ts`, comparison text set at line 226; used in `pairEqualItems`, line 458.
- Observation: in a quote, an item includes the `>` line after it, but the last item has none. The same item therefore reads differently when it becomes the last one or stops being the last one, and it does not pair as equal.

| Quoted input | Before | Target | With the correction |
| --- | --- | --- | --- |
| The last two of four one-paragraph items change places | 3 | 4 | 2 |
| Two one-paragraph items: insert at the top, remove the last | 2 | 3 | 2 |
| The same with two paragraphs each (QA-022) | 4 | 4 | 2 |

- The ledger defers QA-022 as "same as before this change" and limits it to items with several paragraphs. Neither holds: one paragraph is enough, and two inputs are one stop worse than before.
- Likelihood: low. It needs a quoted numbered list with separator lines and a change at its end.
- Proposed improvement and benefit: drop trailing separator lines from the comparison text of numbered items. One line where the item gets its number. In the standard set, documents with fewer stops rise from 3,658 to 4,120.
- Behavior-preservation risks: low. One of 72,000 documents gets a mark that the target does not have, in a list that ends the file and loses its final newline.
- Evidence type: measured result, on a scratch copy.
- Verification / measurement plan: one model case, the last two items of a quoted list change places, 2 stops.
- Relationship: cause of QA-022.

### ANALYSIS-033: An unchanged table in an item that goes from 9 to 10 is marked

- Severity: suggestion
- Related task / requirement: 1.1; scenario "Renumbered list".
- Locations: `markdown-preview.ts`, `pairBlocks`, line 784.
- Observation: item 9 holds a table and becomes item 10. The table moves one column to the right with the number, and it gets a Changed mark and a note about that space. 2 stops instead of 1. Before: 5.
- Likelihood: low.
- Proposed improvement and benefit: no table note when the table reads the same (`sameSource`). One condition.
- Behavior-preservation risks: low. The spec passes on the copy.
- Evidence type: measured result.
- Verification / measurement plan: the same input, 1 stop.
- Relationship: rest of ANALYSIS-022.

### ANALYSIS-034: Remaining cases where an item gains a digit

- Severity: suggestion. Recommended as a known limitation.
- Related task / requirement: 1.1; scenarios "Renumbered list" and "Edit beside an insertion in a spaced list".
- Locations: `markdown-preview.ts`, `pairBlocks`, lines 766 to 769; `comparableLines`, line 289.
- Observation, both only when the number goes from 9 to 10:
  - An item is inserted above, and one nested bullet of item 10 is edited. All nested bullets are shown as removed and added: 5 stops, before 5, and 4 in a quote. An edit in the item's own paragraph or in a nested numbered list gives the correct 2.
  - The separator lines contain a space, as in `> >` or in `>` with a trailing space. That space is measured against the text column, so equal items do not read the same. With nested bullets 5 stops, before 4. With two paragraphs 2 stops, before 4.
- Likelihood: low.
- Proposed improvement and benefit: none now. Matching the nested parts of an edited item like the parts of a numbered item fixes the first case and reduces documents with false replacements from 837 to 526, but gives more stops than before in 302 more documents. That is a separate decision.
- Behavior-preservation risks: not applicable without a change.
- Evidence type: measured result.
- Verification / measurement plan: none.
- Relationship: rest of ANALYSIS-022.

### ANALYSIS-035: A joined paragraph can also be shown as removed

- Severity: suggestion. No code change recommended.
- Related task / requirement: design decision 2, "A block whose text is still drawn elsewhere ... is not marked by this rule".
- Locations: `markdown-preview.ts`, `matchBlocks`, lines 546 to 561.
- Observation: an item has a short and a long paragraph. The blank line between them is removed and the long one is edited. The joined paragraph pairs with the long one by shared words, and the short one is drawn twice: as removed, and as added text inside the joined paragraph. 2 stops, before 1.
- Likelihood: low. 16 of 72,000 documents have more stops because of this rule.
- Proposed improvement and benefit: keep the code, because the stricter rule loses text elsewhere. Say "usually" in the sentence of the architecture paragraph.
- Behavior-preservation risks: none.
- Evidence type: measured result.
- Verification / measurement plan: none.
- Relationship: rest of ANALYSIS-021.

### ANALYSIS-036: Two statements in the architecture paragraph, and the length of `matchBlocks`

- Severity: suggestion
- Related task / requirement: 1.4
- Locations: `docs/architecture.md`, line 50; `markdown-preview.ts`, lines 485 to 564.
- Observation: the paragraph agrees with the code except for two statements.
  - "and last, as many old as new blocks left between two pairs, in order" is said for lists and items. The code does it only for the parts of an item.
  - "a quoted list whose items have several paragraphs can show more changes than it has" names the wrong condition. See ANALYSIS-032.
- `matchBlocks` is readable: about 80 lines in a fixed order of steps, each with its reason. The marking of lost blocks at the end is the densest part, and it does not pair anything.
- Proposed improvement and benefit: correct the two statements before the merge. Moving the marking step to its own function is optional and can wait for the next change here.
- Behavior-preservation risks: none for the text.
- Evidence type: source observation.
- Verification / measurement plan: read the two sentences against the code.
- Relationship: none

## Re-verification

Target for all rows: `diff=a28ad56e8446`. Stops are given as before / Build 2 / target.

| Finding ID | Independent evidence | Outcome |
| --- | --- | --- |
| ANALYSIS-021 | List divided by a heading with an edited item 2 / 4 / 2, also spaced and merged again. Paragraph joined or split 1 / 3 / 1. Fence added or removed 1 / 2 / 1 | Verified. Rest in ANALYSIS-035 |
| ANALYSIS-022 | 9 to 10 with nested bullets 3 / 5 / 1, with a quote 3 / 5 / 1, the same inside one quote or a bullet | Verified. Rest in ANALYSIS-033 and 034 |
| ANALYSIS-024 | Word edit beside a rewritten paragraph 2 / 3 / 2. Two rewritten paragraphs and one kept 2 / 4 / 2 | Verified |
| ANALYSIS-001 to 006 | All exact inputs give the result of Build 2. ANALYSIS-005 still shows both changes | Still verified |
| QA-021 | Two-paragraph items that swap across an unchanged item 4 / 6 / 4 | Back to the count before |
| QA-022 | Exact input 4 / 4 / 4 | Still present, cause in ANALYSIS-032 |

## Assessment and limitations

- Decisions for the PM: correct ANALYSIS-031 and 032 or accept them as known limitations, and correct the two sentences of ANALYSIS-036.
- The corrections of 031, 032 and 033 together change three lines. On a scratch copy all 187 spec cases pass, and the standard set has 4,210 documents with fewer stops (target 3,658), 2,000 with more (2,051) and 761 with false replacements (837). 4 of the 72,000 documents have more stops than in the target. The copy is evidence, not a reviewed patch.
- Counts compare versions on generated documents with several edits each. They are not rates for real documents. Likelihoods are my judgment.
- Windows only. No browser, project build, format check or project suite was run.
- The only write in the repository was this report.
