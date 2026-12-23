# Analysis report: update-any-branch / analysis-001

## Review target

- Reviewer / role: Claude / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code, 2.1.357 (as `claude --version` reports it), subagent, `claude-opus-5-6`
- Date: 2026-12-23T21:20Z
- Change root / assignment: `openspec/changes/update-any-branch` / analysis-001
- Task and requirement references: tasks 1.1-3.1 in [tasks.md](../tasks.md); [design.md](../design.md); the specs [remote-sync](../specs/remote-sync/spec.md), [branch-integration](../specs/branch-integration/spec.md), [repository-sidebar](../specs/repository-sidebar/spec.md), [repository-toolbar](../specs/repository-toolbar/spec.md)
- Scope and relevant neighboring paths: `git diff bd593f1 b65bcf7 -- src tests ui docs/architecture.md`. Neighbors read: `ReferenceReader.cs`, `OperationReader.cs`, `GitClient.cs`, `ProgressParser.cs`, `app.store.ts`, `with-ref-writes.ts`, `command-panel.ts`
- Baseline commit: `bd593f1` (step 9 is in the baseline and was not reviewed again)
- Implementation identity: `head=b65bcf7 baseline=bd593f1 files=33 diff=87d3a9f1e7cf untracked=0/e3b0c44298fc`
- Before/after identity: the same summary line before and after. No unexpected change.
- Prior reports / rechecked findings: none

## Analysis performed

The probes ran on Windows with git 2.51.0.windows.2, in throwaway repositories in a temporary folder, with global and system git configuration switched off. The repositories were deleted afterwards.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Can a branch move other than forward | Read every caller of `FastForwardRefAsync` and of the merge; probe of the exact fetch command | Default settings: a diverged target gives `[rejected] (non-fast-forward)`, exit 1. With `fetch.showForcedUpdates=false`: exit 0, and the branch loses its own commit | ANALYSIS-001 |
| Can a branch move under a worktree | Probe of the fetch from a linked worktree, against a branch that is checked out, that a bisect started from, and that a rebase with `--update-refs` holds | Exit 128 "refusing to fetch into branch" in all three cases. The bisect and `--update-refs` cases are not known to `FindHolderAsync`, but git refuses them | Good. Limitation: when the user forced one branch into two worktrees, the merge goes into the first one that git lists. Rare, no code needed |
| Can a branch move that the user did not name | Read of the plan, the holder and the last look at `HEAD` | A named request checks the hash and the upstream first. The merge in a worktree looks at `HEAD` again. The fetch names one full ref | Good for named requests. The unnamed Pull has a wider gap, as before: see ANALYSIS-004 |
| Race: branch deleted between the read and the move | Probe | Git's fetch creates the branch again when it no longer exists. The code reads the branch (`CountAsync`, or `ReadUpstreamAsync` in Update all) shortly before, so the gap is a few short commands | No finding. Keep the `ReadUpstreamAsync` call for each branch in Update all; it closes this gap |
| User settings and the local fetch | Probes and source | `fetch.all`: no effect, see ANALYSIS-002. `fetch.writeCommitGraph`: writes a commit-graph on each move, only slower. `fetch.prune`, tags, submodules: switched off by the options. No extra ref appeared | One setting matters: ANALYSIS-001 |
| User settings and the merge | Probe with `branch.<name>.mergeOptions=--squash` | `git merge --ff-only` exits 0 and does not move the branch, so the app would say that it moved | The plain Pull of step 8 has the same gap. Not a setting that this user is likely to have. Known limitation at most |
| Pull, push and force push of the checked-out branch | Compared the old and the new code of planning, count, push and the check before a force push, and the requests that the interface sends | Same commands and same messages. The lost commits are counted against `refs/heads/<branch>` in place of `HEAD`, which is the same commit. The check "There is no commit to push yet" costs one more short read | No behavior change found. By reading, not by a run |
| Cost of Update all | Traced processes and timed 20 branches, while other suites were running on the PC | ANALYSIS-003 | The times are of a loaded computer. They show the order of size only |
| Duplication and simplification | Inspection | ANALYSIS-002, 004, 005, 006, 007 | - |
| `docs/architecture.md` against the code | Compared statement by statement | Matches, except two sentences: "a commit that another program makes after the network fetch is kept" (ANALYSIS-001) and "a progress message does not rebuild the toolbar or the command list" (ANALYSIS-008) | Both become true again with the fixes |

