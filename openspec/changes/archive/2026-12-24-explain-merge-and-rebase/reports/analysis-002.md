# Analysis report: explain-merge-and-rebase / analysis-002

Result: ANALYSIS-001, 002 and 003 are verified. The fix brings one new warning, ANALYSIS-031: a branch that tracks another name is not told that it needs a force push. Two suggestions follow. The set of commits that git keeps is right in all 680 random histories that I tried.

## Review target

- Reviewer / role: code-analyzer
- Client / version / mode / model (resolved ID): Claude Code, 2.1.357 (from the command line tool), subagent, `claude-opus-5-6`
- Date: 2026-12-24 (UTC)
- Change root / assignment: `openspec/changes/explain-merge-and-rebase`, analysis-002, recheck after fix round 1
- Task and requirement references: tasks 1.1-1.4; [branch-integration delta](../specs/branch-integration/spec.md)
- Scope and relevant neighboring paths: `git diff 1d5b291 c13340f -- src tests ui docs/architecture.md` and the delta spec. Neighbors: the push plan in `SyncRunner.cs`, `RefWriter.ReadUpstreamAsync`, `RefActions.push`, `overlays.ts`
- Baseline commit: `4bb3398`
- Implementation identity: `head=c13340f baseline=4bb3398 files=28 diff=aca2cc30ebc4 untracked=0/e3b0c44298fc`
- Before/after identity: the same summary line before and after. No unexpected difference
- Prior reports / rechecked findings: [analysis-001](analysis-001.md); ANALYSIS-001, 002, 003

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Kept set of `ReadRewriteAsync` | Repeated its two reads and its loop in a script, then ran the real `git rebase` (2.51) and compared which own commits were left | 680 random histories, 0 differences in the kept set or in the number of commits after the rebase. 135 had kept commits; in the last two sets, 41 had kept commits and several merges. 380 histories had equal dates; 360 used a commit-graph | Exact for what I tried. It includes merges of the target, side branches, and merges with the parents the other way round |
| Order of the reads | The same trials | `--topo-order --reverse` gives git's order for the rebase | Correct, also with equal dates |
| Cost of the reads | Throwaway repository, see "Measurement" | Lists cost about the same as counts. The number of processes is what costs | No finding for the lists. ANALYSIS-032 for the number |
| Push rule | Compared `PushTrackingRefAsync` with `PlanAsync` and `RefActions.push`; real pushes | See "Push rule" | ANALYSIS-031 |
| `remoteWords` | Read the three callers: the drop entry, the window and the question | One function, the same count and the same flag in all three. No old words are left | Correct |
| Removed states of the window | Traced both ways to open it | The branch menu and `explainPull` both need an available merge and rebase, so both sides have commits and `kept` is 0 | Correct |
| Layout of the names | Ran the real `draw` for 13856 pictures, now with kept commits, wide letters and names side by side | No names over each other, no dots over each other or outside, the right number of copies. Names pass the edge by up to 7 of 240 units with 1200 commits, or 14 with only wide letters, by the component's own wide guess | No finding: the user does not meet this |

### Measurement

One throwaway repository: 36,001 commits, 5,000 own commits of `feature`, 500 other remote branches with 20 commits each, half of `feature` pushed. Nine runs each, median, on Windows. Starting git alone took 47 to 61 ms.

| Read | With commit-graph | Without |
| --- | --- | --- |
| Before: count of commits on no remote | 69 ms | 102 ms |
| Before: count of merge commits | 56 ms | 71 ms |
| Now: own commits with parents (410 kB) | 66 ms | 105 ms |
| Now: commits on no remote | 56 ms | 86 ms |
| Now: upstream, remotes and one ref, together | 180 ms | 177 ms |
| Now: commits not on the push branch (103 kB) | 73 ms | 80 ms |

The new reads take about 0.25 s more than the old ones here, nearly all of it for starting processes. The time of the .NET side was not measured.

### Push rule

- `push.default` and `remote.pushDefault` or `pushRemote`: Switchyard pushes with an explicit remote and branch and ignores them. The new read ignores them too, so the words agree with the app's own Push. A push in a terminal can go elsewhere. This is a known limit, not a finding.
- A gone upstream: the read finds no branch and speaks of no force push. In the trial the push made a new branch with no force. Correct.
- No upstream, several remotes: the read uses `origin`, else the first remote. The interface proposes the same one. Correct as long as the user keeps the proposal.
- An upstream of another name: wrong, see ANALYSIS-031.

## Findings

### ANALYSIS-031: A branch that tracks another name is told that no force push is needed, and its push is then rejected

