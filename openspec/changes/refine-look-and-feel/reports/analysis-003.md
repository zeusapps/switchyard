# Analysis report: refine-look-and-feel / Analysis 3

## Review target

- Reviewer / role: independent delegated analyzer / code-analyzer.
- Client / version / mode / model (resolved ID): Codex CLI 0.178.0 / generic specialist subagent, high reasoning / `gpt-6.1-sol`, as supplied in the assignment.
- Date: 2026-12-16T21:13:38Z.
- Change root / assignment: `openspec/changes/refine-look-and-feel` / Analysis 3, Build 4 recheck and regression.
- Task and requirement references: [tasks 2.1–2.5](../tasks.md), [design decision 8](../design.md), [app-shell](../specs/app-shell/spec.md), [code-diff-view](../specs/code-diff-view/spec.md).
- Scope and neighboring paths: `docs scripts src tests ui`, concentrating on theme mapping, theme/store loading, the worker protocol, diff rendering, startup HTML, preferences and their existing tests. Architectural boundary reference: `docs/development.md`.
- Baseline: `27b5165a6ed5b58b872a1d8708f6aa8a04b9a9f8`.
- HEAD: `fc7634c2c4c271437964b4f61f10fd0ccffa3605`, plus the reviewed working tree below.
- Prior reports: [Analysis 2](analysis-002.md), [QA 3](qa-003.md), [ledger](findings.md), [handoff](handoff.md).
- Rechecked IDs: ANALYSIS-021–025, ANALYSIS-027 and QA-034. ANALYSIS-026 remains assigned to phase 3 and was not rechecked. Reserved regression IDs ANALYSIS-041–050 were not needed.

Identity command, before and after the analysis:

```text
./scripts/review-identity.ps1 -Baseline 27b5165 -Paths docs scripts src tests ui
Before: head=fc7634c baseline=27b5165 files=49 diff=740fe35315a5 untracked=12/510fce17e0d5
After:  head=fc7634c baseline=27b5165 files=49 diff=740fe35315a5 untracked=12/510fce17e0d5
Tracked diff SHA-256: 740fe35315a5e9c31fbb0794519ac12a3307140956dc7289319c76e3f0932b4f
```

Both manifests and all file hashes matched. The manifest contains these 37 tracked modifications and 12 untracked additions:

```text
M docs/architecture.md
M docs/development.md
M src/ZeusApps.Git.Core/Preferences.cs
M src/ZeusApps.Git.Core/PreferencesStore.cs
M src/ZeusApps.Git.Server/EmbeddedInterface.cs
M src/ZeusApps.Git.Server/LocalServer.cs
M src/ZeusApps.Git.Server/ZeusApps.Git.Server.csproj
M tests/ZeusApps.Git.Tests/LocalServerEndpointTests.cs
M tests/ZeusApps.Git.Tests/PreferencesTests.cs
M ui/e2e/app.ts
M ui/e2e/commit-graph.spec.ts
M ui/package.json
M ui/scripts/stamp.mjs
M ui/src/app/core/api-client.ts
M ui/src/app/core/highlight-contrast.ts
M ui/src/app/core/highlight.worker.ts
M ui/src/app/core/highlighter.spec.ts
M ui/src/app/core/highlighter.ts
M ui/src/app/core/highlighting.ts
M ui/src/app/layout/diff-view/diff-view.scss
M ui/src/app/layout/diff-view/diff-view.ts
M ui/src/app/layout/diff-view/markdown-inline-view.scss
M ui/src/app/layout/graph/graph-geometry.spec.ts
M ui/src/app/layout/graph/graph-geometry.ts
M ui/src/app/layout/graph/graph-row.html
M ui/src/app/layout/graph/graph-row.scss
M ui/src/app/layout/graph/graph-row.ts
M ui/src/app/layout/graph/graph-view.scss
M ui/src/app/layout/tab-bar/tab-bar.scss
M ui/src/app/state/app.store.ts
M ui/src/app/state/with-diff.spec.ts
M ui/src/app/state/with-diff.ts
M ui/src/app/state/with-preferences.spec.ts
M ui/src/app/state/with-preferences.ts
M ui/src/main.ts
M ui/src/styles/_tokens.scss
M ui/src/styles/theme-contrast.spec.ts
? ui/e2e/color-themes.spec.ts
? ui/e2e/theme-screenshots.spec.ts
? ui/src/app/core/themes/color-pairs.ts
? ui/src/app/core/themes/color.spec.ts
? ui/src/app/core/themes/color.ts
? ui/src/app/core/themes/theme-css.ts
? ui/src/app/core/themes/theme-mapping.spec.ts
? ui/src/app/core/themes/theme-mapping.ts
? ui/src/app/core/themes/theme-service.spec.ts
? ui/src/app/core/themes/theme-service.ts
? ui/src/app/state/with-color-themes.spec.ts
? ui/src/app/state/with-color-themes.ts
```

Untracked SHA-256 values, unchanged before and after:

