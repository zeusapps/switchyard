# Analysis report: refine-look-and-feel / 001

## Review target

- Reviewer / role: independent specialist / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.348, subagent, `claude-opus-5-5`
- Date: 2026-12-16 18:24 UTC
- Change root / assignment: `openspec/changes/refine-look-and-feel`, Analysis 1
- Task and requirement references: [tasks](../tasks.md) 1.1 to 1.4; [design](../design.md) decisions 1, 2 and 8; [app-shell](../specs/app-shell/spec.md) and [commit-graph](../specs/commit-graph/spec.md)
- Scope and relevant neighboring paths: `docs scripts src tests ui`; also `GraphLayout.cs`, `RepositoryEndpoints.cs`, the theme contrast test and the installed `@shikijs/themes`
- Baseline commit: `e3f8e2a9c938a6fb1e15697ddc6b84c10955160b`
- Implementation identity, before: `head=e3f8e2a baseline=e3f8e2a files=26 diff=f4fe0833c55a untracked=4/ffae91c2a7ef`. Manifest: 22 modified files in `docs` and `ui`, and 4 untracked files. Full diff SHA-256 `f4fe0833c55a775c16edc0b19100f89e8a56569aa497ca83ad641e026de6f390`. Untracked SHA-256 prefixes: `look-screenshots.spec.ts` `946cacb1`, `co-authors.spec.ts` `53eb44c0`, `co-authors.ts` `495173db`, `_controls.scss` `343992c6`.
- Before/after identity: the summary line, full diff hash and untracked hashes were the same after the analysis. No unexpected change.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Half-panel rule | The built app with a disposable repository and data folder, in Edge, measured at four window heights. Then the same with replacement styles added to the page. Edge and WebKit for Windows | Table in ANALYSIS-001 | The rule fails with two co-authors; a layout without an estimate holds |
| Shared styles | Read every changed style sheet; searched for literal sizes, colors and opacity; compared class names in styles and templates | ANALYSIS-006, 007, 009 | Good overall. Few leftovers |
| Style size | Compiled all style sheets of both revisions with the installed Sass, compressed | 41,082 to 53,901 bytes; gzip of the joined text 8,396 to 9,187. `main` is 552 kB against a warning limit of 1 MB | No performance concern |
| Theme readiness | Read all uses of color properties; calculated contrasts for both Switchyard themes; read the colors of all 65 themes | ANALYSIS-002, 003, 004, 011 | The mapping does not exist yet, so theme figures show a risk and not a defect |
| Merge detection | Read the layout algorithm and row contract; checked shallow clones of depth 1, 2 and 3 with real git | ANALYSIS-005 | Correct for real data |
| `coAuthorsOf` | Timed with long input; compared with a shorter version | ANALYSIS-008 | Repeat rule matches the design. One slow pattern |
| Template and tests | Read both, and compared with existing screenshot tests | ANALYSIS-009, 010 | Duplication, one test whose title is not true |
| Functional suites, build, format | Not performed | QA owns them in this round | Not applicable |

## Findings

### ANALYSIS-001: The 190 px estimate is already too small for two co-authors

- Severity: warning
- Related task / requirement: 1.4; Selecting a commit ("leave at least half of the panel for changed files at normal desktop sizes")
- Locations: `ui/src/app/layout/details-panel/details-panel.scss:22`, `:186`, `:356`
- Observation: the limit `max(72px, calc(50cqh - 242px))` assumes that everything above the expanded details is about 190 px high. At the default panel width it is 140 px without co-authors, 196 px with two (the scenario in the specification), 213 px with two and a wrapped subject, and 248 px with four. Above the estimate, the whole panel starts to scroll and the files lose their half. Below it, the files get more than half while the details stay cramped. The existing browser test has one co-author, so it passes.

  Visible share of the panel for the files, with details expanded (how far the panel itself scrolls, in pixels):

  | Window height | Co-authors | Now | Without the estimate |
  | --- | --- | --- | --- |
  | 1080 | 2 | 0.500 (6) | 0.500 (0) |
  | 1080 | 4 | 0.455 (58) | 0.500 (0) |
  | 900 | 0 | 0.560 (0), details 164 px | 0.500 (0), details 214 px |
  | 900 | 2 | 0.500 (6) | 0.500 (0) |
  | 900 | 2, wrapped subject | 0.487 (23) | 0.500 (0) |
  | 900 | 4 | 0.446 (58) | 0.500 (0) |
  | 720 | 4 | 0.431 (58) | 0.500 (0) |
  | 500 | 2 | 0.234 (129) | 0.500 (0) |

  WebKit for Windows gave the same shares for two and four co-authors at 900 and 500.
