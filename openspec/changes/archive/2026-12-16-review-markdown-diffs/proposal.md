# Proposal

## Why

A one-word edit can make a whole paragraph look new in a line diff. Step 4 of the [version 1 roadmap](../../../../docs/roadmaps/v1.md) lets the reader review Markdown as a document, see exactly what changed and check the original lines whenever needed.

## What Changes

- Offer **Rendered** and **Source** for text diffs of `.md` and `.markdown` files. Start in Rendered on first use and remember the last choice across restarts.
- Show a single document with unchanged context, labeled additions, changed passages and expanded removals where they occurred. Show both old and new words within an edited paragraph.
- Preserve the structure of tables, nested lists, task lists, quotes and code blocks. Give changes that have no visible text a way to be found.
- Add **Previous change** and **Next change** with a position count in Rendered. Keep file navigation separate. Switching to Source takes the reader to the corresponding lines.
- Use the selected comparison, including its direction, for commits, stashes, staged and unstaged files. Keep the reader's place when external edits arrive.
- Keep untrusted content inert. Use the existing source viewer with a reason if rendering fails or exceeds the preview budget.

## Non-goals

Editing, staging and committing belong outside this read-only step. Step 5 owns visual polish across the app, step 6 owns staging and commits, step 11 owns conflict resolution and step 12 owns review comments. This change excludes browsing unchanged files, following links, loading embedded images, executing diagrams or code, and adding AI features.

## Capabilities

### New Capabilities

- `markdown-diff-view` covers the remembered Markdown view, safe rendering, passage and word marks, navigation, refresh and fallback.

### Modified Capabilities

- `code-diff-view` distinguishes the line-based source controls and their text-only rendering rules from the optional document view. Existing source behavior and the large-file gate stay in force.

## Impact

Adapt WorkLog's Markdown parsing and block marking in the Angular interface. Add a dedicated Markdown component, lazy rendering dependencies and tests. Extend the existing preferences path through Core, Server and the store. Reuse the whole-context file diff, refresh notices and installed Git. No additional repository endpoint, external service or shared package is needed.
