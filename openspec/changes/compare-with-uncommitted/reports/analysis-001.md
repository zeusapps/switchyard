# Analysis report: compare-with-uncommitted / analysis-001

Result: no critical finding. Three warnings and six suggestions. I would fix ANALYSIS-001 to ANALYSIS-003 before the merge, with the small items ANALYSIS-004 and ANALYSIS-007 in the same places.

## Review target

- Reviewer / role: analysis-001 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.358 (from its command line), subagent, `claude-opus-5-6`
- Date: 2026-12-31T20:43Z
- Change root / assignment: `openspec/changes/compare-with-uncommitted`, final review analysis-001
- Task and requirement references: tasks 1.1 to 3.3 in [tasks.md](../tasks.md); [commit-comparison](../specs/commit-comparison/spec.md), [context-menus](../specs/context-menus/spec.md); [design.md](../design.md), decisions 1 to 5
- Scope and relevant neighboring paths: all 28 files of the target. Neighbors: `with-diff.ts`, `with-openspec.ts`, `navigation.ts`, `line-choice.ts`, `RepositoryTab.cs`, `IndexCopy.cs`, `GitClient.cs`
- Baseline commit: `734f72d`
- Implementation identity: `head=45320ed baseline=734f72d files=28 diff=081824c274d4 untracked=1/db0aa134dd3d`
- Before/after identity: before and after are equal to the line above; no unexpected difference
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| State of a comparison | Read every reader of `comparisons`, `activeComparison`, `selections` and `activeSelection` outside the tests | Source | No reader uses the empty `hash` or the index -1 wrongly. One reader of the selection is wrong: ANALYSIS-001. The shape of the type: ANALYSIS-006 |
| State through reload, tab switch, clean tree, amend | Read `keepPlace`, `endComparison`, `loadStatus`, `loadActive`, `dropGraph` | Source | Whole in each case. After an amend of the compared commit the comparison ends, as the ledger accepts |
| Following the disk | Store probe in a copy without `.git`, with a fake service | [probe](evidence/analysis-001/store-probe.spec.ts.txt), [result](evidence/analysis-001/store-probe-result.txt) | One notice with `graph` and `status` gives one read of the list and one of the diff. No endless reads and no late answer that replaces a newer one. ANALYSIS-002, ANALYSIS-003 |
| Backend, one rule in two readers | Compared `ChangeReader.AdjustForCommit` with `FileDiffReader.AdjustForCommitAsync` | Source | The rule is the same. One works on a list and one on a path, each in about ten lines. A shared helper would not be simpler: no finding |
| Backend, git processes | Counted the calls in the source; ran the merge-base cases in a disposable repository | Source and trial | List: 4 processes (`rev-parse`, `merge-base`, `diff`, `status`), all needed. Diff of a text file: 6, of which 2 are not needed without the split: ANALYSIS-008 |
| Optional locks | Read `GitClient`, `ProcessRunner`, `IndexCopy` | Source | Every read of this target sets `GIT_OPTIONAL_LOCKS=0`. Every `git diff` against the working tree uses the copy of the index. No finding |
| Actions that write | Followed each stage, unstage, discard and resolve action to its write | Source | `Actions.writeFiles` filters with `writable`, `discardAll` too, and lines depend on the target's kind. "Mark resolved" is the exception: ANALYSIS-007 |
| Tests in two layers | Compared the unit tests with the browser specs | Source | ANALYSIS-009 |

## Findings

### ANALYSIS-001: "Compare with selected commit" does not compare with that commit

