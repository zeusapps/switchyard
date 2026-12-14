# Analysis report: review-markdown-diffs / Analysis 1

## Review target

- Reviewer / role: independent specialist / code-analyzer.
- Client / version / mode / model: Codex specialist in noninteractive review mode; installed CLI reports `codex-cli 0.177.4`. The client runtime version and resolved model ID are not exposed to this specialist. Assignment names `gpt-6.1-sol`, high effort; that is an assigned setting, not independently resolved runtime metadata.
- Date: 2026-12-14 UTC.
- Change root / assignment: `openspec/changes/review-markdown-diffs` / Analysis 1.
- Task references: [proposal](../proposal.md), [design](../design.md), [tasks](../tasks.md), [Markdown requirements](../specs/markdown-diff-view/spec.md), [source requirements](../specs/code-diff-view/spec.md). Combined milestone and completion analysis for 1.1–4.2; 4.3–4.4 remain beyond the user gate.
- Scope: all 32 implementation paths in the manifest below; neighboring source line/word algorithms, source browser scenarios, refresh handling, architecture and development rules. No AI feature is involved.
- Baseline and HEAD: `810fe9d73612a3149a60aa317ba9f7698195568c`.
- Assignment correction: the PM initially named tracked diff prefix `012c28035138`, then confirmed `b8f2f06ccaf4` after the final architecture notes edit. All analysis uses the corrected identity.
- Prior reports / rechecks: none; new IDs reserved ANALYSIS-001–020.

### Full implementation identity before analysis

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
Tracked diff SHA-256: b8f2f06ccaf4be8667d9211adb5a0ba978c50fcc4e801d6e9344945620e0c699
Untracked file SHA-256:
  e23e05c6b5d82b0a30fb6746b64b2def76bc168cf1b84459771da88e817ce59b  ui/e2e/markdown-diff-view.spec.ts
  37546c7ebd058d8e4048afde218329cbdbc65869b52ff021154499a16900490e  ui/src/app/core/markdown-preview-service.spec.ts
  9d173058d666e4c375298bde9a055523f68e9845b94b853d8957add843c29bc8  ui/src/app/core/markdown-preview-service.ts
  24e4c02efbee9f2f9dd9bc7c52ca11a5a26a602dc263a706a637a2d72ff5d28d  ui/src/app/layout/diff-view/markdown-block-view.html
  b3da4f928f64265924056c8009dd0c1f27044a6acf007e9afd5d3f2564b13070  ui/src/app/layout/diff-view/markdown-block-view.scss
  6d1bd109cf7f8b6e8dc8f494cfa097d4010697092eda9d7bfb38313a4b319855  ui/src/app/layout/diff-view/markdown-block-view.ts
  28ebcfb9408afc29107dd8b2f312eddf2171e4bccb58f8a4e847e255948cd108  ui/src/app/layout/diff-view/markdown-inline-view.html
  26532a7ce08dd71bd41ead104b7a18727e46e2f46f4b4de50edf72a796ad7d9a  ui/src/app/layout/diff-view/markdown-inline-view.scss
  462ccaf25ae546584186ec15adb4cd836431eea9543f3e63b87a790b3a9a9a41  ui/src/app/layout/diff-view/markdown-inline-view.ts
  36e0725a7c5e96e080fdd66f65d39646c528fe383572e3869bbdd3053343ec6c  ui/src/app/layout/diff-view/markdown-preview-limits.ts
  be45af3f2cb7329da62f060df102de5351d507303d19ab8eee1443e077529705  ui/src/app/layout/diff-view/markdown-preview.spec.ts
  c79be031dd1fadd10d4db5c023f44adf8412000c0df0a11d0901fb67abae9155  ui/src/app/layout/diff-view/markdown-preview.ts
  873f9e7004911e542acd778ed53a875761f6f0e46daaa92e55c69330c01b6a88  ui/src/app/layout/diff-view/markdown-preview.worker.ts
