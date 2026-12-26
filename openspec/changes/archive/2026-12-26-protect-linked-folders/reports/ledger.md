Ledger format: 1

# Ledger: protect-linked-folders

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-26 17:35
- Stage: 6. Close: merged into `main` and archived; nothing is running
- Target: `4633bf7`, merged as `5f8f57a`
- Waiting for the user: nothing
- Next: nothing. The change is closed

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
| 2026-12-26 16:26 | The user removed the leftover test folders | Nothing of the reviews is left on the disks, except the trial package |
| 2026-12-26 16:26 | Gate B: the user approved the shorter wording (the target named once, then "that folder"), the correction of ANALYSIS-005, and after their recheck the push of the branch and its merge into `main` once Validate passes | Build 3 and its recheck start; then push and merge. The user did not say whether they tried the package |
| 2026-12-26 16:27 | The user approved the archive of this change once the merge is done | The PM archives after the merge without asking again |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code / claude-sonnet-5-6 | none | Groups 1 and 2: tasks 1.1-1.7, 2.1-2.2, 3.1 | `9272daf` | 2026-12-26 14:40 | 2026-12-26 15:03 | handed off | handoff in History | none |
| QA 1 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 | none | The finished change: all tasks and scenarios; the full .NET suite, the full browser suite, WebKit | `9272daf` + identity | 2026-12-26 15:06 | 2026-12-26 16:00 | handed off | [qa-001.md](qa-001.md), `screenshots/qa-001-symlink-advice.png` | QA-001-020; used 001-004 |
| Build 2 | developer | Claude Code / claude-sonnet-5-6 | none | Fix round 1: task 2.3, QA-001, QA-003 | `9272daf` + identity `files=7 diff=26dc1084ee72 untracked=3/168a3fb39e6a` | 2026-12-26 16:00 | 2026-12-26 16:07 | handed off | handoff in History | none |
| QA 2 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 | none | Recheck of QA-001, QA-003 and task 2.3; the full .NET suite and WebKit on the last target | `9272daf` + identity | 2026-12-26 16:07 | 2026-12-26 16:22 | handed off | [qa-002.md](qa-002.md) | QA-021-030; none used |
| Build 3 | developer | Claude Code / claude-sonnet-5-6 | none | Task 2.4 and ANALYSIS-005 | `9272daf` + identity `files=7 diff=f3503f4f4da1` at `b7d8453` | 2026-12-26 16:26 | 2026-12-26 16:31 | handed off | handoff in History | none |
| QA 3 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 | none | Recheck of task 2.4; the full .NET suite and WebKit on the last target | `9272daf` + identity | 2026-12-26 16:31 | 2026-12-26 16:47 | handed off | [qa-003.md](qa-003.md) | QA-031-040; none used |
| Build 4 | developer | Claude Code / claude-sonnet-5-6 | none | Fix round 2 of ANALYSIS-005: one clause in the class comment and in `docs/architecture.md` | `9272daf` + identity `files=7 diff=fae34136b8ee` | 2026-12-26 16:47 | 2026-12-26 16:50 | handed off | handoff in History | none |
| Analysis 3 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6, effort high | none | Recheck of ANALYSIS-005, round 2 | `9272daf` + identity | 2026-12-26 16:50 | 2026-12-26 16:51 | handed off | [analysis-003.md](analysis-003.md) | ANALYSIS-026-030; none used |
| Analysis 2 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6, effort high | none | Recheck of ANALYSIS-005 | `9272daf` + identity | 2026-12-26 16:31 | 2026-12-26 16:33 | handed off | [analysis-002.md](analysis-002.md) | ANALYSIS-021-025; none used |
| Analysis 1 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6, effort high | none | The finished change | `9272daf` + identity | 2026-12-26 15:06 | 2026-12-26 15:38 | handed off | [analysis-001.md](analysis-001.md) | ANALYSIS-001-020; used 001-005 |

## Findings

