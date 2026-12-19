# Findings: fix-command-panel-and-all-files

Orchestrator-owned ledger. Reviewers write their assigned reports; developers write implementation. Preserve entries and dated history across rechecks, resumption, and archive.

## Current orchestrator

- Client / version: Claude Code
- Session identity: 34600cc8-e160-42ff-b16f-c6627b7385c9
- Since (UTC): 2026-12-19
- Previous owner: none

## Gates

- Gate A: the user approved the plan for steps 6b and 7 on 2026-12-19 and asked to start building step 6b after the change passed `openspec validate --strict`.
- Gate B, merge into the local `main`: the user tried the package on Windows on 2026-12-19 with the four-check script (command panel late branches, the mark staying, the theme page, All files folders) and said it looked good, which the PM took as the merge approval offered with the script. Nothing is pushed.
- The change is built in the worktree `D:/Code/ZeusApps.Git.6b`, branch `change/fix-command-panel-and-all-files`, from `main` at `85f58b3` plus the planning commit `d654876`. The main checkout is busy with the browser suite speed investigation.
- Workflow: the full browser suite runs once per review target, in QA (user decision of 2026-12-19).

## Assignments and reservations

Implementation identities use the paths `docs scripts src tests ui` against the baseline named in the row.

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code | none: role default | Tasks 1.1–1.3, 2.1 (developer part), 2.2; baseline `d654876` | inline handoff, `screenshots/dev-001-*.png` | none | Received |
| QA 1 | QA | Claude Code | none: role default | Completion: all scenarios, full browser suite once (received, no findings; QA-001–020 unused); target `head=d654876 baseline=d654876 files=8 diff=809e9b0076eb untracked=1/af68c8bf7702` | `qa-001.md`, `screenshots/qa-001-*.png` | QA-001–020 | Received |
| Analysis 1 | Code analyzer | Claude Code | none: role default | Completion: both fixes (received; 006–020 unused); target `head=d654876 baseline=d654876 files=8 diff=809e9b0076eb untracked=1/af68c8bf7702` | `analysis-001.md` | ANALYSIS-001–020 | Received |
| Build 2 | Developer | Claude Code | none: role default | ANALYSIS-001–005; new trial package | inline handoff | none | Received |
| QA 2 | QA | Claude Code | none: role default | Fix recheck: ANALYSIS-003 in Edge and WebKit for Windows, the affected specs, hygiene; target `head=d654876 baseline=d654876 files=8 diff=919b0d955642 untracked=1/20d7301da58a` | `qa-002.md` | QA-021–030 (unused) | Received |
| Analysis 2 | Code analyzer | Claude Code | none: role default | Fix recheck: ANALYSIS-001, 002, 004, 005; target `head=d654876 baseline=d654876 files=8 diff=919b0d955642 untracked=1/20d7301da58a` | `analysis-002.md` | ANALYSIS-021–030 (024–030 unused) | Received |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 1.1, Finding an entry | suggestion | Yes, taken: returning to an earlier query revives an old move; the simpler flag cleared on any query or page change fixes it | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 1.1 | warning | Yes: the query-change test cannot fail for what it names (mutation measured) | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 1.1, Finding an entry | warning | Yes: the hover rule is untested in a real engine; hover could stop marking in WebKit and on a Mac | verified | Build 2 | [QA 2](qa-002.md), Windows only; the Mac goes to the friend's checklist |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | Docs | warning | Yes: `docs/architecture.md` describes the old folder reads and names a click as a mark move | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | 1.2, docs | suggestion | Yes, taken with 004: a stale comment and wording; the PM corrects design decision 2 | verified | Build 2 | [Analysis 2](analysis-002.md) |

| ANALYSIS-021 | [Analysis 2](analysis-002.md) | 1.1 | suggestion | No: a stale pointer position could count as a move only if an engine sends a zero-movement event, which no engine was seen to do | deferred | After the Mac check, with 022 | Recorded |
| ANALYSIS-022 | [Analysis 2](analysis-002.md) | 1.1 | suggestion | No: one position rule for every engine would be simpler; behavior is correct today | deferred | After the Mac check, with 021 | Recorded |
| ANALYSIS-023 | [Analysis 2](analysis-002.md) | 1.3 | suggestion | No: an overlapping browser test with a half that cannot fail | deferred | With 021 and 022 | Recorded |
| ANALYSIS-024 | [Analysis 2](analysis-002.md) | Docs | suggestion | No: two one-phrase wording leftovers (`docs/architecture.md:73` theme page default, the `syncFolders` comment) | deferred | With 021 to 023 | Recorded |

## Finding details and history

### Build 1

