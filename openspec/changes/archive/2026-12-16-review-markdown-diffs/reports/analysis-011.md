# Analysis report: review-markdown-diffs / Analysis 11

## Review target

- Reviewer / role: independent specialist / code-analyzer.
- Client / version / mode / model (resolved ID): Claude Code 2.1.347, subagent in auto mode, `claude-opus-5-5`.
- Date: 2026-12-15, finished 16:54 UTC.
- Change root / assignment: `openspec/changes/review-markdown-diffs` / Analysis 11, recheck of ANALYSIS-171 to 177 before push and merge.
- Task and requirement references: [tasks 2.3, 2.4 and 3.2](../tasks.md); [design decision 2](../design.md); [Passages in document order, Structured blocks](../specs/markdown-diff-view/spec.md).
- Scope and relevant neighboring paths: `markdown-preview.ts`, `markdown-block-view.{ts,html,scss}`, `markdown-inline-view.{ts,html,scss}` and `markdown-preview.spec.ts` in `ui/src/app/layout/diff-view/`, and the Rendered Markdown diff paragraph of `docs/architecture.md`. Neighbors read: `with-diff.ts`, `diff-rows.ts`, `PatchParser.cs`.
- Baseline commit: `2a9c64850837bcc150e709164fc741c0854665ec`. Its `ui/src` equals `c683f97`, which is called "before" below.
- Prior reports / rechecked findings: [Analysis 10](analysis-010.md), ANALYSIS-171 to 177. ANALYSIS-178 is deferred and was not rechecked.

### Identity before analysis

Command: `./scripts/review-identity.ps1 -Baseline 2a9c648 -Paths docs scripts src tests ui`.

```text
HEAD: 2a9c64850837bcc150e709164fc741c0854665ec
Baseline: 2a9c64850837bcc150e709164fc741c0854665ec
Paths: docs scripts src tests ui
Manifest (A added, M modified, D deleted, ? untracked):
  M docs/architecture.md
  M ui/e2e/markdown-diff-view.spec.ts
  M ui/src/app/layout/diff-view/markdown-block-view.html
  M ui/src/app/layout/diff-view/markdown-block-view.scss
  M ui/src/app/layout/diff-view/markdown-block-view.ts
  M ui/src/app/layout/diff-view/markdown-inline-view.scss
  M ui/src/app/layout/diff-view/markdown-preview.spec.ts
  M ui/src/app/layout/diff-view/markdown-preview.ts
Tracked diff SHA-256: 68a3af590965bb749738c75024db948ea6778c65c4f5603969e1e11e620d3159
Untracked file SHA-256:
Summary: head=2a9c648 baseline=2a9c648 files=8 diff=68a3af590965 untracked=0/e3b0c44298fc
```

### Identity after analysis

The same command gives the same tracked diff hash and summary line:

```text
Summary: head=2a9c648 baseline=2a9c648 files=8 diff=68a3af590965 untracked=0/e3b0c44298fc
```

## Verdict

**Do not merge this target yet.** Every input that Analysis 10 reported is fixed, but a changed document can still show "0 of 0". Removing trailing spaces from a separator line in a list or a quote, or from an empty line in a code block, is enough. Version `c683f97` marks all of these, so this is a regression from the same comparison rule.

| New finding | Severity | Blocks the merge | Likelihood in ordinary documents |
| --- | --- | --- | --- |
| ANALYSIS-181 Changes to whitespace-only lines disappear | critical | Yes | Moderate: any editor or formatter that trims trailing spaces |
| ANALYSIS-182 Four rarer differences still disappear | warning | No on its own; two go away with the fix for 181 | Very low |
| ANALYSIS-183 The final-newline note replaces the code of a code block | critical | Yes | Low to moderate: the file had no final newline and its last change is a code block |

Both blocking corrections are small. A scratch version with both passes the whole model spec.

## Analysis performed

All probes ran on Windows only, in Node 24.13.0, on copies in a disposable folder outside the repository, with synthetic documents.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Analysis 10 reproductions and own direct inputs | About 60 pairs through both versions, line kinds from real `git diff --no-index -U1000000` with isolated configuration | Findings and re-verification | |
| Single edits | Own generator, 28,000 documents: numbered, bullet, loose and nested lists, quotes, tables, task boxes, fences, tabs, trailing spaces, 20 kinds of edit. Line kinds come from a line comparison written for the probe | Table 1 | Whitespace-only lines are more frequent than in real documents, so the counts are not a rate |
| Renumbering together with a second edit | Own generator, 1,864 documents: an item inserted at the top or a shifted start, plus one edit in another item, a quarter of them inside a quote | Table 2 | |
| View | The real templates and components, compiled with the Angular compiler in the scratch folder and drawn in jsdom | ANALYSIS-183; 175 and 177 | No style sheets, no browser |
| Unit spec | `markdown-preview.spec.ts` on scratch copies, once on the target model and once on the scratch corrections | 148 of 148 pass on each | Not the project's test run, which QA owns |
| Cost | One document of 1,500 renumbered items, three runs | 661–891 ms, before 1,498–1,663 ms | Node, while QA used the machine |

