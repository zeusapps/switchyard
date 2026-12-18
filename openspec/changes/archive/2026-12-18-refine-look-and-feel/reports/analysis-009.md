> Saved by the orchestrator from the text that the reviewer returned. Reviewer: Analysis 9, code-analyzer. Client: Claude Code 2.1.352 (version from the ledger; not visible to the subagent), delegated subagent in auto mode. Model: `claude-opus-5-5`. The reviewer did not attempt the write and quoted no refusal message; it stated that its client instructions forbid subagents from writing report files. The text below is unchanged.

# Analysis report: refine-look-and-feel / round 9

## Review target

- **Reviewer / role:** Analysis 9 / code-analyzer.
- **Client / version / mode / model:**
  - Client: Claude Code, as a delegated subagent in auto mode. The subagent cannot see the client version; the ledger records 2.1.352 for the orchestrator.
  - Model: `claude-opus-5-5`.
- **Date:** 2026-12-17, about 23:30 UTC.
- **Change root / assignment:** `openspec/changes/refine-look-and-feel`, Analysis 9. This is the completion review of the whole change, `e3f8e2a`..working tree.
- **Task and requirement references:**
  - [tasks 5.2 and 4.6](../tasks.md)
  - [design](../design.md) decisions 1, 3–6, 8 and 9
  - all seven [spec deltas](../specs/)
  - [proposal](../proposal.md), Impact
- **Scope:**
  - The Build 10 diff: `docs/architecture.md` and `ui/e2e/overlays.spec.ts`.
  - The change across phases 1–4:
    - `ui/src/styles/*`
    - `ui/src/app/{state,layout,shared,core/themes}`
    - `src/ZeusApps.Git.Desktop` (icon)
    - `docs/development.md`
    - `docs/mascot.md`
- **Baseline commit:** `aaaeca6`. The change starts at `e3f8e2a`.
- **Identity before:** `./scripts/review-identity.ps1 -Baseline aaaeca6 -Paths docs,scripts,src,tests,ui` (PowerShell 7) gave:
  - manifest `M docs/architecture.md`, `M docs/roadmaps/v1.md`, `M ui/e2e/overlays.spec.ts`
  - tracked diff `e102ee07d1a67aabff66ec7d1625a720a729ab1bfd7393bad47103260194f405`
  - summary line `head=aaaeca6 baseline=aaaeca6 files=3 diff=e102ee07d1a6 untracked=0/e3b0c44298fc`

  This matches the expected line.
- **Identity after:** the same summary line. No unexpected mutation. `git status` is unchanged, including the empty-diff stat entries and the untracked `stage-and-commit` folder.
- **Prior reports / rechecked findings:** ANALYSIS-121 from [Analysis 8](analysis-008.md). I read the ledger entries for deferred and dismissed findings (005, 006, 009, 052, 089, 092, 102, 106, 107, 109; 086, 091) and do not re-raise any of them.

## Analysis performed

Probes ran on disposable copies outside the checkout:
- `git archive` of `ui/` at `e3f8e2a`, `27b5165`, `5062d1a`, `aacae86` and `aaaeca6`.
- `node_modules` was a junction to the installed packages. `package.json` dependencies and `package-lock.json` are unchanged since `e3f8e2a`, so one install serves every commit.
- I ran `npx ng build`, plus `--stats-json` for two commits.

