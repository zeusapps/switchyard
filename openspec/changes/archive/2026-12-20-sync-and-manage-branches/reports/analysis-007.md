# Analysis report: sync-and-manage-branches / Analysis 7 (Build 10 trial fixes)

## Review target

- Reviewer / role: code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, subagent in auto mode, role default model resolved as `claude-opus-5-5`
- Date: 2026-12-20 11:31Z (start)
- Change root / assignment: `openspec/changes/sync-and-manage-branches`, Analysis 7
- Task and requirement references: TRIAL-004, TRIAL-005, TRIAL-006, TRIAL-007, PM-006, PM-007 and Build 10 in [findings.md](findings.md)
- Scope and relevant neighboring paths: the diff against 622183c in `src`, `tests` and `ui` (31 files, 4 untracked). Neighbors read: `src/ZeusApps.Git.Core/Repositories/RefWriter.cs` (upstream reader, remote checkout), `src/ZeusApps.Git.Core/Repositories/GitClient.cs` (reference format), `src/ZeusApps.Git.Server/Repositories/ChangeSources.cs` (watcher), `ui/src/app/layout/main-view/*` (rejected notice), `ui/src/app/layout/overlays/actions.ts`, `ui/src/app/layout/repo-toolbar/repo-toolbar.ts`, `ui/src/app/state/with-sync.ts`, shared decision 12 in `docs/roadmaps/v1.md`
- Baseline commit: 622183c
- Implementation identity (before): `Summary: head=622183c baseline=622183c files=31 diff=fdf55d8b96f6 untracked=4/a05628e1ac89`
- Before/after identity: after the analysis the same command printed `Summary: head=622183c baseline=622183c files=31 diff=fdf55d8b96f6 untracked=4/a05628e1ac89`. They match. No unexpected change.
- Prior reports / rechecked findings: none rechecked. This is a new review.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Correctness: other-name rule | Read `ReferenceReader.OtherUpstream`, the `%(upstream)` atom in `GitCommands.References`, and `RefWriter.ReadUpstreamAsync` | `%(upstream)` gives `refs/remotes/<remote>/<branch>` for a remote upstream and `refs/heads/<branch>` for a local one. The rule removes the longest remote prefix. A local upstream has no remote prefix, so it gets no mark. That is correct, and the push refuses a local upstream anyway. If `branch.<name>.merge` is not mapped by a fetch refspec, `%(upstream)` is empty, so there is no mark and the push is treated as a first push. That behavior predates this change. | Correct for the standard refspec, which is the user's case. With remote names nested by `/`, the UI and the server can split the name differently: see ANALYSIS-162. |
| Safety: new-branch push | Read `SyncRunner.PlanAsync`/`PushAsync`. Probed git 2.51.0.windows.2 in disposable repositories (isolated config): a `--set-upstream` push of `feature` to an existing diverged `origin/feature` while tracking `origin/develop` | The probe printed `!	refs/heads/feature:refs/heads/feature	[rejected] (non-fast-forward)` and exit 1. The upstream afterwards was still `origin/develop`. The push is not forced and has no lease to manage, because a plain push cannot remove commits. | Never overwrites silently, and the upstream does not change when the push fails. The route after the rejection is unsafe: see ANALYSIS-161. A fast-forward of an existing same-named branch is called "new": see ANALYSIS-167. |
| Bypass of the push question | Followed every push route: toolbar, the command panel ([actions.ts:255](../../../../ui/src/app/layout/overlays/actions.ts)), and the branch menu (actions.ts:301) | All of them call `RefActions.push()`. The only other route that pushes the branch is the Force push on the rejected notice. | No UI route skips the question. The rejected-notice route goes to the other-named branch (ANALYSIS-161). An upstream that changes after the last refresh is not checked by the server (ANALYSIS-163). |
| Duplication: confirmation variants | Read `Confirmation`, `overlays.html`, and the drop and push questions | `after` and `alternate` are two optional fields with 6 template lines. No earlier multi-button question existed, so nothing duplicates them. | No finding. The rightmost, primary-looking button pushes to the other-named branch. That is a product choice and is listed under decisions. |
| Duplication: checkout feedback | grep for `announceCheckout`, `checkoutBranch`, `checkoutRemoteBranch` | Three `.then((done) => done && announceCheckout(...))` chains in `ref-actions.ts` (lines 187, 198, 202). Every checkout route reaches one of them. | ANALYSIS-164 |
| Duplication: remote prefix rule | grep for `OrderByDescending(... Length)` and `splitRemoteBranch` | Server copies: `RefWriter.cs:213`, `RepositoryEndpoints.cs:333`, and the new `ReferenceReader.cs:121`. The UI copy (`ref-actions.ts:24`) takes the first match, not the longest. | ANALYSIS-162 |
| Architecture: decision 12 | Read the diffs of with-ref-writes, with-sync, with-overlay, prompt, graph-row and graph-view | Flash state and notes live in store features. `graph-row` gets `flash` as an input and emits `nodeDoubleClick`. The prompt keeps only its own field state. HTTP goes through `RepositoryService` (`readStashFiles`). | No drift |
| Correctness: stash message | Read `stashMessage` and its tests | The regex also matches the `On <branch>:` form, which git writes for `stash push -m` and which never has a hash. | ANALYSIS-165 |
| Branch groups / completion | Read `branch-groups.ts` and its spec | Pure functions with one test each. The input is the sidebar's names (remote names come without the remote prefix). | No finding |
| Test quality | Read the new .NET tests, `ref-actions.spec.ts`, `branch-groups.spec.ts`, `branch-trial-fixes.spec.ts` | Several browser tests check again what a unit or .NET test already checks | ANALYSIS-166 |
| Performance | Inspection | `OtherUpstream` sorts the remote list once per local label per graph read. There are a few remotes, so the cost is negligible. No measurement was taken. | No finding |
| Builds, unit and browser suites | Not run | QA 8 runs them at the same time, and the assignment asks to avoid them | Not performed |