No suite, build or browser test was run. QA runs them.

## Findings

### ANALYSIS-001: With `fetch.showForcedUpdates=false` the local fetch overwrites commits

- Severity: warning. Recommended as blocking: it breaks an agreed safety rule.
- Related task / requirement: 1.1, 1.2, 1.4; "Pull any branch", scenario "Commit made meanwhile"; design decision 1; profile, "No loss of commits"
- Locations: `src/ZeusApps.Git.Core/Repositories/RefWriter.cs`, `FastForwardRefAsync`. Callers: `SyncRunner.MoveBranchAsync` (line 389) and `IntegrationRunner.RunAsync` (fast-forward by drag)
- Observation: Git checks for a fast-forward in `fetch` only while `fetch.showForcedUpdates` is on. When the user's configuration switches it off, git treats every update as a fast-forward. The probe used the exact command of the code on a target with one commit of its own:

  ```
  $ git config fetch.showForcedUpdates false
  $ git -c fetch.all=false fetch --no-tags --no-prune --no-write-fetch-head --no-recurse-submodules . refs/heads/src:refs/heads/dst
     83a9423..541da1f  src        -> dst
  warning: fetch normally indicates which branches had a forced update,
  but that check has been disabled; ...
  exit 0
  ```

  The target's own commit was then no longer on the branch. The app counts the commits before the move, so this needs a commit that arrives between that count and the move. In that case the app says "Fast-forwarded.", and the agent's commit is only in the reflog. In Update all the count of all branches is read once, so the gap grows with each branch that is moved before.
- Why it is not critical: git has this check on by default. It is off only where the user, or a tool such as `scalar`, switched it off (the part about `scalar` is from memory and was not probed). The gap is also short, and the reflog keeps the commit. It was not checked whether this user has the setting.
- Proposed improvement and benefit: add `--show-forced-updates` to the command. The same probe with this option gives `[rejected] (non-fast-forward)`, exit 1, and the commit is kept. The option takes the place of `-c fetch.all=false` (ANALYSIS-002), so the command does not grow.
- Behavior-preservation risks: none found. The option only restores git's default.
- Evidence type: measured result for git's command; source observation for the app's path
- Verification / measurement plan: set `fetch.showForcedUpdates=false` in the existing test `A_commit_made_between_the_fetch_and_the_move_is_kept`. The case without a worktree should fail before the fix and pass after it (not run). No new test is needed.
- Relationship: none

### ANALYSIS-002: `-c fetch.all=false` protects against nothing

- Severity: suggestion
- Related task / requirement: 1.1; profile, "Scope of robustness"
- Locations: `src/ZeusApps.Git.Core/Repositories/RefWriter.cs`, `FastForwardRefAsync`; `docs/architecture.md`, "Updating any branch"
- Observation: `fetch.all` counts only when the command names no remote. This command names `.`. In the probe, with `fetch.all=true`, another remote configured, and without the `-c` option, git moved only the target.
- Proposed improvement and benefit: remove the two arguments and the words about them in the summary and in the architecture document. Size: 2 arguments and 2 half sentences.
- Behavior-preservation risks: none on git 2.51, the version that was probed. The existing test with `fetch.all=true` keeps watch.
- Evidence type: measured result
- Verification / measurement plan: the existing test `Pull_of_a_branch_that_is_not_checked_out_moves_only_that_branch_whatever_the_fetch_settings_say`
- Relationship: best done together with ANALYSIS-001

### ANALYSIS-003: The local part of Update all is silent, and after 5 seconds the status bar gives a wrong reason

- Severity: suggestion
- Related task / requirement: 1.2, 2.2; design, risk "Many branches"
- Locations: `src/ZeusApps.Git.Core/Repositories/SyncRunner.cs`, lines 471-522; `ui/src/app/state/with-sync.ts`, `QUIET_AFTER_MS`
- Observation:
  - Each branch that moves runs in turn: one `for-each-ref`, one `worktree list`, and one `fetch`. The fetch starts `upload-pack`, `rev-list` and `maintenance run --auto`. That is at least 6 git processes for each branch. The checked-out branch runs two reads of `HEAD` and a merge in place of the fetch.
  - Measured with 20 branches on the loaded PC: fetch 422 and 466 ms, `worktree list` 239 and 103 ms, `for-each-ref` 129 and 103 ms. The sum is about 0.7 s for each branch.
  - No progress is sent in this part. After 5 seconds without progress, the status bar says that git may be waiting for a sign-in window. At the measured speed this starts at about 8 branches. On an idle PC it needs more branches.
  - Cancel does nothing in this part, and the write queue is held, so a commit or checkout in any worktree tab waits. Branches that are left out for divergence cost no process.