Nothing was built or run in the checkout. No cache was written into the linked packages (no `node_modules/.cache` exists). All copies and junctions are deleted.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS-121 | Read `docs/architecture.md:104` against `ui/src/app/shared/mascot/mascot-art.ts:13-22` and `mascot-art.scss:34-40` | The sentence now reads "a blink, an ear, the tail or a swing of the lantern, taken in turn; for the nap a breath and the drifting z; the resting drawing does not breathe". The resting list is blink, ear, blink, tail, blink, lantern. `breath` exists only in the nap list. `.sy-breathe` animates only under `[data-gesture="breath"]`. | Verified |
| Build 10 notes: overlay | Read `with-overlay.ts`, `overlays.ts/.html`, `tab-bar.ts:69-105` | Covered: one overlay value; open ignored while one is open; one `<dialog>` with `showModal`; manual Tab cycle; focus restored; question closes when its tab vanishes; `autofocus` on Close tab; shortcuts blocked while open; Ctrl+P toggles only the panel; listener in the TabBar constructor, capture phase. | Accurate |
| Build 10 notes: command panel, actions | Read `command-panel.ts`, `actions.ts` | Covered: 50 entries, with 49 plus the search entry when there is text; marked entry kept by ID; preview only for the shown mode; Escape and Enter behaviour; diff controls registered; 3.5 s toast. Two wordings are looser than the code but cause no defect: the second rank uses the first typed word only, and menus reuse the same builder methods, not the same objects. | Accurate, no finding |
| Build 10 notes: menus | Read `context-menus.ts`, `menu-target.ts` | Covered: one host directive on `App`; the target is read at open; nothing happens in fields or over a selection; closes on scroll-away, recycling or a tab change; Mac Ctrl+click; `aria-activedescendant` with a 30-frame wait. | Accurate |
| Build 10 notes: mascot, priority | Read `with-mascot.ts:119-124, 257-262` | The notes now give problem, reaction, napping, reading, searching, resting, which is the code. Steam fills are `--text-secondary` and `--muted`. Strip: container `max-width: 178px / max-height: 269px` on `aside`. The host has a 1 px right border, so "below 180 px" holds. | Accurate. design.md still has another order, see ANALYSIS-133 |
| Build 10 notes: icon | Read `ZeusApps.Git.Desktop.csproj`, `PhotinoWindowHost.cs:36-41`, `tab-bar.html` | `ApplicationIcon`, a `Content` copy, `SetIconFile` on Windows only, `favicon.svg` in the top bar with `alt=""` and `aria-hidden`. | Accurate |
| Build 10 notes: packaged size | Arithmetic on the table. Builds at all five commits (table below) | The rows sum to 135,126 bytes; 0.12%, 0.22% and "about 110 MiB" check out. The measurement covers phase 4 only. The startup figure 716,200 does not match `aaaeca6`. | ANALYSIS-131 |
| QA-120 test change | Read `overlays.spec.ts:209-212`, `tab-bar.ts:22-27`, `e2e/app.ts:100-112` | `openApp` returns after `goto` without waiting for the interface. The listener is added in the constructor, before the template creates the button, so the added wait is sound. QA owns the verdict. | No regression seen |
| Duplication across phases | Compared `_controls.scss`, `_tokens.scss`, `styles.scss`, `overlays.scss`, `command-panel.scss`, `mascot.scss`, `sidebar.scss`, `tab-bar.scss` | Two copies or dead lines: ANALYSIS-134. Already considered and not raised again: the lantern drawn twice (Analysis 7, point 6), the reduced-motion rule (ANALYSIS-109), and `activeGraph`/`activeDiff` (ANALYSIS-089). | ANALYSIS-134 |
| Theme contrast table against phase 3 and 4 text | `color-pairs.ts:32-41` against new text uses | `accent` on `accent-bg` (confirm button), `ink` on `accent-bg` (marked entry, focused item), `muted` on `surface` (panel footer) and `text-secondary` are all in `TEXT_ON`. The steam is a fill, not text. | No finding |
| Store features | Counted the `signalStore` arguments in `app.store.ts:24-367`. Grepped the overloads in `@ngrx/signals` 21.1.1 `types/ngrx-signals.d.ts` | 15 features: 12 `with*`, the joined `searchAndOverlay`, `withComputed`, `withMethods`, `withHooks`. The highest overload is `F15`; there is no `F16`. The comment at line 21 names the limit. | At the cap. ANALYSIS-089 is deferred with "before step 6" as its trigger; that point is now reached. No new finding |
| Dead code from the phase 4 redesign | Grepped `mascot` across `ui/src`. Usage counts for every `withMascot` member. Custom property usage counts | The status bar holds only the notice. The details panel and `details-panel.*` have no mascot code. Every exported mascot member has a non-spec use. Every token is used and `--scrim` is gone. `e2e/mascot.spec.ts:77` asserts there is no mascot in the status bar or details panel; that is a scenario guard, so keep it. | None found |
| Idle work | Grepped `setInterval`, `requestAnimationFrame`, `infinite` and observers in `ui/src` | The change adds only: the gesture timer (measured in the notes), an IntersectionObserver that exists only while a menu is open, and passive `matchMedia` and focus listeners. When the strip is hidden by its container query, `MascotArt` still runs its timer every ~5 s without painting. | No finding (negligible) |
| Startup cost | `ng build` at each commit; esbuild stats for `5062d1a` and `aacae86` | Table below | Folded into ANALYSIS-131 |
| design.md and spec deltas against the code | Read all seven deltas and design decisions 1–9 against the code | The spec deltas match. design.md decisions 4 and 6 describe a few things differently from the code. `docs/development.md` keeps a phase 2 workaround. | ANALYSIS-132, ANALYSIS-133 |