- Proposed improvement and benefit: let the flex layout divide the space. This removes `container-type`, the `cqh` formula and its comment, and works for any height of the summary. The measured rules were:

  ```scss
  .card.top { flex: 0 1 auto; min-height: 0; overflow-y: auto; > * { flex: none; } }
  .card.top > .commit-details { flex: 0 1 auto; min-height: 72px; } // no max-height
  .changes { flex: 1 0 calc(50% + var(--space-3)); min-height: 0; }
  ```

- Behavior-preservation risks: when the panel is too low for the summary and 72 px of details, the card scrolls and no longer the whole panel. At a window height of 720 that starts with two co-authors (3 px). At 500 the visible part of the summary is about 83 px, and the toggle can need scrolling inside the card. Check how that feels at the minimum size. Stashes use the same card, so a long stash message then scrolls in it too. The comparison and uncommitted-changes cards are not affected.
- Evidence type: measured result
- Verification / measurement plan: give the existing test "commit details start compact and expand…" two more co-authors and a subject that wraps; it already checks the half and that the panel does not scroll. No new test is needed. Update the sentence about `cqh` in `docs/architecture.md`.
- Relationship: none

### ANALYSIS-002: The pressed state of a switch group depends on two surfaces being different

- Severity: warning
- Related task / requirement: 1.1, before 2.2; Consistent controls ("in every color theme")
- Locations: `ui/src/styles/_controls.scss:122-127`, used by the theme picker, the list and tree switch, and both diff switches
- Observation: a pressed button differs from its group by `--surface` on `--surface-muted`, a ring in `--border`, and `--ink` instead of `--text-secondary`. In Switchyard the fill contrast is only 1.13:1 (dark) and 1.12:1 (light), and the ring 1.36:1 and 1.24:1. In the dark theme the pressed button is darker than its group while a hovered one is lighter, so hover looks more active than pressed.

  Themes make this worse. Of the 65 installed themes, 32 have the same side bar and editor color, 20 more are below 1.1:1, and 3 define no side bar color. 40 have no border color of at least 1.2:1 against the editor among the four usual keys. 36 have both problems, among them Dark+, Light+ and Catppuccin Latte, which the design chose for inspection.
- Proposed improvement and benefit: in the mixin, use `--accent-bg` with a ring in `--accent` for the pressed state, as selected rows and the earlier list and tree switch did. The existing contrast test already holds `--accent` to 4.5:1 on every surface, so the mapping has to keep it visible. This is one change in one place.
- Behavior-preservation risks: a visible change in four places; take the pictures again. The focus ring is also `--accent`, but lies outside the button with an offset.
- Evidence type: measured result for Switchyard and the theme files; the effect in mapped themes is a hypothesis until 2.2 exists
- Verification / measurement plan: look at the four switches in both themes now, and in the eight themes of task 2.5.
- Relationship: none

### ANALYSIS-003: Text stands on backgrounds that the contrast test does not know, and line numbers are already too faint

