> Saved by the orchestrator from the text that the reviewer returned. Reviewer: Analysis 10, code-analyzer. Client: Claude Code 2.1.352, delegated subagent in auto mode. Model: `claude-opus-5-5`. The reviewer did not attempt the write and quoted no refusal message; it stated that its client's instructions tell subagents not to write report files. The text below is unchanged.

# Analysis report: refine-look-and-feel / round 10 (fix recheck)

## Review target

- **Reviewer / role:** Analysis 10 / code-analyzer.
- **Client / version / mode / model:** Claude Code 2.1.352 (`claude --version`), delegated subagent in auto mode. Model: `claude-opus-5-5`.
- **Date:** 2026-12-17, about 23:55 UTC.
- **Change root / assignment:** `openspec/changes/refine-look-and-feel`, Analysis 10. A fix recheck of ANALYSIS-131 to 134 after Build 11 and the PM's edits to `design.md`.
- **Task and requirement references:**
  - [tasks 5.2 and 4.6](../tasks.md)
  - [design](../design.md) decisions 4 and 6
  - the ledger's "Build 11" section in [findings.md](findings.md)
- **Scope:**
  - `docs/architecture.md`, the "Mascot startup size" and "Packaged size" sections
  - `docs/development.md:96`
  - `openspec/changes/refine-look-and-feel/design.md:43, 61, 73, 77`
  - `ui/src/app/layout/tab-bar/tab-bar.scss`
  - `ui/src/app/layout/mascot/mascot.scss`
  - Neighbouring code read for the checks:
    - `ui/src/styles.scss:52-69`
    - `ui/src/styles/_controls.scss:62-81`
    - `ui/src/app/shared/menu-target.ts:7`
    - `tab-bar.html`
    - `mascot.html`
    - `actions.ts:16-22`
    - `mascot-art.ts:13-62`
    - `with-mascot.ts:83-124, 257-262`
- **Baseline commit:** `aaaeca6`. The step starts at `e3f8e2a`.
- **Identity before:** `./scripts/review-identity.ps1 -Baseline aaaeca6 -Paths docs,scripts,src,tests,ui` (PowerShell 7) gave:
  - manifest `M docs/architecture.md`, `M docs/development.md`, `M docs/roadmaps/v1.md`, `M ui/e2e/color-themes.spec.ts`, `M ui/e2e/overlays.spec.ts`, `M ui/src/app/layout/mascot/mascot.scss`, `M ui/src/app/layout/tab-bar/tab-bar.scss`
  - tracked diff `f6944ce383d6ce83d3e7cf4b8276f1254cc548c342ee715aa17ef1dfdb20462c`
  - summary line `head=aaaeca6 baseline=aaaeca6 files=7 diff=f6944ce383d6 untracked=0/e3b0c44298fc`

  This is the expected line.
- **Identity after:** the same summary line. `git status --short` still has 26 entries, the same as the starting snapshot. There was no unexpected change.
- **Prior reports / rechecked findings:** ANALYSIS-131, 132, 133 and 134 from [Analysis 9](analysis-009.md).

## Analysis performed

**Probes on disposable copies.** These ran in a session scratch folder outside the checkout:
- a `robocopy` of the working tree's `ui/` (without `node_modules`, `dist` and `.angular`)
- a `git archive` of `ui/` at `e3f8e2a`

Both used a junction to the installed `node_modules`. The dependencies have not changed since `e3f8e2a`; only the `build` script line in `package.json` differs. I ran `npx ng build` in each copy. Nothing was built in the checkout and no `node_modules/.cache` was created. I removed the junctions with a link-only delete, then deleted the copies.