Open 0 · deferred 6 · verified 3 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-002 | [QA 1](qa-001.md) | 1.2 | suggestion | No | deferred | PM | none |
| QA-004 | [QA 1](qa-001.md) | 1.4 | suggestion | No | deferred | PM | none |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 1.2, 1.6 | suggestion | No | deferred | PM | none |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 1.5 | suggestion | No | deferred | PM | none |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 1.2 | suggestion | No | deferred | PM | none |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 1.4 | suggestion | No | deferred | PM | none |
| QA-001 | [QA 1](qa-001.md) | 1.2, 1.5 | warning | Yes: a worktree without links must run the action | verified | Build 2 | [QA 2](qa-002.md) |
| QA-003 | [QA 1](qa-001.md) | 1.1, 1.7, 2.3 | suggestion | No | verified | Build 2 | [QA 2](qa-002.md) |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | 1.2, 1.7 | suggestion | No | verified | Build 4 | [Analysis 3](analysis-003.md), after a failed recheck in [Analysis 2](analysis-002.md) |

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

### 2026-12-26 16:07 · Build 2 handed off, QA 2 assigned

- Task 2.3: the message has the approved wording for a check-out and an Abort, plain sentences when the target cannot be read, and the same order for a folder that cannot be looked at. New screenshots.
- QA-001: the `git log` of the check gets `-c log.showSignature=false`, with one test that failed before the fix. The test returns early where `ssh-keygen` is missing. The developer tried 25 other git settings and found no other effect on the check's output, except `diff.orderFile` naming a missing file, which makes that `git log` fail. Not fixed: outside the run, and a broken setting of the user's own.
- QA-003: the paragraph of `docs/architecture.md` is corrected.
- The developer's checks on Windows: the build, 28 tests of `LinkGuardTests`, 5 browser tests of `linked-folders` in Edge, the format check. All passed.
- The PM ran the identity command: it gives the developer's summary line.
- Known inexact wording, kept: for a junction in place of a committed file the message says "committed files under" that name. For the user at gate B.
- The developer left `D:\sy-shots-512` (test caches and a log): a safety check refused the removal. The user is told.
- QA 2: recheck of QA-001, QA-003 and task 2.3, with the full .NET suite and WebKit, because this is the last target before the trial package.

### 2026-12-26 16:22 · QA 2 triage, acceptance

- The report has every check marked and the same identity before and after. No new finding.
- QA-001: verified by QA 2, through the new test and a probe with plain git. The test passes without testing where `ssh-keygen` is missing.
- QA-003: verified by QA 2.
- Task 2.3: met. Both screenshots show the whole message in light and dark.
- On Windows: the build, the full .NET suite (1229), `linked-folders` in Edge (5), five specs in WebKit (93 passed, 6 skipped) and the format check passed. The full browser suite in Edge is carried forward from QA 1, because `ui/src` did not change and the only spec that changed ran again.
- The PM looked at both screenshots: the message is whole and readable, but the target path stands four times in the Abort message. The PM proposed to the user to name it once. No answer yet.
- Tasks 1.1-1.7, 2.1-2.3 and 3.1 are ticked. The roadmap row says that the step waits for the user's trial.
- Not verified: macOS, a mounted disk, a run in the real window.

### 2026-12-26 16:23 · Commit and trial package

- The change is committed on `change/protect-linked-folders` as `b7d8453`. The commit holds the seven implementation files, the roadmap row and the change's records and screenshots, as meant.
- The trial package is built from that commit in the session's temporary folder, `trial-9e`. No window was opened.
- The PM probed with plain git, in a throwaway repository on Windows, that the fix of the message works: after the junction is removed, a check-out and a stash run, and the files in the target stay.

### 2026-12-26 16:26 · Gate B, plan revised, Build 3 assigned

- The user approved at gate B, with two changes before the push.
- The PM revised design decision 6 (the target named once), the design goal and the spec sentence on what is looked at behind a link (ANALYSIS-005), and added task 2.4. `openspec validate --strict` passes.
- ANALYSIS-005: fix, on the user's decision. Build 3 does it with task 2.4.

### 2026-12-26 16:31 · Build 3 handed off, rechecks assigned

- Task 2.4: the message names the target once and says "that folder" after it; "behind the link" when the target cannot be read. New screenshots.
- ANALYSIS-005: the class comment and the sentence of `docs/architecture.md` are corrected. Text only.
- The developer's checks on Windows: the build, 28 tests of `LinkGuardTests`, 5 browser tests of `linked-folders` in Edge, the format check. All passed.
- For the screenshots the developer mapped a drive letter to a temporary folder and removed it afterwards. The PM checked that no mapped drive is left.
- The PM ran the identity command: it gives the developer's summary line.
- QA 3 rechecks task 2.4 with the full .NET suite and WebKit, because this is the last target before the push. Analysis 2 rechecks ANALYSIS-005, as the role that reported it.

