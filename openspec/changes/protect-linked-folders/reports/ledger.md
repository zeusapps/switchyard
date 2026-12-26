Ledger format: 1

# Ledger: protect-linked-folders

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-26 16:00
- Stage: 2. Build, fix round 1 (Build 2 running: task 2.3, QA-001, QA-003)
- Target: baseline `9272daf`, identity `files=7 diff=26dc1084ee72 untracked=3/168a3fb39e6a`
- Waiting for the user: whether the false sentence of ANALYSIS-005 is corrected in this change (the PM recommends it). Nothing waits for the answer
- Next: check the handoff of Build 2, then a QA recheck of QA-001, QA-003 and task 2.3, with the full .NET suite and WebKit on that last target

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of 2026-12-26
- Since (UTC): 2026-12-26
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-25 | Step 9e comes after 9c and before 9b, because it is about losing files (roadmap) | This change is planned next |
| 2026-12-26 14:35 | Gate A: plan approved, with the plain rule of design decision 1 | Groups 1 and 2 may start |
| 2026-12-26 15:28 | The refusal message must explain clearly what happened and how to fix it. The user approved the new wording (design decision 6) and the revisions of the spec, the design, the proposal and the tasks | No advice of a symbolic link; new task 2.3 |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code / claude-sonnet-5-6 | none | Groups 1 and 2: tasks 1.1-1.7, 2.1-2.2, 3.1 | `9272daf` | 2026-12-26 14:40 | 2026-12-26 15:03 | handed off | handoff in History | none |
| QA 1 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 | none | The finished change: all tasks and scenarios; the full .NET suite, the full browser suite, WebKit | `9272daf` + identity | 2026-12-26 15:06 | 2026-12-26 16:00 | handed off | [qa-001.md](qa-001.md), `screenshots/qa-001-symlink-advice.png` | QA-001-020; used 001-004 |
| Build 2 | developer | Claude Code / claude-sonnet-5-6 | none | Fix round 1: task 2.3, QA-001, QA-003 | `9272daf` + identity `files=7 diff=26dc1084ee72 untracked=3/168a3fb39e6a` | 2026-12-26 16:00 | | running | handoff in History | none |
| Analysis 1 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6, effort high | none | The finished change | `9272daf` + identity | 2026-12-26 15:06 | 2026-12-26 15:38 | handed off | [analysis-001.md](analysis-001.md) | ANALYSIS-001-020; used 001-005 |

## Findings

Open 2 · deferred 7 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | [QA 1](qa-001.md) | 1.2, 1.5 | warning | Yes: a worktree without links must run the action | assigned | Build 2 | pending |
| QA-003 | [QA 1](qa-001.md) | 1.1, 1.7, 2.3 | suggestion | No | assigned | Build 2 | pending |
| QA-002 | [QA 1](qa-001.md) | 1.2 | suggestion | No | deferred | PM | none |
| QA-004 | [QA 1](qa-001.md) | 1.4 | suggestion | No | deferred | PM | none |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 1.2, 1.6 | suggestion | No | deferred | PM | none |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 1.5 | suggestion | No | deferred | PM | none |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 1.2 | suggestion | No | deferred | PM | none |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 1.4 | suggestion | No | deferred | PM | none |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | 1.2, 1.7 | suggestion | No | deferred | PM | none |

## History

### 2026-12-26 · Plan written

- The PM wrote the proposal, the spec of `linked-folder-protection`, the design, the tasks and the brief on `change/protect-linked-folders`, from `9272daf`. `openspec validate --strict` passes.
- No visible check applies: the change touches neither the window host, the startup nor the packaging.

### 2026-12-26 14:40 · Gate A and Build 1 assigned

- The user approved the plan and chose the plain rule. `openspec validate --strict` passes.
- Build 1: one developer run for groups 1 and 2, one after the other, in the main checkout.

### 2026-12-26 15:03 · Build 1 handed off