I did not run the optional `scripts/build.ps1` spot-check. Two things already cover the package figures: my interface delta matches the server DLL delta (see the table), and the ledger records that QA 11 found the package folder matched the notes exactly.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS-131: table arithmetic | Recomputed every delta in `architecture.md:224-232` | **Folder:** 115,794,626 − 114,167,020 = 1,627,606, which is 1.43% and about 110 MiB. Minus 115,659,500 gives 135,126 (0.12%). **Zip:** 358,904 (0.70%) and 114,030 (0.22%). **Server DLL:** +1,527,808 and +36,352. **exe and dll:** +32,768 each. **Core:** +2,048 and +1,024. **Step column:** 1,527,808 + 32,768 + 32,768 + 32,214 + 2,048 = 1,627,606. **Phase 4 column:** 36,352 + 32,768 + 32,768 + 32,214 + 1,024 = 135,126. "No other file changed size" therefore holds. **File counts:** 339/339/340, matching the new `.ico`. | Correct |
| ANALYSIS-131: baseline | Read `architecture.md:222`; ledger Build 11 | The step is measured from `e3f8e2a`, the start of step 5, with phase 4 measured separately from `aacae86`. | Correct |
| ANALYSIS-131: startup figures | `npx ng build` of the current tree | **Raw sizes:** main 710,216, styles 5,349 and `chunk-CXQG75JR.js` 912 bytes, total 716,477. 716,477 − 683,926 = 32,551, which is 4.76%, rounded to 4.8%. **Transfer:** Angular prints an "Initial total" estimated transfer of **165.17 kB** (main 163.03, styles 1.22, chunk 0.912). The text at `:108` says **165.42 kB**. | Raw figures correct; transfer figure wrong (see Re-verification) |
| ANALYSIS-131: step-wide startup | `npx ng build` at `e3f8e2a` | Initial total 535.37 kB (main 532.49, styles 2.88, transfer 128.61). 716.49 − 535.37 = 181.12 kB, which is +33.8%. 683.93 − 574.18 = 109.75 kB, about +110 kB. The 716.49 kB phase-4 figure is the `aaaeca6` commit (Analysis 9), so it fits "by phase". | Correct |
| ANALYSIS-131: attribution sentence | Compared the output folders of `e3f8e2a` and the current tree | **File counts:** 36 → 102 files and 30 → 96 chunks, so 66 new files. **Interface output:** 2,669,145 → 4,186,096 bytes (+1,516,951). **Breakdown:** startup +181,106, highlight worker +874, the rest (new chunks and other files) about 1,335,000. That adds up to the server DLL's +1,527,808 (PE alignment). The folder grew 99,798 bytes outside the server DLL: icon 32,768 + 32,768 + 32,214 = 97,750, plus Core.dll 2,048. | The table is supported. The sentence at `:234` misstates the split (see Re-verification) |
| ANALYSIS-132 | Read `development.md:96`; `tab-bar.html` palette button | The workaround clause is gone. "Choose a theme in the command panel (the palette button)" matches the button: `(click)="store.showCommands(store.shownKind())"`, labelled "Choose color theme". The screenshot remark is kept. Nothing else in the file differs from `aaaeca6`. | Verified |
| ANALYSIS-133 | `design.md:43, 61, 73, 77` against the code | See Re-verification | Verified |
| ANALYSIS-134: tab bar | Read `tab-bar.scss:118-136`, `_controls.scss:62-81`, `tab-bar.html` | `.close` and `.open` both include `button-icon`, which sets no margin. `.close` now has `margin-right: var(--space-1)` in a later rule of the same specificity, so its computed margin is unchanged. `.open` loses only the `margin-right` that its own `margin: 0 0 3px` at `:133-136` already overrode. The `.close:hover` rule, the `.open` rule and the other rules are unchanged. Analysis 9 wrongly called the whole line dead; the developer was right to keep it for `.close`. | Verified |
| ANALYSIS-134: mascot | Read `mascot.scss:15-30`, `styles.scss:52-55, 66-69`, `menu-target.ts:7`, `mascot.html:5-6` | The mascot button carries `[menuTarget]`, whose host attribute is `data-menu-item`, so the global `[data-menu-item].menu-target` rule (2 px accent, −2 px offset) still draws the outline during a menu. `&:focus-visible` (2 px accent, −2 px) is kept and still overrides the global `:focus-visible` offset of 1 px. When both states apply, the values are identical. No other rule changes the button's outline. | Verified |
| Regression in the five files | Read the full `git diff aaaeca6` of `architecture.md`, `development.md`, `mascot.scss` and `tab-bar.scss`, and the working diff of `design.md` | No other edits to the SCSS files. In `architecture.md`, the size sections and the Build 10 text already reviewed by Analysis 9 still agree with the code. One check: the steam is "circles in two of the interface's own colors", and the code uses `--text-secondary` and `--muted`. `design.md` differs from `aaaeca6` only in the four corrected sentences (4 insertions, 4 deletions). | No regression |
| Leftover worktrees | Read-only listing of `.git/worktrees` (no `git worktree` command) | The same three entries as before: `ZeusApps.Git.5a`, plus the two older ones that Analysis 9 noted. Build 11's detached worktrees were removed. | No new leftovers |

## Findings