- Severity: warning
- Related task / requirement: 2.1, 2.4; "Choosing two commits"
- Locations: `ui/src/app/layout/overlays/actions.ts:1399-1405`; `ui/src/app/state/with-graph.ts:411-416`; the same cause in `actions.ts:1141-1146`
- Observation: When the row of the uncommitted changes was chosen first, the compared commit is stored as the selection, but the graph marks it as the second side. The menu reads only `activeSelection()`. So the menu of another commit offers "Compare with selected commit". The entry then compares that other commit with the uncommitted changes. Probe P3: the row was chosen first, commit 5 was its other side, and the entry on commit 9 gave `compareWorking` with commit 9 as its base. With the row selected alone, the entry is not offered. In the same state the command panel offers "Create branch at the selected commit" for the compared commit. Its question shows the hash, so that is a wrong name only.
- Proposed improvement and benefit: Do not offer "Compare with selected commit" while `activeComparison()?.working === "first"`. "Compare with uncommitted changes" is in the same menu and does what the user gets now. Use the same condition for the name of the branch command. The menu then does what it says.
- Behavior-preservation risks: Ctrl+click must keep its behavior in this state: another commit takes the second side.
- Evidence type: measured result (probe P3), and source observation for the branch command
- Verification / measurement plan: one case in the unit test of the menus, in the block that this change added
- Relationship: none

### ANALYSIS-002: A read of more than 2 seconds never finishes while files keep changing

- Severity: warning
- Related task / requirement: 2.3; "The comparison follows the disk"; the first risk of the design
- Locations: `ui/src/app/state/app.store.ts:395-406`; `loadChanges` in `ui/src/app/state/with-changes.ts` (`stop(id)`); `read` in `ui/src/app/state/with-diff.ts`; the 2 s limit in `src/ZeusApps.Git.Server/Repositories/RepositoryTab.cs:52`
- Observation: Each notice ends the running read and starts a new one. During continuous work a notice comes at least every 2 s or so. A longer read is ended each time, so the list stays old, and git works for nothing. Probe P2, 30 s with a notice every 2 s: a read of 1.1 s was shown; reads of 2.5 s and 4.5 s were begun 15 times, ended 14 times, and the list did not change until the notices stopped. The ledger has 3.4 to 4.5 s for 5,000 files with stale times. The uncommitted changes have the same rule, and take 2.8 to 3.2 s in that case. A comparison meets the limit sooner, because it also reads the content of every file that differs from the commit.
- Proposed improvement and benefit: In `followComparison`, let a running read of the same target finish, and read once more after it when a notice came meanwhile. `followDisk` in `with-diff.ts` is this pattern in about ten lines. The list then follows with a delay of one read, and at most one read runs. Limit the fix to the comparison; the uncommitted changes can get it later.
- Behavior-preservation risks: A change of the target must still end the read at once. The follow-up read must use the target of that moment, and must not start after the comparison ended. The open diff needs the same treatment.
- Evidence type: measured result for the interface with a fake service; the times of git are from the ledger. Not measured in the app.
- Verification / measurement plan: one store test with a slow answer and two notices: the first answer is shown, and exactly one more read follows
- Relationship: none

### ANALYSIS-003: Every commit in another worktree and every fetch reads the comparison again

- Severity: warning
- Related task / requirement: 2.3; design decision 5
- Locations: `ui/src/app/state/app.store.ts:327-336`
- Observation: A notice with `graph` and without `status` reads the whole comparison and its open diff again. All tabs of a repository get such a notice for a commit in any worktree, and for a fetch that moves a ref. When `HEAD` and the status of this tab did not change, the result cannot change: the base is a fixed hash, the merge base of two fixed commits is fixed, and the files are the same. Probe P1: three such notices with the same `HEAD` gave three reads of the list and three of the diff. Each costs the times of the ledger (0.5 to 4.5 s in the large repository), and the open diff loses its colors until they are computed again. Agents that commit in other worktrees are the daily use.
- Proposed improvement and benefit: Keep `graphs()[id]?.head.hash` before `loadGraph`, wait for it, and call `followComparison` only when the hash changed. This keeps the case that the code is for: a checkout, a reset or an amend that leaves the status as it was.
- Behavior-preservation risks: The read then starts after the first page of the graph. When a newer load of the graph replaces this one, the newer notice makes the comparison, because the old `HEAD` stays in the store until the new page arrives. A failed load of the graph gives no read; the next notice does.
- Evidence type: measured result (number of reads); the time is from the ledger
- Verification / measurement plan: one store test with two notices: the same `HEAD` reads nothing, another `HEAD` reads once
- Relationship: none

