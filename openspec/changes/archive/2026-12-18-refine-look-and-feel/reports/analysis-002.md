# Analysis report: refine-look-and-feel / Analysis 2

## Review target

- Reviewer / role: independent analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.349 (reported by the installed command) / specialist subagent, auto mode / claude-opus-5-5
- Date: 2026-12-16T20:20Z
- Change root / assignment: `openspec/changes/refine-look-and-feel` / Analysis 2, milestone review of task group 2
- Task and requirement references: [tasks 2.1 to 2.5 and group 3](../tasks.md); [design decision 8](../design.md); [app-shell](../specs/app-shell/spec.md), [command-panel](../specs/command-panel/spec.md) and [code-diff-view](../specs/code-diff-view/spec.md)
- Scope and relevant neighboring paths: `docs scripts src tests ui`; mainly `ui/src/app/core/themes/`, the highlighter and its worker, `with-color-themes.ts`, `with-diff.ts`, and every style sheet that uses a color property
- Baseline commit: `27b5165a6ed5b58b872a1d8708f6aa8a04b9a9f8`
- Implementation identity: `head=27b5165 baseline=27b5165 files=43 diff=7887a8e0b9f5 untracked=14/a4a0aba31f68`. HEAD is the baseline. Tracked diff SHA-256 `7887a8e0b9f550909163abf071cf51ad66ce135d2f96b9c84f8070a34c4ecacf`
- Before/after identity: the summary line after the analysis is identical
- Prior reports / rechecked findings: [Analysis 1](analysis-001.md); ANALYSIS-003, 004 and 011

## Analysis performed

All probes ran on Windows with Node 24 and the repository's own source files, bundled into a temporary folder.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Worker protocol | The real worker bundle, fed with the messages that `Highlighter` sends | A theme is lost for the session | ANALYSIS-021 |
| State and races | The real store feature and `ThemeService` with delayed theme files | Two orders give a theme's ID to another theme's file | ANALYSIS-022 |
| Syntax colors | Token colors of a TypeScript and a C# sample in all 65 themes, under several ways to correct them | Tables in ANALYSIS-023 | ANALYSIS-023 |
| Table of color pairs | Every color use in the style sheets against `TEXT_ON` and `LANE_ON`, then measured in all themes | One missing pair fails in 23 themes | ANALYSIS-024 |
| Theme list, generator, direct import | Reading `shiki/themes`, and bundling both forms | The package already exports the same list | ANALYSIS-025 |
| Interface for phase 3 | Reading against tasks 3.3 and 3.4 | Preview, cancel and choose exist; the mode in view is missing | ANALYSIS-026 |
| Duplication and leftovers | Reading, and counting which branches the 65 themes reach | Several small parts can go | ANALYSIS-027 |
| Blending, contrast and lightness arithmetic | Reading and the measurements above | Correct. Every corrected color reached 4.5:1 | No finding |
| Cost of the mapping | All 65 themes mapped three times | 6 to 7 ms in total, so about 0.1 ms for each theme | No finding |
| Memory for previewed themes | Heap after loading, registering and using all 65 themes | 6.6 MB for the files and 7.8 MB in the highlighter | No finding. Keeping them is fine |
| System switch before the second theme has loaded | Reading the style sheet rules | The light block is missing for a moment, so Switchyard's light colors show, then the theme | Accepted. It cannot mix the two modes |
| Theme change while a diff is being highlighted | Reading `recolorDiffs`, `colorize` and `Highlighter` | The older request answers null, and a replaced diff is not patched | Correct apart from 021 and 022 |
| Start-up | Reading `main.ts` and the initializer | The theme is in the document before the first paint. A failed file is handled. A file request that never ends would hold the window back | Known limitation. The preferences request before it has the same exposure, both come from the app's own local server, and a timeout would be code for a case that the user does not hit |
| Direct import of `@shikijs/themes` | Package files and existing code | `shiki` pins it to the exact version, and 23 language imports and the two GitHub themes already did the same before this change | Accepted. ANALYSIS-025 removes the 65 new ones |

