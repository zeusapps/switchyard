Ledger format: 1

# Ledger: update-any-branch

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-24T10:42Z
- Stage: Closed
- Target: base `bd593f1`
- Waiting for the user: nothing
- Next: nothing

## Current orchestrator

- Client / version: Claude Code
- Session identity: Claude Code main session of 2026-12-23 (PM)
- Since (UTC): 2026-12-23T20:10Z
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-23 | Asked for pull of any branch from its menu without a checkout, and for other ways to make it easier | Roadmap step 8h |
| 2026-12-23 | No hurry; this step and the worktree tabs go out in one release | Release after this step |
| 2026-12-23 | Did not want to wait for the checks of step 9 before going on | This plan was written while they ran |
| 2026-12-23T20:18Z | Gate A: approved the plan with its four choices. Allowed a new branch with step 9 merged in, without waiting for step 9 on `main` | Build may start; push and merge wait for gate B |
| 2026-12-23T20:18Z | Wants pictures and explanations where merge or rebase is offered | Roadmap step 8j; not part of this change |
| 2026-12-23T22:33Z | Gate B: accepted the result with both choices that were pointed out. Allowed the push of the branch, the merge into `main` after its checks, the push of `main`, and the archive | No release |
| 2026-12-24T10:42Z | Allowed the merge into `main` and the push of `main`, after the test that failed on macOS was corrected | No release |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code / role default | none | Tasks 1.1-1.4 and the server part of 3.1 | the commit "Step 8h: gate A approved" | 2026-12-23T20:18Z | 2026-12-23T20:31Z | handed off | inline handoff; target `head=102d0d5 files=11 diff=4a9d3d167cb7 untracked=1/785678bfd707` (PM re-ran it, matches) | none |
| Build 2 | Developer | Claude Code / role default | none | Tasks 2.1-2.3 and the interface part of 3.1 | the commit "Any branch can be pulled and pushed without a checkout: server" | 2026-12-23T20:31Z | 2026-12-23T21:14Z | handed off | inline handoff; target `head=5bbf1fe files=33 diff=aa889bcc6208 untracked=2/337f88cba782` (PM re-ran it, matches) | none |
| qa-001 | QA | Claude Code / role default | none | Final review of the whole change, with the full browser suite in Edge | the commit "Any branch can be pulled and pushed without a checkout: interface" | 2026-12-23T21:14Z | 2026-12-23T22:02Z | completed: changes needed | `reports/qa-001.md` | QA-001 to QA-030 |
| analysis-001 | Code analyzer | Claude Code / role default | none | Final review of the whole change | the commit "Any branch can be pulled and pushed without a checkout: interface" | 2026-12-23T21:14Z | 2026-12-23T22:02Z | completed | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-030 |
| Build 3 | Developer | Claude Code / role default | none | Fix round 1: ANALYSIS-001, 002, 003 (progress only), 008 | the commit "Step 8h: final reviews triaged" | 2026-12-23T22:02Z | 2026-12-23T22:17Z | handed off | inline handoff; target `head=7bc9914 files=34 diff=096e292e57e7 untracked=0/e3b0c44298fc` | none |
| analysis-002 | Code analyzer | Claude Code / role default | none | Recheck of ANALYSIS-001, 002, 003 (progress only), 008 | the commit "Pull keeps a commit made meanwhile whatever the fetch settings say" | 2026-12-23T22:17Z | 2026-12-23T22:23Z | completed: all fixed | `reports/analysis-002.md` | ANALYSIS-009 to ANALYSIS-020 |

## Findings

Open 0 · deferred 5 · verified 5 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 1.1, 1.2, 1.4 | warning | yes: with one git setting off, a commit made meanwhile could leave the branch | verified | Build 3 | [analysis-002](analysis-002.md) |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 1.1 | suggestion | no, taken in: an option without effect | verified | Build 3 | [analysis-002](analysis-002.md) |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 1.2, 2.2 | suggestion | no, progress for each branch taken in; the saved processes are deferred | verified | Build 3 | [analysis-002](analysis-002.md) |
| ANALYSIS-008 | [analysis-001](analysis-001.md) | 2.1, 2.2 | suggestion | no, taken in: progress messages rebuild the command list | verified | Build 3 | [analysis-002](analysis-002.md) |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 1.1 | suggestion | no: plain Pull and named Pull are two routes; plain Pull can fast-forward a branch that an agent switched to during the fetch, as before this change | deferred | unassigned | pending |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | 1.2, 2.2 | suggestion | no: reasons are worded in two places | deferred | unassigned | pending |
| ANALYSIS-006 | [analysis-001](analysis-001.md) | 1.2 | suggestion | no: a test hook that Update all does not need | deferred | unassigned | pending |
| ANALYSIS-007 | [analysis-001](analysis-001.md) | 1.1, 2.1 | suggestion | no: small copies | deferred | unassigned | pending |
| QA-002 | [qa-001](qa-001.md) | 1.1 | suggestion | no: a merge option set for one branch (squash or ours) makes a pull in its worktree claim a fast-forward that did not happen; rare, known limitation | deferred | unassigned | pending |
| QA-001 | [qa-001](qa-001.md) | records | critical | yes: a sentence with private context in the roadmap | verified | PM | PM: the text is gone from the file and from every commit of the branch |

