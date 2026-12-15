# Tasks

## 1. View choice and diff inputs

- [x] 1.1 Add the Markdown view preference to Core and the preferences API per design decision 1. Test defaults, old files, invalid saved values, rejected updates, partial saves, restart and preservation of unknown fields with the existing preference and endpoint suites.
- [x] 1.2 Extend ApiClient, withPreferences and the browser fixture defaults. Unit test both choices, save failure and recovery, existing tabs retaining their view, and independence from source layout and Ignore whitespace.
- [x] 1.3 Implement file eligibility and filter selection in the store. Test suffixes in mixed case, rename in either direction, deletion, conflicts, special kinds, whitespace-only reads, open, switch, forced reads and refresh with fake services. Check that a matching diff is reused and changes of target cancel stale results.

## 2. Document and change model

- [x] 2.1 Add the lazy Markdown parser and locked dependencies. Verify a clean install and release build. Adapt WorkLog's source ranges, task recognition and innermost marks from the files named in decision 2. Test complete old and new texts, final newlines, structural indentation and Git line mapping.
- [x] 2.2 Align blocks and place removals as specified in Passages in document order. Unit test additions and deletions at both ends, entire files, repeated text, duplicate headings, quotes, reordered blocks and ambiguous matches. Verify that every changed interval is represented and unchanged passages appear once.
- [x] 2.3 Implement paragraph word marks and residual source excerpts. Group nearby edits into one removed and one added run, and show mostly rewritten paragraphs as old then new. Test a heavily rewritten long paragraph, a few separate edits, Unicode, emphasis, links with changed destinations, punctuation, inline code, whitespace and formatting-only changes including re-aligned tables, blank lines in quotes and lists and renumbered items, long paragraphs and bounded matching. Rerun the existing source word tests.
- [x] 2.4 Implement structured blocks. Unit test changed cells, deleted rows, nested and mixed lists, task state transitions, literal fenced and indented code, malformed Markdown and unchanged neighbors. Check old and new structure independently.
- [x] 2.5 Build the sanitized document model and worker service per decisions 3 and 5. Test rejected markup and attributes, inactive links and image placeholders on both sides, size, line and node boundaries, timeout, cancellation, worker failure and successful recovery on the next file.

## 3. Reading and navigation

- [x] 3.1 Integrate Rendered and Source in DiffView with the shared header and file controls. Exercise first open, both restart choices, a non-Markdown file between documents, independent source settings, significant whitespace and literal Markdown source in browser tests.
- [x] 3.2 Render the structured passages with code-style fills, compact signs and accessible change labels. Check wrapping on an eight-column table, list marker alignment at every nesting level and change state, and the existing selection outline. Check all passage and structured-block scenarios in both themes, including nested removals, wide tables, code overflow and copy without generated labels. Verify contrast and inspect light and dark screenshots at normal and narrow sizes.
- [x] 3.3 Add the change index, count, current status and previous and next controls. Verify the scrollbar overview against rendered positions before and after wrapping and file changes. Browser test both ends, a single stop for multiple word edits, every stop in both directions when several changes fit in the view, a removal at the end, keyboard use, focus, manual scrolling and movement between files. Verify round trips to both source layouts including a deletion, a folded line and a filtered change.
- [x] 3.4 Integrate tab state, selection and refresh. Use disposable real Git repositories to test a root commit, merge, rename, stash including untracked content, staged and unstaged edits, comparison swap and since-split, outside edits, disappearance of a change, stale results and Escape back to the same graph position.
- [x] 3.5 Verify Safe and bounded preview in the browser. Check both versions for script execution, navigation, local and remote requests and unintended DOM elements. Exercise invalid input, the existing large-file confirmation, forced source fallback, cancellation during a switch, error messages and the next eligible document. Confirm no repository writes.

## 4. Acceptance and closure

- [x] 4.1 Measure release startup bundle impact and preview time for a generated representative OpenSpec document and a document near the proposed limits. Verify the app accepts input during processing, over-budget input falls back with a reason and the 100,000-line source case remains usable. Record fixtures, timings and limitations in the architecture notes.
- [x] 4.2 Run the release build, format verification, .NET, interface and browser suites on Windows. Map the scenarios in both delta specs to evidence including source regressions. Independently review both themes and verify the actual Windows window with a disposable repository. Record any user trial feedback separately.
- [ ] 4.3 After the user approves push and merge, verify Validate on the reviewed commit with Windows Edge and macOS WebKit, including all new browser cases. Record the CI result separately from physical Mac testing.
- [ ] 4.4 Update step 4 in `docs/roadmaps/v1.md` after acceptance and merge. Verify its status, archive link, measured results, remaining limitations and any follow-up decisions.