- Severity: warning
- Related task / requirement: 2.2; Readable in every theme. The causes are older than this change
- Locations: `ui/src/app/layout/diff-view/diff-view.scss:268-271`; `ui/src/styles/theme-contrast.spec.ts:24-32`
- Observation: design decision 8 corrects each text color against every background it is used on. The only list of those pairs is in the contrast test, and it is incomplete:
  - Line numbers are `--muted` with `opacity: 0.78`. The result is 3.48:1 on context, 3.28:1 on added and 3.28:1 on removed lines in the light theme, and 4.36:1 on added lines in the dark theme. Correcting the property cannot repair this, because the opacity is applied afterwards.
  - Not listed: `--muted` on the diff backgrounds; `--success` and `--danger` on the diff backgrounds (change marks), on `--page`, `--surface`, `--hover` and `--accent-bg` (file counts, also in hovered and selected rows); `--warning` on `--surface` and `--page` (stash name, file badge, tab with a problem); `--text`, `--muted` and `--text-secondary` on `--accent-bg` (selected rows, comparison); `--text-secondary` on `--warning-bg` (git is missing).

  All of these pairs pass in Switchyard (the lowest is 4.77:1), so only the opacity is a present defect. In the 65 themes they are unprotected.
- Proposed improvement and benefit: remove the opacity from `.number`. In task 2.2, keep one table from text property to backgrounds and use it for both the correction and the test, instead of a second list.
- Behavior-preservation risks: line numbers become slightly stronger.
- Evidence type: measured result (calculated from the color values)
- Verification / measurement plan: the contrast test of task 2.2 over that table.
- Relationship: none

### ANALYSIS-004: Lane colors are constants in code, and two of the ten are never used

- Severity: suggestion
- Related task / requirement: 2.2, 2.3; design decision 8 ("Keep the ten lane colors")
- Locations: `ui/src/app/layout/graph/graph-geometry.ts:15`, `:30-32`; `src/ZeusApps.Git.Core/Repositories/GraphLayout.cs:49`
- Observation: all other interface colors come from custom properties. The lane colors are written as hex values into each row's SVG, so a style element for a theme cannot change them, and following the system without code would not work for them. The backend assigns eight colors (`ColorCount = 8`, three bits on the wire), so entries nine and ten can never appear. The design counts ten.
- Proposed improvement and benefit: in phase 2, add `--lane-0` to `--lane-7` to the tokens and let `laneColor` return `var(--lane-N)`. Drop the two unused colors and correct the number in the design. The fixed dark text of the initials (`graph-row.scss:175`) can stay: on a lane at the planned 3:1 minimum against white it still has about 5.7:1.
- Behavior-preservation risks: the new browser test for merge nodes expects a hex value in `fill` and has to check the property instead.
- Evidence type: source observation
- Verification / measurement plan: the existing unit test of `laneColor` and the pictures of the graph.
- Relationship: none

### ANALYSIS-005: A merge is recognized by counting lines, although the backend knows its parents

- Severity: suggestion
- Related task / requirement: 1.2; Merge node
- Locations: `ui/src/app/layout/graph/graph-row.ts:98-102`; `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs:18-27`
- Observation: the present rule is correct for real data. The layout frees the node's column before it collects the passing lines, so every line that starts there belongs to a parent. It would miss a merge only when a parent is not in the list, because no line is drawn then. Shallow clones do not cause that: git reports a commit at the boundary with no parents at all, which I checked at depths 1 to 3. The cost while scrolling does not matter either, since the row already sorts and draws the same short list. The weakness is that the node depends on a detail of the lane algorithm, explained only in a comment.
- Proposed improvement and benefit: the server's row already has `Parents`. Send `merge` (more than one parent, and not a stash) in `RowDto` and read it in the row. This replaces the rule and the `lineFrom` import with one field. Not urgent: accepting the present rule is reasonable.
- Behavior-preservation risks: one more field in each row of a page, about 14 bytes before compression, and in the test data.
- Evidence type: source observation, with a git probe for shallow clones
- Verification / measurement plan: the existing browser test for merge nodes.
- Relationship: none

### ANALYSIS-006: Quiet and icon buttons repeat the whole plain button

