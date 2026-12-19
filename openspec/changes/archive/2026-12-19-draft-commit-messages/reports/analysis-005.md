# Analysis report: draft-commit-messages / Analysis 5 (Builds 5 and 6)

## Review target

- Reviewer / role: code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, subagent in auto mode, `claude-opus-5-5`
- Date: 2026-12-19T16:30Z
- Change root / assignment: `openspec/changes/draft-commit-messages`, Analysis 5 (milestone review of Builds 5 and 6, the user's trial requests)
- Task and requirement references: tasks 2a.1 to 2a.3, [design decision 8](../design.md), TRIAL-001 to TRIAL-009 in [findings](findings.md); [commit-message-drafts delta](../specs/commit-message-drafts/spec.md) (Draft a commit message, What a draft sends), [committing delta](../specs/committing/spec.md) (Commit message box)
- Scope and relevant neighboring paths: the diff `502eeac..3f3c6dd` in `docs`, `src`, `tests`, `ui`; neighbors read: `src/ZeusApps.Git.Core/Repositories/ReferenceReader.cs`, `GitClient.cs`, `ui/src/app/layout/overlays/overlays.ts`, `actions.ts`, `ui/src/app/layout/details-panel/details-panel.scss`, `ui/src/styles.scss`, `ui/src/styles/_controls.scss`, `ui/src/app/shared/platform.ts`
- Baseline commit: `502eeac`
- Implementation identity (before): `scripts/review-identity.ps1 -Baseline 502eeac -Paths docs scripts src tests ui` gave HEAD `3f3c6ddec1e169d2d1bbdcca52d2db558d0a1466`, 15 modified files (`docs/architecture.md`, `DraftInput.cs`, `DraftPrompt.md`, `DraftInputTests.cs`, two e2e specs, `commit-box.html/.scss/.spec.ts/.ts`, `overlays.html/.scss`, `app-store-drafts.spec.ts`, `app.store.ts`, `with-overlay.ts`), tracked diff SHA-256 `0a8d2bd4ba68d27b4f35b9104477720c8d5479111d474358f5b9010a8e46b9d5`, no untracked files. Summary: `head=3f3c6dd baseline=502eeac files=15 diff=0a8d2bd4ba68 untracked=0/e3b0c44298fc`
- Before/after identity: after the analysis the same command gave `head=3f3c6dd baseline=502eeac files=15 diff=0a8d2bd4ba68 untracked=0/e3b0c44298fc`, which matches. The untracked `qa-005` files under `openspec/` are QA 5's and lie outside the scoped paths.
- Prior reports / rechecked findings: [Analysis 1](analysis-001.md), [Analysis 2](analysis-002.md), [Analysis 3](analysis-003.md). No rechecks were assigned.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Prompt: branch, detached HEAD, ticket, no trailers | Read `DraftInput.cs` and `DraftPrompt.md`, and `ReferenceReader.ReadHeadAsync` for comparison | `symbolic-ref -q HEAD`, then the `refs/heads/` prefix is stripped; a detached HEAD gives `(none: HEAD is detached)`. The ticket rule is limited to instructions that ask for it, and the safety line now names "Current branch". | Correct. The parsing is a copy of `ReadHeadAsync` (ANALYSIS-064). |
| Prompt injection through a branch name | Git refname rules compared with `Printable`, the prompt framing, and the client limits | Refnames cannot contain control characters, spaces or newlines, so a name cannot open a new line or a section. It is one line under its own heading and is labelled as data. Tools are off and a draft that used a tool is discarded. The worst result is a wrong suggested message that the user reads before committing. | Acceptable for the scope. No finding. |
| .NET tests and mutation | Copy made with `git archive 3f3c6dd` (checked to have no `.git`), SDK 10.0.115, `dotnet test --filter DraftInputTests` | 18 passed. A mutation that makes `BranchAsync` return null fails `The_prompt_names_the_branch_...`. No test covers the "data, not instructions" line (this was already true of the subjects). | Passed. The new tests can fail. |
| Interface unit tests and mutations | `npm ci`, then `ng test --watch=false` in the copy; mutations U1 to U6 with `--include` | 749 passed. U1 (dropping the `enterDrafts` guard), U2 (dropping the Shift branch) and U3 (dropping `defaultConfirm`) were each caught by one test. U4 (`!messageOf(draft)` changed to `!draft`) failed 5 tests, including both "box empty" tests together. U6 (`draftKey` from `emptyBox` only) survived. | See ANALYSIS-066. U6 is for information only: the label shown while Draft is unavailable is untested. |
| Keys: empty box, Shift, macOS, focus, IME, one press | Read `commit-box.ts:127-138` against `requestDraft`, the command panel action and the overlay focus code | `preventDefault` on keydown stops a focused Draft or Commit button from also activating, so one press does one thing. The Shift path skips `canDraft` (ANALYSIS-063). `event.isComposing` is not checked, as before this change. On macOS, Ctrl+Enter also commits, and the label says Cmd. | ANALYSIS-063. The IME and macOS points are notes, not findings. |
| `fitDescription()` correctness | Standalone page in headless Edge with Playwright 1.64.1 (not the browser suite). Same textarea CSS: `border-box`, 8/12 px padding, `border-top: 1px`, `overflow-y: auto`. Scrollbars shown with `ignoreDefaultArgs: ["--hide-scrollbars"]`. | Measured for 3, 4 and 12 lines: `scrollHeight - clientHeight = 1` and a 15 px vertical scrollbar. Adding the border height (`offsetHeight - clientHeight`) gives 0 and no scrollbar. | ANALYSIS-061 (measured) |
| `fitDescription()` growth limit | Read `commit-box.scss:76` against `details-panel.scss` (`aside` scrolls, `.changes` keeps `flex: 1 0 calc(50% + 12px)`); looked at [dev-005-long-light](../screenshots/dev-005-long-light.png) | The limit comes from the viewport (`50vh - 120px`), not from the room the panel has. In the developer's 1200×900 picture the details panel is scrolled down to show the box, and the test needed `scrollIntoViewIfNeeded`. | ANALYSIS-062 (source and picture; not measured on `3f3c6dd`, because the browser suite was not allowed) |
| `fitDescription()` and sibling scroll | Standalone page: a list that scrolls in a flex column above the field; scrolled to the bottom, then refitted | List `scrollTop` stayed at 4320 of 4320 | Measured in Edge: the list does not jump. WebKit not tried. |
| `fitDescription()` cost | Reading | `afterRenderEffect` depends on the whole `draft()`, so it also runs on every summary key and every Amend change: two style writes and one forced layout each time | Hypothesis: below 1 ms per key on this panel. Plan: in the Performance panel, type 50 characters into the summary of a large repository and compare against tracking only `computed(() => this.draft().description)`. No finding. |
| `ai-border`: layout stability | Standalone page with the mixin's box (1 px border → 2 px border and `margin: -1px`) and the Cancel button in an `align-items: center` row | Summary, description, the Commit button and the hint line did not move. The box and the Cancel button grew 1 px outward on each side, as intended. | Measured: the layout is stable. |
| `ai-border`: cost and reduced motion | Reading | `background-position` animates on the main thread, which repaints the box about once per frame while a draft runs (seconds, at most 2 minutes). Under reduced motion `animation: none` wins. The global rule (`animation-duration: 0.01ms !important`) would make an infinite alternate animation jump every frame, so the local `none` must stay. | Hypothesis: the repaint cost is negligible. Plan: Performance panel during a 60 s fake draft. Simplification in ANALYSIS-065. |
| `defaultConfirm` | Read `with-overlay.ts`, `overlays.html` and `overlays.ts:49-67` | The flag is optional. Every other question leaves it unset, so Cancel keeps `autofocus`, and the post-render focus still uses `[autofocus]`. Only `requestDraft` sets it. | Other questions are unaffected. |
| Duplication and leftovers | Reading and grep | Branch parsing (ANALYSIS-064), SCSS (ANALYSIS-065), tests across layers (ANALYSIS-066), a second mechanism for review pictures (ANALYSIS-067), copies of the shortcut labels (ANALYSIS-068) | Findings below |
| Architecture drift | `docs/architecture.md` sentence compared with the code | The branch, the detached note and the no-trailers rule are described correctly | None |

## Findings

### ANALYSIS-061: The description autosize is 1 px short, so every description of three or more lines shows a scrollbar

- Severity: warning
- Related task / requirement: 2a.3; Commit message box, scenario "Long draft"
- Locations: `ui/src/app/layout/details-panel/commit-box.ts:120-125`, `ui/src/app/layout/details-panel/commit-box.scss:52,78` at `3f3c6dd`
- Observation: `fitDescription()` sets `height` to `scrollHeight`. `scrollHeight` includes padding but not borders, while the textarea is `box-sizing: border-box` and has the 1 px `border-top` split line. The content box therefore ends up 1 px smaller than the text, and `overflow-y: auto` adds a scrollbar. In a standalone Edge page with the same CSS (only the font differs), every case from three lines up showed `scrollHeight - clientHeight = 1` and a 15 px scrollbar: 3 lines (67/66), 4 lines (84/83) and 12 lines (220/219). The scrollbar also takes width, so the text wraps again. This goes against the scenario "all twelve lines show without scrolling". The browser test uses 60 lines and expects scrolling, and Playwright's headless browser hides scrollbars, so neither shows the defect.
- Proposed improvement and benefit: in `fitDescription()`, add the border: ``field.style.height = `${field.scrollHeight + field.offsetHeight - field.clientHeight}px`;``. With this change the probe measured 0 overflow and no scrollbar for 4 and 12 lines. A one-line change.
- Behavior-preservation risks: none for the cap, because `max-height` still limits the field. The height computed with `auto` (the first assignment) is unchanged.
- Evidence type: measured result (standalone page, headless Edge with scrollbars enabled). The app window was not observed. WebView2 uses classic scrollbars by default and the app does not style them, so the scrollbar is expected there.
- Verification / measurement plan: the scenario's own check. After a twelve-line draft at 1440×900, `scrollHeight <= clientHeight` on the description. This check also works in headless runs.
- Relationship: new

### ANALYSIS-062: The description's height limit comes from the window, not the panel, so a long draft pushes Amend, Draft and Commit out of view

- Severity: warning
- Related task / requirement: 2a.3; Commit message box ("grow ... up to the space the panel has, and then scroll")
- Locations: `ui/src/app/layout/details-panel/commit-box.scss:74-76`; `ui/src/app/layout/details-panel/details-panel.scss:14-21,358-364`
- Observation: the cap is `max(120px, calc(50vh - 120px))`. The details panel (`aside`) scrolls, and the changed files keep `flex: 1 0 calc(50% + 12px)` of it. What remains for the commit box is about half the panel, minus the heading, the gaps and the card. The box needs the cap plus its summary row (about 35 px), the Amend and button rows (about 64 px), the hint line and gaps. Both quantities grow by about half a pixel per pixel of window height, so at the cap the box overflows the panel by a roughly constant amount (estimated 100 px or more) at any window height. It overflows earlier still when the card keeps its height. The developer's [1200×900 picture](../screenshots/dev-005-long-light.png) shows the panel scrolled down so the box is visible, with the card and the top of the file list off screen, and the picture test needed `scrollIntoViewIfNeeded`. Build 6 removed only 24 px of padding. The browser test asserts `height <= 0.5 × viewport`, which is the cap, not the room the panel has. Ctrl+Enter still commits, but the buttons are below the visible edge until the user scrolls the panel.
- Proposed improvement and benefit: let flex layout set the limit instead of a viewport formula. Give the commit box `flex: 0 1 auto` and `min-height: 0` (host, `.commit-box`, `.message`). Give the description `flex: 1 1 auto` with its `min-height: 56px`, and remove the `vh` cap. The inline height from `fitDescription()` then acts as the preferred size, and the description shrinks to the panel's free space, then scrolls. This removes the magic number and keeps the buttons in view. If the developer keeps a fixed formula, the constant must include the box's own rows (about 230 to 250 px instead of 120).
- Behavior-preservation risks: the order in which the files' half, the card (which shrinks first) and the box give way. The description's minimum height on very short windows. The ResizeObserver refit on width changes stays as it is.
- Evidence type: source observation, plus the Build 5 picture at the same CSS limit. Not measured on `3f3c6dd`, because the assignment excluded the browser suite. A QA 5 picture of a twelve-line draft at 1440×900 appears to show the same overflow; QA owns that evidence.
- Verification / measurement plan: one browser test for 12 and 60 lines at 1440×900 and 1200×700. Check that the `aside` has `scrollHeight <= clientHeight`, that `commit-button` lies within the viewport, and, for 12 lines at 1440×900, that the description has no scroll when it fits (with ANALYSIS-061).
- Relationship: new. This is the root cause of the panel overflow; ANALYSIS-061 is a separate 1 px defect.

### ANALYSIS-063: The rule for when a key may draft exists twice, and Ctrl+Shift+Enter skips the commit-in-progress check

- Severity: suggestion
- Related task / requirement: 2a.3; Commit message box (keys)
- Locations: `ui/src/app/layout/details-panel/commit-box.ts:57-59,131-138`; `ui/src/app/state/app.store.ts:275-276`
- Observation: `canDraft` (Draft available, no draft running, no commit running) controls the Draft button, the key label and the empty-box branch of `keydown`. The Shift branch calls `makeDraft()` directly. `requestDraft` checks the running draft and the reason, but not a running commit. As a result, Ctrl+Shift+Enter during a slow commit (a hook) starts a draft or asks the replace question, while the disabled Draft button would not. The commit then clears the box, and the draft fills it afterwards with a message for changes that are already committed. This is a rare path, and the command panel's Draft entry has the same gap from before this change.
- Proposed improvement and benefit: one rule. `if (event.shiftKey || this.emptyBox()) { if (this.canDraft()) this.makeDraft(); } else void this.commit();`. This removes the nested branch and closes the gap for the key. Moving `working` into `requestDraft` instead would also cover the command panel.
- Behavior-preservation risks: none for the tested cases. In mutations U1 and U2 the same two tests guard both branches, and they still pass with this form (when Shift is pressed while Draft is unavailable or running, `requestDraft` already returned).
- Evidence type: source observation
- Verification / measurement plan: the existing `commit-box.spec.ts` key tests.
- Relationship: new

### ANALYSIS-064: The branch read copies `ReferenceReader.ReadHeadAsync`

- Severity: suggestion
- Related task / requirement: 2a.2; What a draft sends
- Locations: `src/ZeusApps.Git.Core/Drafts/DraftInput.cs:57-58,250-257`; `src/ZeusApps.Git.Core/Repositories/ReferenceReader.cs:56-66`
- Observation: `BranchAsync` runs the same `GitCommands.HeadBranch` command and strips `refs/heads/` the same way as the public `ReadHeadAsync`, which returns `HeadState.Branch`. That makes two copies of one rule (about 7 lines). Its additions are guards for values git does not produce: `Printable` on a refname (git forbids control characters) and `Length > prefix.Length`. It also runs only after the subjects have been read.
- Proposed improvement and benefit: use `(await ReferenceReader.ReadHeadAsync(git, location, cancellationToken)).Branch`, started together with `SubjectsAsync`. One parse rule remains, and the extra `rev-parse` runs in parallel. The saving of one sequential git start on Windows is a hypothesis (tens of milliseconds) and was not measured.
- Behavior-preservation risks: none. The detached and unborn cases give the same results (`symbolic-ref` succeeds on an unborn branch).
- Evidence type: source observation
- Verification / measurement plan: the two new `DraftInputTests` (the branch-null mutation was caught).
- Relationship: new

### ANALYSIS-065: SCSS leftovers around the running border

- Severity: suggestion
- Related task / requirement: 2a.1
- Locations: `ui/src/app/layout/details-panel/commit-box.html:40`, `commit-box.scss:130-155`; `ui/src/app/layout/overlays/overlays.scss:36-37`
- Observation: (a) the Cancel button only exists while a draft runs, so the static `running` class adds nothing to `.cancel`. (b) `.draft.cancel.running` already outranks the mixin's `:hover`/`:active` rules (0,4,0 against 0,3,1 with encapsulation), so the two extra selectors and their copies in the reduced-motion block are redundant. (c) The reduced-motion block repeats the selector list where the mixin is used. Moving `@media (prefers-reduced-motion: reduce) { animation: none; }` into `ai-border` keeps it in one place. (d) `.draft.cancel:not(:disabled) { border-color: var(--danger-border) }` is now always overridden by the transparent border, so it is dead. (e) In the overlays, `.primary` repeats the three declarations of `.confirm`, and `button:focus-visible` nearly repeats the global focus ring (2 px offset instead of 1 px). About 12 lines in total.
- Proposed improvement and benefit: delete (a), (b) and (d), move (c) into the mixin, and give the confirmation button its danger look by class, so `.primary` is unnecessary. Fewer selectors to keep in step when the border changes again.
- Behavior-preservation risks: the order of the hover rules. Check that the Cancel button keeps the gradient on hover and that the box keeps it with focus inside.
- Evidence type: source observation (specificity worked out by hand, not measured)
- Verification / measurement plan: the existing browser tests for the border and reduced motion (`animation-name`), and a look at hover.
- Relationship: new

### ANALYSIS-066: New tests that test the same policy twice

- Severity: suggestion
- Related task / requirement: 2a.3; project facts, Tests ("one test per behavior")
- Locations: `ui/src/app/state/app-store-drafts.spec.ts:69-95`; `ui/e2e/commit-message-drafts.spec.ts:412-416`
- Observation: (1) "starts a draft without asking when the box was cleared right after an earlier draft filled it" checks the same store rule as "starts a draft at once when the box is empty". `requestDraft` reads the store synchronously and keeps no memory of earlier drafts, and mutation U4 failed both tests together. Build 5 changed no code for QA 4's observation. The browser test "a draft started right after clearing the box" is the layer where an input lag could appear. (2) "makes Replace the default answer" checks the flag, while the browser test "Ctrl+Shift+Enter ... Replace as the default answer" checks the focus that the flag produces. (3) The browser test "is one bordered box ..." repeats the key-label assertions of the two new `commit-box.spec.ts` label tests. About 30 lines.
- Proposed improvement and benefit: delete store tests (1) and (2) and the three key-label lines in the browser test. Each behavior keeps one test.
- Behavior-preservation risks: none. Each behavior keeps one test that fails without it (U3 was caught at store level and the focus is caught in the browser test; keep whichever one the PM prefers).
- Evidence type: measured result (mutations U3 and U4 in a copy)
- Verification / measurement plan: rerun U3 and U4 after the deletion, to confirm that one test still catches each.
- Relationship: new

### ANALYSIS-067: A second mechanism for review pictures inside the functional browser spec

- Severity: suggestion
- Related task / requirement: 3.1 (screenshots)
- Locations: `ui/e2e/commit-message-drafts.spec.ts:515-555`; `ui/e2e/commit-message-drafts-screenshots.spec.ts`
- Observation: Build 6 added a "message box pictures for review" block of about 40 lines to the functional spec. It has hard-coded `dev-006-` file names and fixed waits. The change already has a pictures spec for the same box, which names files through `SWITCHYARD_SCREENSHOT_PREFIX`. That makes two ways to take the same box's pictures, and one of them names a development round that will go stale.
- Proposed improvement and benefit: move the block into `commit-message-drafts-screenshots.spec.ts` with the prefix, or delete it after the trial.
- Behavior-preservation risks: none. The block is skipped unless the folder variable is set, and `expectAligned` stays covered by the functional test.
- Evidence type: source observation
- Verification / measurement plan: the next pictures run with the prefix.
- Relationship: new

### ANALYSIS-068: The shortcut text and modifier rule have another copy

- Severity: suggestion
- Related task / requirement: 2a.3; design decision 8 (the full key map stays in step 10a)
- Locations: `ui/src/app/layout/details-panel/commit-box.ts:54,132`; `ui/src/app/layout/overlays/actions.ts:43`; `ui/src/app/layout/tab-bar/tab-bar.ts:19`; `ui/src/app/shared/platform.ts:8`; `ui/src/app/layout/graph/graph-view.ts:248`
- Observation: the "Cmd"/"Ctrl" text now exists in four places. The commit box accepts `ctrlKey || metaKey` on both systems, while the graph and the sidebar use `isMac() ? metaKey : ctrlKey`.
- Proposed improvement and benefit: in step 10a, add one `modifierText()` and one `modifierPressed(event)` in `platform.ts`. No change needed now.
- Behavior-preservation risks: adopting the stricter platform rule would stop Ctrl+Enter from committing on macOS.
- Evidence type: source observation
- Verification / measurement plan: step 10a's key map.
- Relationship: new. Recommend deferring to step 10a.

## Re-verification

No rechecks were assigned.

## Assessment and limitations

Builds 5 and 6 meet tasks 2a.1 to 2a.3 in structure. The prompt changes are correct and small, and the branch name adds no realistic injection risk within the scope. `defaultConfirm` changes no other question. The running border keeps the layout stable (measured) and stops under reduced motion. Each key branch is guarded by a test that fails without it. Two defects concern what the user asked for in TRIAL-004 ("adjust the size of the box, to make content readable"): ANALYSIS-061 (a scrollbar with a 1 px scroll on every description of three or more lines, measured) and ANALYSIS-062 (a long draft overflows the panel and hides the buttons, from the source and the developer's picture). The rest are simplifications.

Notes, not findings: (1) If Ctrl+Shift+Enter is held past the system's key-repeat delay, the repeated keydowns go to the focused "Draft and replace", which is now the default. I did not verify whether Edge activates a button on a modified Enter repeat; a one-line known limitation would cover it. (2) `event.isComposing` is not checked, as before this change. (3) Nothing was checked on a Mac or in WebKit. The probes ran only in headless Edge on Windows.

Measurements not performed: the browser suite and paid drafts (excluded by the assignment); the animation's paint cost and the cost of `fitDescription()` per key (hypotheses with plans above); ANALYSIS-062 on `3f3c6dd`.

Processes: the Playwright probes closed their browsers. `dotnet build` in the copy used MSBuild node reuse. Three MSBuild node processes created at the time of my first build (and possibly a compiler server) may be mine, but I could not tell them apart from QA 5's concurrent builds, so I did not stop them. They exit on their own after their idle timeouts. I did not touch any `switchyard.exe`.

Writes: only this report in the worktree. The disposable copy and the probe scripts are in the session's scratch folder. No git write commands were run.