### ANALYSIS-004: `dropStatus` after `dropGraph` does nothing

- Severity: suggestion
- Related task / requirement: 2.3
- Locations: `ui/src/app/state/app.store.ts:334`; `ui/src/app/state/with-graph.ts:519-527`
- Observation: For a tab in the background, `dropGraph` two lines above already drops the status and raises its read number. The `else` branch repeats this.
- Proposed improvement and benefit: Remove the branch and test `active` in the condition: one path less. It goes away with the fix of ANALYSIS-003.
- Behavior-preservation risks: None found. `loadActive` reads a missing status through `refreshWorkingTree`.
- Evidence type: source observation
- Verification / measurement plan: the existing store tests
- Relationship: same lines as ANALYSIS-003

### ANALYSIS-005: The targets of a tab are derived in four places, and two refreshes do the same steps

- Severity: suggestion
- Related task / requirement: 2.1, 2.3
- Locations: `ui/src/app/state/app.store.ts:175-184`, `:359-379`, `:395-406`, `:693-709`; `ui/src/app/layout/details-panel/details-panel.ts:43-65`
- Observation: `activeTargets`, the effect that closes a diff, `refreshWorkingTree` and `followComparison` each work out what a tab shows. The last two then do the same: read the list again, read the open diff again when its target is one of them, and call `noticeNowChanged`. The details panel also repeats the order of the two sides from `comparisonTargetOf`. A part of this is older than the change, which added one more copy and one more branch to the others.
- Proposed improvement and benefit: One function `targetsOf(id)` for all four, and one refresh over its result. Only the uncommitted changes also call `loadCommitState`. This removes about 25 lines, and a new kind of target needs one edit.
- Behavior-preservation risks: `refreshWorkingTree` takes the open diff before it reads the status, for the case that the tree becomes clean. Keep that order.
- Evidence type: source observation
- Verification / measurement plan: the existing store tests and the `commit-comparison` specs
- Relationship: easier together with ANALYSIS-002; it can also wait

### ANALYSIS-006: An empty hash and the index -1 stand for "no commit"

- Severity: suggestion
- Related task / requirement: 2.1; design decision 4
- Locations: `ui/src/app/state/with-graph.ts:39-50`, `:382`, with guards at `:218`, `:398`, `:476`; `graph-view.ts:281`; `details-panel.ts:59`; `actions.ts:985`; `app.store.ts:56`
- Observation: `hash`, `index` and `swapped` mean nothing when `working` is set, and only a comment says so. All readers of today test `working` first. The compiler does not help the next one: `rowAt(graph, -1)` gives nothing, and an empty hash goes into a request.
- Proposed improvement and benefit: A union of two shapes: `{ hash, index, swapped, sinceSplit }` for a commit, and `{ working, sinceSplit }` for the uncommitted changes. The compiler then asks for the test.
- Behavior-preservation risks: Only types and test data change.
- Evidence type: source observation
- Verification / measurement plan: the build and the existing unit tests
- Relationship: none

### ANALYSIS-007: Three callers guard "Mark resolved", and the action itself does not

- Severity: suggestion
- Related task / requirement: 2.2; "The comparison only reads"
- Locations: `ui/src/app/layout/overlays/actions.ts:569-571`, `:1005`, `:1376`; `ui/src/app/layout/file-list/file-list.html:114`; the pattern to follow: `writable` in `with-changes.ts:36`
- Observation: Stage, unstage and discard have one rule, `writable`, and `Actions.writeFiles` applies it whoever calls. "Mark resolved" stages a file, but its method tests only `file.conflicted`, which is also true in this comparison. The test of the group is written three times, in the callers. The endpoint takes a path only, so nothing behind the interface refuses. A fourth caller could stage a file from a view that only reads.
- Proposed improvement and benefit: Add `resolvable(file)` beside `writable`, use it in the three callers, and test it first in `Actions.markResolved`. One place then decides.
- Behavior-preservation risks: None found: conflicted files of the uncommitted changes are always in the group `conflicted`.
- Evidence type: source observation; no caller of today is wrong
- Verification / measurement plan: the existing unit test "offers nothing that writes a file of the comparison"
- Relationship: none