**No new findings.** This is a recheck, so the two problems left in the ANALYSIS-131 text are recorded under that ID in Re-verification.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-131 | `head=aaaeca6 baseline=aaaeca6 files=7 diff=f6944ce383d6 untracked=0/e3b0c44298fc` | **Verified:** the step baseline is `e3f8e2a`; all table deltas, percentages and both column sums are correct; raw startup figures 716,477 / 710,216 / 5,349 / 912 and +32,551 (4.8%) match my `ng build`; step-wide startup 535.37 → 716.49 kB (+33.8%) is correct; my interface delta (+1,516,951) supports the server DLL row (+1,527,808). **Two problems remain:** (1) `architecture.md:108` gives the estimated transfer as "165.42 kB". The build prints **165.17 kB** for the same raw bytes, and the build is deterministic. (2) In `architecture.md:234`, "the theme files … and the larger startup bundle account for the 1.5 MB in the server assembly, the rest of phases 1 to 3 and the startup bundle … for the remainder" counts the startup bundle twice, and it gives interface work as the cause of the remainder. Measured, about 1.33 MB of new chunks plus the +181 kB startup bundle make up the server DLL's 1.53 MB. The roughly 100 kB grown outside it is the icon (97,750 bytes in three copies) and Core.dll (2,048). In the same sentence, "the icon costs about 64 kB twice over" reads as 128 kB. The two binaries grew 32 kB each (64 kB together), plus the 32 kB `.ico`, about 96 kB in all. The fix is text only, about two clauses: change "165.42" to "165.17", and say that themes plus startup make up the server assembly's growth while the icon and Core.dll make up the rest. | Partly verified: the figures and baseline are correct; two sentences remain inaccurate |
| ANALYSIS-132 | same | `development.md:96` now points to the command panel and the palette button, which exist (`tab-bar.html`, `.palette`). The workaround clause is removed and the screenshot note is kept. | Verified |
| ANALYSIS-133 | `design.md` working copy (outside the identity paths; diff against `aaaeca6` is 4 lines) | **`:43`:** `Action` has `id`, `title`, `group`, `shortcut?` and `run`, with no check whether it can run; "the registry lists only the actions that can run" matches `commands()`. **`:61`:** `_mascotBase` checks problem, then napping (`mainReady() && !activeTab()`), then reading, then searching, then resting. A reaction overrides everything except a problem (`mascotPose`). Reading needs a ready active tab, so "their order is never visible" holds. **`:73`:** from the resting list and the timer (the pause starts after the gesture ends), blink starts are 10.02, 10.32 and 10.52 s apart, so "about every ten seconds" is right. Ear, tail and lantern fall between blinks; the nap has breath and zzz; the pauses are 4.5 and 6.5 s. **`:77`:** `mascot.html` draws the steam (lines 12-26) and the lantern on the track (lines 30-45) outside `MascotArt`, so "replaces those three" is right. | Verified |
| ANALYSIS-134 | same | **Tab bar:** the split keeps `.close`'s `margin-right` (still used) and drops only the dead declaration on `.open`. Computed styles of both buttons are unchanged and nothing else changed. **Mascot:** the duplicate `&.menu-target` is removed. The global `[data-menu-item].menu-target` rule still applies to the button through the `menuTarget` host attribute, with identical values, and `:focus-visible` with its −2 px offset is kept. I did not run a browser check; the ledger records that Build 11's probe found the same boxes and outline. | Verified |

## Assessment and limitations

- **Results:**
  - ANALYSIS-132, 133 and 134 are verified.
  - ANALYSIS-131 has the right baseline, figures and arithmetic, and the startup figures match a fresh build of the current tree. Two text problems remain in `docs/architecture.md`:
    - the estimated transfer figure at `:108`: 165.42 kB should be 165.17 kB;
    - the sentence at `:234` that explains where the growth comes from, including the "64 kB twice over" wording.

    Neither changes a table value, and no figure has yet been copied into the roadmap (grep). They should be fixed before task 5.4 copies the text, but the PM owns triage.
- **No regression** in the five files.
- **Not performed:**
  - `scripts/build.ps1` at `e3f8e2a` or on the current tree (optional; the package rows were checked by arithmetic and by the interface delta);
  - browser or visual checks of the outline and margins;
  - the real window;
  - macOS.
- **Unexpected writes:** none. All copies and junctions are deleted. The checkout's `node_modules` is intact and has no `.cache`.
- **Report write:** not attempted. My client tells subagents not to write report files, so this report is inline and the PM should save it as `analysis-010.md`.
