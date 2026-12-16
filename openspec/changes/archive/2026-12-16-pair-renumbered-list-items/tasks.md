# Tasks

## 1. Pair numbered items by their text

- [x] 1.1 Pair equal numbered items in order and divide the list at those pairs, per design decisions 1 and 2. Unit test, with line kinds as Git reports them, an insertion at the top, in the middle and at the end, a removal, a move, and an edit beside an insertion, in lists of 3, 5 and 12 items with blank lines between them. Check the stops, the order of all items and their numbers. Include items with two paragraphs, nested lists, task boxes, identical items, a list inside a quote, and numbers that gain a digit. Also test an item with several paragraphs that is moved, gains or loses a paragraph, or has its paragraphs shifted beside an insertion, and a fully rewritten quote without a list. Test that two neighboring items with code blocks, and the last two items of a quoted list, change places as one removal and one addition. All existing model tests pass unchanged.
- [x] 1.2 Keep the final-newline note off passages that end neither file, per design decision 3. Unit test the four inputs listed in step 4's Analysis 13.
- [x] 1.3 Add one browser test that opens a spaced numbered list with an item inserted at the top: one stop, unmarked later items with their new numbers, in both themes. Capture light and dark screenshots.
- [x] 1.4 Update the rendered Markdown paragraph in `docs/architecture.md`: the pairing order, and the accepted difference for a space that moves across a `>`, which also applies in quotes and only while both sides keep a space.

## 2. Acceptance and closure

- [x] 2.1 On Windows run the Release build, format verification, and the .NET, interface and browser suites. QA and the code analyzer review the target. The analyzer compares generated documents with the version before this change and reports any hidden change or added stop. The PM inspects both screenshots.
- [x] 2.2 After the user approves push and merge, verify Validate on the reviewed commit. Windows passed. The macOS job never got a machine, and the user approved the merge without it on 2026-12-16.
- [x] 2.3 Update step 4a and the known limitations of step 4 in `docs/roadmaps/v1.md` after the merge.