### ANALYSIS-008: The diff of one file starts two git processes that it does not use

- Severity: suggestion
- Related task / requirement: 1.1
- Locations: `src/ZeusApps.Git.Core/Repositories/ChangePlan.cs:46-53`; `src/ZeusApps.Git.Core/Repositories/FileDiffReader.cs:43`
- Observation: `CreateAsync` always reads `HEAD` and the merge base. The list needs the merge base for the panel. The diff of one file uses only `Passes`, so without the split both processes are for nothing: 2 of 6 for a text file. The comparison of two commits has the same waste, with 1 process, and is older. A comparison with the disk repeats it at each notice.
- Proposed improvement and benefit: Let the caller say whether it needs the ancestor, and skip the reads when it does not and `SinceSplit` is off. Each diff then starts four processes and not six.
- Behavior-preservation risks: The list must keep `CommonAncestor`, because the switch in the panel depends on it.
- Evidence type: source observation; the gain in time is a performance hypothesis. My timing ran beside a full test suite and is not usable.
- Verification / measurement plan: time ten diffs before and after on a quiet computer; the existing `WorkingComparisonTests`
- Relationship: none

### ANALYSIS-009: Some rules are tested in the unit tests and again in the browser

- Severity: suggestion
- Related task / requirement: 2.1, 2.2, 2.4, 3.1; the rule "One test per behavior" of the profile
- Locations: `ui/src/app/layout/overlays/actions.spec.ts` ("cannot be chosen while the working tree is clean", "offers nothing that writes…") and `ui/e2e/commit-comparison.spec.ts` ("the menu of a commit offers…", and the menu and command panel part of "takes the uncommitted changes row as either side…"); `details-panel.spec.ts` (no swap) and the same browser spec
- Observation: The entry that is unavailable in a clean tree, the missing write entries, the missing swap and the two orders are each tested in both layers. The plan asked for this: task 2.4 wants unit tests, and task 3.1 wants a browser spec for every scenario.
- Proposed improvement and benefit: Keep the unit tests for the entries of the menus and commands, and keep the keys and the unchanged repository in the browser spec. Remove the menu and command panel checks from the long browser spec, and the clean half of the menu spec. The slow suite becomes shorter.
- Behavior-preservation risks: The conflicted file is only in the unit test, and the keys are only in the browser spec. Keep both.
- Evidence type: source observation
- Verification / measurement plan: run the two spec files once
- Relationship: none

## Re-verification

Not applicable: this is the first round.

## Assessment and limitations

- The approach fits the architecture. The change adds one kind of target to the existing readers, and adds no second reader of the working tree.
- Fix before the merge: ANALYSIS-001, because an entry does not do what it says; ANALYSIS-003, because it costs time in the daily use and the fix is small; ANALYSIS-002, because the list stands still exactly while an agent works in a large repository. If the PM wants a smaller fix run, ANALYSIS-002 can become a follow-up with a known limitation, because the uncommitted changes have the same limit today.
- Cheap in the same run: ANALYSIS-004, which is in the lines of ANALYSIS-003, and ANALYSIS-007.
- Can wait: ANALYSIS-005, ANALYSIS-006, ANALYSIS-008 and ANALYSIS-009.
- The probe is one run on Windows, in jsdom, with a fake service. It shows how often the interface reads, and not how long git takes.
- Not checked: the app in a browser or in the real window, WebKit, macOS, a large real repository, the .NET tests and the full suites (QA has them), and the screenshots. I did not measure the time of git myself.
- Writes: this report and `evidence/analysis-001/`. The probe ran in a temporary copy outside the repository, without `.git`.
