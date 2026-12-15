# Design

## Context

The [proposal](proposal.md) covers the reading problem. Step 3 already supplies both sides of a text diff, even when the displayed source has folds. In `ui/src/app/layout/diff-view/diff-rows.ts`, `numberLines` assigns both line numbers and `sidesOf` reconstructs each text. The existing viewer assumes fixed-height rows and highlights the reconstructed texts. WorkLog's `dashboard/src/markdown.ts` and `diff.ts` associate parsed blocks with source ranges, mark innermost changes and represent deletions with old source. A rendered removal needs the old document's parsing context.

## Goals / Non-Goals

Keep one comparison and two interchangeable presentations. Preserve enough source information to explain every changed range and follow a passage back to either side. Keep the document read-only. Exclude an independent file reader, a second line-diff algorithm, editing controls, WorkLog review directives and a general-purpose HTML viewer.

## Decisions

### 1. Select the view before reading

Use the existing Markdown suffixes in `core/highlight-grammars.ts` case-insensitively. Use the resulting path on rename and the original path on deletion. A rename away from Markdown opens in Source. Only nonempty text diffs with changes qualify. Preserve the normal message or source for conflicts, binary data, pure renames, special kinds and errors. A whitespace-only result from a filtered source read must still offer Rendered so the user can see significant indentation.

Persist a single `markdownView` value, `rendered` or `source`, separate from `diffLayout`. Default to Rendered when absent. Follow the existing validation, loading and partial update path through Preferences, PreferencesStore, LocalServer, ApiClient and withPreferences. Reject invalid updates, normalize unknown stored values and preserve unrelated fields. Only an explicit choice changes the preference. Keep each already-open tab's current presentation until the reader changes it. Future opens use the last choice. Per-repository preferences would make a document open differently depending on where the reader last worked.

A rendered read always requests the full, unfiltered diff. Git's whitespace filtering can hide a Markdown hard break or a change to a list. Reuse an existing response when its filter matches, otherwise reread the same target and path through withDiff. Apply this rule to open, switch, refresh, swap and Show anyway. Keep the previous source settings, including Ignore whitespace. A forced source fallback must use the source settings without repeatedly attempting the failed render.

### 2. Parse both complete documents

Copy and adapt WorkLog's block ranges, task recognition and innermost-mark logic into Switchyard. Load the Markdown parser (`markdown-it`, already used in WorkLog) on demand. Retain the old and new final-newline flags when preparing the inputs. Derive changed intervals and paired context lines from Git's existing line kinds. A second line comparison could disagree with the source view. Parse each side in full so a removed list item, fence or table row retains its enclosing structure.

Build a tree of blocks with side, half-open source ranges, kind, child blocks and inline content. Use surviving context lines to anchor unchanged siblings before matching the gaps between them. Match compatible blocks in source order within the same parent. For repeated passages use neighboring anchors and occurrence order. When there is no reliable match, render the old group followed by the new group, each clearly labeled. Avoid pairing unrelated paragraphs across headings or list boundaries. Insert deleted blocks before their next surviving sibling or at their parent's end, retaining any required list or table container. Emit a changed marker on a container only when its own structure changed or none of its descendants explains the edit.

Compare matched paragraphs over visible words, spaces and punctuation with offsets back into the inline tokens. Adapt the tokenizer and bounded common-subsequence approach from `changed-words.ts`. Preserve the source viewer's existing limits. Trim common prefixes and suffixes first, then bound the remaining alignment work. For a very large unmatched middle, show the old and new spans and keep the matched ends. Absorb short unchanged words between nearby edits into a single replacement, so each edit reads as one removed run followed by one added run. When the shared words are a small share of the paragraph, start below one half and tune it against fixtures, render the old paragraph as removed followed by the new one as added and keep it one stop. Record the chosen thresholds with their tests. Split text nodes at boundaries, never serialized markup. Preserve emphasis and inline code. Compare task states, link destinations and formatting separately. Account for residual changed lines such as blank lines or reference definitions with a labeled old/new source excerpt at the nearest boundary. Give a changed container or code block a note with its old and new source lines when nothing inside it is marked. Excerpts and notes always quote the file, never a normalized comparison text. A changed list number alone is not a change while its list has another marked change, because the rendered numbers already show it. Indentation is set aside only where it moves with such a number, and a task box only where the model shows a task state. Never silently omit a change otherwise.

