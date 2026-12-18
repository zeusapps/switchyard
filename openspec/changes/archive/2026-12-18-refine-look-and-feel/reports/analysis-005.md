# Analysis report: refine-look-and-feel / round 5

## Review target

- Reviewer / role: Analysis 5 / code-analyzer.
- Client / version / mode / model: Codex CLI 0.178.0, delegated independent recheck, assigned `gpt-6.1-sol`, high reasoning. Client version was observed in Analysis 4; independent runtime model resolution remains unavailable.
- Date: 2026-12-17 14:57 UTC.
- Change root / assignment: `openspec/changes/refine-look-and-feel`, Build 6, task 3.5.
- Requirement references: [Keyboard use of menus and Menus for items](../specs/context-menus/spec.md), [task 3.5](../tasks.md), [design decision 5](../design.md).
- Scope: recheck ANALYSIS-051 from [Analysis 4](analysis-004.md), with related QA-067 and QA-070 menu regression from [QA 6](qa-006.md). Inspected `ui/src/app/layout/overlays/context-menus.ts`, `shared/menu-target.ts`, virtual-list key handlers and templates in `layout/file-list/` and `layout/graph/`, overlay focus restoration and added coverage in `ui/e2e/overlays.spec.ts`. This was a targeted recheck, not a new general analysis.
- Baseline and HEAD: `5062d1a95a04f840652c9cac9ff2ca6415a62d4c`.
- Identity command before and after: `./scripts/review-identity.ps1 -Baseline 5062d1a -Paths docs scripts src tests ui`.
- Both summary lines: `head=5062d1a baseline=5062d1a files=31 diff=8d910e346418 untracked=13/065a6549af2d`.
- Both tracked diff SHA-256 values: `8d910e3464184eed4f10b3dcbb5fc653be44d2f369d4f323932ece46271e8588`.
- Manifest: the same 30 paths and statuses recorded in [Analysis 4](analysis-004.md), plus modified `ui/e2e/app.spec.ts`; 18 modified and 13 untracked files. No before/after difference or unexpected mutation.
- Untracked SHA-256 values, identical before and after, with paths relative to `ui/`:

| Path | SHA-256 |
| --- | --- |
| `e2e/overlays.spec.ts` | `c061ef1a2fcfeb8a80964eeaf5cc2ccd90d4413b8ab47b0c6354e730f2b1f71d` |
| `src/app/layout/command-panel/command-panel.html` | `4e40cf8a359758f5d7895fa2f9c3e5aee4e5d35193ad3114a7d81c6160957580` |
| `src/app/layout/command-panel/command-panel.scss` | `0c76bcccdbc12540b464f441520ca2de4c533f8196c16dbe6eec0bee027b1c67` |
| `src/app/layout/command-panel/command-panel.ts` | `ae49199359d305fb6f18b8b6064ee07753b053ca2d6a8b452bae079f9069f396` |
| `src/app/layout/overlays/actions.spec.ts` | `d3ab4cfaa939bc2fe741812cdf4b7fa5740bcbe9c90d3f792a7940e66f288d7d` |
| `src/app/layout/overlays/actions.ts` | `5557d5588c83ad87f05757764c719706d1482430e67b14aa0c2f687d97be2552` |
| `src/app/layout/overlays/context-menus.ts` | `1ff229409bf99c4ecd8ca30e9a19e7fe4d66cff474b7f7dabcfac3df5c794607` |
| `src/app/layout/overlays/overlays.html` | `953978e839b28ada70737ba5f6aba659cdab685a56f6b221ce85ac3f488642b7` |
| `src/app/layout/overlays/overlays.scss` | `d5148ff4f6f0054f0c78ebf04063cee805cd00e1e11b1d2a49714edc9799b7c6` |
| `src/app/layout/overlays/overlays.ts` | `2169993e2eab0d3fae4897ba7e3bcff0338d8dd93751f0b58071fef48c115333` |
| `src/app/shared/menu-target.ts` | `0913e002d0814b8dc2db561abaa94a89a1526e11072330a2f814f16c761681b2` |
| `src/app/state/with-overlay.spec.ts` | `23b3455230bcebe5c112190eb9da8372011b2ea53af0e0f0586f871c8587f92e` |
| `src/app/state/with-overlay.ts` | `762454cd6c10a29fa8fff9661c5f5da8e177875fdb89aa3db2b130630e2d2be1` |

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Keyboard target ownership | Source inspection of `file-list.ts:104`, `graph-view.ts:290`, `context-menus.ts` and `menu-target.ts` | The list reveals its current row without selecting another item. The document handler retains the active-descendant ID, waits for its row and stops when the focus, active item or overlay changes | Corrects the DOM-only assumption in ANALYSIS-051 |
| Original reproduction | `node artifacts/analysis-005/probe.cjs`, independently against the existing Windows Release backend in Edge | A disposable commit adds 300 files. Before scrolling, file 000 exists. At the bottom it is absent. Shift+F10 reveals file 000, marks it, copies `file-000.txt`, and restores list focus; after opening, its row exists and scroll offset is 0 | Passed |
| Other keyboard route and graph | Same probe, a 151-commit disposable history; both Shift+F10 and ContextMenu keys | Offscreen file and graph rows become visible before their menus open. Graph active-descendant ID remains unchanged and its menu identifies the original Many files commit. Escape returns graph focus | Passed |
| Pointer retargeting | Same probe: right-click a visible graph row, then the preceding row while the menu remains open | Exactly one mark on the newest target; Escape leaves zero marks and restores graph focus | QA-067 regression passed |
| Virtual row disposal/recycling | Same probe: scroll away from open file and graph menus; additionally repeat QA-070's 1000 × 630 wheel sequence, +2000, +2000, −300, over the file list clear of its menu | Menus close and marks disappear. Returning to the original file produces no stale mark | QA-070 regression passed |
| Correction complexity | Inspected marking helper, visibility observer, reactive current-target identity checks and lifecycle cleanup | One helper removes the old mark before adding the new one; observer is disconnected on destroy. Current target lookup reads the directive input so recycled commit/file identities can dismiss the menu | No new findings in assigned regression scope |
| Repository identity and whitespace | Identity command before/after; `git diff --check -- docs scripts src tests ui` | Exact matching identity; diff check exit 0 with a line-ending notice only | Passed; no source writes |

The probe completed successfully twice. The second run also included the exact QA-070 wheel pattern. It ran directly through Node and Playwright without writing the regular test output directories. Supporting code is ignored under `artifacts/analysis-005/`; reproduction details and results are recorded here so the report is usable without that local artifact.

## Findings

**No new findings.** Reserved IDs ANALYSIS-071–080 were unused. ANALYSIS-052 was outside this recheck and was not reconsidered.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-051 | Build 6 identity above | Original 300-file reproduction now opens the original current file's menu after revealing it. Both keyboard menu keys work; a 151-commit graph independently verifies the same offscreen-row path without changing selection | verified |
| QA-067, related regression | Same identity | Successive graph right-clicks leave exactly one current mark; Escape clears it | verified within this menu regression scope; QA owns its formal recheck |
| QA-070, related regression | Same identity | Menu closes and mark clears when the anchor scrolls away, including the reported wheel sequence at 1000 × 630. Returning to the original row leaves no mark. Checked both virtual lists | verified within this menu regression scope; QA owns its formal recheck |

## Assessment and limitations

ANALYSIS-051 is independently verified on the assigned Build 6 target. Its related pointer-menu regressions also passed. No further correction is recommended from this recheck. The PM owns finding status and acceptance.

All browser checks ran on Windows in Edge against the already built Release backend without a native window. Each run used its own temporary Git repository, isolated Git configuration and disposable app data, stopped only its own browser/backend, and removed its fixture. No real Mac or native host trial was performed. QA owns builds, formatting, regular suites and WebKit results; none were rerun here. Current CDK documentation fetched for Analysis 4 remains applicable; this recheck introduced no additional library-API assumption. Allowed writes were this report and ignored probe code only; no implementation, tasks, ledger, QA output or Git writes occurred. No quota-threshold alert was observed.
