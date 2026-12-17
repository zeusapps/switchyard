> Saved by the orchestrator from the text that the reviewer returned. Reviewer: Analysis 8, code-analyzer. Client: Claude Code 2.1.352, delegated subagent. Model: `claude-opus-5-5`. The reviewer did not attempt the write and quoted no refusal message; it stated that its client instructions forbid subagents from writing report files. The text below is unchanged.

# Analysis report: refine-look-and-feel / round 8

## Review target

- Reviewer / role: Analysis 8 / code-analyzer.
- Client / version / mode / model: Claude Code 2.1.352, delegated subagent (fix recheck), `claude-opus-5-5`.
- Date: 2026-12-17 22:45 UTC.
- Change root / assignment: `openspec/changes/refine-look-and-feel`, Analysis 8, recheck of Build 9.
- Task and requirement references: [tasks 4.3, 4.5 and 4.6](../tasks.md), [mascot](../specs/mascot/spec.md) (Mascot home, Moving in steam, line 83 on precedence), [design decision on moving](../design.md).
- Scope: ANALYSIS-103, 105 and 108, plus regression in the code that Build 9 changed:
  - `ui/src/app/state/with-mascot.ts` and its spec
  - `ui/src/app/shared/mascot/mascot-art.spec.ts`
  - `ui/src/app/layout/mascot/mascot.scss`
  - `ui/src/app/layout/sidebar/sidebar.scss`
  - `ui/e2e/mascot.spec.ts`
  - `ui/e2e/mascot-screenshots.spec.ts`
  - `docs/architecture.md`
  - also the held pose of QA-117 and the effect that calls `follow`.
- Neighboring files read: `mascot.html`, `mascot-art.ts`, `mascot-art.scss`, `reports/qa-009.md` (QA-117).
- Baseline commit and HEAD: `aacae86`.
- Identity command: `./scripts/review-identity.ps1 -Baseline aacae86 -Paths docs scripts src tests ui` (PowerShell 7).
- Summary line before: `head=aacae86 baseline=aacae86 files=50 diff=dd851c80dba7 untracked=15/36c002d0a4c1`. It matches the expected line.
- Summary line after: identical. There were no unexpected mutations.
- What Build 9 changed: comparing the untracked hashes with [Analysis 7](analysis-007.md) shows six changed untracked files:
  - `ui/e2e/mascot-screenshots.spec.ts` (`d7971f0e…`)
  - `ui/e2e/mascot.spec.ts` (`80f8e24a…`)
  - `ui/src/app/layout/mascot/mascot.scss` (`12a830cc…`)
  - `ui/src/app/shared/mascot/mascot-art.spec.ts` (`64408244…`)
  - `ui/src/app/state/with-mascot.spec.ts` (`3aeef5ca…`)
  - `ui/src/app/state/with-mascot.ts` (`576779c4…`)

  `mascot.html`, `mascot.ts` and the three `mascot-art` product files are unchanged since Analysis 7. The tracked changes are in `sidebar.scss` and `docs/architecture.md`.
- Prior reports / rechecked findings: [Analysis 7](analysis-007.md): ANALYSIS-103, 105 and 108.

## Analysis performed

Every run used a disposable copy of `ui/` outside the checkout. Its `node_modules` is a link to the installed packages. Nothing was built or run in the checkout, and no cache was written into the linked packages.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS-103 | Read `docs/architecture.md` lines 100 and 115 against `mascot-art.ts:13-22` and the figures of Analysis 7 | The pauses (4.5 and 6.5 s) and lengths (0.3 to 1.6 s) agree in both places. The "every 1.7 s" now describes only the first version. The cost figures are 35% of a core, about 2 ms a frame, 80% in the GPU process, and 350 to 400 ms per second of motion at 180 and 240 Hz; 60 Hz is marked as not measured. These match ANALYSIS-102. The table agrees with the Build 8 handoff | Verified. One more word disagrees: ANALYSIS-121 |
| ANALYSIS-105 | `ng test --include src/app/shared/mascot/mascot-art.spec.ts` in the copy: unchanged, with three mutations of line 48, then restored | Unchanged: 3 passed. Guard removed (`if (!plan) return;`): 1 failed (`expected 'breath' to be null`). Only the background condition removed: 1 failed. Only the calm condition removed: 1 failed. Restored: 3 passed | Verified. The waits are gone from `e2e/mascot.spec.ts:364` and `:393-394` |
| ANALYSIS-108 | Read `sidebar.scss:181-217` and `mascot.scss:8`; recomputed the placement | See the Re-verification table | Verified by calculation. Not measured in a browser; the rail tests of QA 10 measure it |
| Move (never stuck, never two places), QA-117 | Read `with-mascot.ts:196-234, 257-262`. Random-step probe, 5 seeds × 3,000 steps, with checks after every step and 300 rests per seed (1.3 s each) | 0 stuck, 0 wrong places, 0 null places. `held` appeared only in leaving and only at home, and the pose shown while leaving was always the held one. 68 leavings; in the 66 that did not start from a reaction, the held pose was the one shown before. The probe failed on two store mutations (an arrival that never ends: 35 stuck; held taken from the current base: 9 wrong) | No regression |
| Screenshot spec (regression) | Read the file | `"page" in target` is true for a locator and false for a page, so `clip` reaches only page targets, as Playwright requires. The leaving picture at 380 ms falls inside the new 100 to 550 ms steam | No regression. QA-116 itself belongs to QA |
| `mascot.scss` (regression) | Read the file | Only the leaving steam changed (`puff 450ms ease-out 100ms both`). It now ends at 550 ms, when the phase ends | No regression |