- Severity: warning
- Related task / requirement: 1.3, 1.4; "Safeguards of merge and rebase" in the delta spec
- Locations: `src/ZeusApps.Git.Core/Repositories/SyncRunner.cs:128-153`, used at `src/ZeusApps.Git.Core/Repositories/IntegrationRunner.cs:195`; the interface's rule at `ui/src/app/layout/overlays/ref-actions.ts:182-215`
- Observation: `PushTrackingRefAsync` always takes the upstream. The Push button does not. When the upstream has another name, Push asks, and its primary button sends to the branch of the local name on that remote. The two rules differ.
  - Trial: `feature` was made from `origin/main` and tracks it. It was pushed as `origin/feature` with no change of the upstream. `main` then moved on, and `feature` was rebased onto it.
  - The read gives 2 pushed commits and `forcePush: false`, because `origin/main` has none of them. The app says "2 commits of feature are also on another remote branch, which keeps the old ones."
  - The primary button "Push to origin/feature" is then rejected as a non-fast-forward. It needs a force push.
  - The older words were true in this case, so this is new with the fix. The comment on `askPushToOtherName` says that agents and scripts set such upstreams, so the user meets it. The result is the same for Pull and rebase onto `origin/main`.
  - The next step offers the safe force push, so no commit is lost.
- Proposed improvement and benefit: when the upstream has another name than the branch, use the branch of the local name on the upstream's remote if it exists, and the upstream otherwise. This is the order of the Push question. It is a few lines in `PushTrackingRefAsync`.
- Behavior-preservation risks: the test row `-u origin feature:elsewhere` stays true, because `origin/feature` does not exist there. If the user chooses the other button and pushes to the tracked branch, that push needs no force, but this is the button that the app marks as risky.
- Evidence type: measured result with real git, and source observation of the interface's rule
- Verification / measurement plan: add one row or test to `A_force_push_is_announced_only_when_a_normal_push_would_fail` for a branch that tracks `origin/main` and is pushed as `origin/feature`.
- Relationship: comes from the fix of ANALYSIS-001 and QA-002

### ANALYSIS-032: Every merge, rebase and fast-forward now waits for up to six reads that it does not use

- Severity: suggestion
- Related task / requirement: 1.1
- Locations: `src/ZeusApps.Git.Core/Repositories/IntegrationRunner.cs:132` through `RunAsync`
- Observation: `RunAsync` calls `BuildOptionsAsync` before each action and uses only the choices. `ReadRewriteAsync` runs there for every local source that is not yet in the target, also for a merge. That is up to six git processes with no use; before the fix there were two. In the measured repository this is about 0.35 to 0.45 s for each action, while the write queue is held. It also makes the time between the hash check and the action longer.
- Proposed improvement and benefit: call `ReadRewriteAsync` only from `ReadOptionsAsync`, and give `RunAsync` the empty `Rewrite`. This is a change of a few lines. An action then starts faster than before this step.
- Behavior-preservation risks: none found. `RunAsync` and `NotAvailable` read no count.
- Evidence type: measured result for each read, source observation for the use
- Verification / measurement plan: the existing integration tests.
- Relationship: a part of the deferred ANALYSIS-004, now larger. The two unnecessary ancestor reads stay with ANALYSIS-004

### ANALYSIS-033: Shift+Tab from the window's title goes past Close to an action

- Severity: suggestion
- Related task / requirement: 1.4
- Locations: `ui/src/app/layout/overlays/overlays.ts:141-143`; `ui/src/app/layout/overlays/explain-window.html:3`
- Observation: the first focus is now the title, which is not in the list of controls, so its index is -1. Shift+Tab then calculates -2 and goes to the last control but one. With the three buttons of the window that is Rebase, or Pull and rebase, and not Close. Before the fix the first focus was a button, so this did not occur here. Tab goes to the first button, as intended.
- Proposed improvement and benefit: with index -1 and Shift, start from 0. The focus then goes to Close. This is one line.
- Behavior-preservation risks: none for the other dialogs, whose first focus is a control.
- Evidence type: source observation; not tried in a browser
- Verification / measurement plan: one key press in the existing browser test of the notice.
- Relationship: comes from the fix of QA-005

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `c13340f` | The rule gives no force push for cases A and B of analysis-001, where git takes a normal push. The window and the question use the same function. ANALYSIS-031 is a different case with the opposite error | verified |
| ANALYSIS-002 | `c13340f` | In case C all own commits are kept, so `pushedCommits` is 0 and `integrate` asks nothing. In the trials git left the branch alone exactly when the target had no own commit and there was no merge commit. Case D is right too: the kept pushed commit is not counted | verified |
| ANALYSIS-003 | `c13340f` | The fast-forward parts, the special case for a pull and the empty texts are gone. `explainPull` checks both actions and sets the notice | verified |

## Assessment and limitations

- I recommend fixing ANALYSIS-031 before the user's trial. ANALYSIS-032 is cheap in the same round. ANALYSIS-033 can wait.
- For the PM: `Label.line`, one of the two parts of the deferred ANALYSIS-006, is already gone.
- One sentence can be misread. When a rebase only drops a merge commit, "1 of them" follows a sentence about the commits that stay, but it means the merge commit. The advice to force push is still right, so I raise no finding.
- The architecture document describes the reads as they are. It needs a few words if ANALYSIS-031 is fixed.
- Not performed: the test suites, the app, a browser, WebKit and a real Mac. I judged the product code by reading it and by running its git commands outside the app. The random histories had no conflicts, no equal changes on both sides and no `rebase.updateRefs`.
- Unexpected writes: none. All trials were in a temporary folder outside the repository. No process is left running.