- Proposed improvement and benefit, smallest first:
  1. Report one progress step for each branch (`SyncProgressInfo("Updating branches", percent)`). The wrong hint goes away, and the user sees the work. About 2 lines; the progress callback must reach `UpdateAllAsync`.
  2. Read the worktrees once before the loop, in place of once for each branch. This removes one process for each branch. Git still refuses a branch that a worktree took meanwhile, and `MoveBranchAsync` still looks at `HEAD` before a merge.
  3. Add `--no-auto-maintenance` to the local fetch. This removes one process for each branch. The network fetch before it has already run the maintenance check. Measured gain: 28 and 136 ms for each branch, with much noise.
- Behavior-preservation risks: with item 2, a branch that is checked out elsewhere during the loop is named with git's text in place of "checked out in worktree X".
- Evidence type: measured result for the git commands; source observation for the hint. The whole operation in the app was not timed.
- Verification / measurement plan: on an idle PC, time Update all once with 20 branches behind, in a repository that a test created. Do not add a benchmark.
- Relationship: none

### ANALYSIS-004: Two routes pull the checked-out branch, and the older one is the weaker one

- Severity: suggestion
- Related task / requirement: 1.1; design, goal "one set of rules for the checked-out branch and the others"
- Locations: `src/ZeusApps.Git.Core/Repositories/SyncRunner.cs`, `PullAsync` (331-348) and `PullBranchAsync` with `MoveBranchAsync` (384-453); `ui/src/app/layout/overlays/ref-actions.ts`, `pull`
- Observation: `PullBranchAsync` already pulls a branch that is checked out here; a test covers it, and Update all moves the checked-out branch by the same code. `PullAsync` does the same job for a request without a name, with its own text for a diverged branch. It merges `@{upstream}` into whatever `HEAD` is after the network fetch. When an agent switches the branch during the fetch, the unnamed Pull fast-forwards the other branch. `PullBranchAsync` refuses that. The unnamed route behaved this way before this change.
- Proposed improvement and benefit: send every `SyncKind.Pull` through `PullBranchAsync`. The plan already holds the branch and its upstream. This removes `PullAsync` and one arm of the switch, about 25 lines, and closes the gap.
- Behavior-preservation risks: this changes the plain Pull, which the assignment wants unchanged now. The texts change: the diverged sentence would name the branch, and Pull during a merge would give the app's sentence in place of git's. The main spec asks that the app says that the branch "cannot be fast-forwarded", so the text must keep that. It adds about 3 short reads. Do it in a later change, not in this one.
- Evidence type: source observation
- Verification / measurement plan: the existing pull tests of `SyncTests`, with the changed texts
- Relationship: none

### ANALYSIS-005: The server writes four reasons that nobody reads

- Severity: suggestion
- Related task / requirement: 1.2, 2.2
- Locations: `src/ZeusApps.Git.Core/Repositories/SyncRunner.cs`, lines 412, 479, 491, 503, 507; `ui/src/app/layout/main-view/main-view.ts`, `leftOutReason` (43-57)
- Observation: for `diverged`, `otherUpstream`, `otherWorktree` and `inProgress` the server sends a sentence in `Message`. The interface ignores it and writes its own words from `Reason`. It reads `Message` only for `failed`, and there it removes the app's first line again with a regular expression. So the wording of one list is in two places, and the interface depends on the exact text of a server sentence.
- Proposed improvement and benefit: keep one source. The shortest way is to show `left.message` and to remove `leftOutReason` with its regular expression, about 15 lines. The other way keeps the interface's words and sends a message only for `failed`, without the first line.
- Behavior-preservation risks: the words of the notice change with the first way, and the sentence for another worktree holds its full path in place of its name. The browser tests that check the words need the same change.
- Evidence type: source observation
- Verification / measurement plan: the existing test of the notice in `update-branches.spec.ts`
- Relationship: none

