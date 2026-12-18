# Analysis report: show-file-icons / Analysis 1 (milestone 1, tasks 1.1 and 1.2)

## Review target

- Reviewer / role: code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, subagent in auto mode / `claude-opus-5-5` (role default)
- Date: 2026-12-18T23:28Z to 23:40Z (UTC)
- Change root / assignment: `openspec/changes/show-file-icons` in the worktree of branch `change/show-file-icons` / Analysis 1
- Task and requirement references: tasks 1.1 and 1.2 ([tasks.md](../tasks.md)); decisions 1 to 3 and 5 of [design.md](../design.md); requirements "The icon for a name follows the icon set's rules", "Icons follow the color mode", "Icons load when needed" of [specs/file-icons/spec.md](../specs/file-icons/spec.md); "Build 1" in [findings.md](findings.md)
- Scope and relevant neighboring paths: `ui/package.json`, `ui/package-lock.json`, `ui/angular.json`, `ui/scripts/file-icons.mjs`, `ui/src/app/core/file-icons/*`, `src/ZeusApps.Git.Server/ZeusApps.Git.Server.csproj`; neighbors read: `ui/src/app/core/http.ts`, `ui/scripts/check-boundaries.mjs`, `ui/scripts/stamp.mjs`, `ui/src/app/state/with-color-themes.ts`, `ui/src/app/layout/file-list/file-rows.ts`, `src/ZeusApps.Git.Server/LocalServer.cs`, `docs/roadmaps/v1.md` (shared decisions), `docs/architecture.md` ("Interface"), `ui/node_modules/material-icon-theme` 5.41.0 (`dist/material-icons.json`, `dist/module/index.cjs`), and VS Code 1.151.0 as installed on the machine (`resources/app/out/vs/workbench/workbench.desktop.main.js` and the built-in `extensions/*/package.json`)
- Baseline commit: `f7b79b5`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline f7b79b5 -Paths docs,scripts,src,tests,ui` gave HEAD `f7b79b511ae6482a37a1e844243c3f59dc7c209d`; manifest `? ui/scripts/file-icons.mjs`, `? ui/src/app/core/file-icons/{file-icon-rules.spec.ts,file-icon-rules.ts,file-icon-service.spec.ts,file-icon-service.ts}`, `M src/ZeusApps.Git.Server/ZeusApps.Git.Server.csproj`, `M ui/angular.json`, `M ui/package-lock.json`, `M ui/package.json`; tracked diff SHA-256 `2bdb0254fdf9c73d9f7cc39bdbffd76f4540d9e083a1daa0279fea79d94cf80c`; `Summary: head=f7b79b5 baseline=f7b79b5 files=9 diff=2bdb0254fdf9 untracked=5/aba8b3fa41ee`
- Before/after identity: after the analysis the same command gave `Summary: head=f7b79b5 baseline=f7b79b5 files=9 diff=2bdb0254fdf9 untracked=5/aba8b3fa41ee`, identical. Outside the scoped paths, `reports/qa-001.md` appeared during the analysis (QA's report, not this reviewer's write).
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Architecture: lookup order against VS Code | Read VS Code 1.151.0's file icon code in the installed workbench bundle (`processIconThemeDocument`, `getIconClasses`, the parent-folder helper and the stylesheet loop). Wrote a throwaway Node simulation of it in the system temp folder: CSS classes on the element, the number of classes per selector, ties won by the later rule in the style sheet (definition IDs in first-seen order, regular pass before `light`), and language detection from the 84 built-in language contributions (file name, then the longest pattern, then the longest extension). Compared it with `iconFor` over the real rules (`buildRules` on the installed manifest). | 28,828 cases across dark and light: every file-name key, every extension key as `f.<ext>` and `a.b.<ext>`, every built-in VS Code extension and file name, the spec examples, and every folder key in its closed and open form. | Equal except in three groups: parent-folder rules, 257 of them, which the resolver never applies (ANALYSIS-001); 19 language cases and one light tie (ANALYSIS-005). Compound extensions, the leading dot, case, light overrides at the same step, open folders and the 6-entry language table all match. First-line detection (shebang) was not simulated; the spec excludes content. |
| Architecture: rules service | Read `file-icon-service.ts`, `core/http.ts`, the shared decision 12, the "Interface" section of `docs/architecture.md`, and searched `layout/`, `shared/` and `app/` for `inject(` of core services. | No component injects a core service today. Every core service is stateless and called by a store feature (`with-color-themes`, `with-diff`). `FileIconService` is the only core service that holds a signal. | Drift (ANALYSIS-002). The fetch uses the existing `requestJson`, and so `cache: "no-store"`. A failure that holds for the whole session is proportionate: the files are embedded in the same process. |
| Architecture: boundary check | Read `ui/scripts/check-boundaries.mjs`; `npm test` runs it. | It skips all of `core/` and `state/` (line 21) and forbids named services elsewhere (line 8). | `core/file-icons/` is covered in the sense that it may fetch. Nothing stops a layout or shared component from injecting `FileIconService` (part of ANALYSIS-002). |
| Architecture: icon loading in group 2 | Read the server's common headers. | `LocalServer.cs:134` sets `Cache-Control: no-store` on every response, the embedded interface files included. | Risk for the "at most once" requirement (ANALYSIS-003, hypothesis). |
| Build script and future versions | Read `file-icons.mjs` and the package's generator (`dist/module/index.cjs`: icon path prefix `./../icons/`, `-open`, `_light`, `.clone.svg`). Read-only checks in Node: `buildRules` on the installed manifest equals the built `dist/ui/browser/file-icons/rules.json`; a bad language table throws; the 1,199 distinct icon names in the rules all exist among the 1,261 copied SVGs. | Pinned exact version, lockfile integrity, and a throw on a missing definition, a case collision or an unknown language ID. No check that a referenced SVG is copied, and no check that a source section exists. The unit tests use a hand-copied slice, not the package. | ANALYSIS-004. |
| Duplication / size | Measured the sections of `rules.json` and checked whether the open folder names can be derived from the closed ones. | 383,475 B in total (48,989 B gzipped). `folderNamesOpen` takes 152,997 B, and all 4,694 + 25 (light) entries equal the closed name with `-open` added before `.clone` or `_light`. Parsing the file in Node takes about 3.6 ms. 62 copied SVGs (146,449 B of 1,036,921 B) are referenced by no rule: icon packs that are off by default, and alternative icons. | ANALYSIS-006 (optional). Shipping the unreferenced icons follows the user's "whole set" decision, so no finding. |
| Performance: cost per call and memoizing | Throwaway micro-benchmark in Node 24.13.0 on Windows: 20,000 file paths of 30 types, warmed up, 7 samples of 10 passes each, medians. | `iconFor`: typical names (`src/app/feature-n/fileN.ext`) 250 ns per call in dark and 309 ns in light (5.0 and 6.2 ms per 20,000); names with five dots 605 and 920 ns (12.1 and 18.4 ms per 20,000). A variant without closures or arrays was not faster (270 to 1,153 ns). Memoizing by base name gave no gain, because names in a file list are unique. The machine was shared with another agent's browser run, so the spread is wide (min to max up to 1.6x). | No finding. Memoizing is not worth adding. The cost matters only if group 2 computes icons for every row rather than for the drawn rows (see the assessment). |
| `UiInput` with `scripts/*.mjs` | Read the csproj target and the scripts folder. | The glob covers `stamp.mjs` and `file-icons.mjs`, which the build runs, and also `check-boundaries.mjs`, which the build does not run. | Correct. An edit to the boundary check causes one extra interface build, which costs nothing that matters, and the glob picks up later build scripts. No finding. Already true before this change: an upgrade of the package changes `package-lock.json` and so rebuilds the interface, but `npm ci` runs only when `node_modules` is missing, so a stale install is used until someone runs `npm ci` by hand. The notice still names the version that is actually installed. |
| Checks | `npm test` in `ui/` (boundary check and Vitest) | 40 files, 690 tests passed, exit 0 | Passed on Windows. Not run: `npm run build` and `dotnet build`. Both rewrite `ui/dist/ui`, which the browser suite of another agent on this machine may be serving. The built output was checked read-only instead. No Playwright suite ran, as the assignment says. |

## Findings

### ANALYSIS-001: Parent-folder rules of the icon set are never applied

- Severity: warning
- Related task / requirement: 1.2; decision 3; requirement "The icon for a name follows the icon set's rules"; task 2.1 (callers)
- Locations: `ui/src/app/core/file-icons/file-icon-rules.ts:34` (`name.slice(name.lastIndexOf("/") + 1)`); `ui/scripts/file-icons.mjs:28-36` (keeps these keys)
- Observation: Material 5.41.0 has 204 file-name rules, 25 folder-name rules (and their 25 open forms), and 28 light file-name rules whose key names a parent folder, such as `.github/workflows`, `.github/ISSUE_TEMPLATE`, `.devcontainer/devcontainer.json`, `.github/FUNDING.yml`, `.config/postcssrc.json` and `src/bashly.yaml`. VS Code applies them: its helper adds the class `<parent>-name-dir-icon`, and `getIconClasses` puts the immediate parent folder on each element (regular expression `/(?:\/|^)(?:([^\/]+)\/)?([^\/]+)$/`). The resolver drops everything before the last `/`, so these 257 keys sit in `rules.json` and never match. In this repository, `.github/workflows` shows the plain folder icon where VS Code shows `folder-gh-workflows`. A compacted tree row `.github/workflows` shows the same plain icon, because `FolderRow.name` joins the chain with `/`. Measured with the simulation: 204 file cases and 50 folder cases differ in each mode.
- Proposed improvement and benefit: settle the argument now, before group 2 binds callers to it. Callers pass the whole path (a file row's `path`, a folder row's path from its key, the diff header's path). The resolver takes the last two segments and, for the file-name and folder-name steps, tries `parent/name` before `name`, in the light table first and then the regular one. That adds about four lines and one test in the existing test style. The other choice is to drop keys that contain `/` in `buildRules` and record the gap as a known limitation. That makes `rules.json` slightly smaller, but icons then differ from VS Code in common repositories.
- Behavior-preservation risks: only names under those parent folders change. VS Code gives a parent rule one more class, so a parent rule beats a plain rule of the same kind. Trying it first reproduces that. The `/` before the name is already handled, and the existing "uses a path's last segment" test stays valid.
- Evidence type: measured result (simulation of VS Code 1.151.0 against the real rules) and source observation
- Verification / measurement plan: a unit test of `.github/workflows` (closed and open) and `.devcontainer/devcontainer.json` against real or sliced rules; rerun the comparison and expect 0 parent-folder differences.
- Relationship: none

### ANALYSIS-002: The rules service keeps shared state outside the store and is meant for components to inject

- Severity: warning
- Related task / requirement: 1.2; decisions 3 to 5; shared decision 12 in `docs/roadmaps/v1.md`; `docs/architecture.md` "Interface"
- Locations: `ui/src/app/core/file-icons/file-icon-service.ts:8-24`; `ui/scripts/check-boundaries.mjs:8,21`; design.md decisions 3 and 5
- Observation: decision 12, which the user asked for, puts shared state in the SignalStore. It also says that HTTP code lives in services that the store calls, never in components, and that presentational components use only inputs and outputs. In the code today every core service is stateless and only store features call it: `ThemeService` from `with-color-themes`, and `MarkdownPreviewService` and `Highlighter` from `with-diff`. No file in `layout/`, `shared/` or `app/` injects a core service. `FileIconService` holds a `signal` with the session's rules and starts an HTTP request from inside a read (`iconFor` calls `load()`). Design decisions 4 and 5 have a row component that calls it and also reads the color mode from the store, so it acts as a container in every virtual row. The boundary check allows all of `core/` and forbids only named services elsewhere, so it would not report a layout or shared component that injects `FileIconService`. The design records no exception to decision 12.
- Proposed improvement and benefit: the PM decides before task 2.1, using one of two options.
  - (a) Follow the rule. The store holds the rules. The store is at its 15-feature limit, so they go into an existing feature, for example `withColorThemes`, since the icons follow its `visibleKind`. A load method starts the request, the file list and diff view containers call it when they first show rows (not from a `computed`), and the containers call the pure `iconFor(path, kind, store.visibleKind(), store.iconRules())` for each drawn row. The icon element takes the icon name as an input. `FileIconService` shrinks to a stateless loader, and `FileIconService` joins the boundary check's forbidden list.
  - (b) Keep the service and record a justified exception in design.md and `docs/architecture.md`: the rules are static build output, not repository state. Even then, the row element should take the icon name as an input, and only the containers should read the mode.
  
  (a) adds a few lines to the store and removes the signal and the flag from the service. (b) costs no code, but leaves a documented second pattern.
- Behavior-preservation risks: whichever option is chosen, the rules must still not load at startup ("No icons at startup"). With (a), the load must be triggered from the first rows shown, not from an initializer.
- Evidence type: source observation
- Verification / measurement plan: the unit tests of the loader or the store method (one request, final failure); `npm test` with the extended forbidden list; the startup test of task 2.3.
- Relationship: none

### ANALYSIS-003: Icons are served with `Cache-Control: no-store`, so "each icon loads at most once" depends on the browser engine

- Severity: warning
- Related task / requirement: decision 4; requirement "Icons load when needed" (scenario "A large folder"); tasks 2.3 and 3.1
- Locations: `src/ZeusApps.Git.Server/LocalServer.cs:134`; design.md line 40 ("keeps it in its memory cache")
- Observation: the server sets `Cache-Control: no-store` on every response, the embedded `file-icons/*.svg` included. Reusing an icon then relies on the engine reusing an image inside the same document (the HTML "list of available images") rather than on HTTP caching. In a virtual list, rows that scroll back into view are new `<img>` elements for URLs that were loaded before. As far as I know, Chromium (WebView2) returns an image in that list before it applies `no-store`. WebKit (the macOS window) clears its set of validated URLs after the page's load event, and in this single-page app every row is drawn after that event. If so, WebKit fetches again. I have not verified either engine's behavior here.
- Proposed improvement and benefit: change no code yet. Run task 2.3's request count in Chromium and in WebKit (task 3.1 already plans the new browser tests in WebKit for Windows). If WebKit fetches an icon twice, the narrow fix is a cache header for `file-icons/` only: the files are pinned by the package version, and every other response keeps `no-store`. Record which engines were tried, following the platform rule in AGENTS.md.
- Behavior-preservation risks: a cache header on `file-icons/` would let an icon outlive a package upgrade in the webview's disk cache. On macOS that cache sits outside the data folder (a known limitation). Use a header with a version in the path, or one that lasts only for the session.
- Evidence type: source observation (the header) and performance hypothesis (engine behavior)
- Verification / measurement plan: task 2.3, scrolling 20,000 rows down and back up with request counting, in both engines.
- Relationship: none

### ANALYSIS-004: A package upgrade is guarded less than the design says

- Severity: suggestion
- Related task / requirement: 1.1, 1.2; design.md decision 2 and the risk "A rule change in a later version of the set changes icons" (line 51)
- Locations: `ui/scripts/file-icons.mjs:21-58`; `ui/src/app/core/file-icons/file-icon-rules.spec.ts:3-37`; `ui/angular.json` (the `*.svg` asset glob)
- Observation: the design names "the unit tests of decision 3" as the guard for a new version. Those tests run on a hand-copied slice ("A slice of the real rules … for 5.41.0"), so a new manifest that renames `angular-component.clone`, drops `pom.xml` or changes the folder rules fails no test. That slice is also a copy of the rules that can drift. In the script, a section that is renamed or missing becomes `{}` without a message (`convert(table ?? {})`), so whole families of icons would disappear. Nothing checks that every icon name in the rules exists as `icons/<name>.svg`: the asset glob copies only the top folder, and `basename` drops any subfolder. A new layout would therefore give empty icon boxes rather than a failed build. Today all 1,199 referenced names exist (checked).
- Proposed improvement and benefit: in `buildRules` or `main`, fail when one of `fileNames`, `fileExtensions`, `languageIds`, `folderNames` or `folderNamesExpanded` is missing or empty. Also fail when an `iconPath` does not have the form `./../icons/<name>.svg`, or when that file is missing. That is about six lines and makes an upgrade fail loudly. Optionally, run the spec's scenario examples (the "other stacks", exact name, longest extension and case scenarios) against `buildRules` over the installed manifest instead of the slice. Keep the slice only for the synthetic edge cases (`constructor`, `b.c`, `nope`), which also removes the copied data. If no real-data test is added, correct the design's risk line.
- Behavior-preservation risks: none for 5.41.0. Feasibility of the real-data test: the Angular unit-test builder may not bundle the `node:path` import of `file-icons.mjs`. Replacing `basename` with string operations would make `buildRules` free of the environment. Not tried.
- Evidence type: source observation; the existence check was measured (0 of 1,199 missing)
- Verification / measurement plan: run `buildRules` with a manifest that lacks `folderNamesExpanded` and with an `iconPath` in a subfolder: both throw. `npm test` passes.
- Relationship: none

### ANALYSIS-005: Smaller differences from VS Code, to record as known limitations

- Severity: suggestion
- Related task / requirement: 1.2, 3.2; decision 3; the "light table checked at each step" choice in findings.md "Build 1"
- Locations: `ui/src/app/core/file-icons/file-icon-rules.ts:35-58`
- Observation: measured with the simulation:
  - **Language detection.** VS Code also picks languages by file name and pattern, so `Jenkinsfile.prod` gets the groovy icon (`Jenkinsfile*`) and `OCamlMakefile` gets the makefile icon. It also uses dot-file extensions on longer names, so `x.babelrc`, `x.eslintrc`, `x.gitignore` and nine more get json, git or settings icons where the resolver shows the generic icon. That is 19 cases in each mode. The 6-entry table is complete for the gaps that a dot-file name alone reaches.
  - **Light ties.** In VS Code a light rule has one more class, so a light extension of m segments ties with a regular extension of m+1 segments, and the later rule in the style sheet, the light one, wins. The one case in 5.41.0 is `*.pdm.toml` in light mode: VS Code shows `toml_light`, the resolver shows `pdm`. The claim "as VS Code applies light associations" is therefore true in all but this tie.
  - **Content.** Detection from the first line (a shebang) is out of scope by the spec.
- Proposed improvement and benefit: no code. Add one line under the known limitations in `docs/architecture.md` at task 3.2. A real user rarely hits these names.
- Behavior-preservation risks: none
- Evidence type: measured result (simulation)
- Verification / measurement plan: documentation review at task 3.2
- Relationship: none

### ANALYSIS-006: The open folder table can be derived (optional)

- Severity: suggestion
- Related task / requirement: 1.1; decision 2
- Locations: `ui/scripts/file-icons.mjs:42`; `ui/src/app/core/file-icons/file-icon-rules.ts:3-9,46-49`
- Observation: `folderNamesOpen` takes 152,997 of the 383,475 B in `rules.json` (40%; about 15 kB of the 49 kB gzipped). Every one of its 4,694 regular and 25 light entries has the same keys as the closed table, and each value is the closed value with `-open` before `.clone` or `_light`. The package's generator uses the same convention (`-open`, `_light`, `.clone.svg` in `dist/module/index.cjs`).
- Proposed improvement and benefit: only if the PM wants the smaller file. The script checks the convention for every entry and fails on an exception, then omits the table, and the resolver derives the open name. The benefit is modest: the file is read once from loopback, and parsing it takes about 3.6 ms in Node. The cost is a naming rule in the resolver, protected by a build check. It is reasonable to leave this alone.
- Behavior-preservation risks: a later version with an irregular open icon would fail the build, which is the intended guard.
- Evidence type: measured result
- Verification / measurement plan: the existing open and closed folder unit tests; a comparison of the open icon for every folder key before and after.
- Relationship: none

## Re-verification

None. This is the first analysis of the change.

## Assessment and limitations

The pure resolver is small and readable. For everything the 5.41.0 manifest expresses without a parent folder, it is equivalent to how VS Code 1.151.0 applies the same manifest: exact names over extensions, longest compound extension first, a leading dot as a separator, case, light overrides at the same step, and open and closed folders. The remaining differences are measured and listed in ANALYSIS-001 and ANALYSIS-005. The build script is pinned and fails on the most likely upgrade errors, except those in ANALYSIS-004. `UiInput` with `scripts/*.mjs` is correct.

Settle ANALYSIS-001 (whether the resolver takes a path) and ANALYSIS-002 (where the rules and the mode come from) before task 2.1, because group 2's callers bind to both.

Guidance for group 2, from the measurements:

- Memoizing is not worth adding. A call costs about 0.25 to 0.9 µs, so the 30 to 60 drawn rows of the virtual list cost tens of microseconds for each change detection.
- Compute the icon for drawn rows only, from the row's path, the mode and the rules. Do not put it in the row model of `file-rows.ts` for all rows. A mode change and each theme preview in the command panel would otherwise recompute up to 20,000 entries, measured at 5 to 23 ms each in Node.
- Run task 2.3's request count in both engines (ANALYSIS-003).

Not done:

- No `npm run build` or `dotnet build`: both rewrite `ui/dist/ui`, which another agent's browser run on this machine may be serving. The output was checked read-only instead, and `buildRules` on the installed manifest reproduces it byte for byte.
- No Playwright suite and no browser probe, as the assignment says.
- The benchmark and the simulation ran only on Windows, in Node 24.13.0, with throwaway scripts in the system temp folder. Nothing was written to the change apart from this report.
- The VS Code comparison simulates selector strength and style-sheet order from the shipped code. It does not render a real explorer.

Design text that no longer matches the implementation: decision 2 still says the script runs "in the development server's asset step", which the PM dropped in Build 1. The risk line of ANALYSIS-004 is the other.

No unexpected writes in the reviewed paths.
