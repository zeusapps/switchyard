# Analysis report: pair-renumbered-list-items / Analysis 4

**Recommendation: keep Build 4.** ANALYSIS-031, 032, 033 and 036 are corrected. In 72,000 new generated documents, 804 have fewer stops than in Build 3 and 7 have more. None of the 72,000 has a new false replacement, a new mark without an explanation, or newly missing or misplaced text.

Build 4 is not better in every case. I found three kinds of inputs where it shows more stops or less information than Build 3. None shows wrong text, and none is a reason to drop the build:

| Finding | What gets worse | Severity | Likelihood |
| --- | --- | --- | --- |
| ANALYSIS-041 | In one step, the command in a code block is replaced and a paragraph is added or removed: 3 stops instead of 2 | suggestion, accept | Moderate |
| ANALYSIS-042 | In a quoted numbered list, changed blank `>` lines are no longer marked when the same list has another change | warning, needs your acceptance | Low |
| ANALYSIS-043 | A code block and a paragraph of one item change places and both are edited: the edits are marked, the new order is not | suggestion, accept | Very low |

ANALYSIS-042 is the only one where a change that Build 3 marked is now unmarked. It makes quoted lists behave like unquoted ones, which have done this since before this change.

## Review target

- Reviewer / role: code-analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.348, subagent in auto mode, `claude-opus-5-5`
- Date: 2026-12-16, 14:04 UTC
- Change root / assignment: `openspec/changes/pair-renumbered-list-items`, Analysis 4, judgment of Build 4
- Task and requirement references: tasks 1.1 and 1.4; [design](../design.md) decisions 1 to 3 and Risks; [delta spec](../specs/markdown-diff-view/spec.md)
- Scope: `ui/src/app/layout/diff-view/markdown-preview.ts` and its spec, `docs/architecture.md`
- Baseline commit: 3aeeb19. Build 3 is ce4d07c.
- Implementation identity, before: `head=ce4d07c baseline=3aeeb19 files=4 diff=55fde6778585 untracked=0/e3b0c44298fc`. Tracked diff SHA-256 `55fde677858556774e131769de6b4e7f74cd55d70bd4def596517efa9a54ee0b`. Manifest: `docs/architecture.md`, `ui/e2e/markdown-diff-view.spec.ts`, `markdown-preview.spec.ts` and `markdown-preview.ts`, all modified. Untracked: none.
- Against ce4d07c: `files=3 diff=7dc52fbea08f untracked=0/e3b0c44298fc`
- After: both the same
- Prior reports: [Analysis 3](analysis-003.md), [QA 2](qa-002.md), [ledger](findings.md)

## Analysis performed

Windows only, Node 24.13.0, Git 2.51.0, on copies in a disposable folder outside the repository. The documents are synthetic, and the line kinds come from real Git diffs with isolated configuration.

| Area | Method | Outcome / limitation |
| --- | --- | --- |
| Exact inputs | All direct inputs of Analysis 1 to 3, on before, Build 3 and target | Re-verification |
| Generated comparison | 48,000 standard and 24,000 extended pairs, none used in Analysis 2 or 3 | Table 1 |
| Guides with commands | 20,000 pairs written for this review: 3 to 7 steps with a command in a code block, 1 to 3 edits, one in ten quoted | Table 2 |
| New lines of code | 140 direct inputs for fences, rewritten code, separators, final newline and blocks that change places | Answers below |
| Final newline | 4,332 pairs of file endings | Same counts as Build 3 |
| Performance | Lists of 100 to 1,000 items, single runs | No slowdown. 1,000 spaced items: 116 ms, Build 3 and before 113 ms |
| Model spec | 190 cases on a copy | Passed |
| Project build, format, project suites, browser | | Not run, QA owns them |
| AI-client parity | | Not applicable, no AI feature |

### Table 1: generated comparison with the version before (3aeeb19)

| | Build 3 | Target |
| --- | --- | --- |
| **Standard, 48,000** | | |
| No stop although the files differ / text newly missing | 0 / 0 | 0 / 0 |
| Newly unexplained marks | 0 | 0 |
| Fewer stops | 3,645 | 4,152 |
| More stops | 1,965 | 1,924 |
| Any false replacement (before: 3,352) | 864 | 793 |
| More false replacements than before | 4 | 2 |
| Newly out of order | 8 | 3 |
| No numbered list (10,856): differs from before | 0 | 0 |
| **Extended, 24,000** | | |
| No stop although the files differ / text newly missing | 0 / 0 | 0 / 0 |
| Newly unexplained marks | 6 | 6 |
| Fewer stops | 820 | 986 |
| More stops | 468 | 460 |
| No numbered list (5,577): differs from before | 4 | 4 |