## Findings

### ANALYSIS-161: After a rejected push to a new branch, Force push and Pull act on the other-named upstream

- Severity: warning
- Related task / requirement: TRIAL-004 (decision 2, force push only after a fresh look at the branch the push goes to)
- Locations: `src/ZeusApps.Git.Core/Repositories/SyncRunner.cs:132-137` (`NewBranch` is honored only for `SyncKind.Push`); `ui/src/app/layout/overlays/ref-actions.ts:119-126` (`prepareForcePush` sends no `newBranch`) and `:144` (`forcePush` sends only the lease); `ui/src/app/state/with-sync.ts:285-286`; `ui/src/app/layout/main-view/main-view.html:33-35`
- Observation: The user picks "Push to new origin/feature/x". If a same-named branch already exists on the remote and has diverged, or is unknown locally (`fetch first`), git rejects the push. The upstream stays `origin/develop` (the probe confirmed this). The outcome is `Rejected` with `remoteBranch` = `origin/feature/x`, and the notice offers Pull and Force push. Force push calls `prepareForcePush` without `newBranch`. The branch has an upstream, so no remote is sent. The server plans `PrepareForcePush` from the upstream, `refs/heads/develop`, and reports `origin/develop`. The question then reads "Force push to origin/develop?". In the usual case, where `develop` is an ancestor of the feature branch, it adds "The remote branch holds no commit that your branch lacks. It will be overwritten with your branch." Confirming moves `develop` to the feature's tip, which is the accident TRIAL-004 is meant to prevent. Pull on the same notice fetches and fast-forwards from `develop`, not from the rejected `origin/feature/x`.
- Proposed improvement and benefit: Carry the choice through the whole route. In `PlanAsync`, apply `request.NewBranch` to `Push`, `PrepareForcePush` and `ForcePush`: one condition, so the forced push gets `--set-upstream --force-with-lease=refs/heads/<branch>:<lease>`. In the UI, add `newBranch` to the rejected notice when the push sent it, then to `prepareForcePush`, then to `PreparedForcePush`, then to `askForcePush`'s `forcePush` start. Hide Pull on the notice of a new-branch rejection. That is about 15 lines. The smallest alternative is to offer only Dismiss on a rejected new-branch push.
- Behavior-preservation risks: The usual rejected push (no `newBranch`) must keep its current Force push and Pull. The lease rule does not change.
- Evidence type: source observation, plus a measured git probe of the rejection and the unchanged upstream
- Verification / measurement plan: A .NET test with real git: `feature` tracks `origin/develop`, and `origin/feature` has diverged. `PrepareForcePush` with `NewBranch` reports `origin/feature`, and `develop` on the remote is unchanged. One browser or unit test checks that the notice's Force push sends `newBranch`.
- Relationship: new

### ANALYSIS-162: The other-name rule adds a third copy of the remote-prefix guess, and the UI's copy disagrees with it