Table 1. Documents with one edit and no stop at all:

| | Before | Target | Scratch correction |
| --- | ---: | ---: | ---: |
| Rendered output differs | 0 | **309** | 0 |
| Rendered output is the same | 0 | **1,085** | 0 |

All 1,394 edit a line that holds only whitespace, or only quote signs and whitespace. The target had no block marked Changed without a mark or note, no note with two equal sides, no `N.` in an excerpt, and no numbered item without a number.

Table 2. Documents where the second edit leaves no trace next to the renumbering:

| | Before | Target | Scratch correction |
| --- | ---: | ---: | ---: |
| Of 1,864 | 498 | 139 | 15 |

All 139 are again whitespace-only lines. In the remaining 15, a blank line received spaces in front of a block whose indentation also moved with the number.

## Findings

### ANALYSIS-181: Changes to whitespace-only lines disappear

- Severity: critical. Blocks the merge. Regression from Build 19, kept on purpose in Build 20.
- Related task / requirement: 2.3, 2.4. Breaks Formatting or destination only ("only Markdown punctuation or invisible whitespace changes ... the affected location is marked"), Code blocks ("with indentation intact") and design decision 2 ("Never silently omit a change otherwise").
- Locations: `ui/src/app/layout/diff-view/markdown-preview.ts:285`–286 (`const indent = rest === "" ? 0 : spaces - column;`), used at 664 (`sameSource`).
- Observation: a line without text gets the same comparison text whatever spaces it holds. The block therefore counts as unchanged, and no residual is added because the line lies inside a block. Each of these changes alone gives zero stops; before, each gave one:

  | Change | Old | New |
  | --- | --- | --- |
  | Separator between list items | `- a`, two spaces, `- b` | `- a`, empty line, `- b` |
  | Separator in a quote | `> a`, `> ` with a trailing space, `> b` | `> a`, `>`, `> b` |
  | Empty line in a fence or in indented code | two or four spaces | none, or a different count |

  One document with the three edits together (quote, numbered list, fence) goes from 3 stops to 0. In code the shown text differs, and the reader is still told that there is nothing to review. Next to another change the loss is silent: a list separator trimmed beside an edited paragraph gives 1 stop instead of 2. The same line with a tab is marked correctly.
- Likelihood: moderate. Many editors trim trailing spaces on save, and `> ` with a trailing space is a common separator. A commit that only trims shows "0 of 0".
- The developer's safety net does not catch it. Its whitespace-only case is a line between top-level paragraphs, which takes the residual path. The comment at 285 and the architecture text do not name this exception.
- Proposed improvement and benefit: set indentation aside only where the text column really differs. Two lines are the same when they are equal as written, or when their normalized text is equal and either both start an item or their columns differ. The scratch version compares the stored column per line, about 8 lines, and also fixes the first two cases of ANALYSIS-182.
- Behavior-preservation risks: a separator whose spaces changed is now a stop with a note ("(blank, 2 spaces)" against "(blank)"), as the spec asks. Renumbering with moved indentation stays unmarked.
- Evidence type: measured model results.
- Verification / measurement plan: three cases in the existing safety-net table: list separator, quote separator, whitespace-only line in a fence.
- Relationship: same root cause as ANALYSIS-171.

### ANALYSIS-182: Four rarer differences still disappear

- Severity: warning. Breaks the central rule, but needs inputs the user is unlikely to meet. Does not block on its own.
- Related task / requirement: 2.3, 2.4; design decision 2.
- Locations: `markdown-preview.ts:283`–288 (leading characters counted, not compared), 280 (task box).
- Observation: each gives zero stops now and one before.
  1. In code, `> x` to ` >x`: the spaces around a leading `>` are only added up. The shown code changes. In a quote, `> > x` to `>  >x` inside a fence does the same.
  2. Leading non-breaking spaces replaced by the same number of spaces, in code or in a continued paragraph line.
  3. A box inside code that starts on the item's first line, for example `1)     [ ] x` to `1)     [x] x` (five spaces).
  4. `- [x]` to `- [X]`. The meaning and the rendering are the same.
- Proposed improvement and benefit: 1 and 2 are fixed by the correction for ANALYSIS-181. Accept 3 and 4 as one line in the known limitations; they do not justify code.
- Behavior-preservation risks: none found beyond those of 181.
- Evidence type: measured model results.
- Verification / measurement plan: none beyond ANALYSIS-181.
- Relationship: remainder of ANALYSIS-171 (1, 2) and ANALYSIS-172 (3, 4).