### 2026-12-26 16:33 · Analysis 2 triage

- ANALYSIS-005: the recheck failed in part, so the finding is `reported` again. The texts no longer say that nothing behind a link is looked at. Left: "no content is read" is not always true, because git seldom reads the content of a file whose time is not older than the index; and design decision 3 still said that the check never goes through a link. The first error came from the PM's acceptance text and from the proposal of Analysis 1.
- The PM corrected the spec sentence and two sentences of the design. `openspec validate --strict` is run before the commit.
- Fix round 2 of ANALYSIS-005: one clause in the class comment and in `docs/architecture.md`, by the developer, after QA 3 returns. The user approved the correction of this sentence at gate B.

### 2026-12-26 16:47 · QA 3 triage, Build 4 assigned

- QA 3: no finding. The message part of task 2.4 meets the acceptance, and both screenshots show the whole message. On Windows: the build, the full .NET suite (1229), `linked-folders` in Edge (5), WebKit (93 passed, 6 skipped) and the format check passed. The identity is the same before and after. The full browser suite in Edge is carried forward from QA 1.
- QA 3 saw that the PM's planning files and the ledger changed during its run; they are not part of the review target.
- Build 4: the one clause of ANALYSIS-005, with the wording of Analysis 2.

### 2026-12-26 16:50 · Build 4 handed off, Analysis 3 assigned

- ANALYSIS-005: the class comment and the sentence of `docs/architecture.md` now say that git reads the size and the time, and seldom the content, and that nothing there is changed.
- The developer's checks on Windows: the build and the format check passed.
- The PM ran the identity command (the developer's summary line), read the changed lines of `LinkGuard.cs`: besides the message lines of Build 3, which QA 3 checked, only comment lines differ. The PM ran the 28 tests of `LinkGuardTests` on Windows: passed.
- Coverage carried forward: the suites of QA 3 ran on `diff=fae34136b8ee`. The target `diff=2d94c8b8b28c` differs from it only by comment lines and one sentence of a document, so the full .NET suite, the browser specs and WebKit are not run again.

### 2026-12-26 16:51 · Analysis 3 triage, second change commit

- ANALYSIS-005: verified by Analysis 3. Both points of Analysis 2 are met, and the diff of `LinkGuard.cs` outside the message has comment lines only.
- Task 2.4 is ticked. The PM's hygiene search over the changed files and the records found nothing.
- The PM commits Builds 3 and 4 with the records and pushes the branch, as the user approved at gate B.

### 2026-12-26 17:35 · Validate, merge and close

- The branch was pushed with `4633bf7`. Validate run 51978135082 passed on that commit: the Windows job and the macOS job.
- The PM merged the branch into `main` as `5f8f57a`, as the user approved at gate B, and archives the change, as the user approved.
- Task 3.2: the roadmap row says done, and the completion note of step 9e names the six deferred findings. No item for the macOS checklist: the check does nothing outside Windows.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| ANALYSIS-001 | A simpler form of the check, with `diff-index` in place of whole tree listings | Roadmap, completion note of step 9e |
| ANALYSIS-002 | `StoppedAsync` reads the stopped operation by its own rules | Roadmap, completion note of step 9e |
| ANALYSIS-003 | Real access rights in place of the test hook `LinkGuard.Look` | Roadmap, completion note of step 9e |
| ANALYSIS-004 | Pull runs the check twice | Roadmap, completion note of step 9e |
| QA-002 | A committed folder name that Windows cannot hold refuses every action | Roadmap, completion note of step 9e |
| QA-004 | A pull refused after its fetch did run a fetch; the spec's sentence has no exception | Roadmap, completion note of step 9e |

## Completion

- Current reports: [qa-003.md](qa-003.md) and [analysis-003.md](analysis-003.md) for the last target; the earlier reports for all that the later rounds did not touch
- Acceptance: every scenario has a test or a trial (QA 1); the message is checked on the target of QA 3; the last target differs from it by comments and one sentence of a document
- Findings: open 0, deferred 6, verified 3
- Gaps not verified: macOS on a real Mac; a mounted disk; the real window
- Commit: `b7d8453` and `4633bf7`, merged into `main` as `5f8f57a`, and its CI run: Validate 51978135082, passed on Windows and on the hosted Mac
- OpenSpec tasks: 13 of 13 done
