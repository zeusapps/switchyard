# Analysis report: review-markdown-diffs / Analysis 3

## Review target

- Reviewer / role: independent specialist / code-analyzer.
- Client / version / mode / model: Codex specialist in noninteractive review mode. Installed CLI version previously observed in this session: `codex-cli 0.177.4`. Client runtime version and resolved model ID are unavailable; assignment specifies `gpt-6.1-sol`, high effort, rather than independently resolved runtime metadata.
- Date: 2026-12-14 UTC.
- Change root / assignment: `openspec/changes/review-markdown-diffs` / Analysis 3, PM-002 correction recheck and final code assessment.
- Task references: [tasks 1.1–4.2](../tasks.md), [design](../design.md), [Markdown requirements](../specs/markdown-diff-view/spec.md), [source requirements](../specs/code-diff-view/spec.md).
- Assigned scope: PM-002 changed fence followed by paragraph deletion, old/new ordering, related regression of ANALYSIS-001–005 and PM-001. ANALYSIS-006 remains deferred and was not rechecked. New blocking-regression IDs ANALYSIS-041–060 were reserved; none used.
- Correction paths: `ui/src/app/layout/diff-view/markdown-preview.ts` and its spec, `ui/e2e/markdown-diff-view.spec.ts`; updated measurement record in `docs/architecture.md`. Neighboring matching, assembly, source-refresh and code-rendering paths were inspected for the assigned regressions.
- Baseline and HEAD: `810fe9d73612a3149a60aa317ba9f7698195568c`.
- Prior evidence: [Analysis 1](analysis-001.md), [Analysis 2](analysis-002.md), [QA 1](qa-001.md), [canonical PM ledger](findings.md), and the [PM-002 historical screenshot](../screenshots/qa-002-markdown-dark-normal.png). The screenshot was opened and visually inspected: it shows the Added code block above Removed code, followed by the Removed final paragraph.
- Tasks 4.3–4.4 remain beyond the existing user gate.

### Full identity before recheck

Command: `./scripts/review-identity.ps1 -Baseline 810fe9d73612a3149a60aa317ba9f7698195568c -Paths docs scripts src tests ui`.

