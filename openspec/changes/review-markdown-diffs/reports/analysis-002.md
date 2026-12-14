# Analysis report: review-markdown-diffs / Analysis 2

## Review target

- Reviewer / role: independent specialist / code-analyzer.
- Client / version / mode / model: Codex specialist in noninteractive review mode; installed CLI version observed in Analysis 1 is `codex-cli 0.177.4`. Client runtime version and resolved model ID are unavailable. Assignment setting is `gpt-6.1-sol`, high effort, not independently resolved runtime metadata.
- Date: 2026-12-14 UTC.
- Change root / assignment: `openspec/changes/review-markdown-diffs` / Analysis 2, first correction round and final code assessment.
- Task references: [tasks 1.1–4.2](../tasks.md), [design](../design.md), [Markdown requirements](../specs/markdown-diff-view/spec.md), [source requirements](../specs/code-diff-view/spec.md).
- Recheck scope: ANALYSIS-001–005, related regression, and PM-001 literal code indentation. ANALYSIS-006 is deferred and was not rechecked; no new suggestions were requested or made.
- Relevant corrected paths: `ui/src/app/layout/diff-view/markdown-preview.ts` and its spec, `diff-view.ts`, `markdown-block-view.html`, `markdown-block-view.scss`, `ui/e2e/markdown-diff-view.spec.ts`. Unaffected pipeline and acceptance evidence is explicitly carried forward below.
- Baseline and HEAD: `810fe9d73612a3149a60aa317ba9f7698195568c`.
- Prior reports / canonical findings: [Analysis 1](analysis-001.md), [QA 1](qa-001.md), [PM ledger](findings.md). New blocking-regression IDs ANALYSIS-021–040 were reserved; none used.
- Tasks 4.3–4.4 remain beyond the user gate. No implementation, ledger edit, commit or push is part of this assignment.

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
Tracked diff SHA-256: 83b1b824894c07bdc42e96c0c8a961407b3a653edc54f888900b9c593d307f9b
Untracked file SHA-256:
  ff0261948c3d83defbc9411a1593a43e1768b4d0dd7b618d6cc5c072c773117f  ui/e2e/markdown-diff-view.spec.ts
  37546c7ebd058d8e4048afde218329cbdbc65869b52ff021154499a16900490e  ui/src/app/core/markdown-preview-service.spec.ts
  9d173058d666e4c375298bde9a055523f68e9845b94b853d8957add843c29bc8  ui/src/app/core/markdown-preview-service.ts
  b9e1b1dbc5964188b791893a2500d15afe16804debf832e0331aae4237c60975  ui/src/app/layout/diff-view/markdown-block-view.html
  3a9087293d7517fc0cdf35d42ad0c4fca97a6c0cb3aa9533e6af2b5ed90af3e4  ui/src/app/layout/diff-view/markdown-block-view.scss
  6d1bd109cf7f8b6e8dc8f494cfa097d4010697092eda9d7bfb38313a4b319855  ui/src/app/layout/diff-view/markdown-block-view.ts
  28ebcfb9408afc29107dd8b2f312eddf2171e4bccb58f8a4e847e255948cd108  ui/src/app/layout/diff-view/markdown-inline-view.html
  26532a7ce08dd71bd41ead104b7a18727e46e2f46f4b4de50edf72a796ad7d9a  ui/src/app/layout/diff-view/markdown-inline-view.scss
  462ccaf25ae546584186ec15adb4cd836431eea9543f3e63b87a790b3a9a9a41  ui/src/app/layout/diff-view/markdown-inline-view.ts
  36e0725a7c5e96e080fdd66f65d39646c528fe383572e3869bbdd3053343ec6c  ui/src/app/layout/diff-view/markdown-preview-limits.ts
  7f7c71f5b4ac367bbe5bfd46087e5be71277b20ee25dcacdd48d75f889b7e53b  ui/src/app/layout/diff-view/markdown-preview.spec.ts
  b6e1b5807c93dfcbdfe59dfcf4f212f97f34eaff27c39e27fa5e0099af834d83  ui/src/app/layout/diff-view/markdown-preview.ts
  873f9e7004911e542acd778ed53a875761f6f0e46daaa92e55c69330c01b6a88  ui/src/app/layout/diff-view/markdown-preview.worker.ts