Probe method: each step was one of:
- open tab a or b
- close the tab
- toggle focus
- toggle calm mode
- toggle `tabsKnown`
- toggle the git check between found and unknown
- toggle the connection
- set or clear the graph
- tip the cap
- advance 0 to 900 ms.

The steps yield one microtask, as the event loop does between user actions. Without that yield, Angular's development check NG0103 stops a long synchronous loop after 100 notifications. That is a limit of the harness, not a loop in the store.

## Findings

### ANALYSIS-121: The notes still list a breath among the resting gestures

- Severity: suggestion
- Related task / requirement: 4.6; the remainder of ANALYSIS-103
- Locations: `docs/architecture.md:100`; `ui/src/app/shared/mascot/mascot-art.ts:14-21`
- Observation: the sentence lists the resting gestures as "a blink, the tail, an ear, a breath or a swing of the lantern; for the nap a breath and the drifting z". The resting list in the code has no breath: blink, ear, blink, tail, blink, lantern. Only the nap breathes. I cannot tell whether Build 8 had the same word, because no copy of the Build 8 text remains.
- Proposed improvement and benefit: remove "a breath" from the resting list. One word; the notes then agree with the code, as ANALYSIS-103 asked.
- Behavior-preservation risks: none.
- Evidence type: source observation.
- Verification / measurement plan: compare once with `mascot-art.ts:13-22`.
- Relationship: ANALYSIS-103

## Re-verification

Corrected target: `head=aacae86 baseline=aacae86 files=50 diff=dd851c80dba7 untracked=15/36c002d0a4c1`.

| Finding ID | Independent evidence | Outcome |
| --- | --- | --- |
| ANALYSIS-103 | Both contradictions are gone. The old numbers now describe only the first version. The 7% is replaced by the cost of each second of motion, its dependence on the display rate, and a 60 Hz estimate marked as not measured. These agree with ANALYSIS-102 and with the developer's table. | verified. One word left in the same sentence: ANALYSIS-121 |
| ANALYSIS-105 | The unit test checks at 1,200 ms. With the guard removed, the test fails. With either condition removed alone, it fails for the case that condition covers. Restored, it passes. Both browser waits are removed. Because the wait was removed, line 394 now repeats the assertion of line 393; this is harmless. | verified |
| ANALYSIS-108 | `124px` is only in `mascot.scss:8`. `--rail-top: 14px` is only in `sidebar.scss:185`. The figure uses `inset-block-end: var(--rail-top)` with `translate: 0 calc(100% * 17 / 440)`, which depends only on the drawing. The rail uses `calc(var(--rail-top) - 3px)`. The 3 px thickness is written twice, in the same rule (lines 214-215), as Analysis 7 proposed. The result is unchanged: the box is 124 × 440/520 = 104.92 px high, so it drops 4.054 px, the same as 124 × 17/520. The feet stay at 9.946 px from the bottom of the strip, and the rail top at 14 px. The lantern drawing at home has the same box, so it gets the same offset. | verified, by calculation |

## Assessment and limitations

1. **The move after Build 9.**
   - **Never stuck.** Every branch of `follow` either sets `idle` or sets a timer that leads to `idle`. The only path that leaves the timer alone is the early return for an unknown target, and that path cancels nothing.
   - **New effect.** It now also reads the base pose, but it calls `follow` only when the target or the instant flag changes. Before, it also ran when calm mode and focus changed together without changing the flag; that call only cleared the timer and set the same idle state, so skipping it changes nothing.
   - **Never two places.** There is still one `place` value, and `mascot.html` is unchanged.
   - **Held pose.** It exists only in the leaving phase. `arrive` drops it, so it cannot outlive the move.
   - The probe confirms all of this on this target.
2. **Considered, no finding:**
   - **A problem during leaving.** A problem that starts in the 0.55 s of leaving shows only at the arrival. Spec line 83 ranks a problem above a reaction only, and a problem that existed before the close is itself the held pose.
   - **A reaction during leaving.** A reaction that was showing when he left is replaced by the held base pose. The cap tip can show again during the arrival until its own timer ends. The second point predates Build 9.
   - **Steam while the place is unknown.** While the wanted place is unknown, a move that is already running finishes on its own timers: at most 1.25 s, never stuck. This happens when the window becomes inactive or calm mode turns on in that state. It is the early return of `follow` for an unknown target, which predates Build 9 according to the description of `follow` in Analysis 7. It is not one of the two guarantees.
3. **Not performed:** suites in the checkout, browser tests, a browser measurement of the rail, the desktop window, and anything on macOS. QA 10 runs the suites in its own copy.

Decision needed: none. ANALYSIS-121 can go with the next documentation edit.