```text
HEAD: 810fe9d73612a3149a60aa317ba9f7698195568c
Baseline: 810fe9d73612a3149a60aa317ba9f7698195568c
Paths: docs scripts src tests ui
Manifest (A added, M modified, D deleted, ? untracked):
  ? ui/e2e/markdown-diff-view.spec.ts
  ? ui/src/app/core/markdown-preview-service.spec.ts
  ? ui/src/app/core/markdown-preview-service.ts
  ? ui/src/app/layout/diff-view/markdown-block-view.html
  ? ui/src/app/layout/diff-view/markdown-block-view.scss
  ? ui/src/app/layout/diff-view/markdown-block-view.ts
  ? ui/src/app/layout/diff-view/markdown-inline-view.html
  ? ui/src/app/layout/diff-view/markdown-inline-view.scss
  ? ui/src/app/layout/diff-view/markdown-inline-view.ts
  ? ui/src/app/layout/diff-view/markdown-preview-limits.ts
  ? ui/src/app/layout/diff-view/markdown-preview.spec.ts
  ? ui/src/app/layout/diff-view/markdown-preview.ts
  ? ui/src/app/layout/diff-view/markdown-preview.worker.ts
  M docs/architecture.md
  M src/ZeusApps.Git.Core/Preferences.cs
  M src/ZeusApps.Git.Core/PreferencesStore.cs
  M src/ZeusApps.Git.Server/LocalServer.cs
  M tests/ZeusApps.Git.Tests/PreferencesTests.cs
  M tests/ZeusApps.Git.Tests/RepositoryTabsTests.cs
  M ui/e2e/app.ts
  M ui/package-lock.json
  M ui/package.json
  M ui/src/app/core/api-client.ts
  M ui/src/app/layout/diff-view/diff-view.html
  M ui/src/app/layout/diff-view/diff-view.scss
  M ui/src/app/layout/diff-view/diff-view.ts
  M ui/src/app/state/app.store.ts
  M ui/src/app/state/with-diff.spec.ts
  M ui/src/app/state/with-diff.ts
  M ui/src/app/state/with-preferences.spec.ts
  M ui/src/app/state/with-preferences.ts
  M ui/src/main.ts
Tracked diff SHA-256: 0a472ae90150f8882a0b2010099563e73b7c5d0029b7ef7c6198949c5d1859d6
Untracked file SHA-256:
  2789677189e65a9da36561bec293a7533bfe77d672a1d1ecc79ec3da3dbde9d3  ui/e2e/markdown-diff-view.spec.ts
  37546c7ebd058d8e4048afde218329cbdbc65869b52ff021154499a16900490e  ui/src/app/core/markdown-preview-service.spec.ts
  9d173058d666e4c375298bde9a055523f68e9845b94b853d8957add843c29bc8  ui/src/app/core/markdown-preview-service.ts
  b9e1b1dbc5964188b791893a2500d15afe16804debf832e0331aae4237c60975  ui/src/app/layout/diff-view/markdown-block-view.html
  3a9087293d7517fc0cdf35d42ad0c4fca97a6c0cb3aa9533e6af2b5ed90af3e4  ui/src/app/layout/diff-view/markdown-block-view.scss
  6d1bd109cf7f8b6e8dc8f494cfa097d4010697092eda9d7bfb38313a4b319855  ui/src/app/layout/diff-view/markdown-block-view.ts
  28ebcfb9408afc29107dd8b2f312eddf2171e4bccb58f8a4e847e255948cd108  ui/src/app/layout/diff-view/markdown-inline-view.html
  26532a7ce08dd71bd41ead104b7a18727e46e2f46f4b4de50edf72a796ad7d9a  ui/src/app/layout/diff-view/markdown-inline-view.scss
  462ccaf25ae546584186ec15adb4cd836431eea9543f3e63b87a790b3a9a9a41  ui/src/app/layout/diff-view/markdown-inline-view.ts
  36e0725a7c5e96e080fdd66f65d39646c528fe383572e3869bbdd3053343ec6c  ui/src/app/layout/diff-view/markdown-preview-limits.ts
  b3d46454ccf6338ed3154f360fd5e359e3f9c2f8b0b97e1676460f1c504a4be0  ui/src/app/layout/diff-view/markdown-preview.spec.ts
  b371802adb4479f4cfe81d458e1ff0d4ba34dfd6e19df2c210201924efdf32bb  ui/src/app/layout/diff-view/markdown-preview.ts
  873f9e7004911e542acd778ed53a875761f6f0e46daaa92e55c69330c01b6a88  ui/src/app/layout/diff-view/markdown-preview.worker.ts
Summary: head=810fe9d baseline=810fe9d files=32 diff=0a472ae90150 untracked=13/32004c789a5a
```

### Identity after recheck

The identical command was rerun after all model probes, isolated browser checks and source inspection. Its complete output, including every manifest entry and full hash printed above, is byte-for-byte identical to the before output.

```text
Summary: head=810fe9d baseline=810fe9d files=32 diff=0a472ae90150 untracked=13/32004c789a5a
```

