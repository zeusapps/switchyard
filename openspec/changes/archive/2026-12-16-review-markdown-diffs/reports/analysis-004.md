# Analysis report: review-markdown-diffs / Analysis 4

## Review target

- Reviewer / role: independent specialist / code-analyzer.
- Client / version / mode / model: Codex specialist in noninteractive review mode; installed CLI reports `codex-cli 0.177.4`. Client runtime version and resolved model ID are unavailable; the assignment requests the role's default high effort.
- Date: 2026-12-14 UTC.
- Change root / assignment: `openspec/changes/review-markdown-diffs` / Analysis 4, completion recheck of PM-003 and PM-004 plus related regression only.
- Task references: [tasks 3.2 and 4.2](../tasks.md), [design](../design.md), [Passages in document order, Structured blocks and Move between rendered changes](../specs/markdown-diff-view/spec.md), [Windows trial and canonical findings](findings.md#windows-trial-on-2026-12-14).
- Baseline and HEAD: `b7b0b1824f4985e7a888cdc07b6deda22f4117b5`.
- Scope: the two Markdown stylesheets and the added browser regression listed in the manifest; neighboring block/inline templates, source token colors, document viewport and existing structured/navigation browser cases.
- Prior reports / evidence: [Analysis 3](analysis-003.md) and [QA 3](qa-003.md), with earlier reports linked there. PM-003 reopens alignment/local code overflow; PM-004 reopens the neutral reading surface, concise labels, actual word edits and active-stop distinction.
- New finding reservation: ANALYSIS-061–080, unused. No new suggestions or deferred ANALYSIS-006 recheck were requested or made.

### Full identity before review

Command: `./scripts/review-identity.ps1 -Baseline b7b0b1824f4985e7a888cdc07b6deda22f4117b5 -Paths docs scripts src tests ui`.

```text
HEAD: b7b0b1824f4985e7a888cdc07b6deda22f4117b5
Baseline: b7b0b1824f4985e7a888cdc07b6deda22f4117b5
Paths: docs scripts src tests ui
Manifest (A added, M modified, D deleted, ? untracked):
  M ui/e2e/markdown-diff-view.spec.ts
  M ui/src/app/layout/diff-view/markdown-block-view.scss
  M ui/src/app/layout/diff-view/markdown-inline-view.scss
Tracked diff SHA-256: ed330047440afcc3515e64c326a70df6968c1f48d3157af6fd74db32c2030550
Untracked file SHA-256:
Summary: head=b7b0b18 baseline=b7b0b18 files=3 diff=ed330047440a untracked=0/e3b0c44298fc
```

### Identity after review

The identical command was rerun after browser execution, independent DOM probes, source inspection and boundary/whitespace checks. Its complete manifest and full hashes are byte-for-byte identical to the before output.

```text
Summary: head=b7b0b18 baseline=b7b0b18 files=3 diff=ed330047440a untracked=0/e3b0c44298fc
```

No scoped implementation mutation was observed. This report is outside those scoped implementation paths.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| PM-003 alignment and overflow | Inspect the shared passage width and code override removal; independently execute the new wide whole-added-document browser case | At 1800 px, heading/paragraph/code both edges match within 2 px; reading area exceeds 900 px; long code overflows locally | Passed in both themes |
| PM-004 neutral surface / inheritance | Inspect recursive component templates and inherited custom properties; independent real-backend DOM probe with mixed paragraph, nested list, quote, table, code and removed content | Whole Added/Removed text remains plain through nested inline wrappers; actual changed words still carry marks | Passed in both themes; measurements below |
| Labels and active stop | Inspect status-token selectors and active outline; computed-style and contrast assertions in the independent DOM probe; existing navigation browser case | One current stop with a solid 1 px outline; visible change labels retain text and contrast | Passed; measured minimum label ratios 5.72:1 light and 8.17:1 dark |
| Related structural regression | Existing real-Git browser cases for mixed structures/copy, literal code, old/new fence order and passage/source navigation | Four focused browser cases, including the new wide case | 4 passed in 11.6 s, Windows Edge |
| Architecture / simplification | Inspect all three changed files and neighboring style/template responsibility | Removes the competing code width override, repeated passage fills and change rails; custom properties cross the existing recursive inline component boundary without changing data/state | No architectural drift; no new suggestion |
| Safety | Confirm three-file delta changes only presentation and a disposable fixture | No request endpoint, URL-bearing markup, raw-HTML sink, repository-writing behavior or AI path changed | Existing safety evidence carries forward |
| Boundary / whitespace checks | `node ui/scripts/check-boundaries.mjs`; `git diff --check` | Boundary checker passes; whitespace check exits 0 | Passed |
| Performance | Inspect stylesheet changes and unchanged parser/worker/store paths | No processing algorithm, budget or lazy loading behavior changed | No new timing, memory or bundle-size measurement was made |

### Independent browser execution

From `ui/`, set process-local `DOTNET_ROOT` to `artifacts/sdk-10.0.115`, prepend it to PATH, clear the optional screenshot-directory variable, and resolve the output path to the absolute ignored repository artifacts directory before invoking:

```text
npm run test:e2e -- e2e/markdown-diff-view.spec.ts --grep "aligns code with same-level text|renders changed passages and structured blocks in both themes|shows the old fenced code before its replacement|moves one stop per changed passage" --reporter=list --output=<absolute-repository-artifacts-path>/analyzer-004/browser
```

Result: **4 passed (11.6 s)**, using the existing disposable real-Git and backend fixtures with Windows Edge:

- `ui/e2e/markdown-diff-view.spec.ts:117`: both themes, changed words, nested tasks, table row/cell structure, literal old/new fenced code, inert DOM, copy without labels, code/table overflow.
- `ui/e2e/markdown-diff-view.spec.ts:201`: old code before replacement, following deletion after both.
- `ui/e2e/markdown-diff-view.spec.ts:232`: whole added report at wide size, both edges aligned, code overflow, neutral blocks and inline whole-block marks, status label color in both themes.
- `ui/e2e/markdown-diff-view.spec.ts:332`: one stop per changed passage, endpoints, keyboard/manual-scroll behavior and source round trips.

The new alignment test exercises the actual reported condition: a whole added document with headings, paragraphs, lists and a long fenced line, with more available reading width than the shared 900 px column. It tests both edges rather than only left alignment and checks local overflow. Its style checks are applied to concrete added fixture content and an actual status label. The independent probe below adds mixed nested inheritance and explicit positive mark-count assertions, beyond the whole-document case.

### Independent disposable DOM probe

A Node stdin probe loads the existing `ui/e2e/app.ts` start/stop helpers and `ui/e2e/repository.ts` Sandbox using installed TypeScript's CommonJS transpilation. It starts its own real backend with a new disposable data directory and its own headless Edge context. Git identity/configuration is isolated by Sandbox. The probe opens only its generated Git repository through the app and changes the theme through the normal controls.

The generated document includes a changed root paragraph, an unchanged list parent, a nested word edit separated from a whole-item replacement by a surviving sibling, a changed quote paragraph, changed/deleted table rows, literal fenced code with a long line, and a removed emphasized ending. This checks inheritance through nested emphasis, list items, quotes and table content rather than only direct text children.

Assertions require:

- Every inspected inline node inside a whole Added/Removed passage has transparent background, no mark shadow and no strike-through.
- Six actual old/new word nodes in the root paragraph, nested list and quote retain nontransparent word backgrounds and mark shadows.
- Whole changed-passage presentation remains neutral, without a change rail; the quote's structural border and table grid remain document structure.
- Exactly one stop has `aria-current="location"` and the solid 1 px active outline.
- Long code can scroll horizontally inside its code container; the surrounding article does not overflow horizontally.
- Visible generated label text has at least 4.5:1 measured contrast against its effective opaque ancestor surface.

Final observed measurements:

| Theme | Whole-passage inline nodes plain | Actual edited word nodes marked | Neutral passages without a change rail | Active stops | Local code scroll reached | Article horizontal overflow | Minimum visible label contrast |
| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| Light | 11 | 6 | 6 | 1 | 695 px | No | 5.72:1 |
| Dark | 11 | 6 | 6 | 1 | 695 px | No | 8.17:1 |

An initial probe fixture expected six exact word nodes even though two adjacent nested replacements formed an ambiguous group and correctly used the supported old/new passage fallback. Source/DOM inspection identified that fixture assumption; adding an unchanged sibling to the disposable fixture made the nested word-edit case unambiguous. No product file was changed, and the final assertions above passed. The first failed standalone assertion generated an ignored `ui/test-results/.last-run.json`; later probe bookkeeping used an absolute ignored artifact path.

The probe closed only its own browser/backend, disposed its own Sandbox repositories and removed its disposable data directory. No native window, user repository, default data folder, global/system Git setting or remote was used.

## Findings

**No findings.** No new regression or suggestion was raised; ANALYSIS-061–080 remain unused.

## Re-verification

Source locations below refer to HEAD `b7b0b18` plus tracked diff SHA-256 `ed330047440afcc3515e64c326a70df6968c1f48d3157af6fd74db32c2030550`.

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| PM-003 | `ui/src/app/layout/diff-view/markdown-block-view.scss:5` retains one shared 900 px passage cap; `markdown-code` at line 122 no longer overrides it with 100% | Wide whole-added browser case independently passes both-edge alignment and local overflow in both themes; mixed DOM probe scrolls code 695 px without article overflow | verified |
| PM-004 | `markdown-block-view.scss:28` removes repeated fills, lines 34/39 suppress whole Added/Removed inline decorations through inheritance, line 45 distinguishes the active stop, lines 61/67/73 color concise labels; `markdown-inline-view.scss:1` and 8 retain mark defaults for actual edits | Whole-added browser case, mixed/nested computed-style assertions, six actual paragraph/list/quote word marks, label contrast and single active outline all pass in both themes | verified |

The report verifies these corrections without changing canonical ledger status. The PM owns finding closure.

## Completion assessment and carried-forward evidence

[Analysis 3](analysis-003.md#completion-assessment-and-carried-forward-evidence) and [QA 3](qa-003.md) remain the evidence for unaffected acceptance. The current delta contains only two stylesheets and one browser test: parsing, block pairing, source ranges, stop indexing, tab/version state, preference persistence, untrusted-content conversion, worker cancellation/limits and backend repository reading are unchanged from the accepted baseline. Their prior findings and scenario coverage therefore carry forward, rather than claiming those checks were all rerun here.

The affected requirements have current independent evidence:

| Requirement / task | Current-target assessment |
| --- | --- |
| Passages in document order | Added/Changed/Removed labels remain; whole-passage fills and rails are removed; actual word edits retain marks; old/new order browser regression passes |
| Structured blocks | Shared top-level column restored; code overflow stays local; mixed nested content retains structure and inheritance; table/list/quote/code checks pass |
| Move between rendered changes | Existing navigation case passes; one active stop remains visibly distinguished by a solid outline with the position controls retained |
| Task 3.2 | No analyzer blocker remains for the two reopened trial corrections. Both-theme structural and computed-style checks pass; QA's final visual captures remain a separate assessment |
| Task 4.2 | The analyzer completion recheck is complete. Earlier accepted full Windows build/suite/native-window evidence carries forward where unaffected; this report supplies focused current CSS/browser evidence and does not claim a new full-suite or native-window run |

No new AI behavior or platform-specific product branch is involved. macOS validation is pending separately; execution here was Windows Edge only. The physical Mac trial and tasks 4.3–4.4 retain their existing gate and roadmap placement.

## Assessment and limitations

The width fix removes the conflicting override, so same-level prose, headings and code share the reading column. The styling fix separates whole-passage labels from word edits using inherited properties, keeps structural quote/table styling and a neutral code surface, and preserves the current-stop outline. The independent checks found no blocking regression.

No new performance measurement, full build, formatter run, complete test suite, native-window trial or Mac execution was performed by this analyzer. These are proportional stylesheet and browser regression checks; they do not replace QA's visual review or the PM's remaining acceptance decisions. The earlier deferred simplification suggestion was not revisited.

Only this assigned report is written as committable content, with normal ignored browser/probe output and removed disposable data. No product file, ledger, earlier report, branch, commit or user configuration was modified.

