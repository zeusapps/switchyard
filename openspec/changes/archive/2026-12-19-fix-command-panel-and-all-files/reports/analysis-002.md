# Analysis report: fix-command-panel-and-all-files / Analysis 2 (fix recheck)

## Review target

- Reviewer / role: code-analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, subagent in auto mode, `claude-opus-5-5`
- Date: 2026-12-19T13:12:01Z
- Change root / assignment: `openspec/changes/fix-command-panel-and-all-files` / Analysis 2 (fix recheck of ANALYSIS-001, 002, 004, 005, and a review of the new hover code from ANALYSIS-003)
- Task and requirement references: tasks 1.1 and 1.2 in [tasks.md](../tasks.md); [design.md](../design.md) decisions 1 and 2 and the hover risk; [findings.md](findings.md) "Build 2"
- Scope and relevant neighboring paths: `ui/src/app/layout/command-panel/command-panel.ts`, `.html`, `.spec.ts`; `ui/src/app/state/with-changes.ts`, `.spec.ts`; `ui/e2e/overlays.spec.ts`; `docs/architecture.md` lines 73 and 243
- Baseline commit: `d654876`
- Implementation identity (before): `scripts/review-identity.ps1 -Baseline d654876 -Paths docs scripts src tests ui` gave HEAD `d6548769b799bb3f139bbe1e69fa2675d5e2bcc2`; manifest `? ui/src/app/layout/command-panel/command-panel.spec.ts`, `M docs/architecture.md`, `M ui/e2e/all-files.spec.ts`, `M ui/e2e/overlays.spec.ts`, `M ui/src/app/layout/command-panel/command-panel.html`, `M ui/src/app/layout/command-panel/command-panel.ts`, `M ui/src/app/state/with-changes.spec.ts`, `M ui/src/app/state/with-changes.ts`; tracked diff SHA-256 `919b0d95564242ca01a2097489b6bf8bff22d107bfc551c8149df30ca2809bcb`; untracked `6fad50c99cbad69e6938e41054049693a750316b88cf8cc7239e021350f76f12 command-panel.spec.ts`; summary `head=d654876 baseline=d654876 files=8 diff=919b0d955642 untracked=1/20d7301da58a`
- Before/after identity: after the analysis the same command gave `head=d654876 baseline=d654876 files=8 diff=919b0d955642 untracked=1/20d7301da58a`. Identical; no unexpected mutation.
- Prior reports / rechecked findings: [Analysis 1](analysis-001.md): ANALYSIS-001, 002, 004, 005; new hover code of ANALYSIS-003 (QA checks its behavior in real engines)

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS-001 | Source reading; mutation M1 in a disposable copy | `command-panel.ts` 40-58, 83-86 | Verified (below) |
| ANALYSIS-002 | Mutations M1 and M2 in the copy | `command-panel.spec.ts` 71-83 | Verified: the test fails under both |
| ANALYSIS-004 | Reading `docs/architecture.md` 73 and 243 against the code | `openFolders`, `syncFolders`, `hover` | Verified, one wording residual (below) |
| ANALYSIS-005 | Reading `with-changes.ts` 208-222, 298 | diff against `d654876` | Verified, one wording residual (below) |
| Hover rule (ANALYSIS-003 code) | Source reading; probe test, candidate fix and a simpler form in the copy | `command-panel.ts` 88-99, `.html` 16-19, `overlays.spec.ts` 138-178 | ANALYSIS-021, 022, 023 |
| Unit suite | `npm test` in the disposable copy, restored to the target files (compared byte for byte) | 43 files, 701 tests passed | Passed |
| Browser suite | not run | assignment excludes it; QA runs it | not run |

Probe method: the tracked and untracked files of `ui/` were copied with `git ls-files` into a disposable folder in the session scratch space (no `.git`; `node_modules` linked by a directory junction), and `npx ng test --watch=false --include src/app/layout/command-panel/command-panel.spec.ts` was run there with the mutations and probes below. The junction was removed first and the copy deleted afterward; the worktree was not changed. Windows only.