**Measured interface builds** (Angular counts 1 kB as 1,000 bytes; builds are deterministic: `aacae86` reproduces the notes' 683,926 bytes exactly):

| Commit | Initial total | main | styles | Est. transfer | All output in `dist/ui/browser` |
| --- | ---: | ---: | ---: | ---: | ---: |
| `e3f8e2a` (before) | 535.37 kB | 532.49 | 2.88 | 128.61 | 2,669,145 bytes, 36 files |
| `27b5165` (phase 1) | 555.30 kB | 552.24 | 3.06 | 129.96 | 2,689,077, 36 |
| `5062d1a` (phase 2) | 574.18 kB | 569.71 | 3.56 | 135.99 | 4,042,265, 102 |
| `aacae86` (phase 3) | 683.93 kB (683,926 bytes) | 677.66 | 5.35 | 158.23 | 4,152,009, 102 |
| `aaaeca6` (phase 4) | 716.49 kB (716,491 bytes) | 710.23 | 5.35 | 165.29 | 4,186,110, 102 |

**Growth of the main bundle in phase 3** (esbuild `bytesInOutput`), +107 kB:
- `@angular/cdk` +68,634 bytes, made up of:
  - `_overlay-module-chunk` 31,286
  - `menu` 21,258
  - focus monitor 6,243
  - list key manager 4,376
  - portal 3,221
  - typeahead 1,255
- `layout/overlays` 15,754
- `layout/command-panel` 7,733
- `@angular/common` +5,258
- `@angular/core` +4,656
- `tab-bar` +3,656

This is the CDK menu that design decision 5 chose. I recommend no change to it, only recording it (ANALYSIS-131).

## Findings

### ANALYSIS-131: The packaged-size notes cover only phase 4, not the step; the startup figure is not the final tree's

- **Severity:** warning. Task 5.2 asks for this figure, and task 5.4 copies the measurements into the roadmap.
- **Related task / requirement:** 5.2 ("Record the added size of the packaged app"), 4.6, proposal Impact ("@shikijs/themes, about 1.5 MB in separate files … add to the size of the app").
- **Locations:** `docs/architecture.md:220-234` (Packaged size) and `:106-108` (Mascot startup size), working tree on `aaaeca6`.
- **Observation:**
  - **Wrong baseline.** The subsection measures `aacae86` → `aaaeca6` (+135,126 bytes, 0.12%). The change starts at `e3f8e2a`. Phase 2 grew the embedded interface by 1,353,188 bytes: 66 new lazy files, the theme chunks the proposal predicted. Over the whole step the interface output grew 2,669,145 → 4,186,110 bytes (+1,516,965, +57%).
  - **The step total is about 12 times the recorded figure.** The interface is embedded uncompressed in `ZeusApps.Git.Server.dll`: Build 10's own phase 4 row grew 36,352 bytes for 34,101 bytes of interface. Adding the icon (97,750 bytes in three copies) and the small `pages.json`, the step adds about 1.6 MB to the folder, about 1.4% of 110 MiB. That is roughly 12 times what is recorded. The zip grows less, because the theme JavaScript compresses well.
  - **Startup figure.** "716,200 bytes … main 709.94 kB" is not the final tree. At `aaaeca6` the build gives 716,491 bytes (main 710,230), so phase 4 added 32,565 bytes (4.8%), not 32,274 (4.7%). The Packaged size text repeats the older number. The 912-byte third initial chunk is also missing from "main and styles".
  - **Step-wide startup growth is not recorded anywhere.** The startup bundle grew 535.37 → 716.49 kB (+181 kB, +33.8%; transfer +36.7 kB, +28.5%). Phase 3 accounts for +110 kB, mostly the CDK menu and overlay. Only phase 4's growth appears in the notes.
- **Proposed improvement and benefit:**
  - Repeat `./scripts/build.ps1` at `e3f8e2a` the same way Build 10 did at `aacae86`: a detached worktree outside the checkout, removed afterwards.
  - Record the step's folder and zip deltas beside the phase 4 row.
  - Correct the startup figures to `aaaeca6`.
  - Optionally add one line on startup growth by phase from the table above.

  The roadmap closure in 5.4 then cites a figure that includes the themes.
- **Behavior-preservation risks:** none; documentation only.
- **Evidence type:**
  - Measured: interface builds at five commits, and the esbuild breakdown.
  - Estimate, not built: the package delta at `e3f8e2a`, derived from interface bytes and Build 10's own rows.
- **Verification / measurement plan:** one `build.ps1` run at `e3f8e2a`. The server DLL should be about 1.5 MB smaller than at `aaaeca6`, and the folder about 1.6 MB smaller.
- **Relationship:** none.

### ANALYSIS-132: The developer notes still tell readers to set themes by hand "until the command panel has its theme list"

- **Severity:** suggestion.
- **Related task / requirement:** 5.2, 3.4.
- **Locations:** `docs/development.md:96` (from phase 2).
- **Observation:** the sentence "Until the command panel has its theme list, set `lightTheme` and `darkTheme` through `PUT /api/preferences` or the preferences file … to look at a theme" describes a workaround. Phase 3 delivered the theme list (`Actions.themes`, the palette button, "Choose … color theme"), so the condition has passed.
- **Proposed improvement and benefit:** delete that clause and keep the remark about `theme-screenshots.spec.ts`. That is one clause of text. A reader then uses the real picker.
- **Behavior-preservation risks:** none.
- **Evidence type:** source observation.
- **Verification / measurement plan:** read the line again.
- **Relationship:** none.

### ANALYSIS-133: design.md decisions 4 and 6 no longer describe the code that was built

- **Severity:** suggestion.
- **Related task / requirement:** completion; design decisions 4 and 6.
- **Locations:** `openspec/changes/refine-look-and-feel/design.md:43, 61, 73, 77`; `ui/src/app/shared/mascot/mascot-art.ts:13-22`; `ui/src/app/layout/overlays/actions.ts:16-22`; `ui/src/app/layout/mascot/mascot.html:13-28, 31-47`.
- **Observation:**
  - **Line 73 (motion):** "a blink about every four seconds, now and then an ear, the tail or a breath". The code blinks every other gesture with 4.5 s pauses, so about every 10 s (blink starts 10.0, 10.3 and 10.5 s apart). Resting has no breath, which is the same error ANALYSIS-121 fixed in the notes. The lantern swing is not mentioned.
  - **Line 43 (actions):** an action has "a check whether it can run". `Action` has no such member; `commands()` leaves out what cannot run. The effect is the same, but the shape differs.
  - **Line 61 (priority):** "problem, reaction, reading, searching, empty, resting". The code ranks napping (empty) before reading and searching. There is no visible difference, because napping needs no active tab and the other two need one.
  - **Line 77 (later):** "Only `MascotArt` knows the drawing, so Rive can replace it". `layout/mascot` also draws the lantern left on the track and the steam. A replacement must cover those two as well.

  The spec deltas match the code. Only the design text drifted.
- **Proposed improvement and benefit:** before the archive, correct the four sentences, about four lines in total, so the archived design matches what was built. The alternative is to keep them as history and note that the architecture notes are current.
- **Behavior-preservation risks:** none.
- **Evidence type:** source observation; blink interval computed from the gesture table.
- **Verification / measurement plan:** read against `mascot-art.ts:13-22` and `with-mascot.ts:119-124`.
- **Relationship:** the same fact as ANALYSIS-121, in another file.

### ANALYSIS-134: Two one-line style leftovers across phases

- **Severity:** suggestion.
- **Related task / requirement:** 1.1 (shared styles), 3.5, 4.3.
- **Locations:**
  - `ui/src/app/layout/tab-bar/tab-bar.scss:121`, overridden by `:130-133`
  - `ui/src/app/layout/mascot/mascot.scss:26-30` against `ui/src/styles.scss:66-69`
- **Observation:**
  - **Tab bar (phase 1).** `.open { @include controls.button-icon; margin-right: var(--space-1); }` is followed by a second `.open { align-self: flex-end; margin: 0 0 3px; }`. The second rule sets `margin-right` to 0, so the first `margin-right` has never applied.
  - **Mascot (phase 4 copying phase 3).** The mascot button carries `[menuTarget]`, whose host attribute is `data-menu-item`. The global `[data-menu-item].menu-target` rule therefore already draws the same 2 px accent outline at -2 px. `&.menu-target` in `mascot.scss` repeats it. The `:focus-visible` part of that rule differs from the global one and must stay.
- **Proposed improvement and benefit:** remove both lines. Each value is then written once and the dead declaration goes.
- **Behavior-preservation risks:** none expected. The values are identical, and the global rule matches the button. Check that a right click on the mascot still draws the outline.
- **Evidence type:** source observation.
- **Verification / measurement plan:** the existing menu and mascot browser tests, and one look at the outline.
- **Relationship:** none.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-121 | `head=aaaeca6 baseline=aaaeca6 files=3 diff=e102ee07d1a6 untracked=0/e3b0c44298fc` | `docs/architecture.md:104` lists blink, ear, tail and lantern for resting and states "the resting drawing does not breathe". This matches `mascot-art.ts:14-21`; only the nap list has `breath`, and `.sy-breathe` animates only for that gesture (`mascot-art.scss:38`). The rest of the paragraph (4.5 s and 6.5 s pauses, 0.3–1.6 s gestures, the stop conditions, the separate reduced-motion rule) also matches. | verified |

## Assessment and limitations

- **Build 10 notes.** Apart from the size records (ANALYSIS-131), the overlay, command panel, actions, menus, shared styles, mascot, icon and "Packaged size" text agree with the code. The ANALYSIS-121 correction is verified.
- **Across phases.** No real duplication or drift links:
  - phase 1 controls and phase 2 tokens;
  - the phase 3 overlay;
  - the phase 4 mascot.

  The only exception is the two leftover lines in ANALYSIS-134. Overlay text colors are covered by the phase 2 contrast table. There is no dead code from the first mascot placement.
- **Store.** It is at the `signalStore` limit of 15 features. ANALYSIS-089, deferred until "before step 6", is now due. The approved step 6 is the next feature.
- **Startup and idle cost.** The step grew startup code by a third, mainly phase 3's CDK menu and overlay (about 69 kB of the 110 kB). I recommend recording that, not changing it. At about 5–10 ms of parse time for one user, a deferred chunk would not pay, as Analysis 6 found for the mascot. Idle work added by the change is the measured gesture timer only.
- **Not performed:**
  - suites and builds in the checkout (QA 11)
  - a `dotnet publish` at `e3f8e2a`; the package delta in ANALYSIS-131 is an estimate
  - the real window
  - macOS
- **Observation outside scope:** `git worktree list` still registers two detached worktrees from earlier sessions: `58dc2e5` under a session scratch folder in the user profile, and `cf13f8c` under a temporary folder named for QA 3. I did not touch them.
- **Decisions needed:**
  - ANALYSIS-131: re-measure now, or accept the phase-only figure.
  - ANALYSIS-133: correct design.md before the archive, or keep it as history.