- Severity: suggestion
- Related task / requirement: TRIAL-004
- Locations: `src/ZeusApps.Git.Core/Repositories/ReferenceReader.cs:114-123`; `src/ZeusApps.Git.Core/Repositories/RefWriter.cs:213-216`; `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs:333-337`; `ui/src/app/layout/overlays/ref-actions.ts:24-29` and `:101-102`
- Observation: `OtherUpstream` works out the remote by removing the longest remote name from the tracking name. It is the third server copy of that rule. The push itself is planned from git's exact `%(upstream:remotename)` and `%(upstream:remoteref)` (`RefWriter.ReadUpstreamAsync`), so the mark and the push target come from different sources. The UI's `splitRemoteBranch` takes the first remote in name order rather than the longest. Take remotes `team` and `team/x`, with a branch tracking `team/x/develop`. The server marks it correctly, but the question names the new branch `team/x/feature` (the UI split gives remote `team`, branch `x/develop`), while the server pushes to `team/x`. A fetch refspec that is not the default can also make the mark and the push target differ.
- Proposed improvement and benefit: Add `%(upstream:remotename)%1f%(upstream:remoteref)` to `GitCommands.References`. The rule then becomes "remote name is not `.` and remote ref is not `refs/heads/<branch>`", and the mark always matches what the push does. That removes the new prefix-guessing copy, and the DTO can carry the remote name for the question. Changing `splitRemoteBranch` to the longest match aligns the UI with `RefWriter` and the sidebar. If that is judged too large for the user's single `origin`, record one line in the known limitations instead.
- Behavior-preservation risks: `ParseReferences` checks `fields.Length < 7` and needs the new count. The six theory cases of `A_branch_that_tracks_a_branch_of_another_name_is_marked` would move to the new inputs.
- Evidence type: source observation
- Verification / measurement plan: The existing theory, rewritten for the git-derived fields, plus one unit case for `splitRemoteBranch` with nested remote names.
- Relationship: new

### ANALYSIS-163: A push does not say which upstream the user saw, so a change made after the last refresh skips the question

- Severity: suggestion
- Related task / requirement: TRIAL-004; "other programs, including agents, using the same repository at the same time"
- Locations: `ui/src/app/layout/overlays/ref-actions.ts:88-92`, `:111`; `src/ZeusApps.Git.Core/Repositories/SyncRunner.cs:139-147`
- Observation: The question rests on the sidebar's last read. `{ kind: "push" }` carries nothing the server can check, so the server pushes to whatever the upstream is when the request runs. Consider an agent that sets the upstream to `origin/develop` between the last refresh (watcher debounce) and the click, or while the question is open and the user chose "Push to origin/develop" for a different value. The commits then go to a branch the user was not shown. Step 8's other writes act on what the interface showed (a hash) and refuse with "look again" otherwise.
- Proposed improvement and benefit: Send the upstream that was shown (`upstream: branch.upstream ?? ""`) with every `push`. `PlanAsync` refuses with "look again" when `upstream.Full` no longer matches. That is about 8 lines and follows the step 8 pattern, and it closes the TRIAL-004 path for concurrent agents.
- Behavior-preservation risks: A first push (no upstream) sends an empty value. Older interface builds are not supported, so the field can be required.
- Evidence type: source observation
- Verification / measurement plan: One .NET test: a push with an `upstream` that no longer matches is refused, and the remote is unchanged.
- Relationship: new

### ANALYSIS-164: The checkout announcement is chained in three places of RefActions instead of in the store's write

- Severity: suggestion
- Related task / requirement: TRIAL-006; decision 12
- Locations: `ui/src/app/layout/overlays/ref-actions.ts:187`, `:198`, `:200-202`; `ui/src/app/state/with-ref-writes.ts:63-77`
- Observation: `createBranch` (when it checks out), `checkoutBranch` and `checkoutRemoteBranch` each succeed in the store's `write`. Each caller then adds `.then((done) => done && this.store.announceCheckout(...))`, and the remote case works out the local name a second time with `splitRemoteBranch` (see ANALYSIS-162). The rule "every checkout says so" therefore lives in the callers, and a future checkout route has to repeat it. `ref-actions.spec.ts` has to mock `announceCheckout` and run two microtask turns to test it.
- Proposed improvement and benefit: Call `announceCheckout` inside the three store methods after a successful `write`. The remote local name can come from the store's `references`, or from the server's checkout answer. That removes three chains and the RefActions checkout test, and keeps the rule in one store feature.
- Behavior-preservation risks: `createBranch` must announce only when `checkout` is true. The flash name of a remote checkout must stay the local name.
- Evidence type: source observation
- Verification / measurement plan: Move the existing unit test to the store feature. The browser test "every route says it" stays.
- Relationship: new

### ANALYSIS-165: `stashMessage` can strip a word from a message the user wrote