- M1: `moved` replaced by `signal(false)` (a flag that never resets). Result: tests 3 and 4 fail (test 3 at line 79: received `topic-two`).
- M2: as M1, but the mark is kept by id only when `previous.source.query === query` (the query guard of Build 1 without the reset). Result: test 3 fails at line 82 (received `topic-one`, expected `topic-three-`), test 4 at line 96.
- P1 (probe for ANALYSIS-021): a real move over entry 1 at (10,10) then (10,12); `mouseleave` of the list; type `topic-`; a zero-movement `mousemove` over entry 2 at (10,80). Result on the target: the mark moves to `topic-two` (expected `topic-one`). With `(mouseleave)="pointer = null"` on the list (and `pointer` made `protected`): 8 of 8 pass.
- P2 (for ANALYSIS-022): with that fix, the condition reduced to the position comparison only. Result: 7 of 8 pass; only test 5, which encodes the movement fields, fails.

## Findings

### ANALYSIS-021: A position kept from before the pointer left the list makes a still pointer count as a move

- Severity: suggestion
- Related task / requirement: task 1.1; design risk "A hover that happens only because the list moved under a still pointer could count as a move"
- Locations: `ui/src/app/layout/command-panel/command-panel.ts` 88-99; `ui/src/app/layout/command-panel/command-panel.html` 16
- Observation: `pointer` is set only by `mousemove` over an entry and never cleared. When the pointer leaves the list (over the field, the footer, or outside the panel) and rests, the stored position is the last one over the list. If the list then grows or scrolls under the resting pointer and the engine sends a `mousemove` with zero movement, which is the case the guard exists for, the event's position differs from the stored one and the hover marks the entry. Example: the user hovers an entry, moves the pointer below the short list, types a new query, and the branches arrive under the pointer. Measured with probe P1: on the target the mark moves; with the fix below it stays. Whether a given engine sends such events is unverified (Build 2 records that headless engines do not), so this is as hypothetical as the guard itself.
- Proposed improvement and benefit: add `(mouseleave)="pointer = null"` to the list in `command-panel.html` and make `pointer` `protected`. One attribute. A pointer that comes back is then treated like the first event after opening: in Chromium its movement counts at once, in WebKit for Windows the second event counts, as Build 2 already accepts.
- Behavior-preservation risks: in WebKit for Windows a re-entry needs two events instead of one; no other change. The browser tests move with several steps, so they are unaffected (hypothesis; not run).
- Evidence type: measured result (unit probe); engine behavior is a hypothesis
- Verification / measurement plan: probe P1 as a unit test only if the PM wants it covered; it fails on the target and passes with the fix.
- Relationship: ANALYSIS-003

### ANALYSIS-022: Two ways of telling a real move; the position alone covers every engine

- Severity: suggestion
- Related task / requirement: task 1.1
- Locations: `ui/src/app/layout/command-panel/command-panel.ts` 91-99; `ui/src/app/layout/command-panel/command-panel.spec.ts` 99-114
- Observation: `hover` counts a move when `movementX` or `movementY` is non-zero, or when `clientX`/`clientY` changed since the last event over the list. The position comparison alone detects every real move in every engine: an event the engine sends for a still pointer repeats the position, and `clientX`/`clientY` are window coordinates, so a scroll of the list does not change them. The movement fields add only that, in Chromium, the first event after the pointer enters the list counts. Keeping both means Edge and WebKit (and the macOS web view) behave differently on entry, and two unit tests cover the two mechanisms.
- Proposed improvement and benefit: `if (last && (last.x !== event.clientX || last.y !== event.clientY)) this.mark(index);`, drop the movement fields from the comment, and drop unit test 5 (test 6 covers the rule). Measured with P2: only test 5 fails. One rule for all engines, one clause and one test fewer, and the Mac tester sees what Windows shows.
- Behavior-preservation risks: in Edge the mark follows the pointer from the second event over the list rather than the first. `mousemove` fires many times per pixel run, so this is not visible. The browser tests in `overlays.spec.ts` move with steps and already pass on the position path in WebKit for Windows; in Edge they would take the same path (not run).
- Evidence type: measured result (unit suite in the copy); browser outcome is a hypothesis
- Verification / measurement plan: the command panel unit spec; QA's two hover browser tests in Edge and WebKit for Windows if the change is taken.
- Relationship: ANALYSIS-021 (take together: with the `mouseleave` reset, the position rule is the whole guard)

### ANALYSIS-023: The two hover browser tests check the same move, and the still-pointer half cannot fail