### ANALYSIS-006: The test seam also runs through Update all, where no test uses it

- Severity: suggestion
- Related task / requirement: 1.1, 1.2
- Locations: `src/ZeusApps.Git.Core/Repositories/SyncRunner.cs`, lines 297, 460, 495-498
- Observation: `BeforeBranchMove` is internal, is null in the product, and has one user, the test of a commit that arrives before the move. That test needs it: a commit during the network fetch would be found by the count and would not reach git's own check. The seam is justified for Pull. Update all takes it as a parameter and calls it, but no test sets it there.
- Proposed improvement and benefit: remove the parameter and the call from `UpdateAllAsync`. Size: 5 lines.
- Behavior-preservation risks: none
- Evidence type: source observation
- Verification / measurement plan: build
- Relationship: none

### ANALYSIS-007: Small copies

- Severity: suggestion
- Related task / requirement: 1.1, 1.2, 2.1
- Locations and size:
  - `SyncRunner.PlanAsync`, lines 132-146: the cases `Fetch` and `UpdateAll` are the same. One `case SyncKind.Fetch or SyncKind.UpdateAll:` removes 7 lines.
  - `WorktreeReader.GitFolderOf`: it calls `IsRemoved`, which reads the `.git` file, and then reads the file again. One read is enough: take the named folder and return it when it exists. A missing file already ends in the `catch`. Size: 1 line and one read.
  - "The other worktree that has this branch" is written four times: `actions.ts` line 528, `sidebar.ts` line 94, `main-view.ts` line 39 (these three are new) and `ref-actions.ts` line 344. One function beside the types removes three copies. `ref-actions.ts` also leaves out a worktree whose folder is missing, so that condition stays there.
- Observation: each is one rule in more than one place.
- Proposed improvement and benefit: as listed. Fewer places to change when the rule changes.
- Behavior-preservation risks: none for the first two. For the third, keep the `missing` condition in `askHeld`.
- Evidence type: source observation
- Verification / measurement plan: the existing tests
- Relationship: none

### ANALYSIS-008: Progress messages rebuild the command list again

- Severity: suggestion
- Related task / requirement: 2.1, 2.2, 3.1; `docs/architecture.md`, "Toolbar"
- Locations: `ui/src/app/layout/overlays/actions.ts`, line 527; `ui/src/app/layout/sidebar/sidebar.html`, line 98; `ui/src/app/layout/sidebar/sidebar.ts`, line 92; `ui/src/app/state/app.store.ts`, lines 61-62
- Observation: the store has `activeRunKind` so that "a progress message changes the run but not this, so the toolbar and the command list are not rebuilt by it". The architecture document says the same. `branchUpdates` now reads `activeSync()`, which is a new object for each progress message, and `commands` calls it. So with the command panel open during network work, each progress message builds and filters the whole list again. The server sends up to 10 messages each second in one phase. The template of the sidebar reads `activeSync()` too, for each branch that is behind, so each message checks the sidebar again.
- Proposed improvement and benefit: expose the existing `activeRunKind` from the store and read it in these places. They only need to know whether something runs. Size: about 4 changed lines, no new state.
- Behavior-preservation risks: none. The kind is null exactly when no operation runs.
- Evidence type: source observation. The time was not measured; the effect grows with the number of branches, because the list has several entries for each branch.
- Verification / measurement plan: inspection is enough. If a number is wanted, count the runs of `commands` during one fetch, before and after.
- Relationship: none

## Re-verification

Not applicable. This is the first analysis of the change.

## Assessment and limitations

- The design holds. A named branch moves by one fetch without force, or by a merge that can only fast-forward. Git itself refuses a branch that a worktree uses, also in cases that the app does not know. The one hole found is a git setting, and one option closes it (ANALYSIS-001).
- Recommended in this change: ANALYSIS-001, with ANALYSIS-002 in the same line. ANALYSIS-008 is small and makes a documented rule true again. The others can wait.
- ANALYSIS-004 should not be done in this change, because the plain Pull is to stay as it is.
- Not performed: a run of the app, the suites, a timing on an idle PC, and any check on macOS. The probes used one git version, 2.51.0 on Windows.
- Accepted limits in the ledger were not reported again.
- Writes: this report only. No evidence folder was needed.
- Decision needed: whether ANALYSIS-001 blocks. The analyzer recommends yes.