- Severity: suggestion
- Related task / requirement: 1.1; design decision 1
- Locations: `ui/src/styles/_controls.scss:51-60`, `:64-81`, `:129-138`; `details-panel.scss:162`, `:403`; `diff-view.scss:136-147`, `:456`
- Observation: `button-quiet` and `button-icon` include `button-plain`. In the details panel and the diff view every `button` already has the plain style, so each use writes the same block again, three times over in the diff view. The icon drawing rules are also written twice in the shared file itself.
- Proposed improvement and benefit: split the difference into its own mixin (`quiet`, `icon`) for places where the plain style is already there, and put the icon rules into one mixin. A trial gave 9,101 to 7,617 bytes for the details panel and 12,678 to 10,636 for the diff view. Compressed that is under 100 bytes each, so the gain is clearer code and not speed.
- Behavior-preservation risks: rules with equal weight depend on their order; keep the differences after the base.
- Evidence type: measured result
- Verification / measurement plan: compare the pictures.
- Relationship: none

### ANALYSIS-007: A few controls still have their own version of the shared style

- Severity: suggestion
- Related task / requirement: 1.1; Consistent controls
- Locations and observation:
  - `tab-bar.scss:45-47` and `:106-110`: the close button's hover fill is now `--hover`, the same as the hovered tab behind it. On an inactive tab the button no longer shows a fill on hover; before this change it was `--surface-muted`.
  - `diff-view.scss:139-142`: `.quiet` sets `--muted` over the mixin's color, so "Copy path" is fainter than "Copy hash" in the details panel.
  - `diff-view.scss:165` and `details-panel.scss:292`: the label with a checkbox is styled twice, with different gaps and text colors.
  - `theme-picker.html:12`: the stroke and size attributes on the icon are now overruled by the mixin and do nothing.
  - `graph-view.scss:97`: a remaining `font-size: 12px`.
- Proposed improvement and benefit: give `.close:hover` a fill that differs from the tab; delete the color override, the attributes and the literal; add a small mixin for the checkbox label. After that the shared file is the only place for these controls. The remaining literals, such as row heights, code text, pills and the 20 px fold buttons, have a reason.
- Behavior-preservation risks: small visible differences only.
- Evidence type: source observation
- Verification / measurement plan: compare the pictures, and hover over the close button of an inactive tab.
- Relationship: none

### ANALYSIS-008: `coAuthorsOf` slows down sharply on a long run of spaces

- Severity: suggestion
- Related task / requirement: 1.3
- Locations: `ui/src/app/layout/details-panel/co-authors.ts:7-8`
- Observation: both patterns end in a lazy group followed by optional spaces and the end of the line, so the time grows with the square of a run of spaces inside a trailer. Measured: 73 ms for 10,000 spaces, 567 ms for 30,000 and 6.5 s for 100,000, during which the window does not respond. Many `<` characters and 100,000 trailer lines are harmless (under 25 ms). A message like this is very unlikely, so this is worth doing only because the fix is shorter code.

  The repeat rule follows the design: by email in any letter case, or by name when there is no email. "Sam" without an email and "Sam" with one give two badges, which the design accepts.
- Proposed improvement and benefit: trim in code instead of in the pattern: `/^\s*co-authored-by\s*:(.*)$/i`, trim the value, then `/^(.*?)<([^<>]*)>$/`, and trim the name. The same inputs took 0.1 ms, and the results were identical for seven sample lines, including a missing email, a missing name and a broken address.
- Behavior-preservation risks: none found; the unit tests cover the rules.
- Evidence type: measured result
- Verification / measurement plan: the existing unit tests. No timing test.
- Relationship: none

### ANALYSIS-009: The details template repeats its parts, and some new code is unused