- Severity: suggestion
- Related task / requirement: task 1.1; project facts "Tests" (one test per behavior; no wall-clock budgets)
- Locations: `ui/e2e/overlays.spec.ts` 138-166 and 168-178
- Observation: Build 2 records that the still-pointer half of the test at 138 cannot fail in headless engines, which send no event when the list changes. That half adds a `page.waitForTimeout(300)` (lines 160-162) and repeats the late-branch test at 89 (the first entry is marked after the branches arrive). Its second half, a vertical move marks the entry under the pointer, is the behavior of the theme test at 168, which needs no repository and no delayed request. The theme test's name says it previews the theme; it asserts the mark only, which is the same behavior again.
- Proposed improvement and benefit: delete the test at 138 (about 28 lines, one sandbox repository and a 300 ms sleep per engine) and keep the theme test as the one browser check of a vertical hover; the still-pointer rule keeps its unit coverage (tests 5 and 6, or test 6 alone after ANALYSIS-022). Optionally name the theme test for what it checks.
- Behavior-preservation risks: tests only. The vertical move on the commands page loses its own browser test; the handler is the same on both pages.
- Evidence type: source observation, with Build 2's own measurement that the half cannot fail
- Verification / measurement plan: none beyond the existing suites.
- Relationship: ANALYSIS-003

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `diff=919b0d955642 untracked=1/20d7301da58a` | `moved` is `linkedSignal(() => { query(); page(); return false; })` (40-45), `mark()` sets it after the mark (83-86), the condition is `previous && this.moved()` (51); the stored query and page and the double comparison are gone. Signal order is sound: `marked` reads `moved` in its computation, so `moved.set(true)` recomputes `marked` with the same source and keeps the index. New test 4 (85-97) is the return-to-query case; it fails under M1 and M2. 7 of 7 pass on the target | verified |
| ANALYSIS-002 | same | Test 3 now inserts `topic-three-` before the others and expects it marked (80-82). M1 fails it at 79, M2 (reset removed, query guard kept) fails it at 82: the second half now checks that the flag cleared | verified |
| ANALYSIS-004 | same | Line 243 says All files, also on a return, reads the root and the open folders, the same set a refresh reads; matches `openFolders` used by both `syncFolders` (310) and `refreshFolders`. Line 73 no longer names a click, and "a new query or page clears that" now matches the code. Residual: line 73 says "The first entry stays marked"; on a theme page the default is the current theme (`marked`, line 56; unit test 7). One phrase, for example "The default entry (the first, or on a theme page the current theme) stays marked" | verified, with a one-phrase residual for the PM |
| ANALYSIS-005 | same | One doc block over `openFolders` (208), worded to the loop: a collapsed folder is read only when a folder under it is open. `refreshFolders` has its own short block. `changedFolders(changes)` takes `undefined` directly (214). Residual: the `syncFolders` comment (298) still says "every folder on the way to a change", which a collapsed changed folder with nothing open under it is not; it errs toward reading more, so a reader acting on it would only restore the old harmless behavior | verified, residual is wording only |

Hover review (ANALYSIS-003 code), points asked for:

- `clientX`/`clientY` fallback: correct as a test of a real move. Window coordinates do not change when the list scrolls, so a scroll under a still pointer does not count. See ANALYSIS-022 for making it the only test.
- First event over the list: with `pointer` null only the movement fields count, so in WebKit for Windows the first event never marks and the second does; Build 2 documents this. In Edge the first real event marks.
- Pointer leaving and re-entering: the stored position outlives the pointer's stay over the list (ANALYSIS-021). A real re-entry marks at once in both engines because the position differs; the problem is only an engine event for a still pointer after the list moved under it.
- Theme page: the same handler; `pointer` survives `switchPage`, which is harmless (a rebuilt list under a still pointer repeats the position, and `moved` resets with the page). The theme test asserts the mark, not the preview; the preview follows the mark through the existing effect.

## Assessment and limitations

All four rechecked findings are fixed in code and tests; two leave a one-phrase wording residual each (the theme page default in `docs/architecture.md` line 73, the `syncFolders` comment), neither a defect. The hover code is correct for real moves in both Windows engines as far as source and unit probes show. Three suggestions: a one-attribute `mouseleave` reset that closes the stale-position case (021), using the position alone (022), and dropping the browser test whose still half cannot fail (023). None blocks the trial; 021 and 022 are worth one small round together if the PM wants the hover rule settled before the Mac tester tries it.

Not performed: the browser suite and any real-engine check (assignment; QA runs them); any check on macOS. Unit suite and probes ran on Windows only. No unexpected writes; the only write is this report.