```text
f976fb17a1f5d6abe6412ca864b6475cede9cab410494442cc32ce1f7c93aa11 ui/e2e/color-themes.spec.ts
0e0cd926b5c82abaf976b33034f01c57d9464b7b843def1b61bcb934f970f4b7 ui/e2e/theme-screenshots.spec.ts
6a661edccd8b1cc3530d36c488367294c46ad6b5511dc166f5a292754441c015 ui/src/app/core/themes/color-pairs.ts
fbc2a150f9b3fd1a14822825a0b5491ffb046d66fb54f2c8608b18aabdb96114 ui/src/app/core/themes/color.spec.ts
64477adda19d0920bb3e6a223accecb1dce5b1894fa990c98c7884124b38dbfe ui/src/app/core/themes/color.ts
1ea846086180f82660710fe841febb0c5d50e3cfccc72181414886f31471896f ui/src/app/core/themes/theme-css.ts
3a77e0ec879ed2d8b6c614b584388a581e0d103996a483405c65098a1c641e06 ui/src/app/core/themes/theme-mapping.spec.ts
a184f85a7344d2b6929e346e07cd9b3f7f7f34ed734dcb3ddb60dc9a25016c8a ui/src/app/core/themes/theme-mapping.ts
e05a81c3d25be0be1f9dcab599596867d1c6327627960c5d039d59a2f8d38c2f ui/src/app/core/themes/theme-service.spec.ts
0c00b8cd0bfafdee86237e3cb16e8d39d8e58936d121caaab782a4ed47ffa7ef ui/src/app/core/themes/theme-service.ts
4e7cfd98e1e8c9e631ba13a5be044697ed745b204f8a6a6487b7d55fb8998d46 ui/src/app/state/with-color-themes.spec.ts
b4d2a9e788c1776d60eed65dde3f9d24e817aee551373d55deb67f51e165c970 ui/src/app/state/with-color-themes.ts
```

## Analysis performed

Probes used Node 24.13.0 on Windows. Disposable scripts and bundles are in ignored `artifacts/`; they do not change product files or the shared build output. Commands below run from the repository root.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Documentation | `npx ctx7@latest library Shiki "bundledThemesInfo lazy theme import and createHighlighterCore loadTheme codeToTokensWithThemes"`, followed by `npx ctx7@latest docs /shikijs/shiki/v4.6.0 "bundledThemesInfo lazy import theme metadata and loadTheme createHighlighterCore codeToTokensWithThemes"` | Primary Shiki documentation supports late registration and fine-grained imports. The package metadata was also inspected in installed 4.6.1. | Passed; the nearest version offered by the documentation index was 4.6.0. |
| Worker protocol and cancellation | `node artifacts/analysis3-probe.mjs`; bundle the actual worker and deliver its real message types in a VM | Send Nord, request unrecognized `.txt`, then TypeScript; repeat with the first request cancelled before execution. Both TypeScript results contain Nord's raw comment `#616E88` and keyword `#81A1C1`, with zero errors. | Passed. The theme is retained independently of the first request. |
| Store races | `node artifacts/analysis3-race.mjs`; bundle the actual feature and service, use delayed files and manually driven timers | A completed preview keeps its own ID/source while the next file is pending, then changes to the correct ID/source. An obsolete Nord load cannot replace Dracula when the delayed light mode subsequently updates the sheet. | Both original races passed independently; no wall-clock timing assertion. |
| Mapping and readable syntax | `node artifacts/analysis3-probe.mjs`; all 65 installed themes | 5,200 text/background pairs meet 4.5:1; 29,470 syntax/background checks meet 4.5:1. Eight lanes meet 3:1 on the actual rows, and their initials meet 4.5:1. All required properties are present. | Passed. Syntax checks cover declared token foregrounds on each of the five backgrounds. |
| Syntax separation | Same probe; comment, keyword and string colors corrected on their own context background | Pairwise OKLab distances ×100: Nord 2.870 / 12.675 / 13.549; Solarized Light 12.417 / 6.687 / 12.408; Dracula 20.197 / 35.405 / 34.739. | Passed. Nord retains a visible step for the closest pair and clear overall separation. This is measured color separation, not a new screenshot review. |
| Initial background, including the empty document | `node artifacts/analysis3-startup.mjs`; real existing Release backend with disposable persisted preferences, headless Edge, main script held until the empty document was inspected | Four cold starts follow fixed dark on a light system, fixed light on a dark system, and system mode on each system setting. Empty document and completed interface use the same selected page color. Across 241 / 33 / 37 / 38 sampled frames respectively, no other page color occurred. | Passed in Edge on Windows. Each process used `--no-window --data-dir` and the local pinned runtime; no user repository opened. |
| Startup mapping and privacy regression | Both probes plus source inspection | All 65 generated startup page entries equal the current live mapping. Anonymous HTML contains no startup style in all four starts. Only build-owned colors enter the authenticated HTML. | Passed; generated colors are derived, not a second handwritten palette or a saved-color preference. |
| Simplification and boundaries | Inspect assigned leftovers and neighboring call sites against `docs/development.md` | See re-verification table. Theme behavior remains in store/service; mapping stays pure; startup HTML stays in the server; no platform or AI dependency added. | No regression found. |
| Full build, format and automated suites | Not repeated by this analyzer | QA 4 runs these independently in parallel; the assignment prohibits competing for build outputs. | Not run here. This report does not claim QA's results. |