### Target against Build 3, all 72,000 documents

| Result | Documents |
| --- | --- |
| Same view | 71,045 |
| Fewer stops | 804 |
| Same counts, other view. In the 14 I opened, the spacing note sits on the list instead of one item | 140 |
| More stops | 7 |
| Fewer false replacements (also counted above) | 91 |
| More false replacements, new unexplained mark, text newly missing, repeated or out of order | 0 |

The 7 documents with more stops:

| Documents | Example | Build 3 | Target | Judgment |
| --- | --- | --- | --- | --- |
| 4 | One code block rewritten, another part of the same item added, removed or swapped | Code marked Changed, with the old and the new version | Code removed, then code added. One stop more | Only longer. ANALYSIS-041 |
| 2 | Items with code move, also across an unchanged item | An item shown as edited into an unrelated one: 2 and 3 stops | Whole items removed and added: 4 stops each | Better, although longer |
| 1 | Quoted list: the last of three items moves to the top, another has one word edited | The moved item removed and added, the word edit inline: 4 stops | The other two items removed and added: 5 stops | Correct but longer, and the word edit is no longer inline. Two pairings are equally good, as in an unquoted list. Low likelihood |

### Table 2: guides with commands, 20,000 documents

| | Build 3 | Target |
| --- | --- | --- |
| Any false replacement (before: 3,684) | 3,601 | 592 |
| More stops than before | 86 | 327 |

Against Build 3:

- 3,497 documents have fewer stops and 355 have more.
- In 281 of the 355, a rewritten code block is shown as removed and added (ANALYSIS-041).
- The other 74 mix moves, insertions or removals with added or replaced commands. In the one I opened, both views are correct.
- 16 documents have more false replacements and 5 draw an old passage out of order. In the six I opened, several steps repeat the same title, command or sentence, so it is unclear which step is which. The generator repeats them far more often than authors do.
- No document has newly missing text or a new unexplained mark.

This set is the strongest reason to keep the build. Steps with commands are the most common numbered lists with blank lines, and Build 3 often shows one step as an edit of another.

### Against 3aeeb19

One group is new since Analysis 3: ANALYSIS-041, also 2 stops before. The other groups are those of Analysis 3.

### Answers about the new lines

- **Fence expression.** Longer fences, `~~~`, a language, attributes with quotes and braces, a tab after the fence and two quotes all work. A code line that looks like a fence also pairs nothing, and the code is still compared by its text. One form is not covered, `~~~` with a backtick in the language. It behaves as in Build 3 and is not worth code.
- **Trailing separators.** They are cut only from the comparison text, not from the range of the item. Notes still quote the file, and the final-newline rule is unchanged. The cut does reach `sameSource`, so an item that differs only there is now unchanged. The list still carries the note when nothing else in it changed, and one stop replaces one for each item. See ANALYSIS-042 for the other case.
- **Table note.** The condition needs equal text inside a numbered list. A re-aligned or edited table still gets its note or marks, and a table that loses the final newline is not skipped.

## Findings

### ANALYSIS-041: A replaced command is two stops when the step also gains or loses a paragraph

- Severity: suggestion. Accept.
- Related task / requirement: 1.1; design decision 2. No scenario is broken.
- Locations: `markdown-preview.ts`, `pairByContext`, the fence expression; `matchBlocks`, in-order pairing of leftover parts.
- Observation: a step has the command `npm install`. It becomes `pnpm add everything`, and "Then restart" is added below. Before and in Build 3, the code block is one change with the old and the new command. Now the old block is removed and the new one added, so the step has 3 stops instead of 2. The fences no longer pair the blocks, the commands share no word, and the number of parts differs.
- A replaced command alone is still one stop, and so is a command that keeps half of its words.
- Likelihood: moderate in guides with commands. The reader sees the same text in the same order.
- Proposed improvement and benefit: none in this change. A later change could pair a lone code block in an item as a lone paragraph is paired.
- Behavior-preservation risks: not applicable without a change.
- Evidence type: measured result.
- Verification / measurement plan: none.
- Relationship: side effect of the correction of ANALYSIS-031.

### ANALYSIS-042: Changed separator lines in a quoted numbered list are unmarked beside another change