## History

### 2026-12-23T20:10Z · Planned

- Worktree: `D:\Code\ZeusApps.Git-worktrees\update-any-branch`, from local `main` at `b2e1d1d`, which does not hold step 9 yet.
- The behavior of git's local fetch was probed in throwaway repositories; the results are in the design.
- Choices for the user at gate A: Update all branches leaves out a branch that is checked out in another worktree; Pull of such a branch changes that worktree's files; a click on the behind count pulls at once; fast-forward by drag no longer checks out; Fetch does not move branches by itself.

### 2026-12-23T20:31Z · Group 1 built

- Build 1, on Windows: Release build with 0 warnings; 1066 .NET tests; format. Not checked: the refresh of another worktree's tab after a pull there; it goes to group 2 and QA.
- Accepted: Update all branches moves nothing when the fetch of any remote fails, and shows git's message. One dead remote therefore stops it. Known limitation.
- Accepted: when another program switches the branch of the other worktree in the moment before the merge, the merge can only fast-forward what is checked out there.

### 2026-12-23T21:14Z · Group 2 built

- Build 2, on Windows: Release build with 0 warnings; 966 interface tests; format; ten specs in Edge and in WebKit, 164 passed and 14 picture tests skipped in each. The PM looked at the pictures of the branch menu, the toolbar menu, the notice of branches left out and the diverged notice.
- Choices for the user at gate B: the order of the branch menu; Check out in a notice clears it, and Pull or Push then brings the further choices; the new entries are hidden while network work runs; the notice "Not updated" stays until dismissed.

### 2026-12-23T22:02Z · Final reviews triaged

- qa-001, on Windows: Release build; 1066 .NET tests; 966 interface tests; format; the full browser suite in Edge 609 passed, 112 skipped; ten specs in WebKit 155 passed, 14 skipped. No probe lost a commit or uncommitted work. Not tried: macOS, a real network remote, a screen reader.
- analysis-001: one warning, seven suggestions.
- QA-001: the PM reworded the sentence and rewrote the three local commits after the base, which were never pushed. Only the roadmap differs. Earlier target summaries name the old commits: `102d0d5` is now `e7b70a2`, `5bbf1fe` is `dffa391`, `b65bcf7` is `6370ebf`.

### 2026-12-23T22:17Z · Fix round 1 built

- Build 3, on Windows: Release build with 0 warnings; 1066 .NET tests; 966 interface tests; format; three specs in Edge 49 passed, 6 skipped. The test for ANALYSIS-001 failed before the fix and passes after it.

### 2026-12-23T22:23Z · Fixes rechecked

- analysis-002, on Windows: the four fixes hold; no new finding; the test class of this change passed, 28 tests.
- Noted for later, older than this change: progress messages still rebuild the command list while the active tab is in a worktree group.
- The full browser suite ran before the fix round (qa-001). After it, three specs ran in Edge; GitHub runs the full suite on both systems before the merge.

### 2026-12-23T22:33Z · Gate B, archived

- `main` merged into the branch; it brought only the closing record of step 9. Specs synced into the main specs, change archived.

### 2026-12-23T23:58Z · First run of the checks, one test fixed

- Validate 51454256392 on `79093f6`: Windows passed (1066 .NET, 966 interface, 609 browser tests). macOS failed in one .NET test, so its browser tests did not run.
- The fault is in the test: it compared the temporary folder's path with the real path that git reports, and on macOS that folder is reached through a link. The product passes git's path on. Fix 2 changes one line of the test; on Windows 38 tests of the two classes and the format pass. The same trap was looked for in the other tests of this change and not found.
- By the user's plan for the night, a failed check is fixed on the branch and the merge waits for the user.

### 2026-12-24T00:36Z · Checks passed on both systems

- Validate 51468461492 on `360a35d`, first attempt: Windows and macOS each passed 1066 .NET, 966 interface and 609 browser tests, with 112 browser tests skipped.
- Not merged: a test failed in the run before, so the merge waits for the user.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Acceptance: every scenario has evidence on Windows; the user accepted the step at gate B
- Findings: 5 verified, 5 deferred, none open; the roadmap names the known limits
- Gaps not verified: a real Mac, a screen reader
- Commit: `360a35d` on `change/update-any-branch`; Validate 51468461492 passed on both systems
- OpenSpec tasks: all done