## Findings

### ANALYSIS-021: A theme file can get lost in the worker, and code then keeps Switchyard's colors until the app restarts

- Severity: warning (blocking recommended)
- Related task / requirement: 2.4; Color themes, "SHALL apply to the whole window ... highlighted code"
- Locations: `ui/src/app/core/highlight.worker.ts:47`, `:112-119`; `ui/src/app/core/highlighter.ts:52-60`
- Observation: the window sends a theme file only with the first request that names the theme and then marks it as sent. The worker registers it only if it gets as far as `usable()`. It returns before that when the file's language is not recognized, and when the request was cancelled. Every later request then fails with "The theme file of ... was not sent" and is colored with Switchyard's GitHub colors, which were never checked against the theme's backgrounds.

  The first case is ordinary use: with a saved theme, the first diff opened after the start is a `.txt` file, a license or any other unrecognized file. From then on all code has the wrong colors. The second case needs a request that is cancelled while the worker still loads its first files.
- Proposed improvement and benefit: send the theme file as its own message, `{ type: "theme", id, source }`, before the request. The worker puts it into a map when the message arrives, outside the queue, and registers it on first use. The request then names only the theme. This also removes the optional `source` from the request.
- Behavior-preservation risks: small. `sentThemes` still has to be cleared when the worker is replaced.
- Evidence type: measured result. With Nord, the sequence `.txt`, then `.ts` gives `#ffc0c4`, `#b8d7ff` and `#b7d7a8`, which are Switchyard's colors, and the error above. The same `.ts` file alone gives Nord's colors.
- Verification / measurement plan: one browser test that opens a `.txt` file first and then a code file with a saved theme.
- Relationship: none

### ANALYSIS-022: A slow theme file can be stored under the ID of another theme

- Severity: warning (blocking recommended, at the latest before 3.4)
- Related task / requirement: 2.3, 2.4, 3.4; Choosing a color theme
- Locations: `ui/src/app/state/with-color-themes.ts:46-49`, `:83-89`
- Observation: there are two causes, and both were reproduced.
  1. `toCode` takes the ID from the *wanted* theme, but the colors and file from the theme that is *loaded*. If the 150 ms timer of theme A ends while theme B is still loading, the worker receives "B with the file of A". B's own file is not sent afterwards, because B counts as sent. Code in B then keeps A's token colors until a restart, also when B is the theme that the user keeps.
  2. `mapped[kind]` is assigned before the sequence number is checked. An older load that ends late overwrites the newer theme, and the next `show()`, for example from the other mode, puts it into the window.

  Until phase 3 only a start can change a theme, so this is not visible yet. Moving through the list with the arrow keys is exactly this pattern.
- Proposed improvement and benefit: let `ThemeService.load` put the ID into the mapped theme and use that in `toCode`. Assign only after the check. One small function for both modes does it: load, return if a newer run started, assign, show. The service already never throws, so the two nested `try` blocks can go as well.
- Behavior-preservation risks: none expected.
- Evidence type: measured result. Case 1 sent `monokai with the file of nord`. Case 2 showed Dracula first and then Nord (`#2e3440`), although Dracula was wanted.
- Verification / measurement plan: two unit tests in `with-color-themes.spec.ts` with delayed files.
- Relationship: ANALYSIS-021 makes the effect permanent

### ANALYSIS-023: Correcting each token against all five code backgrounds makes many themes nearly one color