- Severity: warning. The PM should accept it knowingly. I do not recommend dropping the build for it.
- Related task / requirement: design, Risks: "Every changed line must still lead to a mark or a note".
- Locations: `markdown-preview.ts`, comparison text of list items, lines 226 to 229.
- Observation: `> 1. Install`, `> 2. Read it`, `> 3. Run it`. A `>` line is added after item 1, and item 3 becomes "Run it all".

| | Stops | What the reader sees |
| --- | --- | --- |
| Before and Build 3 | 2 | Item 1 marked Changed with a note about the new line, and the edited word |
| Target | 1 | The edited word |
| The same list without a quote, all versions | 1 | The edited word |

- The scenario "Spacing only" still holds, because the list keeps its mark and note when only the spacing changed. Quoted bulleted lists are not affected.
- In the generated set, 80 of 72,000 documents combine a spacing edit with another edit and have changed separator lines that Build 3 covered with a mark and the target does not.
- Likelihood: low. Only blank quote lines are affected, never text.
- Proposed improvement and benefit: accept it, and limit the sentence in the design to lines with text. Add to the architecture paragraph that a spacing change between numbered items is not marked when the same list has another change.
- Behavior-preservation risks: none for the text. Marking these lines again would bring back the extra marks that ANALYSIS-032 removed.
- Evidence type: measured result.
- Verification / measurement plan: none beyond the existing "Spacing only" cases.
- Relationship: side effect of the correction of ANALYSIS-032.

### ANALYSIS-043: Two different parts that change places and are both edited lose the mark for their order

- Severity: suggestion. Accept.
- Related task / requirement: design decision 2, "No later pairing may cross an equal pair".
- Locations: `markdown-preview.ts`, `matchBlocks`, pairing by shared words for each kind of block.
- Observation: an item has a paragraph and a code block. They change places, and each also gets a small edit. Both are paired by their words, so the pairs cross. The reader sees both edits in the new order and no sign of the move. 2 stops, Build 3 had 3. If only one of them is edited, the move is marked.
- Build 3 already does this for a paragraph and a quote. Build 4 adds code blocks.
- The crossing check of Analysis 3 did not see it, because this mix of edits did not occur in its documents.
- Likelihood: very low. No document of the 72,000 is newly out of order against Build 3.
- Proposed improvement and benefit: none now.
- Behavior-preservation risks: not applicable without a change.
- Evidence type: measured result.
- Verification / measurement plan: none.
- Relationship: none

## Re-verification

Target for all rows: `diff=55fde6778585`. Stops are given as before / Build 3 / target.

| Finding ID | Independent evidence | Outcome |
| --- | --- | --- |
| ANALYSIS-031 | Neighbors with code change places 4 / 4 / 2, last item to the top 8 / 8 / 2, one removed and another inserted 4 / 4 / 2. With and without a language, no false replacement left | Verified |
| ANALYSIS-032 | Last two items of a quoted list change places 3 / 4 / 2. Insert at the top and remove the last 2 / 3 / 2 | Verified. If the items hold nested bullets, the swap is still 3 / 3 / 3 |
| QA-022 | Exact input 4 / 4 / 2 | Verified |
| ANALYSIS-033 | Table in an item from 9 to 10 5 / 2 / 1, also in one quote and in a bullet | Verified |
| ANALYSIS-036 | The in-order step is now limited to the parts of an item, and the wrong quoted-list limit is gone | Verified |
| ANALYSIS-001 to 006, 021, 022, 024, QA-021 | All exact inputs give the result of Build 3 | Still verified |

The architecture paragraph agrees with the code. Dropping the quoted-list limit is right, because QA-022 no longer occurs. One limit is missing, see ANALYSIS-042.

## Assessment and limitations

**Keep Build 4.** The rule given to the user was to drop it if it makes things worse. Taken strictly, a few inputs do get worse. They are longer, or they leave out blank quote lines as unquoted lists always did. Dropping the build would bring back the more serious error in more common documents: one step shown as an edit of a different step, in 3,601 instead of 592 of the 20,000 guides.

- Decisions for the PM: keep or drop; accept ANALYSIS-042 and add its sentence; tell the user about ANALYSIS-041 and 042 together with the result.
- Counts compare versions on generated documents with several edits each. They are not rates for real documents. Likelihoods are my judgment.
- Windows only. No browser, project build, format check or project suite was run.
- The only write in the repository was this report.