No unexpected implementation mutation or scoped output appeared. Own browser outputs are under ignored `artifacts/analyzer-003/browser`; the run used only the list reporter and cleared the optional screenshot output variable.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| PM-002 primary correction | Read ledger and inspect historical screenshot; independently produce real-Git full-context streams for the minimal blank-separated case, immediate exclusive-end deletion, and complete screenshot fixture | Model assertions require paired code with old version first, new version second, followed by Removed paragraph | All three pass |
| Matching / assembly regression | Repeat exact ANALYSIS-001–004 real-Git reproducers, middle quotation deletion, and ambiguous changed heading group before a surviving anchor | Original order, labels, word marks, task-state and stop assertions; old ambiguous group precedes new before anchor | All pass |
| Literal code / source refresh | Repeat PM-001 exact model text and inspect pre/code template; execute existing structured-block and source-refresh browser cases | Literal code indentation retained; ordinary source viewport remains anchored after outside edits | Passed |
| Final rendered PM-002 behavior | Execute newly added existing browser case using real Git repository and backend | Old code text appears before new; removed paragraph occurs after both | Passed |
| Architecture / safety | Inspect half-open range and source-gap placement changes; `node ui/scripts/check-boundaries.mjs` | No second line-diff algorithm, raw-HTML sink, new remote, repository-writing path or platform dependency | Boundary check passed |
| Performance | Inspect bounded/local correction and current architecture record | Same byte/line/node/alignment limits and lazy worker retained; current record includes final bundle sizes and representative/near-limit timings | No independent new performance measurement; measurement ownership remains developer/PM |
| Full required checks | PM assignment reports Release build, format verification, UI 283, .NET 311 and 21 Markdown browser cases passed | Supporting execution supplied by PM; full browser suite still underway at assignment | Not analyzer-run checks; do not infer a final full-suite result here |

### Independent real-Git probe method

A Node stdin probe loads the current TypeScript module using installed TypeScript's CommonJS transpilation. Each synthetic old/new pair is written in a disposable temporary folder. Installed Git produces the actual line stream using:

```text
git -c core.autocrlf=false diff --no-index --no-ext-diff --no-textconv --unified=10000 -- <old.md> <new.md>
```

Git uses an empty global configuration and `GIT_CONFIG_NOSYSTEM=1`. The resulting full-context kinds and lines are passed directly into `makeMarkdownPreview`; assertions use Node's strict assertion library. Temporary files are removed afterwards. No real user repository, Git index, system/global configuration or remote is touched.

### Primary PM-002 evidence

For both minimal pairs, old code is:

```text
<b>literal</b>
<script>alert(1)</script>
```

New code is:

```text
<b>literal</b>
<img src=x onerror=alert(1)>
```

Both sides have the same opening `html` fence and unchanged closing fence. The old side then has `Last paragraph to remove.`; the new side omits that paragraph.

| Case | Git line kinds | Asserted observed result |
| --- | --- | --- |
| Blank source line between closing fence and removed paragraph | `  -+  -` | One paired Changed code block with exact old/new versions in that order; Removed paragraph follows; two stops |
| Deleted paragraph begins at fence block's exclusive end, without blank line | `  -+ -` | Same paired code then Removed paragraph order; two stops |
| Full screenshot fixture, including paragraph word edit, table edits and nested tasks | `  -+    --+  --+   -+ --` | Code is paired once, old text precedes new, deletion stays after it; exactly one code-block stop |

The full fixture is the explicit old/new source in `ui/e2e/markdown-diff-view.spec.ts:201`, including Release notes, Monday/Friday, the table, Parent/Child and Removed child, literal fenced HTML, and the final deleted paragraph. The independent probe wrote those complete texts and obtained its own Git stream.

### Prior-fix and related regression evidence

| Case | Independent assertion result |
| --- | --- |
| ANALYSIS-001: old A/B/C paragraphs, new X/A/B | X Added, A unchanged, B unchanged, C Removed in that order |
| ANALYSIS-002: Monday and Friday change on opposite sides of an unchanged line in one paragraph | One paired paragraph and one stop; shared wording once; removed Monday/Friday and added Tuesday/Saturday marked separately |
| ANALYSIS-003: ordinary Parent with nested unchecked-to-checked Child | Parent has no task state or transition; only Child transitions and owns the one stop |
| ANALYSIS-004: paragraph added after unchanged A | Inserted paragraph and its inline marks remain Added |
| PM-001: fenced text with flush-left first line and two-space indentation on second line | Exact old/new code text retained without inserted leading spaces |
| Middle deletion | Removed quotation stays between Before and After paragraphs |
| Ambiguous heading group before surviving anchor | Real-Git kinds `--++  `; old alpha, old beta, new gamma, new delta, Anchor; old group precedes new without crossing the surviving anchor |

