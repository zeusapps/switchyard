# Analysis report: review-markdown-diffs / Analysis 6

## Review target

- Reviewer / role: independent specialist / code-analyzer.
- Client / version / mode / model (resolved ID): Claude Code 2.1.347, subagent in auto mode, `claude-opus-5-5` (role default, no override).
- Date: 2026-12-15, 08:36 to 08:43 UTC.
- Change root / assignment: `openspec/changes/review-markdown-diffs` / Analysis 6, milestone tier, Build 14 fix round.
- Task and requirement references: [tasks 2.2 to 2.4, 3.2 and 3.3](../tasks.md); [design decisions 2, 3 and 5](../design.md); [Passages in document order, Structured blocks and Move between rendered changes](../specs/markdown-diff-view/spec.md); [ledger from the second Windows trial](findings.md#second-windows-trial).
- Scope and relevant neighboring paths: the 15 manifest files, mainly `ui/src/app/layout/diff-view/markdown-preview.ts`, its spec, `markdown-block-view.*`, `markdown-inline-view.*`, `markdown-change-label.*`, `diff-view.*`, `ui/e2e/markdown-diff-view.spec.ts` and `docs/architecture.md`. Neighbor: `ui/src/app/core/markdown-preview-service.ts` (the five-second limit).
- Baseline commit: `3eb2b871a8a1ada5387ab06e7aa608a91f733770`.
- Prior reports / rechecked findings: [Analysis 5](analysis-005.md), [Analysis 1](analysis-001.md); ANALYSIS-006, 081 to 085, 090, PM-005 to PM-007, PM-009 to PM-012, QA-081, QA-083.

### Identity before analysis

Command: `./scripts/review-identity.ps1 -Baseline 3eb2b871a8a1ada5387ab06e7aa608a91f733770 -Paths docs,scripts,src,tests,ui`.

```text
HEAD: 4efdacb896e346bdc6e3a3571b537a31ccddaf23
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
Tracked diff SHA-256: 34d2f7ef9e0f6f851bb774a645ca7d7c2db8f615ce45bc84daa1cfdfbcb421e4
Untracked file SHA-256:
  3dbd17aab4909478ff2da33628547c7e659fbf59ccbaa412c211bcaa286e869f  ui/src/app/layout/diff-view/markdown-change-label.scss
  b862139a892608dd20964fa20828635e355fbda7870a8deb95434a9912f1c7ed  ui/src/app/layout/diff-view/markdown-change-label.ts
Summary: head=4efdacb baseline=3eb2b87 files=15 diff=34d2f7ef9e0f untracked=2/d20475bfad60
```

### Identity after analysis

```text
Summary: head=4efdacb baseline=3eb2b87 files=15 diff=34d2f7ef9e0f untracked=2/d20475bfad60
```

It matches the before identity and the expected value.

## Analysis performed

All probes ran on Windows only, in Node 24.13.0, against read-only copies in a disposable folder outside the repository. "Baseline" is the model at `3eb2b87`.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Existing model spec | A copy of `markdown-preview.spec.ts` bundled with esbuild and run through a small scratch runner over the repository's `@vitest/expect` | 45 of 45 pass on the target | Not the project's own test run, which QA 6 owns |
| Pairing (questions 1 and 2) | About 40 synthetic pairs. Line kinds from real `git diff --no-index -U1000000` with system and global configuration isolated. Baseline and target compared. | ANALYSIS-101 to 106 | Three defects in the new pairing core |
| Pairing invariants | Generated documents with unique words (lists, tasks, nested items, paragraphs, tables, headings) and one to three line edits; 3,031 documents with a change. Line kinds built directly from the edits. | See the table under ANALYSIS-101 | Rates describe generated input, not real documents |
| Simpler rule (questions 3 and 5) | Two scratch prototypes run through the same spec copy, probes and generator | ANALYSIS-101, 103 and 107 | Feasibility evidence only, not a proposed patch |
| Cost (question 4) | Node timing, three runs each, same paragraph documents as Analysis 5 plus large single gaps | ANALYSIS-107 | Node, not the browser worker |
| ANALYSIS-006 dead code | Symbol search over `ui/src`, `ui/e2e` and `docs`; source inspection | No definition or caller left | Confirmed; small leftovers in ANALYSIS-108 |
| Presentation | Inspection of templates and SCSS | Re-verification table | No browser run. Rendered geometry belongs to QA 6. |
| Test duplication | Reading the model spec and the two new browser cases | ANALYSIS-109 | |

No build, suite or browser ran in the checkout. No user repository, default data folder, global configuration or remote was touched. The scratch folder was deleted.

## Answers to the assigned questions

1. **Does context pairing match design decision 2?** `pairByContext` does. The older fingerprint pass that runs before it does not, and it spoils the result: every list item has the same fingerprint, so untouched items pair with their neighbors (ANALYSIS-101, critical). Order is also wrong when a removed item sits next to a similarity-paired one (ANALYSIS-102). In the generated documents no changed text was omitted. Probes did find omitted link destinations and formatting changes (ANALYSIS-104 to 106).
2. **Is the lone-pair rule sound?** The rule is. It is not what the code does: a leftover guard cancels lone pairs when two gaps share the same words (ANALYSIS-103). Two accepted edges remain. An unrelated deletion and addition in one place read as one old-then-new paragraph, in order. If a heading and paragraph are swapped in one gap with no blank line between them, the old heading shows before the older paragraph; blank context lines normally split such gaps.
3. **Is similarity pairing one clear rule?** No. It is the fourth rule inside a gap, after lone pair, one-to-many and the signature guard. A prototype folds one-to-many and many-to-many into it (ANALYSIS-107).
4. **Did cost change?** Not on the Analysis 5 method. The worst case for one gap did grow: 4.3 to 4.5 s in Node for 200 by 200 very long items, against a 5 s budget (ANALYSIS-107).
5. **What can go?** The fingerprint pass, the signature guard with `sharedWords`, the one-to-many branch, two unused parameters and some repeated tests (ANALYSIS-101, 103, 107 to 109).

## Findings

### ANALYSIS-101: Adding or removing a line under one list item pairs its untouched neighbors wrongly and invents task state changes

- Severity: critical. The view reports changes that do not exist, on task lists, which are a main document type here. The baseline has the same fault in fewer cases; this delta widens it.
- Related task / requirement: 2.2, 2.4. Breaks Passages in document order ("show unchanged context once") and Structured blocks ("leave unaffected siblings unmarked"; Nested tasks).
- Locations: `ui/src/app/layout/diff-view/markdown-preview.ts:344`–350 (fingerprint pass in `matchBlocks`), 288 (`fingerprintOf`).
- Observation: `fingerprintOf` uses a block's own text. List items, lists, quotes, tables and rows have none, so all items share the fingerprint `list-item::`. The pass pairs each untouched old item with the next untouched new item. When one item is untouched on one side only, every later item pairs one place off, and `pairByContext` never sees them.

  Minimal input (Git kinds ` +   `):

  ```text
  old: - [x] A / - [ ] B / - [x] C / - [ ] D
  new: - [x] A /   - evidence / - [ ] B / - [x] C / - [ ] D
  ```

  Expected: one stop, "evidence" added. Actual: four stops. The whole of A is Added, and B, C and D show checked to unchecked, unchecked to checked and checked to unchecked. The baseline gives one stop here, with A wrongly Added.

  Other confirmed forms:
  - Removing a note under the first task shows that item twice, once removed and once plain, with a false state change.
  - Adding a nested bullet under a plain item marks the unchanged item text as Added.
  - Repeated text: `note / foo / note` with a line added to the first `note` shows the first as wholly Added.

  Generated documents, number of 3,031 that break each rule:

  | Rule broken | Baseline | Target | Without the fingerprint pass, guard and unbounded placement |
  | --- | ---: | ---: | ---: |
  | False task state change | 82 | 221 | 0 |
  | Unchanged text shown twice | 725 | 182 | 0 |
  | Removed text out of old order | 665 | 183 | 0 |
  | Unchanged text inside a marked passage | 1,297 | 492 | 209 |

  The smallest remaining example in the last cell is an unchanged child that moves under a newly added item.
- Proposed improvement and benefit: delete the fingerprint pass (about 7 lines) and let `pairByContext` pair unchanged blocks too. Every unchanged non-blank block has surviving context lines, so one rule covers both. `matchBlocks` then needs no `cursor`.
- Behavior-preservation risks: cells of an unchanged row share one line, so they no longer pair and are emitted from the new side. The display is the same, but their `side` becomes `new`.
- Evidence type: measured model results with real Git kinds, the generator and a prototype.
- Verification / measurement plan: one unit case with the input above, expecting one stop, no `taskStateChanged` and "A" unmarked. The prototype passes 44 of 45 existing cases; the one failure belongs to ANALYSIS-103.
- Relationship: same class as ANALYSIS-082. Its listed cases are fixed.

### ANALYSIS-102: A removed item next to an edited one appears on the wrong side of it

- Severity: warning. New in this delta, caused by similarity pairing for PM-011.
- Related task / requirement: 2.2, 2.4. Breaks Passages in document order ("Removed passages SHALL be rendered in place").
- Locations: `markdown-preview.ts:509`–512 (`assemble`: `nextVersion ?? nextAnchor`).
- Observation: `assemble` places a removal before the first unmatched new block of the gap, without checking where the paired siblings are. Both directions fail, and table rows behave the same:

  ```text
  old: - keep / - Delete me entirely / - Beta changes today / - tail
  new: - keep / - Beta changed today / - Gamma new / - tail
  actual: keep, Beta (edited), Delete me (removed), Gamma (added), tail

  old: - keep / - Beta changes today / - Delete me entirely / - tail
  new: - keep / - Gamma new / - Beta changed today / - tail
  actual: keep, Delete me (removed), Gamma (added), Beta (edited), tail
  ```
- Proposed improvement and benefit: use `nextVersion` only when it lies between the new positions of the previous and next paired old siblings; otherwise use the next paired sibling or the parent's end. About 4 lines.
- Behavior-preservation risks: an ambiguous group must still show old before new. The existing tests for that and for ANALYSIS-001 pass in the prototype.
- Evidence type: measured model result with real Git kinds, and the prototype.
- Verification / measurement plan: one unit case covering both inputs.
- Relationship: new. Related to ANALYSIS-001.

### ANALYSIS-103: Two separate edits that share the same words cancel each other's pairing

- Severity: warning. The guard predates this delta, but it defeats the fix for ANALYSIS-084.
- Related task / requirement: 2.2, 2.3, 3.3. Breaks Edit inside a paragraph ("one paragraph … the shared words appear once") and Heavily rewritten paragraph ("at a single change stop").
- Locations: `markdown-preview.ts:393`–396 (`signatureCounts`), 447–455 (`sharedWords`).
- Observation: a pair scoring under 0.65 is dropped when another gap under the same parent has the same set of shared words. The gaps are already separate and each holds one old and one new block, so nothing is ambiguous.

  ```text
  old: # A / Due Monday. / # B / Due Monday.
  new: # A / Due Friday. / # B / Due Friday.
  ```

  Expected: two stops, `Due [-Monday][+Friday].` in each. Actual: four stops, each paragraph shown whole twice. List items do the same. Two full rewrites that share only "the" also give four stops instead of two. `docs/architecture.md` line 50 says a lone rewritten paragraph pairs however little text it keeps, which is not true here.
- Proposed improvement and benefit: remove the guard and `sharedWords`, about 15 lines. Both inputs then give two stops.
- Behavior-preservation risks: the test "keeps ambiguous reordered paragraphs in source order within their diff hunk" encodes the guard and must change to two paired paragraphs. The neighboring two-by-two ambiguity test still passes.
- Evidence type: measured model result with real Git kinds, and the prototype.
- Verification / measurement plan: update that test to the corrected expectation. No extra test is needed.
- Relationship: remaining part of ANALYSIS-084.

### ANALYSIS-104: A changed link destination in a table cell is not shown

- Severity: warning. Pre-existing.
- Related task / requirement: 2.3, 2.4. Breaks Formatting or destination only ("marked, with the old and new destinations") and design decision 2 ("Never silently omit a change").
- Locations: `markdown-preview.ts:537`–540 (a cell counts as changed only when its fingerprint differs) and 288 (the fingerprint ignores destinations).
- Observation: `| [x](old.md) | 1 |` to `| [x](new.md) | 1 |` marks the row Changed but shows only `new.md`, with nothing marked in the cell. If the second cell also changes to `2`, only that cell is marked and the destination change is not reported at all.
- Proposed improvement and benefit: include link destinations in the cell comparison, so `mergeInline` runs and adds its existing old/new excerpt.
- Behavior-preservation risks: unchanged cells of a changed row must stay unmarked.
- Evidence type: measured model result, baseline and target the same.
- Verification / measurement plan: one unit case with the two-cell input.
- Relationship: same class as ANALYSIS-090, which covers paragraphs only.

### ANALYSIS-105: Destination excerpts are matched by value and dropped when the number of links changes

- Severity: suggestion. Both forms are rare, so a one-line known limitation is enough if not fixed.
- Related task / requirement: 2.3; Formatting or destination only.
- Locations: `markdown-preview.ts:606`–621 (`markChangedDestinations`).
- Observation:
  - `See [a](1.md) and [b](3.md) on Monday.` to `See [a](3.md) and [b](3.md) on Friday.` reports "old 1.md; new 3.md" on both links. Link b did not change.
  - `See [a](1.md) and [b](2.md) on Monday.` to `See [a](3.md) on Friday.` does not report the changed destination of a.
- Proposed improvement and benefit: attach the excerpt by link position instead of by destination text. That fixes the false report without more code.
- Behavior-preservation risks: split links must keep one excerpt per visible part.
- Evidence type: measured model result.
- Verification / measurement plan: recheck the two inputs.
- Relationship: edge of the ANALYSIS-090 fix.

### ANALYSIS-106: Some formatting changes are marked without saying what changed, or not at all

- Severity: suggestion. Pre-existing; a known limitation may be enough.
- Related task / requirement: 2.3, 2.4; Formatting or destination only; design decision 2.
- Locations: `markdown-preview.ts:540`–542, 556–557 (`changeExplainedByChildren`) and 458–464 (`addResiduals`).
- Observation:
  - A fence language change (`js` to `ts`) marks the code block Changed with no excerpt.
  - A table alignment change alone does the same; together with a cell edit it is not reported.
  - A reference definition added in the same run of lines as a new paragraph is not reported.
- Proposed improvement and benefit: record as a known limitation, or add the existing source excerpt for the first two.
- Behavior-preservation risks: an added excerpt must not create a second stop.
- Evidence type: measured model result, baseline and target the same.
- Verification / measurement plan: recheck the inputs if fixed.
- Relationship: new.

### ANALYSIS-107: One similarity rule can replace three gap rules and cut the worst-case cost

- Severity: suggestion.
- Related task / requirement: 2.2, 2.5; design decision 5.
- Locations: `markdown-preview.ts:363`–400 (gap branches), 321–338 (`monotonePairs`), 434–446 (`matchScore`).
- Observation: a gap has separate code for one-to-one, one-to-many and many-to-many. `matchScore` splits both blocks into words again for every pair, so a full 200 by 200 gap splits each item 200 times.

  Measured in Node, three runs:

  | Input | Baseline | Target | Folded prototype |
  | --- | --- | --- | --- |
  | 1,000 paragraphs, one edit | 56–72 ms | 51–66 ms | not run |
  | 2,500 paragraphs, one edit | 256–262 ms | 263–276 ms | not run |
  | 4,999 paragraphs, one edit (node limit) | 922–958 ms | 922–981 ms | not run |
  | 200 × 200 items, 15 words | 8–12 ms | 166–265 ms | 48–76 ms |
  | 200 × 200 rows, 8 columns | 18–21 ms | 552–610 ms | 84–99 ms |
  | 200 × 200 items, 200 words | 32–34 ms | 1,422–1,524 ms | 307–328 ms |
  | 200 × 200 items, 600 words (929 KB) | 89–92 ms | 4,317–4,589 ms | 1,182–1,198 ms |
  | 201 × 201 items, 15 words | 7–8 ms | 7–9 ms | 6–8 ms |
  | 2,000 × 2,000 paragraphs in one gap | 159–161 ms | 155–168 ms | 170–173 ms |

  The 4,999-paragraph case took about 2.2 s in Analysis 5 and 0.95 s here. Baseline and target match, so this reflects the machine's state and not the rewrite. Hypothesis: a slower machine could pass the five-second limit on the 929 KB case and fall back to Source. That document is unrealistic. Above 40,000 pairs the gap is left unpaired, old then new, which is safe.
- Proposed improvement and benefit: keep the lone-leaf rule, use `monotonePairs` for every other gap, and store each block's words once. The prototype, including the ANALYSIS-101 to 103 changes, is 709 lines against 748. It passes the same 44 of 45 cases and has the same invariant results.
- Behavior-preservation risks: groups of paragraphs sharing more than half their words would now pair. A tie in a one-to-many gap would pick a candidate instead of pairing none. The prototype requires a score above 0.5, slightly stricter than today's 0.5 for items and rows.
- Evidence type: measured in Node on Windows. The worker limit claim is a hypothesis.
- Verification / measurement plan: the existing spec, plus the 200-row timing before and after.
- Relationship: new. ANALYSIS-088 is unchanged by this delta.

### ANALYSIS-108: Small leftovers of the rewrite

- Severity: suggestion, about 10 lines.
- Related task / requirement: 2.2, 2.3, 3.2.
- Locations and observation:
  - `markdown-preview.ts:564`: `mergeInline` takes `oldText` and `newText` but never reads them.
  - Lines 668–674: `wordAlignment` and four constants are exported without another user.
  - Lines 61, 74 and 351: the context map travels through a `WeakMap` keyed by the span list, with a fallback that cannot occur. Passing it beside the spans is simpler.
  - Lines 499 and 536: the default `spans = []` is never used.
  - `markdown-block-view.scss:184`–189 repeats properties that lines 30–39 already set for the same elements.
- Proposed improvement and benefit: remove them when the file is next changed.
- Behavior-preservation risks: check a removed code block that also loses its final newline, the one case where both style blocks apply to inline marks.
- Evidence type: source observation.
- Verification / measurement plan: build and the existing spec.
- Relationship: ANALYSIS-006 itself is resolved.

### ANALYSIS-109: Several tests check the same behavior twice

- Severity: suggestion, about 40 lines.
- Related task / requirement: 2.3, 2.4, 3.2; "One test per behavior" in project facts.
- Locations and observation:
  - `markdown-preview.spec.ts:23` and 534 both check two separate word edits kept inline.
  - `ui/e2e/markdown-diff-view.spec.ts:1206` repeats the model cases at spec lines 467, 477, 485 and 492 with nearly the same text: Beta, Gamma and Task one; Foo to Bar; the rewrite under 30%.
- Proposed improvement and benefit: drop one of the two unit cases. Reduce the browser case to what only a browser shows: marker presence and column, and the two checkboxes.
- Behavior-preservation risks: keep the marker check for PM-009.
- Evidence type: source observation.
- Verification / measurement plan: none beyond the normal suites.
- Relationship: new.

## Re-verification

Corrected target for every row: `head=4efdacb … diff=34d2f7ef9e0f untracked=2/d20475bfad60`.

| Finding ID | Independent evidence | Outcome |
| --- | --- | --- |
| ANALYSIS-081 | The spec case passes: one stop, plain list, removal after it. | Verified |
| ANALYSIS-082 | All listed cases pass. Unchanged text is still duplicated or Added when an untouched sibling is mispaired. | Listed cases verified; the class still fails through ANALYSIS-101 |
| ANALYSIS-083 | Relabelled parents show children once and keep the nested task change. `sameItemText` is gone. | Verified |
| ANALYSIS-084 | A single rewrite under 30% is one stop. Two in one document sharing the same words are four. | Still failing in part, ANALYSIS-103 |
| ANALYSIS-085 | `breaks` is set only for long table cells; destinations keep separator breaks. Prose gets no `<wbr>`. | Verified by source; rendering is QA 6's |
| ANALYSIS-090 | The paragraph case shows old and new destinations beside the word edit. | Verified for paragraphs; cells in ANALYSIS-104, edges in ANALYSIS-105 |
| ANALYSIS-006 | `changedTextSpans`, `alignPlainText`, `wrapperChange`, `oldCursor`, the null result and its fallback are gone. | Resolved |
| PM-011 | The Beta, Gamma and Task one case passes. | Reported case verified; placement defect in ANALYSIS-102 |
| PM-012 | Code versions turn off strikethrough and word fill, and set their sign at the first line. | Structurally sound; geometry not measured |
| QA-081 | Cell padding is 6px 8px and the table takes the pane's width. | Structurally sound; fit not measured |
| QA-083 | The count and status do not wrap; the row itself may. | Structurally sound; not measured |
| PM-005 | Single fill, compact sign, assistive name and status beside the count. Labels stay out of selection. | Structurally sound |
| PM-006 | Markers come from element positions and both observers are disconnected on cleanup. | Structurally sound |
| PM-007 | Short cells stay whole; long cells break at separators; local scrolling only. | Structurally sound |
| PM-009 | One marker column per list from shared CSS variables. A changed task's old box sits in extra room to the left, so the current box stays in the column. | Presentation sound |
| PM-010 | Grouping and the whole-rewrite rule work for paired paragraphs. | Verified for paired paragraphs; ANALYSIS-103 stops some from pairing |

ANALYSIS-086 to 089 are neither fixed nor worse. The PM owns status in the ledger.

## Assessment and limitations

Pairing by surviving context lines is the right design and fixes what it was built for. The trouble is that it was added behind the old fingerprint pass and beside the old signature guard instead of replacing them.

I recommend one more fix round before acceptance for ANALYSIS-101 to 104. The first three are mostly deletions in one function. A prototype with all three passed every existing model case except the one that encodes the guard, and broke none of the first three rules in the generated documents. ANALYSIS-104 was not prototyped. ANALYSIS-105 to 109 are optional; ANALYSIS-107 is cheapest to do in the same edit.

Limitations:

- Windows only; nothing was run on macOS. The model code is platform-independent, but that was not tested.
- Timings are from Node while QA 6 may have been using the same machine.
- No browser, build, format check or project suite was run by this analyzer.
- The prototypes were scratch feasibility checks and were deleted with the other probe data.
- The only write in the repository was this report.
