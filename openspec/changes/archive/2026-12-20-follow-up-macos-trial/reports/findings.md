# Findings: follow-up-macos-trial

## Current orchestrator

- Client: Claude Code, PM session of 2026-12-19. Since: 2026-12-19. Previous owner: none.

## Gates

- Gate A: on 2026-12-19 the user asked the PM to review pull request #1 against the project's standards, then decided: "let's merge as is, and you correct everything as follow up". The PM merged PR #1 on GitHub with a merge commit (no Validate run: GitHub builds stay off by the user's decision of 2026-12-16) and wrote this plan. The PM takes the user's instruction to correct everything as the approval of this plan, whose scope is the review the user read, plus the Mac problems the trial found.
- Gate B: on 2026-12-20 the user tried the package `switchyard-0.1.0-b150e81-win-x64` on Windows, said it looks good, and saw that running the command again brings the window to the front (the part QA could not prove). The PM takes this as approval of the merge into the local `main`, as at step 7a. Nothing is pushed.

## Assignments and reservations

| Assignment | Role | Client | Model | Scope | Report | IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code | none: role default | Tasks 2.1–2.5, 3.1–3.3, 4.1 at baseline `05cef39`; affected browser specs only, below-normal priority, 2 workers | inline handoff | none | Stopped by the user on 2026-12-19 before a handoff, with partial work in the working tree; resumed at the user's word the same day. Received: all tasks done on Windows, target `head=05cef39 files=12 diff=be8879e314a8 untracked=3/17072b034456`; checks ran in a copy of the tree because the SDK pin blocked `dotnet` (see Build 2) |
| Build 2 | Developer | Claude Code | none: role default | SDK pin: `rollForward` from `disable` to `latestPatch` (PM decision; patch updates broke the exact pin twice), docs; restore, build and .NET tests in the real tree; remove the copy | inline handoff | none | Received: restore, Release build 0 warnings and .NET 521/521 in the real tree; copy removed; target `head=05cef39 files=14 diff=a6f7c5d90d7b untracked=3/17072b034456` (the PM re-ran the identity and it matches) |
| QA 1 | QA | Claude Code | none: role default | Milestone review of the whole target, including PR #1's Desktop code on Windows in a real window; full browser suite once at 2 workers and below-normal priority | `qa-001.md` | QA-001–020 (all unused) | Received; identity matched, except the PM's two-line checklist edit made during the run (tracking, excluded) |
| Build 3 | Developer | Claude Code | none: role default | Fix round 1: ANALYSIS-001, 002, 003, 004, 008; affected specs only, below-normal priority, 2 workers | inline handoff | none | Received: target `head=05cef39 files=17 diff=b8e1c5694f47 untracked=3/17072b034456` (includes the PM's checklist edit) |
| Analysis 2 | Code analyzer | Claude Code | none: role default | Fix recheck of ANALYSIS-001, 002, 003, 004, 008 plus regression | `analysis-002.md` | ANALYSIS-021–030 (all unused) | Received; identity matched before and after |
| Analysis 1 | Code analyzer | Claude Code | none: role default | Milestone review: Desktop code of PR #1 and of this change, the script, the re-check, the lock file | `analysis-001.md` | ANALYSIS-001–020 (009–020 unused) | Received; identity matched before and after |

## Summary

| ID | Source | Task, requirement | Severity | Valid | Status | Fix | Verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PR1 QA-001 | [PR #1 QA 1](../../2026-12-19-run-on-macos/reports/qa-001.md) | 2.3 | suggestion | Yes: the script computes `osx-x64` on an Intel Mac, which the project does not restore | verified | Task 2.3 | QA 1 and Analysis 1 read the script; the Mac run is the tester's |
| PR1 QA-002 | PR #1 QA 1 | 2.3 | suggestion | To confirm: the minimum macOS in the bundle may be below what .NET 10 supports | verified | Task 2.3 | QA 1 and Analysis 1 against the .NET 10 supported-OS list: macOS 15 |
| PR1 QA-003 | PR #1 QA 1 | 2.3 | suggestion | Yes: `--install` deletes the installed app before copying, and checks for a running app only after the build | verified | Task 2.3 | Analysis 1 and QA 1; the regression it caused is ANALYSIS-002 |
| PR1 QA-004 | PR #1 QA 1 | 2.5 | warning | Yes: a .NET test fails on macOS (`/var` and `/private/var`); macOS must keep working | awaiting-verification | Task 2.5 | 521/521 on Windows (QA 1); the Mac run is the tester's |
| PR1 QA-005 | PR #1 QA 1 | 2.4 | suggestion | Yes: a native string is not freed, and an icon failure would skip window placement | verified | Task 2.4 | Analysis 1 (structural); QA 1 build |
| PR1 QA-006 | PR #1 QA 1 | 2.1 | suggestion | Yes, and not fixed: the PR's ledger says fixed, but commit `4dfa165` changed another README paragraph; the Status paragraph is unchanged | verified | Task 2.1 | QA 1 read the README |
| PM-001 | The PM's review of PR #1 | 3 | warning | Yes: after signing in, Draft stays off until a restart (seen on the Mac; the interface never looks again) | awaiting-verification | Task group 3 | QA 1: Draft turned on in the real Windows window after a return, no restart; reopened by ANALYSIS-003 for a quick return |
| PM-002 | The PM's review of PR #1 | 4 | warning | Yes: on macOS the app menu reads "Quit switchyard" and there is no Edit menu | awaiting-verification | Task 4.1 | Analysis 1 and QA 1 by reading only; Mac only |
| PM-003 | The PM's review of PR #1 | 2.2 | warning | Yes: `npm ci` fails on a Mac from the committed lock file | awaiting-verification | Task 2.2 | Superseded in part by ANALYSIS-001; the Mac restore is the tester's |
| PM-004 | The PM's review of PR #1 | 5.2, 5.3 | warning | Yes: PR #1's Windows code paths were not run, and its code was not analyzed | verified | Tasks 5.2, 5.3 | QA 1 on Windows: smoke test, second start restores the window and opens a folder with a space as a tab, raccoon in the title bar; Analysis 1 read the code. The PM looked at the tab picture |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 2.2 | warning | Yes, measured: npm 11.6.2 on Windows drops the two added lock entries on any rewrite, also with `--os=darwin --cpu=arm64`, so the Mac restore breaks again silently | verified | Fix round 1: declare `@emnapi/core` and `@emnapi/runtime` 1.11.3 as devDependencies (PM decision) | Analysis 2 (scratch rewrite byte-identical; the Mac restore is the tester's) |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 2.3 | suggestion | Yes, taken: moving the running check before the build dropped the check before the swap, so an app started during the build is moved aside and deleted while it runs; a regression of this change's own fix | verified | Fix round 1 | Analysis 2 |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 3.1 | suggestion | Yes, taken as acceptance: a return within 10 s of the last look, or during one, is dropped, so Draft can stay off after a quick sign-in (scenario Sign in while the app runs); `lastLookAt` uses the real clock while tests inject `now` | verified | Fix round 1: one trailing look | Analysis 2 (two tests fail without the trailing look, confirmed) |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 3.1 | suggestion | Partly: `clientsNeedUser` repeats the client rule of `draftReason`; taken only because fix round 1 touches the same code | verified | Fix round 1, if it stays small | Analysis 2 |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | 4.1 | suggestion | Hypothesis: the bold menu title follows the process name when started from a terminal | deferred | macOS checklist | Tester |
| ANALYSIS-006 | [Analysis 1](analysis-001.md) | Older code | suggestion | Hypothesis, older than this change: Cmd+Q may skip saving the window place | deferred | macOS checklist | Tester |
| ANALYSIS-007 | [Analysis 1](analysis-001.md) | 2.4, 4.1 | suggestion | No: `WindowActivation` only passes the macOS calls through; a structure preference | deferred | Follow-up | Recorded |
| ANALYSIS-008 | [Analysis 1](analysis-001.md) | 4.1 | suggestion | Yes, taken: `docs/architecture.md` is stale on macOS and does not describe the menu | verified | Fix round 1 | Analysis 2 |

## Finding details and history

### Review of PR #1 (2026-12-19)

The PM read PR #1 against the project's standards: no OpenSpec plan (only reports, in a folder outside the archive that `openspec list` showed as an open change with no tasks); QA only, no code analysis; no Windows run; a ledger state outside the workflow ("fixed, awaiting verification") for a fix that is incomplete; 23 commits with a merge of `main` into the branch. The code itself is sound. The user merged it as is on 2026-12-19. The PM moved the folder to `archive/2026-12-19-run-on-macos/` with a proposal recorded afterwards, left its reports unchanged, and carried its findings here under the prefix PR1. PR1 QA-004 is raised to warning here, because macOS must keep working and the suite is required.

### Build 1 (2026-12-19)

Stopped by the user once and resumed. The developer's handoff: all tasks of groups 2–4 done; Release build 0 warnings, .NET 521/521, format of the changed C# files, `npm ci`, interface 757/757, `draft-after-sign-in` and `commit-message-drafts` in Edge (35 passed, 6 skipped) and WebKit for Windows (49 passed, 6 skipped, with `stage-and-commit-commit`), all in a copy of the tree with `global.json` set to the installed SDK 10.0.116, because the pin 10.0.115 with `rollForward: disable` stops `dotnet` on this machine. `LSMinimumSystemVersion` 15.0 from .NET 10's supported-OS list (macOS 14 out of support since 2026-09-14). Lock file: two optional peer entries added, 25 lines added and none removed (the PM checked the numstat); the Mac failure could not be reproduced on Windows, and npm on Windows drops these entries whenever it rewrites the lock, so a later `npm install` on Windows can bring the failure back (risk recorded; the Mac check decides). Menu: Photino.Native 4.0.22 builds the app menu from the process name and comments out its Edit menu, so the app replaces the main menu once the window exists; `undo:` and `redo:` reaching the web view is unverified. Real window on Windows: the page receives `focus` and `visibilitychange` when the window comes back. The developer stopped one Notepad process that it says it started for that check; the PM reports this to the user, because the workflow allows stopping only processes the agent started and the handoff is not certain which one it was. Fixes await independent verification.

### Analysis 1 and triage (2026-12-19)

[Analysis 1](analysis-001.md) matched the target and verified PR1 QA-001, QA-002, QA-003 (with the regression ANALYSIS-002), QA-005 (structurally) and PM-002 (by reading; the Mac decides). The Objective-C interop is sound by inspection, and Photino sets the main menu only once. Triage by the PM: ANALYSIS-001 is a warning against the spec's Restore on a Mac and gets a fix (devDependencies, not a documented limitation, because the failure would come back silently); ANALYSIS-002 and ANALYSIS-003 are suggestions by severity but are taken, because each defeats a scenario of this change; ANALYSIS-004 and ANALYSIS-008 ride along in the same round because they are in the same files or docs and the user asked to correct everything; ANALYSIS-005 and ANALYSIS-006 go to the macOS checklist; ANALYSIS-007 is deferred. The fix round waits for QA 1, so that both reports go to one round.

### QA 1 (2026-12-19)

[QA 1](qa-001.md) matched the target and raised no findings. On Windows: restore, Release build 0 warnings, .NET 521/521, interface 757/757, format, the full browser suite once in Edge (418 passed, 76 skipped picture specs, 0 failed, 13.8 min at 2 workers and below-normal priority), the change's specs in WebKit for Windows (35 passed, 6 skipped), the smoke test, and the real window: Draft on after a return with fake clients, second start with and without a folder, raccoon icons. Second start restored a minimized window; that it also came to the front is not proven, because QA's shell ran in the background. QA's disposable folder `D:\qa1-tmp` was left because the permission layer refused its removal; the PM reports it to the user and does not remove it itself. The PM looked at `qa-001-second-start-folder-tab.png`: the second tab opened from the second start, the raccoon in the title bar and top bar.

### Build 3 (2026-12-19)

Fix round 1. ANALYSIS-001: the two packages are exact devDependencies; a second lock rewrite on Windows is byte-identical and keeps them; no version moved (`@emnapi/wasi-threads` is no longer optional); `npm ci` and the darwin dry run pass; one line in `docs/development.md`. ANALYSIS-002: the running check runs before the build and again before the swap. ANALYSIS-003: one clock, a trailing look after a return during a look or inside the 10 s limit; two unit tests fail without it. ANALYSIS-004: one client rule. ANALYSIS-008: `docs/architecture.md` updated for macOS. Checks: `npm ci`, interface 757/757, Release build 0 warnings, `bash -n`, the change's specs in Edge and WebKit for Windows (35 passed, 6 skipped each). No .NET source changed. QA 1's full browser suite carries forward for the code outside the drafts state, because this round changed only `with-drafts.ts` in the interface and its specs ran in both engines.

### Analysis 2 (2026-12-20)

[Analysis 2](analysis-002.md) matched the target and verified ANALYSIS-001, 002, 003, 004 and 008 with no new finding: no lock entry moved and a Windows rewrite keeps the file byte-identical; the trailing look gives at most one timer and no double look, and removing it fails exactly the two tests named; one client rule. A `clearTimeout` branch is redundant and harmless (not recorded as a finding).

## Completion assessment

- Target: `head=05cef39 baseline=05cef39 files=17 diff=b8e1c5694f47 untracked=3/17072b034456`, reviewed by QA 1 (on the Build 2 target, full browser suite once), Analysis 1 and Analysis 2 (fix recheck); Build 3 changed only drafts state, the lock file, the script and docs, and their checks ran in both engines.
- Windows (verified): build 0 warnings, .NET 521/521, interface 757/757, format, full browser suite, the change's specs in Edge and WebKit for Windows, smoke test, second start with and without a folder, raccoon icons, Draft after signing in, in the real window.
- macOS (unverified, on the [checklist](../../../../../docs/roadmaps/macos-checklist.md) for the tester): restore from the lock file, the script's install, the app menu and Edit keys, the Dock icon, Draft after signing in, the test that failed on macOS, the menu title from a terminal, the window place after Cmd+Q.
- Open: PR1 QA-004, PM-001 (Mac part), PM-002, PM-003 wait for the tester; ANALYSIS-005 and 006 are checklist items; ANALYSIS-007 deferred.
- Hygiene: the PM's search over every file to be committed (names, home paths, e-mail, keys) found nothing; QA 1's check passed on its target.
- Not pushed. GitHub builds stay off.

- Trial package `switchyard-0.1.0-b150e81-win-x64` built by the PM from the change commit with `scripts/build.ps1` at below-normal priority; smoke test passed on Windows.

## Close (2026-12-20)

Merged into the local `main` by fast-forward at the user's approval, archived as `2026-12-20-follow-up-macos-trial` with the specs synced (`commit-message-drafts`, `app-shell`, `development-builds`), and step 7b set to done in the roadmap. Not pushed; no Validate run (GitHub builds off by the user's decision of 2026-12-16). The PM updated the links in the plan files and this ledger for the archive; the links from QA 1 and Analysis 1 to PR #1's report point at its earlier place and are left as written, because reports are immutable.