Probe output:

```text
PM-002 blank-separated PASS {"kinds":"  -+  -","blocks":[["code","both"],["paragraph","old"]],"stops":2}
PM-002 exclusive-end PASS {"kinds":"  -+ -","blocks":[["code","both"],["paragraph","old"]],"stops":2}
PM-002 original screenshot fixture PASS {"kinds":"  -+    --+  --+   -+ --","codeStops":1}
ANALYSIS-001 PASS
ANALYSIS-002 PASS
ANALYSIS-003 PASS
ANALYSIS-004 PASS
PM-001 literal indentation PASS
Related middle deletion PASS
Related ambiguous group before anchor PASS {"kinds":"--++  "}
```

### Independent browser execution

From `ui/`, with process-local `DOTNET_ROOT` pointing to `artifacts/sdk-10.0.115`, that folder prepended to PATH, and the optional screenshot output variable cleared:

```powershell
npm run test:e2e -- e2e/repository-refresh.spec.ts e2e/markdown-diff-view.spec.ts --grep "rereads the file list and open diff on status changes while keeping the top new-side line|renders changed passages and structured blocks in both themes|shows the old fenced code before its replacement and keeps a following deletion after both" --reporter=list --output=../artifacts/analyzer-003/browser
```

Result: **3 passed (14.0 s)** in Windows Edge, with one worker and the existing fixtures' real backend, disposable data directory and synthetic Git repositories.

- `markdown-diff-view.spec.ts:117`: structured passages in both themes, exact old/new code text and interior indentation, copy behavior, safe DOM and overflow.
- `markdown-diff-view.spec.ts:201`: original PM-002 fence replacement and following deletion, requiring old text before new and removed paragraph after both.
- `repository-refresh.spec.ts:295`: default Markdown choice Rendered with ordinary source view, retaining its top source line after outside edits.

The run changed only its disposable test repositories and ignored output. It did not open the native window or use the user's data directory.

## Findings

**No new findings.** The reserved blocking-regression range ANALYSIS-041–060 is unused. No new suggestions or deferred ANALYSIS-006 recheck were made.

## Re-verification

All source references below refer to the uncommitted corrected identity above, based on HEAD `810fe9d`, tracked diff `0a472ae90150f8882a0b2010099563e73b7c5d0029b7ef7c6198949c5d1859d6`.

| Finding ID | Corrected target / relevant location | Independent evidence | Outcome |
| --- | --- | --- | --- |
| PM-002 | `markdown-preview.ts:363` treats zero-width intervals using the exclusive block end; `markdown-preview.ts:443` prefers the corresponding unmatched version in the same gap before a later surviving anchor | All three real-Git PM-002 probes, old/new text assertions, original screenshot inspection and new browser case pass | verified |
| ANALYSIS-001 | Gap-constrained placement retained at `markdown-preview.ts:441`–443 | Exact A/B/C to X/A/B real-Git regression remains in correct order | verified |
| ANALYSIS-002 | Multi-span gap key and matching retained | Exact two-edit-span paragraph remains one block/stop with correct word marks | verified |
| ANALYSIS-003 | Own-item task recognition retained | Mixed parent/child real-Git repro remains correct and smallest unit is the sole stop | verified |
| ANALYSIS-004 | Unmatched new block classification retained | Exact inserted paragraph remains Added | verified |
| ANALYSIS-005 | `diff-view.ts:264` source-refresh eligibility guard retained | Independently rerun real-Git source-refresh browser case passes | verified |
| PM-001 | `markdown-block-view.html:96`, 100 and `markdown-block-view.scss:107` retain source-only pre/code and outside labels | Direct template inspection, exact model code text and independent structured-block browser case pass | verified |

The report verifies corrections and does not change canonical ledger status. The PM owns finding closure.