- Severity: suggestion
- Related task / requirement: 1.4
- Locations: `details-panel.html:43-69`, `:70-87`, `:94-99`, `:102-124`, `:125-132`; `graph-row.html:85`; `graph-row.ts:104`
- Observation: the stash and commit branches each contain the subject, the person with the date, the hash with its button, the message and the list of parents. The People part repeats the author block for a person who is also the committer. Unused: the class `top` (unless ANALYSIS-001 is accepted), the class `merge-node`, and the stash case in `initialsText`, which is now read only for ordinary commits.
- Proposed improvement and benefit: use one branch with the stash name on top, "Made on" instead of "Parents", and the details always open for a stash; or two `ng-template` blocks for message and parents. Write the author once, with the label depending on `sameCommitter()`, then either the commit date or the committer. I estimate 30 to 40 fewer lines in the template.
- Behavior-preservation risks: keep the test IDs, the two hover texts of the copy button, and the order of the stash content.
- Evidence type: source observation
- Verification / measurement plan: the existing browser tests for commits and stashes.
- Relationship: touches the same markup as ANALYSIS-001; do them together

### ANALYSIS-010: One new test does not check what its title says, and the review pictures are taken twice

- Severity: suggestion
- Related task / requirement: 1.4
- Locations: `ui/e2e/commit-graph.spec.ts:774` and `:609-677`; `ui/e2e/look-screenshots.spec.ts`
- Observation:
  - "a stash, the working tree and a comparison keep their content in the new panel" never opens a comparison. Task 1.4 asks for that check.
  - The new picture file (103 lines) covers the graph, commit details, many lanes and the smallest window in both themes. The older block "screenshots for review" in `commit-graph.spec.ts` (69 lines) takes pictures of the same views for step 3.
  - The new co-author test repeats the letter case, repeat and missing-email rules of the unit tests. The scenarios ask for it, so it can stay.
- Proposed improvement and benefit: add the comparison, or remove it from the title if `commit-comparison.spec.ts` is the evidence. Move the two pictures that only the old block has (line corners, and the +N list on the last row) into the new file and delete the old block, so that later phases have one set of pictures.
- Behavior-preservation risks: none for the product. Picture tests are skipped in normal runs.
- Evidence type: source observation
- Verification / measurement plan: run the changed test, and one picture run.
- Relationship: none

### ANALYSIS-011: The shadow color is white in the light theme

- Severity: suggestion
- Related task / requirement: before 2.2 and 3.1
- Locations: `ui/src/styles/_tokens.scss:61`; `graph-view.scss:125`; `tab-bar.scss:130`
- Observation: `--scrim` is used only as a shadow. Its light value is `#ffffff66`, so the +N list and a dragged tab have no visible shadow in the light theme. The theme mapping would carry on this meaning, and the dialogs and menus of phase 3 will need a shadow and a cover for the window behind them. This is older than the change.
- Proposed improvement and benefit: rename the property to `--shadow` with a dark transparent value in both themes, and map it from `widget.shadow`. Add a separate property for the cover only when the dialog needs it.
- Behavior-preservation risks: a soft shadow appears in the light theme.
- Evidence type: source observation
- Verification / measurement plan: look at the +N list in the light theme.
- Relationship: none

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| None | Not applicable | Not applicable | Not performed |

## Assessment and limitations

The direction is sound. The shared file holds nearly all control styles, components keep their own templates as the design asks, and apart from the lane colors and the fixed text on them, interface colors in the styles come from the custom properties. The size increase does not matter for a local app.

I recommend ANALYSIS-001 and 002 before phase 2, because later pictures and tests build on both. The table of color pairs in ANALYSIS-003 belongs in task 2.2, and ANALYSIS-004 and 011 fit there as well. The others can be taken when the same files are open.

Phase 2 also has to replace the hard-coded diff backgrounds and foregrounds in `ui/src/app/core/highlight.worker.ts:14-17` and `:51-52`. The design already covers that.

Not done: the functional suites, build and format check (QA), a real Mac, and a measurement of scrolling speed, for which I saw no reason. The figures for `ANALYSIS-001` come from styles added to the running page, not from a changed build. Nothing outside this report was written except disposable data in a temporary folder, and the app processes that I started have ended.
