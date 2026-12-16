# Analysis report: review-markdown-diffs / Analysis 12

## Review target

- Reviewer / role: independent specialist / code-analyzer.
- Client / version / mode / model (resolved ID): Claude Code 2.1.347, subagent in auto mode, `claude-opus-5-5`.
- Date: 2026-12-15, probes finished 18:30 UTC.
- Change root / assignment: `openspec/changes/review-markdown-diffs` / Analysis 12, recheck of ANALYSIS-181 to 183 and PM-017 to 021 before push and merge.
- Task and requirement references: [tasks 2.3, 2.4, 3.2 and 3.3](../tasks.md); [design decisions 2 and 4](../design.md); [Passages in document order, Structured blocks, Move between rendered changes](../specs/markdown-diff-view/spec.md).
- Scope and relevant neighboring paths: `markdown-preview.ts`, `markdown-preview.spec.ts`, `markdown-block-view.*`, `markdown-inline-view.*` and `diff-view.{ts,html,scss}` in `ui/src/app/layout/diff-view/`, and the Rendered Markdown diff paragraph of `docs/architecture.md`. The browser spec is not part of the target.
- Baseline commit: `2a9c64850837bcc150e709164fc741c0854665ec`. Its `ui/src` equals `c683f97`, which is called "before" below. "Build 20" is the target of Analysis 11.
- Prior reports / rechecked findings: [Analysis 11](analysis-011.md), [ledger](findings.md#build-21).

### Identity before analysis

Command: `./scripts/review-identity.ps1 -Baseline 2a9c648 -Paths docs scripts src tests ui/src`.

```text
HEAD: 2a9c64850837bcc150e709164fc741c0854665ec
Baseline: 2a9c64850837bcc150e709164fc741c0854665ec
Paths: docs scripts src tests ui/src
Manifest (A added, M modified, D deleted, ? untracked):
  M docs/architecture.md
  M ui/src/app/layout/diff-view/diff-view.html
  M ui/src/app/layout/diff-view/diff-view.ts
  M ui/src/app/layout/diff-view/markdown-block-view.html
  M ui/src/app/layout/diff-view/markdown-block-view.scss
  M ui/src/app/layout/diff-view/markdown-block-view.ts
  M ui/src/app/layout/diff-view/markdown-inline-view.scss
  M ui/src/app/layout/diff-view/markdown-preview.spec.ts
  M ui/src/app/layout/diff-view/markdown-preview.ts
Tracked diff SHA-256: 427de97fd21fd2ebbe0ec9662cbe640af6113ff6e6c033de6f330ed8d69e05c6
Untracked file SHA-256:
Summary: head=2a9c648 baseline=2a9c648 files=9 diff=427de97fd21f untracked=0/e3b0c44298fc
```

### Identity after analysis

The same command gives the same summary line:

```text
Summary: head=2a9c648 baseline=2a9c648 files=9 diff=427de97fd21f untracked=0/e3b0c44298fc
```

## Verdict

**I found no reason to block the merge.** Both critical findings are fixed, and no generated document is left without a change. Five smaller defects remain. None loses work, and only ANALYSIS-193 still hides a difference, in a very rare input.

**One decision is needed, on ANALYSIS-192.** The approved scenario "Renumbered list" does not hold for a numbered list with blank lines between one-paragraph items: there, one inserted item marks every item. My earlier "verified" for QA-104 in Analysis 10 was too broad, because I tested the insertion only in lists without blank lines.

| New finding | Severity | Blocks the merge | Likelihood in ordinary documents |
| --- | --- | --- | --- |
| ANALYSIS-191 The final-newline note can land on the wrong passage | warning | No | Low to moderate: the last block is a list or quote and the final newline changed together with another passage |
| ANALYSIS-192 Renumbering marks too much in some lists | warning | No, if the user or PM accepts it | Low to moderate, see the finding |
| ANALYSIS-193 Moved spaces around `>` can still disappear | warning | No, known limitation | Very low |
| ANALYSIS-194 `design.md` says that no scroll flag is needed | suggestion | No, one sentence | Not a runtime matter |
| ANALYSIS-195 Some look-alike code versions get no note | suggestion | No, known limitation | Very low |

## Correction to Analysis 11

The random source of my Analysis 11 generator repeated itself. Its 28,000 documents held only about 760 different ones, so the counts in its two tables are far too high. Its conclusions stand: the direct inputs prove each finding. I replaced the random source and ran all versions again. The numbers below count different documents only.

## Analysis performed

All probes ran on Windows only, in Node 24.13.0, on copies in a disposable folder outside the repository, with synthetic documents.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Analysis 11 reproductions | The same inputs, line kinds from real `git diff --no-index` with isolated configuration | Re-verification | |
| Single edits | 19,961 different documents, four versions | Table 1 | Whitespace-only lines are more frequent than in real documents |
| Renumbering with a second edit | 2,132 documents | Table 1 | |
| Renumbering alone | Lists of 3, 5 and 12 items, with and without blank lines, a second paragraph and quotes; insert at the top, insert third, delete second; real Git diffs | ANALYSIS-192 | |
| Final newline | 1,152 combinations of 12 last blocks, and 15,000 generated pairs with 0–1 edits and added or removed endings | ANALYSIS-191 | Generated pairs may repeat |
| View | The real templates compiled in the scratch folder and drawn in jsdom | ANALYSIS-183, PM-018 | No style sheets, no browser |
| Scroll rule | Source reading, and a one-dimensional model of the three methods: 20,000 random sequences of presses, file openings, resizes, late events and user scrolls, with three alternatives | Table 2 | A model, not a browser |
| Unit spec | `markdown-preview.spec.ts` on a scratch copy of the target | 157 of 157 pass | Not the project's test run |

Table 1. Documents that hide an edit:

| | Before | Build 20 | Target |
| --- | ---: | ---: | ---: |
| One edit, no stop at all, rendering differs (of 19,961) | 0 | 145 | **0** |
| One edit, no stop at all, rendering the same | 0 | 862 | **0** |
| Edit beside renumbering adds no mark (of 2,132) | 628 | 266 | 57 |

The last 57 are not hidden changes. In 37 the edited line has text; the block is already marked for another reason, and where it is a table its note shows the edit. In 20 spaces were added to a blank line whose neighbors moved with the number.

Table 2. Scroll model:

| Rule | Lost presses, no user scroll | Selection not in view after a user scroll (about 300,000) |
| --- | ---: | ---: |
| Without the new check | 6,383 | 67 |
| Target (`revealedTop`) | 0 | 69 |
| Ignore while a reveal is pending | 0 | 67 |
| Counter for two frames, as `ignoredAnchorScrolls` | 0 | 67 |

## Findings

### ANALYSIS-191: The final-newline note can land on the wrong passage

- Severity: warning. Does not block. The wrong placement existed before; PM-018 fixed it only for a last shared paragraph or heading.
- Related task / requirement: 2.3; PM-018; "A passage marked Changed whose rendering looks the same in both versions SHALL carry a concise note".
- Locations: `ui/src/app/layout/diff-view/markdown-preview.ts`, `addEndingDifference`: the loop `if (root[i].change)` and the test `root[before].change === "changed"`.
- Observation: a list or quote whose last paragraph changed has no mark of its own, only its child has. The search skips it.

  | Old, no final newline | New, final newline | Note is shown on | Passage it explains |
  | --- | --- | --- | --- |
  | `one`, then `- a` | `two`, then `- a` | the edited paragraph `two` | the item `a`, which is marked Changed without explanation |
  | `- a` | `- a`, then `new text` | the added paragraph | the item `a`, as above |

  The same happens with a quote. With a table or code block last, and with both added and removed passages at the end after an unchanged paragraph, the note gets its own passage. It was never lost: shown exactly once in all 1,152 combinations.
- Likelihood: low to moderate. An editor that adds a final newline on save triggers it when the file ends in a list. The note's text is true for the document, so the reader is puzzled rather than misled.
- Proposed improvement and benefit: use the existing `hasChange(...)` in both tests. The note then becomes its own passage after the list. A scratch version passes all 157 spec cases and reduces passages that end neither file from 453 to 50 in 15,000 generated pairs.
- Behavior-preservation risks: one more stop in these documents.
- Evidence type: measured model results.
- Verification / measurement plan: one unit case with the first row.
- Relationship: PM-018.

### ANALYSIS-192: Renumbering marks too much in some lists

- Severity: warning. Nothing is hidden, and every case has no more stops than before. It contradicts the approved scenario "Renumbered list" ("the inserted item is the only change in the list").
- Related task / requirement: 2.3, 2.4; QA-104.
- Locations: `markdown-preview.ts`, `matchBlocks` (pairing inside one diff gap) and `residualSourceNote` in `pairBlocks`.
- Observation:
  1. **Blank lines between one-paragraph items.** The blank lines survive as context, so each gap holds one old and one new item, and they are paired by position. Inserting at the top of 5 items gives 5 stops (before 6) and of 12 items 12 stops (before 13). The reader sees false replacements such as `Install the tools` to `Read the guide`. Deleting the second of 12 gives 10 stops. Build 20 is the same.
  2. **A table in an item whose number gains a digit** is marked with a note that shows only moved indentation. One extra stop. Build 20 is the same.
  3. **Whitespace-only separator lines that do not move in an item that goes from 9 to 10.** This is the case the developer reported. One extra stop per list, only for the item that gains the digit and only if it has a second paragraph, with a note that explains it.
- QA-104 holds for lists without blank lines between items, and for items with several paragraphs and empty separator lines: 1 stop for 3, 5 and 12 items.
- Likelihood: case 1 is the one that matters. This repository's own Markdown has 73 numbered lists with at least two items, and none uses that layout; other authors do use it. Cases 2 and 3 are rare.
- Proposed improvement and benefit: accept all three for this merge, say so in the known limitations, and take case 1 as its own change. It is not a small patch: my scratch version (pair numbered items by equal comparison text first, about 20 lines) gives 1 stop, but it fails the existing case for a moved item.
- Behavior-preservation risks: none if accepted. The scenario text is then wider than the behavior, so the PM should narrow it or get the user's agreement.
- Evidence type: measured model results with real Git diffs.
- Verification / measurement plan: none if accepted.
- Relationship: QA-104; same area as the deferred ANALYSIS-178.

### ANALYSIS-193: Moved spaces around `>` can still disappear

- Severity: warning. Zero changes are shown for a changed document, but only in a very rare input. Does not block.
- Related task / requirement: 2.3; design decision 2.
- Locations: `markdown-preview.ts`, `comparableLines`: `gaps` records only whether there are spaces at each place, and their total is compared.
- Observation: when a space moves from one side of a `>` to the other and both sides keep at least one, the text is equal. In a fence, ` >  x` to `  > x` gives 0 stops; before, 1. The same holds for `>  > x` to `> >  x` in quoted code.
- Likelihood: very low. The reported inputs of ANALYSIS-182 are fixed.
- Proposed improvement and benefit: no code. Add it to the accepted differences in `docs/architecture.md`, which now says that there are two.
- Evidence type: measured model results.
- Relationship: remainder of ANALYSIS-182, case 1.

### ANALYSIS-194: `design.md` says that no scroll flag is needed

- Severity: suggestion. Does not block.
- Related task / requirement: 3.3; design decision 4.
- Locations: [design decision 4](../design.md): "so no timer or scroll flag is needed"; `diff-view.ts`, `revealedTop`.
- Observation: PM-020 showed that this reasoning fails when a scroll event arrives late, and the code now has such a flag.
- Proposed improvement and benefit: the PM corrects the sentence.
- Evidence type: source observation.
- Relationship: PM-020.

### ANALYSIS-195: Some look-alike code versions get no note

- Severity: suggestion. Does not block.
- Related task / requirement: 2.3; PM-017.
- Locations: `markdown-preview.ts`, `visibleCode`.
- Observation: the function counts a tab as four spaces. No style in `ui/src` sets `tab-size`, so a browser draws a leading tab as eight. A tab replaced by eight spaces therefore looks the same and gets no note, and a tab replaced by four spaces looks different and gets one. Non-breaking spaces replaced by spaces also get no note. The block is marked with both versions in every case.
- Likelihood: very low; the extra note does no harm.
- Proposed improvement and benefit: accept it.
- Evidence type: measured model results; the width is a source observation.
- Relationship: PM-017.

## Re-verification

Target for all rows: `diff=427de97fd21f`.

| Finding ID | Independent evidence | Outcome |
| --- | --- | --- |
| ANALYSIS-181 | All reproductions give a stop with a note. Trimming a quote, a list and a fence in one document gives 3 stops, as before. 0 of 19,961 documents without a stop | Verified |
| ANALYSIS-182, cases 1 and 2 | `> x` to ` >x`, the quoted form, and non-breaking spaces in code and in a continued line each give a stop | Verified; remainder ANALYSIS-193 |
| ANALYSIS-183 | The drawn view shows `npm i` for an added and a removed code block, and the code of a file that only gains a final newline. The note is elsewhere | Verified |
| PM-017 | Trailing spaces and whitespace-only lines: both versions and a note. Changed visible code, also together with trimmed spaces: no note | Verified; exceptions ANALYSIS-195 |
| PM-018 | The note is on the last paragraph or heading when a paragraph, list or code block is appended or removed, and is never lost | Verified for paragraphs and headings; ANALYSIS-191 for lists and quotes |
| PM-019 | Code versions carry no separator. Changed words in a paragraph, a list item and a table cell still do | Verified in the model; the drawing is for QA |
| PM-020 | No lost press in the model | Verified in the model, see below |
| PM-021 | The document has `tabindex="0"` and keeps its accessible name | Verified by source |
| QA-104 | See ANALYSIS-192 | Holds except for the three cases there |

**PM-020, stale states.** I found no state that wrongly blocks a user's scroll or brings the jump back:

- **File or tab switch, refresh, return from Source:** each one reveals a change and sets the position again. Until then, an old position can only ignore an event at exactly that position.
- **Resize:** a scroll to any other position clears the value.
- **Document that cannot scroll, or a reveal that moves nothing:** the value is the current position, where the current change is already in view.
- **Several reveals before the first event:** the handler reads the position at the time of the event, which is that of the last reveal.
- **User scroll of less than one pixel:** ignored until the next event. It explains most of the small difference in the first model run and has no practical effect.

**Simpler mechanism.** `restoreGeneration` cannot do it alone, because the handler does not know which scroll caused an event. `ignoredAnchorScrolls` gives the same result in the model, but it relies on the event arriving within two frames, and late events are the reported problem. `revealedTop` is equally small and has no timing assumption, so I would keep it.

**Architecture text.** The paragraph agrees with the code, except that it counts two accepted differences (ANALYSIS-193).

## Assessment and limitations

Recommendation: merge is possible after the decision on ANALYSIS-192. If the developer opens the model again for another reason, ANALYSIS-191 is worth taking along. The others need at most one sentence of documentation each.

Limits of this analysis:

- Windows only; nothing was run on macOS or in WebKit. The scroll rule was tested in a model that assumes late events, not in a browser.
- No browser, build, format check or project suite was run, because the developer used the checkout.
- The open question why a note element is drawn again during the WebKit test is not part of this analysis. A product fix for it needs its own review.
- The only write in the repository was this report.