The command panel keeps a `moved` signal holding the query and page for which the user moved the mark, so a new query or page makes it stale; while not moved, the mark is the default, and while moved it keeps its entry by id. The arrow keys move it, and a hover counts only with real pointer movement. All files: `openFolders(id, group)` in `with-changes.ts` is shared by `syncFolders` and `refreshFolders`, and on return the root, the changed folders and the folders the user expanded (with their parents) are read in parallel; collapsed folders, also changed ones, stay unread, as refresh already did. New `command-panel.spec.ts` (5 tests) and a `syncFolders` test; browser tests in `overlays.spec.ts` (`delayBranches`, a new late-branch test, the refresh test without its wait) and `all-files.spec.ts` (Back to All files). `docs/architecture.md` describes the mark rule. Developer checks on Windows: Release build with 0 warnings, format, .NET 446, interface 699, `overlays` and `all-files` 43 passed, 2 skipped in Edge and the same in WebKit for Windows; mutations of both fixes failed their tests. Package `switchyard-0.1.0-d654876-modified-win-x64` with `trial-step6b`, smoke test passed. The PM looked at `dev-001-all-files-reopened-light` (the reopened `docs` folder lists its file) and `dev-001-command-panel-late-branch-dark` (the late branch marked above the commit search). The design named Page, Home and End as mark keys, which the panel does not have; the PM corrected the design to the arrow keys and the pointer, with no new keys. Handed off at `head=d654876 baseline=d654876 files=8 diff=809e9b0076eb untracked=1/af68c8bf7702`, confirmed by the PM.

### QA 1, Analysis 1 and triage

[QA 1](qa-001.md) matched the target before and after and found nothing. A scripted probe of the trial package in Edge, light and dark, with the branches delayed: Branches arrive after typing, Moved mark during a refresh, Keyboard, Nothing found, the theme page default, a still pointer while the list grows, typing after a move, a collapsed changed folder, a nested expanded folder, quick switching, and Back to All files all passed. Full browser suite once in Edge: 373 passed, 70 skipped, 0 failed (21.9 min under load from other worktrees). Interface 699. Hygiene passed. The PM looked at the four `qa-001` pictures through QA's description and at the `dev-001` pictures earlier.

[Analysis 1](analysis-001.md) matched the target and found three warnings and two suggestions, triaged above by the PM on 2026-12-19. All five go to Build 2 as one round: they are small and in scope, and ANALYSIS-003 needs the hover rule tried in real engines. The PM corrected design decision 2 (a collapsed folder above an open one is read).

### Build 2

ANALYSIS-001: `moved` is a linked signal that resets on any query or page change; a new unit test for returning to an earlier query. ANALYSIS-002: the query-change test now expects a newly arrived first entry; both fail under a mark that never resets. ANALYSIS-003: in WebKit for Windows every real `page.mouse.move` reported zero movement (also zero `screenX`/`screenY`), so hover would not have marked there; the rule now also counts a changed `clientX`/`clientY` since the last event over the list, and on such engines a real move needs two events. Two browser tests in `overlays.spec.ts` (still pointer while branches arrive, then a vertical move; a vertical move previews a theme) pass in Edge and WebKit for Windows. Their still-pointer half cannot fail in headless engines, which send no zero-movement event when the list changes, so that guard has unit coverage only. ANALYSIS-004 and 005: the docs and comments corrected, the redundant conditional removed. Developer checks on Windows: Release build with 0 warnings after the last edit, format, interface 701, `overlays` and `all-files` 45 passed, 2 skipped in Edge and in WebKit for Windows. Package rebuilt under the same name, launcher unchanged, smoke run passed. Handed off at `head=d654876 baseline=d654876 files=8 diff=919b0d955642 untracked=1/20d7301da58a`. The Mac checklist gains hover in the command panel and on the theme page.

### QA 2

[QA 2](qa-002.md) matched the target before and after. Against the trial package, whose embedded interface is newer than the last edit, in Edge and WebKit for Windows, light and dark: a still pointer while branches arrive leaves the mark, a real vertical move marks, a real move previews a theme, typing after a move returns the mark to the first entry. In WebKit a single isolated move marks only on the second event, because the first only records the position; a real mouse sends a stream, so users will not notice. `overlays` and `all-files` 45 passed, 2 skipped in both engines; Back to All files passed in both; interface 701; hygiene passed. ANALYSIS-003 verified on Windows.

### Analysis 2 and triage

[Analysis 2](analysis-002.md) matched the target and verified ANALYSIS-001, 002, 004 and 005, with mutations for the tests. Its review of the hover code raised three suggestions (021 to 023) and two wording leftovers, recorded together as ANALYSIS-024 by the PM (the analyzer reported them without an ID). Triage by the PM on 2026-12-19: all deferred as suggestions that break no acceptance, to be reconsidered after the friend's Mac check of hovering.

## Completion assessment

Tasks 1.1 to 2.2 are complete on 2026-12-19 at `head=d654876 baseline=d654876 files=8 diff=919b0d955642 untracked=1/20d7301da58a`. Every finding is verified or deferred. Checks on Windows: Release build with 0 warnings, format, .NET 446, interface 701, the full browser suite once in Edge (QA 1, 373 passed, 70 skipped, before Build 2), `overlays` and `all-files` in Edge and WebKit for Windows after Build 2 (QA 2). Not verified: macOS (hovering goes to the friend's checklist). Task 2.3, the merge, waits for the user's trial.
