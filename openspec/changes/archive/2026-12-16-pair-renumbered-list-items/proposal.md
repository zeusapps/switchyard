# Proposal

## Why

Adding one step at the top of a numbered list with blank lines between its steps marks every step as changed, and shows false replacements such as "Install the tools" becoming "Read the guide". Step 4 was merged with this known limitation. This change is step 4a of the [version 1 roadmap](../../../../docs/roadmaps/v1.md), placed before step 5 by the user on 2026-12-15.

## What Changes

- In a rendered numbered list, with or without blank lines between its items, an inserted or removed item is the only change. Items that only take another number stay unmarked.
- An item that is edited while others are inserted or removed shows its own edit, at one stop.
- The note about a changed final newline no longer lands on an edited paragraph in the middle of the file (a rare leftover of step 4).
- The architecture note describes one accepted difference in quotes more exactly (a leftover of step 4).

## Non-goals

- Splitting or merging a list while editing it, which still shows the old list followed by the new one, and the position of the sign in a list item that starts with a heading. The user accepted both on 2026-12-15.
- The other deferred suggestions from step 4, unless this change resolves them without extra code.
- Moved items shown as moves. A moved item stays one removal and one addition.
- Visual polish, which belongs to step 5, and staging, which belongs to step 6.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `markdown-diff-view`: the rule for renumbered items in "Passages in document order" covers numbered lists with blank lines between their items.

## Impact

The pairing of list items in `ui/src/app/layout/diff-view/markdown-preview.ts`, its unit tests, one browser test and one paragraph of `docs/architecture.md`. The source view, the server, saved preferences and dependencies do not change.