### ANALYSIS-183: The final-newline note replaces the code of a code block

- Severity: critical by the rule for omitted source differences. Blocks the merge. Present in `c683f97` too, so not a regression, but the correction for ANALYSIS-176 lists `code` as a kind that can carry the note.
- Related task / requirement: 2.3, 2.4. Breaks Code blocks ("the old and new code are readable") and Added or removed passages.
- Locations: `markdown-preview.ts:576` (`["paragraph", "heading", "code", "other"]`); `markdown-block-view.html`, `code` case: it draws `block.text` only when the block has no inline parts.
- Observation: an added, removed or otherwise unedited code block has no inline parts. The note becomes the only one, so the view draws the note instead of the code. With the real templates:

  ````text
  old file: "# T / (blank) / text", no final newline
  new file: the same, then a fenced block with "npm i", final newline
  shown:    + Added   New version   old ending: no final newline; new ending: final newline
  expected: + Added   npm i         (and the note)
  ````

  `npm i` is shown nowhere. A code block removed from the end of the file is lost in the same way, and a file that ends in a code block and only gains a final newline shows the note in place of its code. An edited code block keeps both versions, and the same addition without a newline change is shown correctly.
- Likelihood: low to moderate. It happens every time a code block is the last changed passage and the final newline changed, for example when a command is appended to a file that had no final newline.
- Proposed improvement and benefit: remove `"code"` from the list at 576. The note then becomes its own passage, as for lists, quotes and tables, and the code is drawn.
- Behavior-preservation risks: one more stop in these documents. All 148 spec cases pass with this and the correction for 181.
- Evidence type: measured result, model and real templates.
- Verification / measurement plan: one unit case that a code block never carries the ending note.
- Relationship: ANALYSIS-176.

## Re-verification

Target for all rows: `diff=68a3af590965`.

| Finding ID | Independent evidence | Outcome |
| --- | --- | --- |
| ANALYSIS-171 | Tab-indented code in numbered and bullet lists, tab-indented code blocks, tabs to spaces, a lost continuation indent and `> > x` to `>>  x` all give one stop. No generated document with a tab edit on a line with text is without a stop | Reported inputs verified. The rule still hides other whitespace: ANALYSIS-181 (blocking) and 182 |
| ANALYSIS-172 | A ticked empty box gives one stop with a child, with a paragraph, in a quote and in a numbered list | Verified. Rare remainder in ANALYSIS-182 |
| ANALYSIS-173 | Excerpts show the real number, delimiter, ticked box and indentation, also with a number that gains a digit. No `N.` in 28,000 documents | Verified |
| ANALYSIS-174 | Bold cell, inline code to bold, changed link and changed image stay their own stop, also in a re-aligned table, in a quote and in a list whose number gains a digit. The note starts at the first such row | Verified |
| ANALYSIS-175 | The split list shows 4, 5, 6 in the model and in the drawn view. Every numbered item in the generated documents has a number | Verified |
| ANALYSIS-176 | A re-aligned table, a number-only list and a quote each get a separate ending passage | Verified for the reported kinds. The kept `code` kind hides code: ANALYSIS-183 (blocking) |
| ANALYSIS-177 | The drawn task shows the old and new image source. Trailing tab and space differ in notes and excerpts. No note with two equal sides in 28,000 documents | Verified |

Regression: apart from ANALYSIS-181 and 182 I found none.

## Assessment and limitations

Architecture text: two statements do not match the code. "The indentation that moves with the item's text column (... never a space the number does not explain)" is wrong for whitespace-only lines (181) and for spaces around a leading `>` (182). "A final-newline difference is attached only to a passage that draws its own text" is wrong in effect for code blocks (183). Both become true with the two corrections, so the text needs no change. The rest of the paragraph agrees with the code.

Recommendation: one short round with the corrections for ANALYSIS-181 and 183 and their four unit cases, then a recheck of these two IDs with the same generators.

Known limitations, no finding raised:

- An item whose first child starts on the same line (`9. - a`) is marked when its number gains a digit, although only the number changed. It is marked too much, not hidden.
- When the table's note starts at a row far down, a changed column alignment above it is covered only by "25 earlier lines not shown". Before, it was not mentioned at all.
- When the last changed passage is inside a list, the ending note can go to an earlier changed paragraph. This was so before.

Limits of this analysis:

- Windows only; nothing was run on macOS.
- No browser, build, format check or project suite was run, because QA used the checkout at the same time. The new gap before an excerpt was read in the style sheet only.
- The only write in the repository was this report.