- Tasks 1.1-1.7, 2.1-2.2 and 3.1 are implemented. New: `LinkGuard.cs`, `LinkGuardTests.cs`, `ui/e2e/linked-folders.spec.ts`. Changed: `RefWriter.cs`, `SyncRunner.cs`, `IntegrationRunner.cs`, `docs/architecture.md`. No change in `ui/src`. Two screenshots.
- The developer's checks on Windows: 234 .NET tests of 16 classes, 81 browser tests in Edge (4 skipped), 1020 interface unit tests, the format check. All passed.
- The PM ran the identity command: it gives the developer's summary line.
- The probe (git 2.51.0.windows.2): behind a junction, stash, switch, merge, rebase and both aborts overwrite or delete files. Continue changes nothing.
- The developer found that a symbolic link is not a full way out: nothing behind it changes, but git itself then fails Stash, and the other actions when they would write below the link. The message of design decision 6 still advises it. Open question for the user.
- Cost: about 100 ms on the browser fixture of 20,000 files (one folder), about 180-190 ms with 2,000 folders. The developer added no cache and gave a reason; the code analyzer judges it.
- Pull is checked before its fetch, so it is refused also when it is up to date.
- Not verified by the developer: macOS, WebKit, a mounted disk.

### 2026-12-26 15:06 · QA 1 and Analysis 1 assigned

- Both review the finished change at the identity above. QA runs the full .NET suite and the full browser suite; the code analyzer runs only targeted tests.

### 2026-12-26 15:28 · The message is revised in the plan

- The PM revised the spec's message requirement, design decision 6 and one line of the proposal, and added task 2.3, with the update skill. `openspec validate --strict` passes.
- QA 1 and Analysis 1 were told that the message text is outside their target and gets no finding. The implementation identity is unchanged.

### 2026-12-26 15:38 · Analysis 1 triage

- The report has every check marked, labels its measurements and hypotheses, and gives the same identity before and after.
- No critical finding and no warning. One check, one rule and one message stand in front of every action.
- The cache of design decision 8 is left out for a measured reason: it would save about 14 of 107 ms with one folder and 20 of 178 ms with 2,000 folders.
- ANALYSIS-001: deferred. A simpler form of the check with the same answers; a suggestion.
- ANALYSIS-002: deferred. `StoppedAsync` reads the stopped operation by its own rules; a suggestion.
- ANALYSIS-003: deferred. The test hook could give way to real access rights; a suggestion.
- ANALYSIS-004: deferred. Pull keeps its early check, as the spec's sentence asks; the cost is one more check on each pull.
- ANALYSIS-005: deferred, and the user is asked whether the two sentences and the spec sentence are corrected in this change: they say that nothing behind a link is looked at, and git's `diff-files` does look there.

### 2026-12-26 16:00 · QA 1 triage and Build 2 assigned

- The report has every check marked and the same identity before and after. On Windows: the build, 1227 .NET tests, the interface unit tests, the full browser suite in Edge (657 passed, 122 skipped), 5 specs in WebKit (93 passed, 6 skipped) and the format check passed. macOS: not run. A mounted disk: not tried.
- Every scenario has a test or a trial. No refused action changed anything.
- QA-001: fix. With `log.showSignature=true` and signed commits, Rebase and Abort are refused in a worktree without links, and the app cannot leave a stopped rebase. It breaks the requirement that safe worktrees are not refused, and the fix is one option on one git call, with one test.
- QA-003: fix with task 2.3, because that task rewrites the same paragraph of `docs/architecture.md`. The PM corrected the same statement in design decision 6.
- QA-002: deferred. A committed folder name that Windows cannot hold; a rare path that the user does not hit.
- QA-004: deferred. Spec wording: a pull that is refused after its fetch did run a fetch. Linked to ANALYSIS-004. For the user at gate B, with ANALYSIS-005.
- Cost: QA measured that a check-out on 20,000 files takes 0.12-0.19 s longer. Accepted with the measured reason of Analysis 1.
- QA left two generated repositories that a safety check did not let it remove: `D:\sy-qa001` and a `qa\perf` folder in the session's temporary folder. No links in them. The user is told.
- Build 2: one developer run for task 2.3, QA-001 and QA-003.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none
- Acceptance: not started
- Findings: none
- Gaps not verified: everything
- Commit: not yet committed and its CI run: not run
- OpenSpec tasks: none done