Summary: head=810fe9d baseline=810fe9d files=32 diff=b8f2f06ccaf4 untracked=13/7b5b3b199b9c
```

### Identity after analysis

The identical command was rerun after analysis on 2026-12-14 UTC. Its **entire output, including the complete manifest and every full hash above, matches the before output byte for byte**.

```text
Summary: head=810fe9d baseline=810fe9d files=32 diff=b8f2f06ccaf4 untracked=13/7b5b3b199b9c
```

An intermediate identity captured four QA screenshot outputs under the unignored `ui/ui/test-results/qa-md-001/screens/` path. Its summary was `head=810fe9d baseline=810fe9d files=36 diff=b8f2f06ccaf4 untracked=17/f616fb8a6549`. All tracked and original untracked implementation hashes remained unchanged. The analyzer reported the unexpected additions without moving another specialist's artifacts; the PM arranged correction and confirmed the restored identity. Final comparison is stable.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Correctness and simplification | Inspect complete parser/model, worker/service, templates, store, preference pipeline and source integration; `rg -n 'changedTextSpans\|alignPlainText' ui/src` | Concrete cases and locations below | Five correctness warnings; one bounded removal suggestion |
| Real Git mapping | Node stdin probe loads the existing TypeScript module using installed TypeScript's CommonJS transpilation; writes two files per case under a disposable system temporary folder; obtains line kinds with installed Git `-c core.autocrlf=false diff --no-index --no-ext-diff --no-textconv --unified=10000 -- <old> <new>`; passes the resulting full source stream to `makeMarkdownPreview` | Four probes below; all return `reason: null` and reproduce defects | Probe command exits 0 because it reports observations; acceptance expectations fail in all four cases. Files removed afterwards. Git uses an empty global configuration and `GIT_CONFIG_NOSYSTEM=1`; no repository, index, remote or user configuration is changed |
| Architecture | Compare changed dependencies and responsibilities with `docs/development.md` and `docs/architecture.md`; `node scripts/check-boundaries.mjs` in `ui/` | Boundary check prints “Components and shared code do not reach the backend directly.” | Passed. Core preference type remains platform neutral; Server validates the partial update; shared state remains in SignalStore; components render the plain data model |
| Safety | Inspect both document sides, disabled HTML parser settings, strict inline/block conversion, Angular text bindings, inert URLs/images, source fallbacks and existing large-file gate | No raw-HTML sink, document href/src/style/event binding or repository-writing path added | No additional safety defect found by source inspection. This is not an independent browser network or native-window execution claim |
| Performance | Inspect byte/line/node budgets, capped token alignment, lazy worker, stale-result guard and source-highlighter suppression; inspect recorded release measurements | `docs/architecture.md` records 37,840 additional initial raw bytes; generated and near-limit Windows timings, without asserting a wall-clock budget | Recorded measurements inspected, not independently repeated. Output node count is checked after construction, and synchronous worker processing is bounded externally by timeout; no new benchmark framework proposed |
| Documentation | `npx ctx7@latest library "markdown-it" "Token source map ranges paragraph table rows and cells ordered list start attributes and inline tokens"`, then `npx ctx7@latest docs /markdown-it/markdown-it/15.0.3 "Token map source line ranges table cell maps and ordered_list_open start attribute"` | Current pinned-version token-stream documentation and examples | Both requests passed; source inspection and installed-parser probes remain the direct basis of findings |
| Required full suites | Coordinated with PM and QA; do not write shared build/test outputs while their runs are active | PM reports source refresh browser failure matching ANALYSIS-005 | Not independently rerun by analyzer; QA/developer own exact full-suite results |

### Requirement coverage

This table maps all 13 delta requirements to inspected evidence. It is an analysis map, not a claim that every browser or native-window acceptance scenario passed.

| Requirement | Evidence inspected / independent observation | Assessment |
| --- | --- | --- |
| Remember the Markdown view | Core default and normalization, Server validation/partial updates, ApiClient, withPreferences tests, startup preference load, per-tab view state, source-filter restoration | Pipeline is coherent by inspection; tab presentation flag has a separate source regression in ANALYSIS-005 |
| Passages in document order | Complete-document parsing, context matching, assembly, inline alignment, real Git probes | ANALYSIS-001, 002 and 004 prevent acceptance |
| Structured blocks | Recursive list/task/table/quote/code model and template, old/new ranges, task-state and table-row tests | ANALYSIS-003 prevents acceptance of mixed nested lists |
| Move between rendered changes | Change collection, active ID, keyboard buttons, count, manual-scroll selection, source anchors and fold opening; relevant Markdown browser scenarios | ANALYSIS-002 makes one changed paragraph two stops; ANALYSIS-003 can suppress the child stop behind a fabricated parent change |
| Respect the selected versions | Existing target/file service path, AbortController, tab-scoped read, compare swap, stash/root/merge/staged/unstaged browser fixtures, refresh content anchoring | Source architecture still uses one Git truth; ANALYSIS-005 regresses ordinary source refresh |
| Safe and bounded preview | Strict model/text bindings, inert destinations and placeholders, shared diff-size confirmation, preflight byte/line gate, output node gate, worker errors/timeouts, store fallback preserving saved choice | No additional source-level blocker identified; own browser/network/native execution not performed |
| Unified and side-by-side layouts | Existing row builders and horizontal/vertical source infrastructure; shared source template; source browser scenarios | Algorithms remain in place; view-switch anchor additions inspected |
| Syntax highlighting | Source-only highlighter path and cancellation, existing grammar and source literal rendering | No Markdown HTML is interpreted by Source; highlighter remains skipped for Rendered |
| Changed words | Existing `changed-words.ts` and source word-mark rendering | Existing source algorithm was not changed; rendered algorithm is separate and bounded |
| Context and unchanged lines | Existing folds/whole-file state, old/new source anchor and fold expansion | Existing fold behavior retained; ordinary source refresh anchor restoration is blocked by ANALYSIS-005 |
| Ignoring whitespace | Filter cached with each Git response; Rendered forces unfiltered input; Source recovers saved filter, including failed-render fallback | Coherent by inspection; targeted store cases cover whitespace-only reread and fallback |
| Large diffs | Existing server gate, Show anyway path, pre-worker limits, source virtual viewport, 100,000-line browser case and architecture record | No bypass found; large-file/browser measurements not repeated by analyzer |
| Copying from a diff | Existing source copy path, bound content, generated change labels styled `user-select: none`, Markdown copy browser scenario | Source copy mechanism retained; browser clipboard verification belongs to QA |

## Findings

All locations below refer to the uncommitted target identified above, based on HEAD `810fe9d`, tracked diff SHA-256 `b8f2f06ccaf4be8667d9211adb5a0ba978c50fcc4e801d6e9344945620e0c699` and the untracked hashes in the manifest.

### ANALYSIS-001: A final removal moves ahead of an unrelated earlier addition

- Severity: warning.
- Related task / requirement: 2.2, 3.2, 3.3; Passages in document order; Move between rendered changes.
- Locations: `ui/src/app/layout/diff-view/markdown-preview.ts:438`–441.
- Observation: when an unmatched old block has no later matched sibling, `assemble` uses the first unmatched changed new block anywhere in the parent. Old `A\n\nB\n\nC\n`, new `X\n\nA\n\nB\n`, with real Git kinds `++   --`, produces paragraph order `C (Removed), X (Changed), A, B`. The removed final passage appears first, and navigation starts at the wrong end.
- Proposed improvement and benefit: constrain insertion anchors to the relevant source position/gap, retaining a truly final removal at the parent's end. Expected order is `X, A, B, C (Removed)`.
- Behavior-preservation risks: ambiguous replacement groups must still show old content before their corresponding new group; preserve nested list/table containers.
- Evidence type: measured model result from installed Git's whole-context diff and the implementation module.
- Verification: rerun this precise real Git pair; retain the existing middle-deletion and ambiguous-group cases. The requirement itself supplies the acceptance criterion.
- Relationship: new finding, no prior ID.

### ANALYSIS-002: Multiple Git edit spans in one paragraph duplicate the complete paragraph

- Severity: warning.
- Related task / requirement: 2.2, 2.3, 3.3; Passages in document order; Move between rendered changes.
- Locations: `ui/src/app/layout/diff-view/markdown-preview.ts:290`, 295, 334–351.
- Observation: `singleGap` rejects a block as soon as it overlaps two changed spans. Old `Ship Monday\nkeep same\nLeave Friday\n`, new `Ship Tuesday\nkeep same\nLeave Saturday\n`, real Git kinds `-+ -+`, produces a completely Removed paragraph plus a second complete Changed paragraph and two change stops. This is an unambiguous single paragraph with two replacements; shared text appears twice and the paragraph has no interleaved word marks.
- Proposed improvement and benefit: use surviving context within the same parent/range to associate the paragraph across multiple Git spans; align the paired paragraph's words once. Keep the existing source diff as the only line-diff authority.
- Behavior-preservation risks: do not extend paragraph pairing across unrelated headings or list boundaries; preserve the explicit ambiguous old/new fallback.
- Evidence type: measured model result from the real Git probe.
- Verification: the exact pair must render one paragraph, one stop, unchanged `keep same` once, and Monday/Tuesday plus Friday/Saturday marks. Existing repeated-text and ambiguity cases must remain valid.
- Relationship: new finding, no prior ID.

### ANALYSIS-003: A nested task turns its ordinary parent item into a task

- Severity: warning.
- Related task / requirement: 2.4, 3.2, 3.3; Structured blocks; Move between rendered changes.
- Locations: `ui/src/app/layout/diff-view/markdown-preview.ts:176`–178; `collectChanges` at line 632.
- Observation: task detection runs a multiline regex over the complete list-item source, including descendants. For old `- Parent\n  - [ ] Child\n` and new `- Parent\n  - [x] Child\n` (real Git kinds ` -+`), the model reports both Parent and Child as `checked: true, previousChecked: false, taskStateChanged: true`. The unchanged ordinary Parent receives a fabricated checkbox/state transition. The one navigation stop is then the parent and suppresses the child stop. A whole-file addition of this mixed list likewise assigns the child's checked state to Parent.
- Proposed improvement and benefit: recognize a task marker only on the list item's own initial text/paragraph, excluding descendant source. This removes the false parent state and leaves the smallest meaningful changed unit selectable.
- Behavior-preservation risks: retain actual parent tasks, indented nested task markers, and inline styling in task text.
- Evidence type: measured model result from the real Git probe plus source observation of stop suppression.
- Verification: the exact pair must leave Parent's `checked` undefined, mark only Child's task-state transition, and produce one Child stop. Existing genuine parent/child task case remains valid.
- Relationship: new finding, no prior ID.

### ANALYSIS-004: Added passages inside an existing document are labeled Changed

- Severity: warning.
- Related task / requirement: 2.2, 3.2; Passages in document order.
- Locations: `ui/src/app/layout/diff-view/markdown-preview.ts:223`–227 and 451.
- Observation: new-side blocks are initialized as Changed unless the entire file is added. An unmatched new block is then emitted unchanged. Old `A\n`, new `A\n\nAdded paragraph\n` (real Git kinds ` ++`) produces the new paragraph and its change-index kind as `changed`, so the UI labels a pure addition Changed. ANALYSIS-001's inserted X shows the same behavior.
- Proposed improvement and benefit: classify unmatched inserted blocks as Added at assembly, while keeping matched replacements Changed and preserving descendants' smallest-unit marking.
- Behavior-preservation risks: whole-file additions/deletions, ambiguous old/new groups, and inserted list/table children must keep consistent labels.
- Evidence type: measured model result from the real Git probe.
- Verification: the precise pair must show A unchanged and the new paragraph Added, with one added stop. This follows the explicit Added/Changed/Removed acceptance rule.
- Relationship: new finding, distinct from placement in ANALYSIS-001.

### ANALYSIS-005: Remembering Rendered disables ordinary source refresh anchoring

- Severity: warning.
- Related task / requirement: 3.4, 4.2 source regressions; Respect the selected versions; retained source refresh behavior.
- Locations: `ui/src/app/layout/diff-view/diff-view.ts:264`; `ui/src/app/state/with-diff.ts:121`; `ui/src/app/state/app.store.ts:209`.
- Observation: AppStore passes the saved Markdown choice into every open diff, including TypeScript and other ordinary source files. Those diffs keep `markdownView: "rendered"` while displaying the source viewport. The changed refresh effect returns whenever that flag is not `"source"`, preventing sourceAnchor restoration after an outside edit. The default saved preference is Rendered, making this a normal source path. The earlier implementation restored the source anchor without this Markdown-only guard.
- Proposed improvement and benefit: decide whether the actual current presentation is Source using eligibility as well as the remembered Markdown flag; restore source anchors for all source-rendered files.
- Behavior-preservation risks: avoid applying fixed-height source scrolling to the actual rendered document or to stale target/file generations.
- Evidence type: independent source observation. The PM also reports a matching failure in the developer-run full browser suite, `ui/e2e/repository-refresh.spec.ts:295`, “rereads the file list and open diff on status changes while keeping the top new-side line”; that execution is supporting evidence, not an analyzer-run test.
- Verification: rerun that existing real-Git browser scenario with saved Markdown choice Rendered, and check the same source behavior with Source saved. No duplicate test is requested.
- Relationship: new analyzer finding; reconcile any corresponding QA finding during PM triage.

### ANALYSIS-006: Remove unused alignment helpers and unreachable branches

- Severity: suggestion.
- Related task / requirement: 2.3; standing simplification goal. This suggestion removes code and adds no product requirement.
- Locations: `ui/src/app/layout/diff-view/markdown-preview.ts:554`, 569–596, 612; also the unused `oldCursor` assignments in `mergeInline`.
- Observation: `changedTextSpans` and `alignPlainText` are private helpers with no callers anywhere under `ui/src` (confirmed by `rg`). The cell-budget condition at line 612 is identical to the immediately preceding returning condition and is unreachable. The `wrapperChange` conditional returns `change` on both branches. The old cursor is assigned only to be voided. These leftovers obscure the one active inline alignment path.
- Proposed improvement and benefit: remove the two helpers (about 28 lines), the duplicate guard, the cursor, and replace the tautological conditional with the direct value. Approximately 35 lines/assignments can be removed without adding an abstraction.
- Behavior-preservation risks: no supported behavior should change; neither helper is exported, and both guard branches and wrapper values are provably redundant. Retain the active token-alignment budget and prefix/suffix trimming.
- Evidence type: source observation and reference search, not a performance measurement.
- Verification: existing build/type check and inline-model tests are sufficient; no new test is requested.
- Relationship: new finding, no prior ID.

## Re-verification

Not applicable: first independent analysis, no prior findings or correction target assigned. PM owns finding status and triage.

## Assessment and limitations

The strict plain-data document model, lazy parser worker, existing preference pipeline and read-only Git reuse fit the project architecture. No AI parity exception or platform-specific product branch was introduced. The five correctness warnings affect ordinary reading scenarios and should be resolved before claiming the implemented requirements complete; ANALYSIS-006 is an optional bounded simplification.

Analysis ran on Windows only. No real Mac, native window, independent browser network trace, contrast screenshot assessment, full build, format verification or full test suite was run by this analyzer; QA and the developer are handling those authorized checks concurrently. Recorded performance measurements were inspected rather than repeated, and no new latency claim is made. Inspection covers both delta specs and the shared source regressions, with runtime probes focused on the pure document model.

Only this assigned report is written as committable content. The temporary model-probe files were removed. No product file, task ledger, branch, commit, configuration, real user repository or remote was modified. Push/merge/CI closure remains behind the existing user gate.