- Severity: suggestion
- Related task / requirement: TRIAL-007
- Locations: `ui/src/app/layout/overlays/ref-actions.ts:13-15`; `ui/src/app/layout/overlays/ref-actions.spec.ts` ("keeps the message of a stash that was made with one")
- Observation: Git writes `WIP on <branch>: <hash> <subject>` for a stash without a message and `On <branch>: <message>` with one. Only the first form has a hash. The regex also matches `On ...:` followed by 7 to 40 hex characters and a space. So a message like `On main: 2026120 notes` or `On main: deadbeef fix` loses its first word.
- Proposed improvement and benefit: Match only `^(WIP on [^:]*): [0-9a-f]{7,40} `, which is one alternation less. The existing "keeps the message" test then covers the case that matters.
- Behavior-preservation risks: None for git's own formats.
- Evidence type: source observation
- Verification / measurement plan: Extend the existing unit case with a message that starts with a hex word.
- Relationship: new

### ANALYSIS-166: Browser tests check again policy that unit and .NET tests already cover

- Severity: suggestion
- Related task / requirement: project facts, "One test per behavior"
- Locations: `ui/e2e/branch-trial-fixes.spec.ts:51-58`, `:60-72`, `:74-80`, `:199-213`; compared with `tests/ZeusApps.Git.Tests/SyncTests.cs` (`A_push_to_a_new_branch_sets_the_upstream_to_the_branch_of_its_own_name`) and `ui/src/app/layout/overlays/ref-actions.spec.ts`
- Observation: "A same-named upstream pushes without a question" repeats the unit test "pushes at once when the upstream has the branch's own name". "Lists ten files, counts the rest" repeats the unit test "lists up to ten files, counts the rest". The remote-state assertions of the two choice tests (develop unchanged, `origin/feature/x` created, upstream set) repeat the .NET new-branch test and step 8's push tests, through the browser.
- Proposed improvement and benefit: Remove the two repeated browser tests. Merge the two choice tests into one that checks only that each button sends the right request (or that one push reaches the remote). That saves 2 to 3 browser tests, the slowest layer.
- Behavior-preservation risks: Keep one browser test per user-visible route: the question appears, Cancel sends nothing, and the new-branch button works end to end.
- Evidence type: source observation
- Verification / measurement plan: The browser suite still covers the TRIAL-004 and TRIAL-007 routes after the removal.
- Relationship: new

### ANALYSIS-167: "Push to new origin/X" fast-forwards an existing branch of that name without saying so

- Severity: suggestion
- Related task / requirement: TRIAL-004
- Locations: `ui/src/app/layout/overlays/ref-actions.ts:98-112`
- Observation: If `origin/<branch>` already exists and is an ancestor of the local branch, the new-branch push fast-forwards it and makes it the upstream. No commit is lost, but the button and the text promise "a new branch". The UI has `refs.remotes[*].branches` and can tell whether one exists.
- Proposed improvement and benefit: When the remote already has the same-named branch, label the button `Push to <remote>/<branch>` and drop "new" from the text. The change is a couple of lines and gives honest wording. Rejection is handled by ANALYSIS-161.
- Behavior-preservation risks: None. The request stays the same.
- Evidence type: source observation
- Verification / measurement plan: Extend the existing unit test for the push question with one case.
- Relationship: related to ANALYSIS-161

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| none | not applicable | not applicable | not performed: not a recheck assignment |

## Assessment and limitations

Covered: all Build 10 source and test changes in the scoped paths, with the neighbors listed above. The other-name rule is correct for the user's setup (one `origin`, default refspec, remote and local upstreams). The new-branch push is never forced, and git leaves the upstream unchanged when it fails; a probe with real git in disposable repositories confirmed both. No UI push route skips the question. Shared decision 12 is kept.

The one warning is ANALYSIS-161: after a rejected new-branch push, the notice's Force push targets the other-named upstream, and its question can reassure the user that nothing is lost. I recommend fixing it before the change completes. ANALYSIS-162 to 167 are simplifications or small hardening. ANALYSIS-163 is the cheapest way to make the TRIAL-004 question hold against agents working at the same time.

Decision for the PM, not raised as a finding: in the push question the rightmost button, where Confirm usually sits, is "Push to origin/develop", the action TRIAL-004 warns about, and the new-branch choice is in the middle. Focus starts on Cancel, so Enter is safe. Whether the safer choice should take the confirm position is a product decision.

Not raised (style only): `with-ref-writes.ts` now has the feature's doc comment above `FLASH_SHOWN_MS`, which leaves `RefWriteKey` without its comment. The warning-triangle SVG and its styles are copied in the sidebar and the graph label (about 10 lines each).

Not performed: builds, unit, .NET and browser runs (QA 8 runs them at the same time), and performance measurement (no hypothesis worth measuring). Unexpected writes: none. The disposable probe repositories were in the session's temporary folder and were deleted.
