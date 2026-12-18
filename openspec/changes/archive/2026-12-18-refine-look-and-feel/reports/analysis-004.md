# Analysis report: refine-look-and-feel / round 4

## Review target

- Reviewer / role: Analysis 4 / code-analyzer.
- Client / version / mode / model: Codex CLI 0.178.0, delegated independent milestone review, assigned `gpt-6.1-sol`, high reasoning. The client version was checked with `codex --version`; independent runtime model resolution was unavailable.
- Date: 2026-12-17 08:24 UTC.
- Change root / assignment: `openspec/changes/refine-look-and-feel`, Analysis 4, Build 5.
- Task and requirement references: [tasks 3.1–3.5](../tasks.md), [design decisions 3–5 and 8](../design.md), [command panel](../specs/command-panel/spec.md), [context menus](../specs/context-menus/spec.md), [app shell](../specs/app-shell/spec.md), [repository tabs](../specs/repository-tabs/spec.md), and [code diff view](../specs/code-diff-view/spec.md). Read the proposal, roadmap and development/architecture rules as well.
- Scope: the overlay feature, action registry, command panel, context-menu target directive, tab bar, graph, sidebar, file list, diff-view integration, theme state and their unit/browser tests. No AI feature changes.
- Baseline and HEAD: `5062d1a95a04f840652c9cac9ff2ca6415a62d4c`.
- Identity command, before and after: `./scripts/review-identity.ps1 -Baseline 5062d1a -Paths docs scripts src tests ui`.
- Both summary lines: `head=5062d1a baseline=5062d1a files=30 diff=d85e4187391a untracked=13/c283640dfa5a`.
- Tracked diff SHA-256, both times: `d85e4187391afe5c627d18bedc48d39a787eb6362642fdfcd0ba0e815d0a6876`.
- Manifest: 17 modified and 13 untracked files. Modified: `ui/e2e/{repository-tabs,sidebar}.spec.ts`, `ui/src/app/app.{html,ts}`, `layout/diff-view/diff-view.ts`, `layout/file-list/file-list.{html,ts}`, `layout/graph/graph-view.{html,ts}`, `layout/sidebar/sidebar.{html,ts}`, `layout/tab-bar/tab-bar.{html,scss,ts}`, `state/app.store.ts`, `state/with-color-themes.ts` (layout and state paths relative to `ui/src/app/`), and `ui/src/styles.scss`.
- Untracked files and hashes, identical before and after:

| Path relative to `ui/` | SHA-256 |
| --- | --- |
| `e2e/overlays.spec.ts` | `5356eb19fd9a80c126e12b5a648f02cb251808400750c93f63cb8877444f993e` |
| `src/app/layout/command-panel/command-panel.html` | `4e40cf8a359758f5d7895fa2f9c3e5aee4e5d35193ad3114a7d81c6160957580` |
| `src/app/layout/command-panel/command-panel.scss` | `0c76bcccdbc12540b464f441520ca2de4c533f8196c16dbe6eec0bee027b1c67` |
| `src/app/layout/command-panel/command-panel.ts` | `bcfaf32a5feef2e555cb3c7699afafb280483d77bc36c4beeae2cbbfa93f1a25` |
| `src/app/layout/overlays/actions.spec.ts` | `d3ab4cfaa939bc2fe741812cdf4b7fa5740bcbe9c90d3f792a7940e66f288d7d` |
| `src/app/layout/overlays/actions.ts` | `5557d5588c83ad87f05757764c719706d1482430e67b14aa0c2f687d97be2552` |
| `src/app/layout/overlays/context-menus.ts` | `bd6b0cc829fd0fab995df8e16b272b4f2d1331241ed28ad40e234fe145b43399` |
| `src/app/layout/overlays/overlays.html` | `58fee26d01ef2b23ae7c09b48a59624287eda3cf1cfe78167ffd3cf6022ac508` |
| `src/app/layout/overlays/overlays.scss` | `d5148ff4f6f0054f0c78ebf04063cee805cd00e1e11b1d2a49714edc9799b7c6` |
| `src/app/layout/overlays/overlays.ts` | `c4ebf35c8e2d97beff449b1ac241842693eb0766603cac033606b9ab16df0586` |
| `src/app/shared/menu-target.ts` | `d0b4e80e4befa56d284b2ae766eeab33be29eea3980fa5a076bd52a9099fd818` |
| `src/app/state/with-overlay.spec.ts` | `23b3455230bcebe5c112190eb9da8372011b2ea53af0e0f0586f871c8587f92e` |
| `src/app/state/with-overlay.ts` | `762454cd6c10a29fa8fff9661c5f5da8e177875fdb89aa3db2b130630e2d2be1` |

