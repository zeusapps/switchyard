# Analysis report: compare-with-uncommitted / analysis-002

Result: ANALYSIS-001, 003, 004 and 007 are verified. The new loop for QA-001 (also ANALYSIS-002) works, and I found no defect in it. There is one new suggestion, ANALYSIS-031: a branch that never has work to do. It does not block.

## Review target

- Reviewer / role: analysis-002 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code, version not read in this run, subagent, `claude-opus-5-6`
- Date: 2026-12-31T21:55Z
- Change root / assignment: `openspec/changes/compare-with-uncommitted`, recheck analysis-002 after fix round 1
- Task and requirement references: tasks 2.1 to 2.4 in [tasks.md](../tasks.md); "The comparison follows the disk", "The comparison only reads" and "Choosing two commits" in [commit-comparison](../specs/commit-comparison/spec.md)
- Scope and relevant neighboring paths: the fixes of the four findings; `app.store.ts`, `with-changes.ts`, `with-diff.ts` and the store tests of the fix. Neighbors: `with-graph.ts`, `markdown-preview-service.ts`, `commit-box.ts`, `RepositoryTab.cs`, `OpenRepository.cs`
- Baseline commit: `734f72d`
- Implementation identity: `head=45320ed baseline=734f72d files=32 diff=8effb17316dc untracked=1/db0aa134dd3d`
- Before/after identity: before and after are equal to the line above; no unexpected difference
- Prior reports / rechecked findings: [analysis-001](analysis-001.md): ANALYSIS-001, 003, 004, 007. [qa-001](qa-001.md): QA-001, the same defect as ANALYSIS-002

## Analysis performed

The probe is a store test in a copy without `.git`, with a fake service and a fake clock: [probe](evidence/analysis-002/follow-probe.spec.ts.txt), [result](evidence/analysis-002/follow-probe-result.txt).

| Question | Method | Outcome |
| --- | --- | --- |
| Does the list follow while files change? | F1: four speeds, 30 s of notices, an open Markdown diff | Yes. No read was ended, and lists never overlapped. A list of 2.5 s with a notice every 2 s: 13 begun, 12 answered, the last one after the notices stopped. In analysis-001 the list did not change in this case |
| Can it lose the last notice, hang, or run without end? | Source; F1; F5: 400 random runs of 40 actions (notices, other targets, opened and closed files, tab switches, failed reads) | No. In each run a list and a diff that began after the last notice were shown, the next notice gave exactly one read of each, and nothing was read without a notice |
| An entry left behind | Source; F3 | None after failed reads, a closed tab with a notice pending, or a changed target. Each entry goes in a `finally`. The Markdown worker answers on cancel and has its own limit of 5 s |
| Does another target wait for an old read? | F2: another commit, the switch for the split, the end, one commit, the uncommitted changes | No. Both old reads end, and the new one begins at once (0 ms) |
| `loadChanges` with several targets | F4: from the uncommitted changes, with their reads running, to a comparison | It does not hold the comparison back: the change of target ends both reads |
| `refreshFolders` | F4: All files, folders of 3 s, a list of 2.5 s | It is part of a round, so a round takes 5.5 s. It ends with the target. No folder read was ended by a notice |
| A tab in the background | F3 | A running read ends normally. Back in the tab: one read of the list and one of the diff |
| Order in `refreshWorkingTree` | Source | Right. The comparison needs no status. When the comparison begins or ends while the status is read, the branch after it, or the read of the new selection, covers it |
| The uncommitted changes | Source; F4 | Not changed: a notice still ends their reads, as the ledger accepts |
| `followDisk` and other readers of a diff | Source | Not changed. `followDisk` waited for a finished promise before, and now for nothing. The nested read of a Markdown file keeps the newest entry; F1 and F5 use it |
| The store tests of the fix | Read; the two tests 100 more times each; one run without the code of ANALYSIS-031 | Stable: no failure. The first proves the rule for the list: the answer is shown, one read follows, another base ends the read. The second: see ANALYSIS-031. The wait for an open diff has no unit test; the probe covered it. That gap alone is no finding |