- Severity: warning (decision recommended before phase 2 is accepted)
- Related task / requirement: 2.4, 2.5; Readable in every theme: "change its lightness as little as needed ... so that comments, strings and keywords still differ"
- Locations: `ui/src/app/core/highlight.worker.ts:74-85`; `ui/src/app/layout/diff-view/diff-view.ts:572-585`, `:763-790`; `ui/src/app/core/themes/theme-mapping.ts` (`tint`, `mark`)
- Observation: one color must pass on context, added and removed lines and on both marks. The strongest background decides for all of them. In dark themes that is the green mark: in Nord it has 1.69:1 against the editor, because an equal HSL lightness is a much higher luminance for green than for red. So a comment on an unchanged line is corrected for a mark that it does not stand on.

  "Apart" is the average distance between the token colors of a theme (OKLab, times 100). "Merged" counts pairs of colors that clearly differ in the theme (8 or more) and hardly differ afterwards (below 5).

  | Correction | Apart, all 65 | Apart, 44 dark | Apart, 21 light | Merged pairs | Nord | Solarized Light |
  | --- | --- | --- | --- | --- | --- | --- |
  | None (the theme itself) | 20.7 | 20.0 | 22.3 | 0 | 17.6 | 17.3 |
  | Today: all five backgrounds | 15.5 | 14.6 | 17.3 | 88 in 39 themes | 6.6 | 11.2 |
  | A: softer fills, still all five | 17.1 | 17.0 | 17.3 | 49 in 27 themes | 11.5 | 11.2 |
  | B: own background, context line | 18.7 | 18.3 | 19.5 | 20 in 17 themes | 13.5 | 13.2 |
  | B: own background, added line | 17.8 | 17.2 | 19.1 | 30 in 23 themes | 11.2 | 12.9 |
  | B: own background, removed line | 18.3 | 18.2 | 18.5 | 29 in 20 themes | 13.6 | 12.3 |
  | B: own background, added mark | 15.8 | 14.6 | 18.3 | 76 in 39 themes | 6.6 | 12.3 |
  | B: own background, removed mark | 17.2 | 17.1 | 17.3 | 50 in 27 themes | 12.0 | 11.2 |

  The context row of B is the most that any method can reach at 4.5:1. On context lines B changes 27% of the token colors instead of 55%. Solarized Light stays darker than in VS Code in every variant, because seven of its eight token colors have less than 4.5:1 on its own editor background.

  For A, I replaced strong fills with ones close to the luminance of the editor, as strong as they need to be to stay visible (a distance of 5). It does not help light themes, because a pale background has no room for color without getting darker, and it changes the fills of most themes.
- Proposed improvement and benefit: **use B, and do the correction in the diff view.** The worker returns the theme's own token colors. The view knows the kind of line and whether a part is marked, and calls `correctColor(blend(color, background), [{ background, min: 4.5 }])` with that one background from `codeThemes`. Benefits:
  - Unchanged lines, which are most of a diff, reach the best possible result, and the fills stay as they are.
  - The request to the worker needs no backgrounds and no foreground any more.
  - After a theme change, the old tokens are readable on the new backgrounds at once, not only when the worker answers.
  - The worker saves the correction for each token. It took 55 to 82 ms for each mode on 42,000 tokens, beside 376 ms for the highlighting itself.

  Switchyard stays as it is: its tokens are already final, and a mode without a theme skips the correction.
- Cost: about 20 lines in the view and fewer lines in the worker, its messages and the mapping. 1,200 corrections, about one full screen, took 1.2 ms.
- Behavior-preservation risks: the same token has a slightly different lightness on context, added and removed lines, and can change inside a line where a mark begins. The hue stays. Marked words in dark themes do not improve. If the pictures still look flat there, lower the luminance of the derived green mark as a second step; do not start with it.
- Evidence type: measured result for the colors and times; the code size is an estimate
- Verification / measurement plan: change the comment test over all themes to check each background by itself, and take the pictures of Nord, Solarized Light and Catppuccin Latte again.
- Relationship: the PM's note on Nord in the [ledger](findings.md)

### ANALYSIS-024: Secondary text on marked words is missing in the table of color pairs