The first probe attempts needed two harness corrections: Windows ESM path handling and comparison of objects from different VM realms. Both were corrected in ignored scripts; all three final commands above exited 0.

## Findings

**No findings.** No new regression or suggestion was raised.

## Re-verification

All source references below refer to HEAD `fc7634c` plus the working tree identified above.

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-021 | `ui/src/app/core/highlighter.ts:54`; `ui/src/app/core/highlight.worker.ts:138` | A separate theme message populates `themeFiles` outside the request queue, before a request names its ID. Worker replacement still clears `sentThemes`. Both plain-text-first and cancelled-first worker probes return Nord with no errors. | Verified. |
| ANALYSIS-022 | `ui/src/app/state/with-color-themes.ts:45`, `:73`; `ui/src/app/core/themes/theme-service.ts:48` | The ID now comes from the mapped result. `loadInto` checks its sequence before assigning. Independent delayed-file probes reproduce both original orderings and preserve the correct result. | Verified. |
| ANALYSIS-023 | `ui/src/app/core/highlight.worker.ts:74`; `ui/src/app/layout/diff-view/diff-view.ts:764`; `ui/src/app/core/themes/color.ts:162` | Custom themes return raw token colors. The view splits tokens at word marks, chooses context/added/removed or the corresponding word fill, then corrects each part against that background. Both unified and side-by-side paths use `parts`. The all-theme checks and measured separation above pass. Switchyard's original correction stays in the worker and bypasses this custom-theme correction. | Verified; agreed variant B implemented. |
| ANALYSIS-024 | `ui/src/app/layout/diff-view/markdown-inline-view.scss:24`; `ui/src/app/core/themes/color-pairs.ts:52` | Added/changed/removed marks explicitly use `--ink`; those rules follow the secondary-text excerpt rules and win when both classes are present. The lane table now names page, hover, selection and warning rows. All mapped ink/mark and lane/background pairs pass. | Verified by source and numerical probe. Browser rendering is also covered by the existing quote test assigned to QA. |
| ANALYSIS-025 | `ui/src/app/core/themes/theme-service.ts:5`; `ui/package.json:7`; `docs/development.md` | Service and startup generator consume `bundledThemesInfo`. The generated theme-list source, generator and stale-copy test are absent. Lazy theme imports come from package metadata. Design decision 8 and task 2.2 now agree with this. | Verified. |
| ANALYSIS-027 | `ui/src/styles/theme-contrast.spec.ts`; `ui/src/app/core/themes/color-pairs.ts`; `ui/src/app/core/highlighting.ts`; `ui/src/app/core/highlight-contrast.ts`; `ui/src/app/state/with-preferences.ts`; `ui/src/app/state/with-diff.ts`; `ui/src/app/core/themes/theme-mapping.ts`; `ui/src/app/core/themes/theme-service.ts`; `ui/src/styles/_tokens.scss` | Contrast uses one shared calculation and table; property types derive from lists/keys. Unused code-theme foreground and contrast re-export are gone. Light/dark theme fields are read directly from the embedded backend contract. `colorize` no longer takes a fabricated abort signal. Unreachable editor-background replacements and unused `apply` parameter are gone. `--success-bg` is absent from tokens/table/mapping. Real read cancellation remains. | Verified; no behavior regression found. |
| QA-034 | `src/ZeusApps.Git.Server/EmbeddedInterface.cs:47`; `src/ZeusApps.Git.Server/LocalServer.cs:231`; `ui/scripts/stamp.mjs:13`; `ui/src/main.ts:17` | The signed-in document receives the selected page color and mode before scripts execute. Four persisted-preference cold starts show only the expected page color in the empty document and through bootstrap; the initializer removes startup styling after the mapped theme and mode are ready. Anonymous documents disclose no selected startup color. | Verified in Edge on Windows, including fixed and system modes. Native window appearance remains for phase 5. |

## Assessment and limitations

The assigned corrections are verified on the unchanged Build 4 target, with no new findings. The orchestrator owns ledger status and acceptance. ANALYSIS-026 remains deferred to task 3.4; the theme-picker interaction and recoloring an open diff through that picker remain phase 3 work.

This analysis inspected the theme/contrast and startup changes and independently exercised their worker, store, numerical and browser behavior. It did not repeat the eight-theme screenshot acceptance or the full suites; those remain the PM/QA evidence for tasks 2.5 and phase-wide regression. No new performance benchmark was needed, and no new latency claim is made.

macOS is unavailable. Edge on Windows is not a macOS trial. The native Windows window and user trial remain phase 5. AI parity is not applicable to this change. No commits, pushes, product edits or unexpected scoped mutations occurred. Only this assigned report and ignored disposable analysis output were written; probe processes were stopped by closing their own standard input.