## Findings

### ANALYSIS-031: The read after a change of the history never has work to do

- Severity: suggestion
- Related task / requirement: 2.3
- Locations: `ui/src/app/state/app.store.ts:332-340`; the second new test in `ui/src/app/state/app.store.spec.ts`; the reason in `src/ZeusApps.Git.Server/Repositories/RepositoryTab.cs:450` and `:466`, not changed by this step
- Observation: The code reads the comparison again when a notice has `graph`, has no `status`, and `HEAD` moved. The server never sends that notice: it adds `status` each time `HEAD` moves (`headMoved || statusChanged || ownWrite`), and `HeadState` holds the hash and the branch. The .NET test `A_commit_reads_the_history_again_and_pushes_one_notice_with_the_new_version` shows this for a clean tree. So the branch for `status` does the work, and this one only compares two equal hashes. The single case in which it reads is a notice during the first load of the graph, and that read is not needed.
- My report analysis-001 caused this: ANALYSIS-003 said that the condition keeps the case of a checkout with an unchanged status. I had not checked the server for that case.
- Proposed improvement and benefit: Remove the condition, so that the branch is `if (active) void store.loadGraph(tab.id); else store.dropGraph(tab.id);` as before the step. Cut the test to its first half: a notice with `graph` alone reads nothing. This removes about 8 lines of code and 6 of the test.
- Behavior-preservation risks: The interface then depends on the server for `status` with each move of `HEAD`. The counts and the list of the uncommitted changes depend on the same rule today.
- Evidence type: source observation. A run of `app.store.spec.ts` without the code: 25 passed, and only the half with the notice that the server never sends failed
- Verification / measurement plan: `app.store.spec.ts` and the `commit-comparison` specs
- Relationship: follows from the fix of ANALYSIS-003; ANALYSIS-003 itself stays solved

## Re-verification

Corrected target for all: `diff=8effb17316dc untracked=1/db0aa134dd3d`.

| Finding ID | Independent evidence | Outcome |
| --- | --- | --- |
| ANALYSIS-001 | `actions.ts:1402`: the entry is not offered while the uncommitted changes were chosen first. The commands for a branch and for a tag say "compared" then. Ctrl+click still goes to `compareWith` and is not changed. The unit test covers both orders of the menu; I read the names of the commands in the source only | verified |
| ANALYSIS-003 | `app.store.ts:332-340`: a notice with the same `HEAD` reads nothing. The new test proves it; it passed 101 times | verified; the code can be smaller, see ANALYSIS-031 |
| ANALYSIS-004 | The second `dropStatus` in the graph branch is gone. A tab in the background uses `dropGraph` only | verified |
| ANALYSIS-007 | `resolvable` in `with-changes.ts:151` is the one rule. `Actions.markResolved` tests it first, and the file list, the menu and the command panel use it. No other caller reaches the store's `markResolved` | verified |
| QA-001 / ANALYSIS-002 | The table above, F1 to F5 | the rule works in the store; QA rechecks it in the app |

## Assessment and limitations

- Recommendation: the code can go on as it is. Take ANALYSIS-031 when the target changes for another reason, or as a follow-up. It alone does not need a fix round.
- Accepted costs, no findings:
  - When the target changes while a notice waits, the new target is read twice (F2). The second read is not needed. The first store test expects it.
  - A round is as long as its slowest part: the list with its folders, or the open diff.
  - A read that never ends would now hold the comparison until the target changes or the tab closes; before, the next notice ended it. I found no such read in the interface. I did not check time limits of git in the server.
- Not checked: the app in a browser or in the real window, real git times, WebKit, macOS, the .NET tests and the full suites (QA has them), QA-002, the arrow in the details panel, and the deferred findings ANALYSIS-005, 006, 008 and 009.
- Writes: this report and `evidence/analysis-002/`. The probe ran on Windows, in jsdom, in a temporary copy outside the repository, through `scripts/quiet.ps1`. The probe reports its result through a deliberate failure of its last hook; its 8 tests passed.