### 3. Render a restricted document

Use a standalone Markdown view alongside the virtual source viewport in DiffView. Give prose variable-height blocks and wrapping. Let code and tables scroll locally. A fixed row model would clip wrapped paragraphs. Keep the header, file list, Close, Escape and file navigation shared. Expose document controls in Rendered and the existing layout, whitespace and folding controls in Source. Make both sets keyboard reachable at narrow sizes.

Sanitize both versions by converting parser tokens to a strict allowlist of document nodes and plain text. Disable raw HTML. Build headings, paragraphs, inline emphasis, quotations, lists, inert task states, tables and literal code from that model using template bindings. Use application-owned classes, keys and change labels. Show link labels and changed destinations as inert text and images as text placeholders. Drop all resource-bearing attributes, raw IDs, styles and events. Escape unknown content as text. Never mount repository HTML, accept generated HTML strings as trusted, or attach a URL from either side. This replaces WorkLog's HTML serialization and final HTML cleanup with a constrained model, keeping source rendering unchanged. Test the final DOM and network activity, including deleted content.

### 4. Navigate and refresh by passage

Build an ordered index of marked passages with old and new line ranges. One replacement, including its inline edits, is one stop. A changed table row or list item is a stop, its unchanged container is not. Start on the first change. Show the index and total, highlight the current stop and disable movement past either end. Scrolling updates the current passage without snapping back, and only once the current passage has left the view. This rule also keeps a jump from selecting another passage, because the jump brings its own target into view. WebKit can deliver the scroll event of a jump after the next jump has already moved the selection, so an event at the position that the view last scrolled to itself is ignored. No timer is needed. The document takes the keyboard focus in every engine, so Home, End and the arrow keys scroll it. Keep keyboard focus usable after a jump. Exclude generated labels from copied text.

Keep the selected view and passage anchor with the open diff per tab. Keep viewport measurements local. Source follows the selected new line, or old line for a deletion, opening the necessary fold. When filtered away, use the nearest visible line or normal whitespace-only message. Map back from the visible source range on return. For refresh, prefer a surviving passage using its heading path, content and nearby context, then the closest source position. Keep the normal no-changes message if a file leaves its group. A new file or comparison direction starts its own index. Avoid preserving raw pixel offsets between variable-height and fixed-height views.

### 5. Bound preview work

Use a lazily created worker behind a service following the existing Highlighter pattern. Return plain data with a request identity. Cancel superseded work and discard late results by tab, target, file and read generation. Keep the source highlighter idle while reading a document. The existing diff size gate runs first and retains its explicit confirmation.

Proposed initial preview limits are 1 MiB of UTF-8 per side, 10,000 lines per side and 10,000 output nodes in total including inline marks. Check before parsing and during model construction. Bound word alignment to one million cells per pair and avoid an all-document comparison matrix. Stop a stalled worker after five seconds, release it and allow a fresh attempt for another file. Prefer an explained Source fallback to a truncated document that could hide edits. Test the boundaries and measure a representative document before accepting these budgets.

## Risks / Trade-offs

- Parsing can change structure far from the edited line. Use full documents, preserve both sides when pairing is uncertain and check that every changed range has a visible explanation.
- Large or hostile documents can exhaust the UI. Measure processing and render time separately, check cancellation during navigation, and test the fallback with generated files.
- Changes to raw markup can look harmless in a rendered view. Keep Source one action away and include adversarial cases for both sides.

## Migration Plan

Existing preferences require no conversion. A missing value starts in Rendered. The previous application can ignore the extra preference. Removing the preview restores the existing source-only path without changing repositories or saved source layout.
