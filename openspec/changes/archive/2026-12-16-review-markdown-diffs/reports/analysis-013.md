# Analysis report: review-markdown-diffs / Analysis 13

## Review target

- Reviewer / role: independent specialist / code-analyzer.
- Client / version / mode / model (resolved ID): Claude Code 2.1.347, subagent in auto mode, `claude-opus-5-5`.
- Date: 2026-12-15, probes finished 19:50 UTC.
- Change root / assignment: `openspec/changes/review-markdown-diffs` / Analysis 13, recheck of ANALYSIS-191 after its correction.
- Task and requirement references: [task 2.3](../tasks.md); [design decision 2](../design.md); [Passages in document order](../specs/markdown-diff-view/spec.md).
- Scope: `addEndingDifference` in `ui/src/app/layout/diff-view/markdown-preview.ts`, and the accepted differences in the Rendered Markdown diff paragraph of `docs/architecture.md`.
- Baseline commit: `2a9c64850837bcc150e709164fc741c0854665ec`.
- Prior reports / rechecked findings: [Analysis 12](analysis-012.md), ANALYSIS-191; regression check of PM-018, ANALYSIS-181 and ANALYSIS-183.

### Identity before and after analysis

Command: `./scripts/review-identity.ps1 -Baseline 2a9c648 -Paths docs scripts src tests ui`. Both runs gave the same summary line. The first run in full:

```text
HEAD: 2a9c64850837bcc150e709164fc741c0854665ec
Baseline: 2a9c64850837bcc150e709164fc741c0854665ec
Paths: docs scripts src tests ui
Manifest (A added, M modified, D deleted, ? untracked):
  M docs/architecture.md
  M ui/e2e/markdown-diff-view.spec.ts
  M ui/src/app/layout/diff-view/diff-view.html
  M ui/src/app/layout/diff-view/diff-view.ts
  M ui/src/app/layout/diff-view/markdown-block-view.html
  M ui/src/app/layout/diff-view/markdown-block-view.scss
  M ui/src/app/layout/diff-view/markdown-block-view.ts
  M ui/src/app/layout/diff-view/markdown-inline-view.scss
  M ui/src/app/layout/diff-view/markdown-preview.spec.ts
  M ui/src/app/layout/diff-view/markdown-preview.ts
Tracked diff SHA-256: 62a8d5d23ce63c9cc982c583482260fe711b6e07c7d3ed917dca46e315de7db7
Untracked file SHA-256:
Summary: head=2a9c648 baseline=2a9c648 files=10 diff=62a8d5d23ce6 untracked=0/e3b0c44298fc
```

## Verdict

**No reason to block the merge.** The inputs reported in ANALYSIS-191 are fixed and the edit caused no regression. A rarer form of the same defect remains, from the earlier PM-018 correction. The new documentation sentence is slightly too narrow (ANALYSIS-201).

## Analysis performed

Windows only, Node 24.13.0, on copies outside the repository, with synthetic documents.

| Area | Evidence | Outcome |
| --- | --- | --- |
| Scope of the edit | All files in `diff-view/` and `docs/architecture.md` compared with the copies from Analysis 12 | Only two tests in `addEndingDifference` (both now `hasChange`), one sentence in the architecture text and one new unit case differ |
| Unit spec on a scratch copy | 158 of 158 pass | Not the project's test run |
| Direct inputs | 18 ending cases from Analysis 12 and 7 new ones, with real Git diffs | Re-verification |
| Last-block combinations | 1,152 pairs | The note is shown exactly once in each |
| Generator | 28,907 different documents whose final newline changed, with 0–1 edits and added or cut endings | Table |

| Where the note is | Analysis 12 target | Target |
| --- | ---: | ---: |
| Its own passage, or a passage that ends at least one of the files | 27,188 | 28,898 |
| **A passage that ends neither file** | 1,719 | **9** |
| Not shown exactly once | 0 | 0 |

Apart from the note, the marks are the same as in the Analysis 12 target in all 28,907 documents.

## Findings

### ANALYSIS-201: The third accepted difference is described too narrowly

- Severity: suggestion. Does not block.
- Related task / requirement: 2.3; design decision 2.
- Locations: `docs/architecture.md`, "Three differences are not marked and are accepted: ... and, inside code, a space that moves from one side of a `>` to the other".
- Observation: two points do not match the code.
  1. It also happens outside code: `>  > x` to `> >  x` in a nested quote, and ` >  x` to `  > x` in a plain quote, give no stop. The rendering is the same there.
  2. It happens only while both sides keep at least one space. `> x` to ` >x` in code is marked.
- The wording follows my Analysis 12, which named only the code cases.
- Likelihood: not a runtime matter; the inputs are very rare.
- Proposed improvement and benefit: for example "and a space that moves from one side of a `>` to the other while both sides keep one". No code.
- Evidence type: measured model results.
- Relationship: ANALYSIS-193.

## Re-verification

| Finding ID | Independent evidence | Outcome |
| --- | --- | --- |
| ANALYSIS-191 | An edited or added paragraph before a last list or quote, and a paragraph added after a list or quote, no longer carry the note. It is its own passage | Reported inputs verified; a rare remainder, see below |
| PM-018 | The note stays on the last paragraph or heading when something is appended or removed after it | Holds, except for the remainder below |
| ANALYSIS-181 | All reproductions give a stop. 0 of 19,961 documents with one edit are without one | Verified |
| ANALYSIS-183 | The model never puts the note on a code block, and the templates are unchanged since they were drawn in Analysis 12 | Verified |

**Remainder of ANALYSIS-191.** The note lands on an edited paragraph that ends neither file when the last block after it is rewritten so far that it counts as removed and added. Examples, each with an edited paragraph before it and a changed final newline:

- the last list or quote gets entirely different words
- the last heading changes its level
- the last paragraph becomes a list
- the last list holds only an empty task box

This edit did not cause it, so it has no new ID. It came with PM-018: in Build 20 the note was on the removed or added block, or its own passage. I missed this form in Analysis 12.

- **Effect:** the note's text is true for the document and nothing is hidden. It is only in the wrong place.
- **Likelihood:** very low; it needs three changes together.
- **Recommendation:** accept it as a known limitation. If the file is opened again, one condition is enough: move the note to the earlier passage only when that passage ends the old or the new file. A scratch version passes all 158 spec cases and brings the 9 to 0.

## Assessment and limitations

- Windows only; no browser, build, format check or project suite was run, because QA used the checkout.
- The only write in the repository was this report.