## Completion assessment and carried-forward evidence

The unaffected source inspection and scenario mapping from [Analysis 1](analysis-001.md#requirement-coverage), corrected verification from [Analysis 2](analysis-002.md#completion-assessment-and-carried-forward-evidence), and unaffected executed scenarios from [QA 1](qa-001.md) are explicitly carried forward. Previously failing paths are replaced with the independent corrected-target evidence above. The preference/API pipeline, source word/row algorithms, worker service/protocol, strict inline renderer and source filter/size policies remain outside this correction's behavior change.

| Delta requirement | Assessment on current target |
| --- | --- |
| Remember the Markdown view | Carry forward persistence, default, validation, per-tab choice and source-setting independence evidence; normal-source interaction passes again |
| Passages in document order | PM-002 old/new/deletion order and prior ANALYSIS-001, 002, 004 independently verified; ambiguity before anchor also checked |
| Structured blocks | Code pairing and literal text verified; mixed tasks and middle quotation regression pass; unaffected table/list structure evidence retained |
| Move between rendered changes | Paired code is one stop and its following deletion another; multi-span paragraph and child-task stop assertions pass; earlier keyboard/scroll/source-round-trip evidence retained |
| Respect the selected versions | Target/direction/stash/staged/unstaged/root/merge/late-result evidence retained; independent outside-edit source-position browser case passes |
| Safe and bounded preview | Strict model, inert text/resource handling and existing limits preserved; independent structured browser safe-DOM checks pass; earlier fallback/cancellation/recovery evidence retained |
| Unified and side-by-side layouts | Unchanged source row/layout evidence retained, with corrected source-refresh policy |
| Syntax highlighting | Source highlighter and literal source path unchanged; earlier coverage retained |
| Changed words | Existing source algorithm unchanged; rendered two-span replacements independently checked |
| Context and unchanged lines | Existing folds/whole-file behavior retained; independent normal-source refresh case passes |
| Ignoring whitespace | Prior unfiltered Rendered / filtered Source and fallback evidence retained; no filter policy changed |
| Large diffs | Existing confirmation and virtualization retained; earlier 100,000-line case retained; budgets unchanged |
| Copying from a diff | Source copy code unchanged; structured browser copy case passes again in both themes |

Tasks 1.1–1.3 retain their validated preference, eligibility and input-selection evidence. Tasks 2.1–2.5 retain parsing, safe model and budget evidence, with the assigned matching/structure fixes now verified. Tasks 3.1–3.5 retain the broad acceptance map and gain the independent current-target browser checks above. No code-analyzer blocker remains for those implementation tasks.

For 4.1, the current architecture record has been inspected: it now records 518,521 raw initial bytes versus 480,651 at baseline, and 118,859 bytes for the lazy Markdown worker, with updated representative and near-limit Windows timing distributions. These are developer measurements, not new analyzer measurements; no wall-clock threshold is asserted. For 4.2, this independent code assessment is complete. The final full-suite result and QA's latest visual/native-window assessment remain separate acceptance inputs; this report does not imply they ran here.

Tasks 4.3–4.4, including push/merge and Windows/macOS CI closure, remain behind the existing user gate. The real Mac trial stays at its roadmap milestone.

## Assessment and limitations

The PM-002 correction follows half-open source-range semantics and keeps old/new ordering within the existing Git-derived changed group. It leaves the single line-diff authority, worker boundaries, limits and strict data rendering intact. The related original regressions continue to pass. No AI feature or platform-specific code was introduced.

All analyzer execution was on Windows. The historical screenshot was inspected, but this analyzer did not open a native window, perform a real Mac trial, repeat the full build/formatter/full suites, or make independent new performance measurements. Those authorized acceptance activities are owned by QA and the PM/developer.

Only this numbered report is written as committable content, with normal ignored browser output and removed disposable model-probe files. No product file, ledger, earlier report, branch, commit, configuration, real user repository or remote was modified.

