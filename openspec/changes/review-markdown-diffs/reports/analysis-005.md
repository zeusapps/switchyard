<!--
Saved by the PM because the client refused the reviewer's own write.
Reviewer: code-analyzer, Analysis 5
Client / version / mode: Claude Code 2.1.347, subagent in auto mode
Model: claude-opus-5-5 (role default)
Refusal message: "Subagents should return findings as text, not write report files. Include this content in your final response instead."
The text below is the reviewer's returned report, verbatim.
-->

# Analysis report: review-markdown-diffs / Analysis 5

## Review target

- Reviewer / role: independent specialist / code-analyzer.
- Client / version / mode / model (resolved ID): Claude Code 2.1.347, subagent in auto mode, `claude-opus-5-5` (role default).
- Date: 2026-12-14, about 22:15 UTC.
- Change root / assignment: `openspec/changes/review-markdown-diffs` / Analysis 5, milestone tier.
- Task and requirement references: [tasks 2.3, 3.2 and 3.3](../tasks.md); [design decisions 2, 3 and 5](../design.md); [Passages in document order, Structured blocks and Move between rendered changes](../specs/markdown-diff-view/spec.md); [Second Windows trial](findings.md#second-windows-trial) for PM-005, PM-006, PM-007, PM-009 and PM-010.
- Scope and relevant neighboring paths: the 15 manifest files, mainly `ui/src/app/layout/diff-view/markdown-preview.ts`, `diff-view.ts`/`.html`/`.scss`, `markdown-block-view.*`, `markdown-inline-view.*`, `markdown-change-label.*`, `markdown-preview.spec.ts`, `ui/e2e/markdown-diff-view.spec.ts` and `docs/architecture.md`. Neighbors: `changed-words.ts` (source word marks) and the code view's overview in `diff-view.ts`.
- Baseline commit: `3eb2b871a8a1ada5387ab06e7aa608a91f733770`.
- Prior reports / rechecked findings: [Analysis 4](analysis-004.md) and earlier. ANALYSIS-006 is rechecked because its deferral condition ("revisit when changing word alignment") now applies.

### Identity before analysis

Command: `./scripts/review-identity.ps1 -Baseline 3eb2b871a8a1ada5387ab06e7aa608a91f733770 -Paths docs scripts src tests ui`.

```text
HEAD: 3eb2b871a8a1ada5387ab06e7aa608a91f733770
Baseline: 3eb2b871a8a1ada5387ab06e7aa608a91f733770
Paths: docs scripts src tests ui
Manifest (A added, M modified, D deleted, ? untracked):
  ? ui/src/app/layout/diff-view/markdown-change-label.scss
  ? ui/src/app/layout/diff-view/markdown-change-label.ts
  M docs/architecture.md
  M ui/e2e/markdown-diff-view.spec.ts
  M ui/src/app/layout/diff-view/diff-view.html
  M ui/src/app/layout/diff-view/diff-view.scss
  M ui/src/app/layout/diff-view/diff-view.ts
  M ui/src/app/layout/diff-view/markdown-block-view.html
  M ui/src/app/layout/diff-view/markdown-block-view.scss
  M ui/src/app/layout/diff-view/markdown-block-view.ts
  M ui/src/app/layout/diff-view/markdown-inline-view.html
  M ui/src/app/layout/diff-view/markdown-inline-view.scss
  M ui/src/app/layout/diff-view/markdown-inline-view.ts
  M ui/src/app/layout/diff-view/markdown-preview.spec.ts
  M ui/src/app/layout/diff-view/markdown-preview.ts
Tracked diff SHA-256: e901583f538e1cf5a9bb3d3d7672b580ae6b44ce116995dc3c1d446fcca91bf4
Untracked file SHA-256:
  3dbd17aab4909478ff2da33628547c7e659fbf59ccbaa412c211bcaa286e869f  ui/src/app/layout/diff-view/markdown-change-label.scss
  b862139a892608dd20964fa20828635e355fbda7870a8deb95434a9912f1c7ed  ui/src/app/layout/diff-view/markdown-change-label.ts
Summary: head=3eb2b87 baseline=3eb2b87 files=15 diff=e901583f538e untracked=2/d20475bfad60
```

### Identity after analysis

The same command, rerun after all probes:

```text
Summary: head=3eb2b87 baseline=3eb2b87 files=15 diff=e901583f538e untracked=2/d20475bfad60
```

It matches the before identity. This report lies outside the scoped paths.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Model unit tests | `npx ng test --watch=false --include src/app/layout/diff-view/markdown-preview.spec.ts` in `ui/` | 37 passed | Passed. The full interface suite was not rerun. |
| Model pairing (focus 3) | The current and baseline `markdown-preview.ts` bundled with the repository's esbuild into scratch storage. About 40 synthetic old/new pairs diffed with real `git diff --no-index -U1000000`, with system and global config isolated. The pairs cover list, quote and table ends and starts, blocks after containers, relabelled items, nested tasks, repeated sections, reordering and multi-line paragraphs. | Results in ANALYSIS-081 to 084 | The end and middle fixes work. One regression and related defects remain. |
| Simpler pairing feasibility | A scratch copy of `markdown-preview.ts` adds context-line anchoring and removes the container end rules and `sameItemText`. The unchanged spec ran against it with vitest. | 36 of 37 pass. Only the test that encodes the `sameItemText` split fails. It fixes ANALYSIS-081, ANALYSIS-082 and the nested duplication. | Feasibility evidence only, not a proposed patch. Scratch only. |
| Word grouping (focus 2) | Source inspection of `wordAlignment` and `tokenAlignment`. Model probes with emphasis, inline code, links, punctuation, CJK, nearby insertions, headings and table cells. | Offsets slice correctly through `sliceInlines`. A merged run keeps the em, code and link wrappers. A paired rewrite is one paragraph and one stop. | Correct offsets. Gaps in ANALYSIS-084 and 090. |
| Overview (focus 1) | Source inspection of the effect. An isolated Playwright probe (`--reporter=list`, output in a unique scratch path, scratch config) on the current Release build with a 1,500-stop generated document. | ANALYSIS-086 | No leak. Cleanup is correct for file and mode switches and destroy. Redundant remeasurement. No `ignoredMarkdownScrolls` or other leftover found under `ui/src`. |
| Overview duplication | Comparison with the code view's `overviewMarkers` (`diff-view.ts:131`) | The two share the `.diff-overview`/`.overview-marker` CSS and kind vocabulary. The code view computes from rows and Rendered from geometry. | Nothing further worth sharing. No finding. |
| Table and list presentation (focus 4) | Inspection of templates and SCSS. Playwright prose probe at 1440, 900 and 720 px. | `<wbr>` appears only in application templates; text uses interpolation only. No `innerHTML` or bypass in `diff-view/`. Copy excludes `<wbr>` and labels. | Safe. Break points leak into prose (ANALYSIS-085). The CSS markers and counters are simple, and the old `<li>` label that took part in `<ol>` numbering is gone. |
| Labels (focus 5) | `markdown-change-label.ts` against the block view and DiffView | The status mapping exists three times and the sign mapping twice | ANALYSIS-087. |
| Browser regression | `npx playwright test e2e/markdown-diff-view.spec.ts --grep "<7 cases>" --reporter=list --output=<unique scratch path>`, Windows Edge | 7 passed (27.2 s): structured blocks, navigation, fills and signs, eight-column table, list alignment, rewrite, overview | Passed. |
| Model performance | Node timing of `makeMarkdownPreview` on 1,000, 2,500 and 4,999-paragraph documents, three runs each, current against split-once | ANALYSIS-088 | Measured in Node, not in the browser worker. |
| Boundaries / whitespace | `node scripts/check-boundaries.mjs`; `git diff --check` | Both pass | Passed. |

Probe repositories were created through the e2e `Sandbox`, which isolates Git identity and configuration, and were disposed afterwards. The fixture started its own backend with a disposable data directory. Nothing touched a user repository, the default data folder, a native window, global configuration or a remote. Format verification, the Release build, .NET tests and the full browser suite were not run by this analyzer; QA 5 covers them.

## Findings

### ANALYSIS-081: An unchanged list becomes "Added" when the block after it is removed

- Severity: warning (regression introduced by this delta).
- Related task / requirement: 2.2, 2.3, 3.3. Passages in document order: unchanged context once, removed passages in place.
- Locations: `ui/src/app/layout/diff-view/markdown-preview.ts:223`–233 (the new `container` branch of `changedKind`) and 357–359 (`atContainerEnd` in `overlappingGapKey`).
- Observation: markdown-it includes a trailing blank line in a list's range when another block follows. Take the old document `# Plan / - one / - two / (blank) / Gone paragraph. / (blank) / Kept paragraph.` and delete the paragraph:
  - The deletion span starts at the new list's end, so the new list is marked changed.
  - The old list is unchanged and is never paired, and `classifyUnmatchedNew` turns the new list into Added.
  - `atContainerEnd` gives the list the removed paragraph's gap key, so the removal is placed before the list.

  The model gives `paragraph:removed*`, then `list:added*` with the same items, then `Kept`: 2 stops where the baseline had 1, in the wrong order. The browser probe on the current Release build shows `1 of 2`, with "Removed: Gone paragraph." first and the unchanged `UL` second as a filled stop. That stop has no sign or accessible name, because the list-level label was removed without a replacement. A removed heading after a list and a second adjacent list behave the same way (3 stops instead of 2).
- Proposed improvement and benefit: see ANALYSIS-082. The minimum local fix is to measure container ends without trailing blank lines before applying the end rule.
- Behavior-preservation risks: keep the end and middle append/remove cases the developer added and the table-row cases.
- Evidence type: measured model result with real Git kinds, and a measured browser probe.
- Verification / measurement plan: a unit case for a paragraph and a heading removed after a list followed by kept text. Expect one stop, a plain list and the removal after the list.
- Relationship: new. Caused by the pairing change the PM asked reviewers to examine.

### ANALYSIS-082: Edits at a block's edge still duplicate or mislabel unchanged text; anchoring by shared context lines would replace three special cases

- Severity: warning (pre-existing, same class, in the reopened 2.3 scope).
- Related task / requirement: 2.2, 2.3. Edit inside a paragraph; unchanged context once.
- Locations: `markdown-preview.ts:282`–339 (`matchBlocks` anchors only unchanged blocks by fingerprint), 223–233, 357–359 and 388–398.
- Observation: a block is paired only if it is unchanged on both sides or changed on both sides in one gap. Baseline and current behave the same here:
  - Appending or prepending a line to a hard-wrapped paragraph shows the whole paragraph as Added, unchanged words included.
  - Removing its last line shows the unchanged first line and then the entire old paragraph as Removed, so the same text appears twice.
  - A quote paragraph that grows by a lazy line is shown entirely as Added.
  - Removing the first list item or first quote paragraph still shows the surviving list or quote twice. The new rules exclude `span.newStart === range[0]`.
  - A rewritten only body row of a table shows the header row twice.
- Proposed improvement and benefit: after fingerprint anchoring, pair a compatible old block and new block when they contain the same surviving non-blank context line, mapped old to new through the spans. Require a unique owner on each side, and keep the gap matching for the rest. This follows design decision 2 ("use surviving context lines to anchor"). It lets `changedKind`'s container branch, `atContainerEnd` and `sameItemText` be deleted (about 20 lines). A scratch prototype of about 15 lines fixed every case above and ANALYSIS-081. It kept the end and middle cases and passed 36 of 37 existing model tests; the one failure is the test that encodes ANALYSIS-083's split.
- Behavior-preservation risks: a paragraph split into two has two owners and falls back. Ambiguous repeated text keeps occurrence order. Blank lines must not anchor. The ANALYSIS-001 to 004 regressions must keep passing.
- Evidence type: measured model results, baseline against current, plus the prototype run.
- Verification / measurement plan: unit cases for line append, prepend and remove in a paragraph, first item removal in a list or quote, a rewritten only table body row, and the ANALYSIS-081 case.
- Relationship: subsumes ANALYSIS-081's fix and supplies the alternative to ANALYSIS-083.

### ANALYSIS-083: `sameItemText` duplicates unchanged nested children and splits a nested task's state change

- Severity: warning (contradicts "unchanged context once". The PM flagged this trade-off for review).
- Related task / requirement: 2.2, 2.4, 3.2. Passages in document order; Nested tasks; PM-009.
- Locations: `markdown-preview.ts:311`, 317 and 388–398. Spec test "does not pair list items whose own text is unrelated…".
- Observation: relabelling `- Foo` to `- Bar` with three unchanged nested items shows a whole removed item and then a whole added item, so all three nested items appear twice (2 stops). For `- [ ] Alpha` → `- [ ] Omega` with nested `child a` checked, `child a` becomes a removed item under the old parent and an added item under the new one. The ☐→☑ state display and its `changed` stop are lost, and `child b` appears twice. The baseline kept the children once. Its only problem was the PM-009 symptom: an added paragraph inside the item had no bullet.
- Proposed improvement and benefit: pair the item by context (ANALYSIS-082 pairs these in the prototype). Then pair a 1:1 changed first paragraph inside a paired item, so `wordAlignment` shows `[-Foo][+Bar]` on the bullet line, or the whole old then new text for a rewrite. This gives one stop, one bullet, children once and the task state kept. Removing `sameItemText` removes 13 lines.
- Behavior-preservation risks: an item replaced by a different item that keeps the same nested children would read as a relabel. That is arguably correct. The PM-009 marker column must hold.
- Evidence type: measured model results, baseline, current and prototype.
- Verification / measurement plan: update the `sameItemText` test. Add a relabel case with nested children and a relabelled parent with a nested task check. Rerun the list alignment browser case.
- Relationship: depends on ANALYSIS-082. The PM decides whether to accept the duplication.

### ANALYSIS-084: Whether a rewritten paragraph is one stop depends on the 30% block-pairing threshold

- Severity: warning.
- Related task / requirement: 2.3, 3.3. Heavily rewritten paragraph ("at a single change stop"); design decision 4.
- Locations: `markdown-preview.ts:309`–311 (`score >= 0.3`) and 641–669 (`wordAlignment`).
- Observation: the 40% whole-rewrite rule runs only on paired blocks, and blocks pair only when at least 30% of their words are shared. So there are three bands:
  - Under 30% shared words, a rewrite is two unpaired blocks and two stops (`Ship the release candidate…` → `Ship every hotfix…`, or punctuation-only overlap).
  - From pairing up to 40% shared characters, it is one paragraph, old then new, one stop.
  - Above that, the edits stay inline.

  Headings of eight or more words behave the same. The new unit and browser fixtures pass because they share many "the" and "of" words.
- Proposed improvement and benefit: in a gap with exactly one changed old and one changed new block of the same leaf kind (paragraph, heading level, cell), pair them regardless of score. The existing whole-rewrite path then gives old then new at one stop. The view looks the same and the stop count is consistent.
- Behavior-preservation risks: ANALYSIS-004 is a 1-to-2 case and does not take this path. The 1:n and m:n ambiguity fallback is unchanged. Not prototyped.
- Evidence type: measured model results with real Git kinds.
- Verification / measurement plan: a unit case with under 30% shared words, expecting one stop and parts `[removed, added]`.
- Relationship: new. Complements PM-010.

### ANALYSIS-085: Separator break points apply to all prose, so ordinary words split at line ends

- Severity: warning (against PM-007's rule "only tokens longer than their column may break").
- Related task / requirement: 3.2; PM-007.
- Locations: `ui/src/app/layout/diff-view/markdown-inline-view.ts:14`–15; `markdown-inline-view.html:12` (`@default`, used for every text node).
- Observation: `segments()` inserts `<wbr>` after `/`, `_` and `.` before a letter or digit in every paragraph, heading, quote and list item, not only in cells. The probe paragraph mixed `Node.js`, `v1.25`, `and/or`, `snake_case` and `3.14`:
  - At 1440 px it split `snake_|case` and `Node.|js`.
  - At 900 px it split `and/|or` and `snake_|case`.
  - At 720 px it split 16 tokens.

  Each text node also becomes an `@for` with extra nodes.
- Proposed improvement and benefit: offer break points only in table cells, through an input set by the `table-cell` case or only for cells that are not `markdown-short-cell`.
- Behavior-preservation risks: keep separator breaks for long paths in cells and link destinations, and keep copy clean.
- Evidence type: measured browser probe (Range rectangles on each side of each `<wbr>`), current Release build, Windows Edge.
- Verification / measurement plan: add a prose paragraph with `Node.js` at a narrow width to the table browser case, and expect no split.
- Relationship: new.

### ANALYSIS-086: The overview effect remeasures and rebuilds its observers on every stop change

- Severity: suggestion.
- Related task / requirement: 3.3; PM-006.
- Locations: `ui/src/app/layout/diff-view/diff-view.ts:230`–268 (reads `this.open()`); `markdownScrolled` at 425.
- Observation: the effect depends on the whole `open()`, which changes with `markdownChangeIndex`. Every current-stop change disconnects and recreates both observers and remeasures. Measured on a 1,500-stop document:
  - 13 measurements during opening.
  - 60 measurements for 60 scroll steps.
  - 40 measurements for 20 Previous change clicks.
  - One measurement costs 5.1 to 6.6 ms with clean layout and 24 to 29 ms after invalidated layout (5 runs each, an in-page replica of the same reads).

  The reads run in rAF and are coalesced, so there is no thrash. Cleanup is correct.
- Proposed improvement and benefit: read the preview through `computed(() => this.open()?.markdownPreview)` (reference equality), so the effect reruns only for a new preview or view. The observers already cover reflow. This is a one-line dependency change and removes one O(stops) layout read per stop change.
- Behavior-preservation risks: a refresh replaces the preview and still remeasures. The mode and file switches go through the viewChild signals.
- Evidence type: measured counts and timings (Playwright probe, headless Edge). The user-visible benefit is a hypothesis.
- Verification / measurement plan: the existing overview case, plus a count of measurements per stop change (expect 0).
- Relationship: new.

### ANALYSIS-087: Change status and sign vocabulary is copied in three components

- Severity: suggestion.
- Related task / requirement: 3.2, 3.3; PM-005.
- Locations: `markdown-change-label.ts:17`–18; `markdown-block-view.ts:26`–32 (`label`, `sign`) and 53–55 (`shortCell` re-implements `inlineText`); `diff-view.ts:51`–54 (`markdownCurrentStatus`).
- Observation: the mapping from added, removed and otherwise to Added/+, Removed/− and Changed is written three times for words and twice for signs. `shortCell` rebuilds the model's `inlineText`.
- Proposed improvement and benefit: export `changeName` and `changeSign` from `markdown-change-label.ts`, and export and reuse `inlineText`. About 10 lines removed and one source for the wording.
- Behavior-preservation risks: none expected. Accessible names stay the same.
- Evidence type: source observation.
- Verification / measurement plan: build and the existing label and copy browser case.
- Relationship: new.

### ANALYSIS-088: Model construction is quadratic near the line limit because each block splits the whole source

- Severity: suggestion (pre-existing, outside the delta, measured).
- Related task / requirement: 2.5, 4.1. Safe and bounded preview; design decision 5.
- Locations: `markdown-preview.ts:174` and 176 (`source.split("\n")` per paragraph, heading and list item).
- Observation: three Node runs each on generated paragraph documents with one edit:

  | Paragraphs | Approximate size | Current | Source split once per side |
  | ---: | --- | --- | --- |
  | 1,000 | 2,000 lines, 110 KB | 73–120 ms | 32–81 ms |
  | 2,500 | 5,000 lines | 409–465 ms | 57–116 ms |
  | 4,999 | 10,000 lines | 1,950–2,391 ms, ends in the node-limit fallback | 105–176 ms |
- Proposed improvement and benefit: split each side once in `parseDocument` and slice the array. A 2-line change, about 20 times faster at the limit, keeping the 5-second worker budget safe on slower machines (hypothesis).
- Behavior-preservation risks: none. The slices are identical.
- Evidence type: measured in Node on Windows. Worker and browser timing were not measured.
- Verification / measurement plan: rerun the existing measurement browser case, and optionally add a many-block fixture.
- Relationship: new.

### ANALYSIS-089: The word tokenizer and common-subsequence table are copied from the source view

- Severity: suggestion.
- Related task / requirement: 2.3; design decision 2.
- Locations: `markdown-preview.ts:628` and 670–701 against `ui/src/app/layout/diff-view/changed-words.ts:26`–60.
- Observation: the token pattern is identical and the character-weighted LCS is the same apart from `Uint32Array` and the budget. Both have a "small share means whole replacement" rule with different definitions: `MIN_COMMON_SHARE = 1/3` against `MIN_SHARED_SHARE = 0.4` measured after grouping.
- Proposed improvement and benefit: export the tokenizer and a bounded LCS from `changed-words.ts` and keep the Markdown grouping and thresholds local. About 25 lines removed.
- Behavior-preservation risks: keep the source view's `Uint16Array` limit and 1,000-character cap, and its word tests.
- Evidence type: source observation.
- Verification / measurement plan: the existing `changed-words` and model specs.
- Relationship: related to ANALYSIS-006. Low priority.

### ANALYSIS-090: A changed link destination is silently dropped when other words in the paragraph also change

- Severity: warning (pre-existing; task 2.3 lists "links with changed destinations").
- Related task / requirement: 2.3. Formatting or destination only; design decision 2 ("never silently omit a change").
- Locations: `markdown-preview.ts:519`–522 (destinations are compared only when the visible text is identical) and 542–559.
- Observation: `See [the guide](old.md) for Monday details.` → `See [the guide](new.md) for Friday details.` produces `See the guide for [-Monday][+Friday] details.` with no destination excerpt. The baseline behaves the same.
- Proposed improvement and benefit: after word alignment, compare the destination excerpts of paired link nodes in order and attach `old …; new …` where they differ.
- Behavior-preservation risks: links added or removed with their label are already marked.
- Evidence type: measured model result.
- Verification / measurement plan: a unit case like the one above.
- Relationship: new.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-006 | `head=3eb2b87 … diff=e901583f538e` | `changedTextSpans` (`markdown-preview.ts:601`) and `alignPlainText` (606) still have no callers. They were edited in this delta to call `wordAlignment`. The guard at 685 is unreachable, so `tokenAlignment`/`wordAlignment` never return null and `mergeInline`'s fallback (543) is dead. `wrapperChange` (586) and `void oldCursor` (558) remain. `wordAlignment` and four constants are exported but unused elsewhere. | Still present. The deferral condition is met; about 45 lines can be removed. |
| PM-006 | same | The overview follows real geometry (browser case passes). Cleanup is correct and nothing is left over. | Structurally sound. ANALYSIS-086. |
| PM-007 | same | Table case passes, short cells stay on one line, break points are safe. | Table verified. Prose regression in ANALYSIS-085. |
| PM-009 | same | List alignment case passes. CSS markers and counters are simple. | Presentation verified. Model duplication in ANALYSIS-083. |
| PM-010 | same | Grouping bounds and offsets are correct, a paired rewrite is one stop, and the budget is kept. | Verified for paired blocks. ANALYSIS-084. |
| PM-005 | same | Fills, signs and status case passes. Labels stay out of copy. | Verified. ANALYSIS-087. |

The PM owns status in the ledger.

## Assessment and limitations

The presentation work for PM-005, PM-006, PM-007 and PM-009 is sound and safe. Repository content still reaches the DOM only as text and through application-owned elements.

The model-pairing delta fixes appended and end-removed items and rows. Its line-position rule also introduces ANALYSIS-081, a common-case regression, which I recommend resolving before acceptance. The cleanest route is ANALYSIS-082: anchoring by shared context lines follows design decision 2 and fixes long-standing paragraph-edge defects. It also removes the three special cases, including the `sameItemText` duplication in ANALYSIS-083. ANALYSIS-084, 085 and 090 are user-visible but bounded. ANALYSIS-086 to 089 and the ANALYSIS-006 recheck are optional.

Decision for the PM: whether ANALYSIS-083's duplication is an accepted trade-off.

Limitations:

- Windows only. macOS was not performed.
- Browser probes ran headless on Edge against the existing Release build, which was built after the last source edit.
- The Node timings are not worker or browser timings.
- No full suite, format check or Release build was run by this analyzer.
- The prototype was a feasibility check in scratch storage, not a reviewed patch.
- All scratch bundles, probes, Playwright output and sandbox repositories stayed outside the repository; the probe sandboxes were disposed.
- No product, test, planning or ledger file was changed, and nothing was committed.