- Prior report / recheck: [Analysis 2](analysis-002.md), ANALYSIS-026. [Handoff](handoff.md) supplied the pinned SDK and phase boundary.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Ownership and shortcuts | Inspected overlay state, capture-phase tab shortcuts, graph/diff Escape guards, modal cancellation and focus restoration | A single overlay union guards background shortcuts; all five normal tab-close entry routes ask first; failed-repository page buttons retain direct close | No additional defect found in these paths |
| Action availability and reading position | Inspected registry, matching/ranking, 50-entry cap, diff-control registration and existing browser cases | Diff layout and Markdown commands call the view's existing anchor-preserving transitions; unavailable actions are omitted | No speculative registry abstraction or performance change recommended |
| Keyboard menus and virtual lists | `node artifacts/analysis-004/probe.cjs`, an ignored independent script, with a disposable repository containing 300 added files | Initial cursor row present; after scrolling, cursor row absent, `scrollTop=7216`, visible menu count `0` after Shift+F10 | Reproduced ANALYSIS-051 in Edge on Windows |
| System mode and preview | Same independent probe: preview Nord in dark, switch system media to light, back to dark, then Escape | Surface became `#2e3440`, then `#ffffff`, then `#2e3440`; Escape restored the original dark surface. Both persisted theme IDs remained `switchyard` | ANALYSIS-026 verified independently |
| Complexity and duplication | Compared new action handlers with existing sidebar handlers and state boundaries | WeakMap target lookup preserves presentational file-list boundaries; explicit overlay lifecycle is small; worktree policy has one new copy | ANALYSIS-052 is a small optional simplification |
| Platform semantics and current API | Inspected Cmd/Ctrl selection, Mac Ctrl+click capture, native text-menu exceptions; ran `npx ctx7@latest library "Angular CDK" "CdkContextMenuTrigger programmatic open close focus keyboard Tab dismissal"`, then versioned docs for `/angular/components/v21.2.14` | Official CDK API documents the programmatic coordinate-based trigger open and close used here | No Mac or native WKWebView trial; no claim that simulated Mac input proves it |
| Identity and hygiene | Identity command before/after; `git diff --check -- docs scripts src tests ui` | Exact matching manifest and hashes; diff check exit 0, with only a line-ending notice | No source mutation. QA owns build, format verification and regular suites |

## Findings

### ANALYSIS-051: Keyboard menus silently fail when the current virtual row has scrolled away

- Severity: warning.
- Related task / requirement: 3.5, Keyboard use of menus; design decision 5's current-row resolution.
- Locations at the reviewed identity: `ui/src/app/layout/overlays/context-menus.ts:77–79`; neighboring `ui/src/app/layout/file-list/file-list.ts:89–97`, `ui/src/app/layout/file-list/file-list.html:12`, and `ui/src/app/layout/graph/graph-view.ts:138–142`.
- Observation: the generic keyboard handler obtains the current row only with `document.getElementById(aria-activedescendant)`. Both file and graph lists virtualize rows. Scrolling with the mouse can remove the current cursor/selection row from the DOM without changing that cursor. The handler then consumes Shift+F10 and returns without opening anything. This needs only an ordinary long changed-file list, not an external race or invalid state.
- Independent reproduction: open a commit adding 300 files, focus its file list, open and dismiss Shift+F10 once, then scroll to the bottom without changing its cursor. The active descendant still names `file-000.txt`, but the row no longer exists; another Shift+F10 yields zero menus. The same DOM-only assumption applies to the graph; that second list was inspected, not independently reproduced.
- Proposed improvement and benefit: let each focused virtual list resolve its current item and reveal its row before the keyboard menu is positioned. Retain the single shared menu and target mechanism; resolve the row after rendering rather than substituting a different visible item. This makes the required keyboard route work after normal scrolling.
- Behavior-preservation risks: keep the original current file/commit, avoid changing the selection, and restore list focus when the menu closes. Scrolling the cursor into view is preferable to anchoring a menu to an absent element.
- Evidence type: measured browser result plus source observation.
- Verification: repeat the above disposable long-file-list case after correction; inspect the corresponding graph path. The existing Keyboard use of menus scenario supplies the acceptance criterion.
- Relationship: new; no prior ID located for this case.

### ANALYSIS-052: Worktree activation policy now has a second owner

- Severity: suggestion.
- Related task / requirement: 3.3 and 3.5, worktree command/menu actions.
- Locations at the reviewed identity: `ui/src/app/layout/overlays/actions.ts:91–94`; `ui/src/app/layout/sidebar/sidebar.ts:69–73`.
- Observation: both handlers independently decide whether a reference's saved `tabId` still belongs to an open tab, activate it when present, and otherwise open its folder. The stale-tab-ID rule already had a specific comment in the sidebar and is copied into the registry. This is roughly five lines of duplicated policy; no current functional divergence was observed.
- Proposed improvement and benefit: move this small decision to one store method used by the sidebar and registry. No action framework or new feature is needed. It gives the existing stale-reference behavior one owner before later worktree actions arrive.
- Behavior-preservation risks: preserve the check against the live tab list, and retain exclusion of current or missing worktrees at the entry points. Simply activating the stored ID would break reopening a worktree whose tab was closed after the references loaded.
- Evidence type: source observation.
- Verification: existing worktree browser cases are sufficient; no additional test requested for this suggestion.
- Relationship: new.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-026 | Build 5 identity above | `with-color-themes.ts` exposes one computed `shownKind`, fed by a media change listener with cleanup; `themePreview` is one `{ kind, id }` value. The command panel and synchronizer read that same kind. The disposable Edge probe verified a dark/light/dark system change during an open preview, cancellation and unchanged saved preferences | verified; ledger status remains the PM's decision |

## Assessment and limitations

The implementation keeps the planned store and component boundaries and reuses the established diff transitions. Recommend correcting ANALYSIS-051 before phase 3 acceptance. ANALYSIS-052 is a small optional consolidation, with no present behavior failure. No performance regression was measured or alleged; the bounded command list and existing memoized registry need no new benchmark framework.

The independent probe ran twice on Windows against the existing Release backend, without a real window. Each run created its own temporary Git repository, empty global configuration and disposable app data, then stopped only its own backend/browser and deleted its fixture. It produced no QA suite outputs. Supporting probe code remains ignored under `artifacts/analysis-004/`; the reproduction and observed results are recorded above so the report does not depend on that local artifact.

Build, .NET/interface/full browser suites and format verification belong to QA for this milestone. Live diff preservation was inspected against the existing coverage rather than rerun here. Actual Windows host acceptance remains phase 5. No Mac is available; native Cmd/Ctrl+click behavior and WKWebView remain unverified. The SDK pin was respected; this review did not rebuild. Allowed writes were this report and ignored probe code only. No implementation, task, ledger or Git write was made.