Summary: head=810fe9d baseline=810fe9d files=32 diff=83b1b824894c untracked=13/6da4c4e05c6a
```

### Identity after recheck

The identical command was rerun after all model probes, browser checks and source inspection. Its complete output, including every manifest entry and full hash printed above, is byte-for-byte identical to the before output.

```text
Summary: head=810fe9d baseline=810fe9d files=32 diff=83b1b824894c untracked=13/6da4c4e05c6a
```

No unexpected scoped additions or implementation mutations were observed. Browser artifacts were redirected to the ignored `artifacts/analyzer-002/browser` directory and the HTML reporter was disabled for this isolated run.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Exact model corrections | Independent Node stdin probe transpiles the existing TypeScript module using installed TypeScript; each original old/new pair is written under a disposable temporary folder and its line-kind stream is produced by installed Git | Four original reproducers below, with assertions on order, labels, word marks, stops and task states | All four passed; no new line-diff algorithm or manual substituted stream used |
| Related structural regression | Same real-Git probe for a middle quotation deletion and changed fenced code with flush-left plus two-space-indented lines | Original quote remains between surviving paragraphs; code model retains both exact versions | Passed |
| Source refresh / code DOM regression | Existing real backend, disposable Git repositories and installed Edge; exact command below | Source refresh at `repository-refresh.spec.ts:295`; structured blocks at `markdown-diff-view.spec.ts:117` | 2 passed, 9.7 s total. Own independent execution |
| Architecture and safety | Inspect correction paths and their callers; `node ui/scripts/check-boundaries.mjs` | The corrected source-refresh gate uses actual Markdown eligibility; parser/model remains plain data; preformatted code contains only bound source | Boundary check passed; no new responsibility, remote, repository-writing or raw HTML path |
| Performance regression | Inspect gap-key matching, local unmatched-block classification and code container changes against earlier budgets | Existing limits, lazy worker, cancellation/stale-read guards and source-highlighter policy remain in place | No new performance measurement; earlier Windows architecture measurements retained as recorded evidence |
| Current CLI documentation | Context7 library resolution for Playwright, then `npx ctx7@latest docs /microsoft/playwright/v1.64.1 "Playwright test CLI --grep --reporter=list --output directory options"` | Current pinned-version docs confirm isolated output and reporter replacement options | Both documentation requests passed |
| Full build and suite results | PM assignment reports Release build, format verification, UI 280, .NET 311 and 38 affected browser checks passing | Supporting execution belongs to PM/developer; final full browser suite was still running when this report was prepared | Not rerun by analyzer; do not treat these as analyzer-run checks |

### Exact independent probe method and results

The probe used `git -c core.autocrlf=false diff --no-index --no-ext-diff --no-textconv --unified=10000 -- <old.md> <new.md>`, with an empty global Git configuration and `GIT_CONFIG_NOSYSTEM=1`. Both files were synthetic, in a disposable temporary directory, removed after the probe. No actual repository index, real user repository, system/global setting or remote was touched. Git's full source line stream was passed directly to `makeMarkdownPreview`; assertions used Node's strict assertion library.

| Canonical ID | Exact input from Analysis 1 | Corrected observed result |
| --- | --- | --- |
| ANALYSIS-001 | Old `A\n\nB\n\nC\n`; new `X\n\nA\n\nB\n`; Git kinds `++   --` | Paragraph order X Added, A unchanged, B unchanged, C Removed; two stops in added/removed order |
| ANALYSIS-002 | Old `Ship Monday\nkeep same\nLeave Friday\n`; new `Ship Tuesday\nkeep same\nLeave Saturday\n`; kinds `-+ -+` | Exactly one paired paragraph and one stop; `keep same` once; removed words Monday/Friday and added words Tuesday/Saturday |
| ANALYSIS-003 | Old `- Parent\n  - [ ] Child\n`; new `- Parent\n  - [x] Child\n`; kinds ` -+` | Parent's checked state absent and no task transition; Child transitions false to true; exactly one stop whose ID is Child's ID |
| ANALYSIS-004 | Old `A\n`; new `A\n\nAdded paragraph\n`; kinds ` ++` | A unchanged; inserted paragraph Added; index kind added |
| Related deletion | Old `Before.\n\n> Deleted quotation.\n\nAfter.\n`; new `Before.\n\nAfter.\n` | paragraph, removed quote, paragraph, preserving the original middle position |
| PM-001 model regression | Fenced text changes `flush left` to `flush changed`, followed by unchanged `  retained indent` | Old/new code versions exactly `flush left\n  retained indent` and `flush changed\n  retained indent`, with no invented leading spaces |

Probe output:

```text
ANALYSIS-001 PASS {"kinds":"++   --","order":["X","A","B","C"],"stops":2}
ANALYSIS-002 PASS {"kinds":"-+ -+","text":"Ship MondayTuesday\nkeep same\nLeave FridaySaturday","stops":1}
ANALYSIS-003 PASS {"kinds":" -+","parentHasTask":false,"childTransition":[false,true],"stopIsChild":true}
ANALYSIS-004 PASS {"kinds":" ++","labels":[null,"added"]}
Regression middle quote deletion PASS
PM-001 model literal code PASS {"kinds":" -+  ","versions":["flush left\n  retained indent","flush changed\n  retained indent"]}
```

The concatenated old/new words in the model output above are separate Removed/Added inline nodes; the existing renderer supplies visual separation. The assertions checked each old/new word mark independently.

### Independent browser command

From `ui/`, set process-local `DOTNET_ROOT` to the SDK under `artifacts/sdk-10.0.115`, prepend it to process PATH, and clear the optional screenshot-directory variable so this run creates only its own ignored output:

```powershell
npm run test:e2e -- e2e/repository-refresh.spec.ts e2e/markdown-diff-view.spec.ts --grep "rereads the file list and open diff on status changes while keeping the top new-side line|renders changed passages and structured blocks in both themes" --reporter=list --output=../artifacts/analyzer-002/browser
```

Both existing tests passed in Windows Edge. The backend had its own disposable data directory. The refresh scenario uses the default remembered Markdown choice Rendered and exercises normal source content after outside Git changes. The structured-block scenario checks exact old/new fenced-code text including first-line flush alignment, retained interior indentation, disabled tasks, wide code/table overflow, safe DOM and copy behavior in both themes.

## Findings

**No new findings.** The reserved blocking-regression range ANALYSIS-021–040 is unused. ANALYSIS-006 remains deferred without a recheck or new recommendation.

## Re-verification

All source references below refer to the corrected uncommitted identity recorded above, based on HEAD `810fe9d`, tracked diff `83b1b824894c07bdc42e96c0c8a961407b3a653edc54f888900b9c593d307f9b`.

| Finding ID | Corrected target / relevant location | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `markdown-preview.ts:441`–442 constrains an unmatched new placement anchor to the old block's Git-gap key | Exact real-Git repro now yields X/A/B/C; related middle quote deletion remains in place | verified |
| ANALYSIS-002 | `markdown-preview.ts:290`, 295 and 338 use all overlapping Git spans as a matching key | Exact multi-span paragraph remains one block/stop and retains the two word replacements | verified |
| ANALYSIS-003 | `markdown-preview.ts:177` checks the item's initial source line | Exact mixed nested-list repro leaves Parent ordinary and makes Child the sole task-transition stop | verified |
| ANALYSIS-004 | `markdown-preview.ts:453`, 458 classify unmatched new blocks and their inline marks as Added | Exact insertion repro gives Added; ANALYSIS-001's inserted X is also Added | verified |
| ANALYSIS-005 | `diff-view.ts:264` applies the Rendered guard only to eligible Markdown | Independent existing real-Git browser scenario passes with default Rendered saved; source anchor remains at the surviving source position | verified |
| PM-001 | `markdown-block-view.html:96`, 100 place source directly inside its own pre/code; `markdown-block-view.scss:107` preserves preformatted source | Model exact-text probe, direct template inspection with no indentation sibling inside pre/code, and independent browser old/new code-text checks in both themes | verified |

These outcomes verify the corrections. The PM owns ledger status and closure; this report does not mark findings closed.

## Completion assessment and carried-forward evidence

The unaffected source inspection and scenario mapping from [Analysis 1](analysis-001.md#requirement-coverage) and the executed acceptance mapping from [QA 1](qa-001.md) are carried forward. Their previously reported defects are replaced by the corrected evidence above. Carry-forward is scoped to the unchanged preference/API pipeline, source word/row algorithms, worker service/protocol, strict inline model/templates, target/version access, and source/preview budgets. The correction paths and their immediate regressions were reviewed again.

| Requirement | Evidence retained or replaced on this target |
| --- | --- |
| Remember the Markdown view | Carry forward Core normalization/defaults, Server partial-update validation, preference persistence and tab isolation inspection; normal-source flag interaction corrected and browser-rechecked |
| Passages in document order | Replace prior failures with exact ANALYSIS-001, 002 and 004 real-Git passes; retain whole-file, repeated-text and ambiguous-gap evidence |
| Structured blocks | Replace mixed-task failure with ANALYSIS-003; verify PM-001 model/template/browser indentation; retain table, quote and other structured cases |
| Move between rendered changes | Multi-span replacement now one stop; only the changed nested task is a stop; earlier navigation, source round-trip, fold and keyboard evidence retained |
| Respect the selected versions | Earlier comparison, stash, staged/unstaged, merge/root and late-result evidence retained; normal-source refresh regression independently passes |
| Safe and bounded preview | Strict model and inert-resource paths preserved; earlier error, budget, cancellation, gate and recovery evidence retained; structured browser safe-DOM assertions pass again |
| Unified and side-by-side layouts | Earlier source layout, line numbering, divider, overflow and wheel evidence retained; source restoration gate corrected |
| Syntax highlighting | Source highlighter integration unchanged; literal code rendering remains bound text |
| Changed words | Existing source algorithm unchanged; rendered two-span words independently asserted |
| Context and unchanged lines | Existing folds/whole-file behavior retained; independent outside-edit source-position scenario passes |
| Ignoring whitespace | Prior unfiltered Rendered / filtered Source and fallback evidence retained; no filter-policy correction introduced |
| Large diffs | Existing confirmation, worker limits and source virtualization preserved; earlier 100,000-line case retained |
| Copying from a diff | Source copy mechanism unchanged; structured browser copy assertion passes again in both themes |

For tasks 1.1–3.5, this corrected target has no remaining code-analyzer blocker in the assigned scope. Task 4.1's documented Windows measurements remain evidence from the original measurement run; this review does not manufacture replacement timings. For 4.2, the analyzer corrections and related independent checks are complete, while the PM's full-suite result and QA's final visual/native-window assessment remain separate acceptance inputs. Final task marking belongs to the PM. Tasks 4.3–4.4 still require the existing user gate.

## Assessment and limitations

The corrections fit the existing boundaries: Git remains the single source of versions and line changes, parsing/alignment stays in the lazy worker, the store owns shared selection, and template bindings render untrusted text. The gap-key changes stay within sibling groups and do not add another line-diff implementation. The source refresh correction uses the actual presentation. Literal code now has its own source pre/code node with generated labels outside it.

This recheck ran on Windows only; no real Mac or native window was opened by this analyzer. No full build, formatter or complete suite was repeated because the PM/developer and QA are running those authorized checks. No independent new performance measurement was performed. No AI feature is involved, so AI-client parity is not applicable.

Only this numbered report is written as committable content, with normal ignored browser output and removed disposable model-probe files. No product file, ledger, branch, commit, configuration, real user repository or remote was modified. Earlier reports remain unchanged.