- Severity: warning
- Related task / requirement: 2.2; Readable in every theme, "including added, removed and marked text in diffs"
- Locations: `ui/src/app/core/themes/color-pairs.ts:28-34`, `:48-49`; `ui/src/app/layout/diff-view/markdown-block-view.scss:254-260`; `ui/src/app/layout/diff-view/markdown-inline-view.scss:1-11`, `:29-33`; `ui/src/app/layout/graph/graph-view.scss:73`; `ui/src/app/layout/graph/graph-row.scss:17-20`
- Observation: in rendered Markdown, a quote and a source excerpt use `--text-secondary`, and changed words in them stand on `--diff-word-added` or `--diff-word-removed`. The table leaves this pair out, so it is neither corrected nor tested. It is below 4.5:1 in 23 of 65 themes; the lowest are Catppuccin Frappé with 3.24 on added and Catppuccin Latte with 3.58 on removed. Switchyard passes with at least 4.87.

  `LANE_ON` also names the wrong rows. Graph rows have no background of their own and stand on `--page`, and a search match uses `--warning-bg`. The table has `--surface` instead. Nothing fails today: the lowest values are 3.30 on the page and 3.10 on a match.
- Proposed improvement and benefit: give changed words in rendered Markdown `color: var(--ink)`, which the table already covers on both marks. The rule must also win over the color of the source excerpt in the same file. Do not add the two marks to the row of `--text-secondary`: that would make it look like ordinary text in 12 themes instead of 3. Replace `surface` in `LANE_ON` with `page` and add `warning-bg`.
- Behavior-preservation risks: changed words in a quote become slightly stronger, also in Switchyard.
- Evidence type: measured result
- Verification / measurement plan: the existing test over all themes covers `LANE_ON`. Look at a quote with a changed word in Catppuccin Frappé.
- Relationship: completes ANALYSIS-003

### ANALYSIS-025: The generated theme list repeats a list that the package already exports

- Severity: suggestion
- Related task / requirement: 2.2; design decision 8, "A generated list holds each theme's ID, name and kind"
- Locations: `ui/src/app/core/themes/theme-list.ts` (146 lines), `ui/scripts/generate-themes.mjs` (33 lines), `ui/package.json:7`, `ui/src/app/core/themes/theme-mapping.spec.ts:9-16`, `docs/development.md:96`
- Observation: `bundledThemesInfo` from `shiki/themes` holds the ID, name, kind and a lazy `import` for each theme. The generator reads exactly this list and writes it out again, and a test compares the copy with the original. The generator itself is fine: its output is sorted and always the same, and the test finds a stale copy.
- Proposed improvement and benefit: import `bundledThemesInfo` in `ThemeService` and in the list of phase 3. This removes about 190 lines, a script, a test and a step after each update of `shiki`. It also removes the 65 direct imports of a package that is not declared.
- Behavior-preservation risks: the design names a generated list, so the PM has to accept the change. Keep the type `ThemeKind` in the mapping.
- Evidence type: measured result. Bundled with splitting, both forms give 66 files, and the entry file has 7,525 bytes instead of 7,428.
- Verification / measurement plan: the interface build still has one file for each theme, and the existing tests of `ThemeService`.
- Relationship: none

### ANALYSIS-026: Phase 3 cannot ask which mode is in view

- Severity: suggestion
- Related task / requirement: 3.4; Choosing a color theme, and design decision 8 ("A list for the mode that is not in use has no preview and says so")
- Locations: `ui/src/app/state/with-color-themes.ts:22-28`, `:34-39`, `:99-107`
- Observation: previewing, ending a preview and choosing are enough for the panel. The missing part is the mode in view. `shownKind()` is private and reads `matchMedia` only when it is called, so nothing learns that the system switched while a list is open. The panel would have to repeat this rule.

  A preview is also kept for both modes, although only the mode in view can have one.
- Proposed improvement and benefit: in 3.4, add one `shownKind` computed signal, fed by a listener for the system setting, and use it in `syncColorThemes` and in the panel. Make the preview one value, `{ kind, id } | null`. Nothing has to be done before 3.4.
- Behavior-preservation risks: `syncColorThemes` would run again when the system switches. That is harmless, because the files are kept.
- Evidence type: source observation
- Verification / measurement plan: the browser tests of task 3.4.
- Relationship: none

