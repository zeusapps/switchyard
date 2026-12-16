# Design

## Context

Git compares lines. In a list without blank lines, an inserted item and the renumbered items after it form one run of changed lines, and the model pairs the items inside that run by their shared words. With blank lines between the items, each blank line survives as context and splits the run, so every gap holds one old and one new item. The model pairs those two by position, although they are different steps. See `matchBlocks` in `markdown-preview.ts` and ANALYSIS-192 in the [step 4 findings](../archive/2026-12-16-review-markdown-diffs/reports/findings.md).

The model already has the text it needs: for each block it keeps a comparison text with the list number and the indentation that moves with it set aside.

## Goals / Non-Goals

**Goals:** pair numbered items by what they say before pairing them by where Git put them, and keep every other result of step 4 as it is.

**Non-Goals:** a general move detection, a second line comparison, or new matching rules for paragraphs, tables and bulleted lists.

## Decisions

### 1. Pair equal numbered items first, in order

For the items of two paired numbered lists, after the pairing by surviving context lines, pair the remaining items whose comparison texts are equal. Keep the order: the pairs never cross each other or a pair made from context. When several orders are possible, take the one that pairs the most items. Match equal items from both ends first, so a long list with one insertion needs no table, and bound the rest by the existing limit for pairing lists.

Alternative: ignore blank lines when Git's changes are grouped into gaps. That would change the pairing of every kind of block, and step 4 tuned those rules with the user's trials.

### 2. Pair what remains only between its neighbors

The equal pairs divide the list into sections. Pair the items left in a section with the existing word score for lists, whatever gap Git put them in. This gives an edited item its own edit when another item was inserted above it. An item that is left alone on both sides of a section keeps the current rule for a single rewritten item.

No later pairing may cross an equal pair. An earlier trial of decision 1 without this rule paired a moved item with itself across its neighbor and lost the change. The existing test for a moved item, two stops, guards this.

### 3. Place the final-newline note only at an end of the file

The note moves to an earlier passage only when that passage is the last one of the old or the new file. Otherwise it stays with the last change or becomes its own passage, as today.

## Risks / Trade-offs

- A wrong pair could hide a change. Every changed line must still lead to a mark or a note. The existing checks for unexplained changes run over the new cases, and the code analyzer repeats its generated comparison of step 4 against the version before this change.
- A list with many identical items has several equally good pairings. Any of them is correct, because the items read the same.
- A removed item must stay at its old place between paired neighbors. The tests check the order of all items, not only the number of stops.