### ANALYSIS-027: Duplicate tests and leftovers

- Severity: suggestion
- Related task / requirement: 2.1 to 2.4
- Locations and observation:
  - `ui/src/styles/theme-contrast.spec.ts:17-27`, `:29-51`: the three older groups of tests (39 pairs in each mode) are all part of the new group that reads `TEXT_ON`. The file also has its own copy of the contrast calculation, now that `color.ts` has one. About 35 lines.
  - `ui/src/app/core/themes/color-pairs.ts:7-23`, `:57-74`: every background and text property is written twice, as a type and as a list. The type can come from the list, and the text properties are the keys of `TEXT_ON`. About 20 lines.
  - `ui/src/app/core/highlighting.ts:32`: `CodeTheme.foreground` is sent to the worker and never read, and so is the `code.foreground` behind it.
  - `ui/src/app/core/highlight-contrast.ts:3`: nothing uses the repeated export of `contrast`.
  - `ui/src/app/state/with-preferences.ts:71-72`: the replacement value for "an older backend" cannot be needed, because the interface is built into the backend, which always sends both fields.
  - `ui/src/app/state/with-diff.ts:112-117`, `:146`: `colorize` gets a made-up abort signal from `recolorDiffs`. The new check that the diff is still the same one already covers a closed and a replaced diff, so the parameter can go.
  - `ui/src/app/core/themes/theme-mapping.ts:54`: all 65 themes have `editor.background`, and importing themes is not planned, so the two replacements behind it are never reached.
  - `ui/src/app/core/themes/theme-service.ts:56`: the third parameter of `apply` is never passed.
  - `--success-bg` is not used by any style. It is older than this change, but the new table and mapping carry it on.

  The table of replaced GitHub colors in `highlight-contrast.ts` is not a leftover: the design keeps Switchyard's present code colors on purpose. With ANALYSIS-023 the two ways of correcting stay apart, one in the worker for Switchyard and one in the view for themes.
- Proposed improvement and benefit: remove them when the same files are open for the findings above. About 70 lines less, and one list to read for color pairs.
- Behavior-preservation risks: none expected. The test data of `with-preferences.spec.ts` needs the two fields.
- Evidence type: source observation; the themes without `editor.background` were counted
- Verification / measurement plan: the existing unit tests.
- Relationship: none

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-003 | Same identity | The opacity of the line numbers is gone. One table feeds the correction and the tests, and it contains every pair that the finding listed. I compared it with every color use in the styles: one more pair is missing, see ANALYSIS-024 | verified; the new gap is ANALYSIS-024 |
| ANALYSIS-004 | Same identity | `--lane-0` to `--lane-7` exist in both modes with the old values, `laneColor` returns the property, and the two unused colors are gone | verified |
| ANALYSIS-011 | Same identity | `--shadow` is dark with transparency in both modes and is used in both places. No `--scrim` is left. The mapping refuses a light shadow | verified |

## Assessment and limitations

The structure is good: the mapping is a pure function, the components did not change, and following the system needs no code. The mapping has many limits, but most of them decide something for a real theme, so I do not suggest a rewrite.

I recommend fixing ANALYSIS-021, 022 and 024 and deciding on 023 before phase 2 is accepted. They touch the same few files: 021 and 023 both make the message to the worker smaller, and 023 makes part of the code in 027 unnecessary. 025 is a cheap simplification if the PM accepts the change to the design. 026 belongs to task 3.4.

Decisions needed: own background in the view (recommended) or softer fills for ANALYSIS-023, and dropping the generated list for ANALYSIS-025.

Not done: the functional suites, build and format check (QA), a run in the real window or on a Mac, and new pictures with the recommended correction. The figures for both variants come from a prototype in a temporary folder, with two code samples from this repository. Nothing was written except this report and disposable data in the temporary folder.
