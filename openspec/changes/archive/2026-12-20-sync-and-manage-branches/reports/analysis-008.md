# Analysis report: sync-and-manage-branches / Analysis 8 (recheck of Build 11)

## Review target

- Reviewer / role: code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code, subagent in auto mode (the version is not shown to the subagent); role default model resolved as `claude-opus-5-5`
- Date: 2026-12-20 12:35Z (end)
- Change root / assignment: `openspec/changes/sync-and-manage-branches`, Analysis 8
- Task and requirement references: ANALYSIS-161 to ANALYSIS-167 ([analysis-007.md](analysis-007.md)), QA-171, PM-008, PM-009 and Build 11 in [findings.md](findings.md)
- Scope and relevant neighboring paths: the diff against 622183c in `src`, `tests` and `ui` (32 tracked files, 5 untracked). Neighbors read: `src/ZeusApps.Git.Core/Repositories/RefWriter.cs` (`ReadUpstreamAsync`, remote checkout), `ui/src/app/layout/overlays/overlays.ts` (the effect that asks the force-push question), `ui/src/app/layout/repo-toolbar/repo-toolbar.ts`, `ui/src/styles/_controls.scss` (`button-plain`), shared decision 12 in `docs/roadmaps/v1.md`, and [qa-008.md](qa-008.md) (PM-008 measurements)
- Baseline commit: 622183c
- Implementation identity (before): `Summary: head=622183c baseline=622183c files=37 diff=2e755ba9bc46 untracked=5/0c2d72058b6d` (tracked diff SHA-256 `2e755ba9bc46511f51eac985abc68006ae080bd616d46a49546de9c83f840b32`). This matches the expected identity.
- Before/after identity: after the analysis the same command printed `Summary: head=622183c baseline=622183c files=37 diff=2e755ba9bc46 untracked=5/0c2d72058b6d`. They match. No unexpected change.
- Prior reports / rechecked findings: [analysis-007.md](analysis-007.md). Rechecked: ANALYSIS-161 to ANALYSIS-167, QA-171, PM-008 and PM-009 (source only).

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| New-branch choice on all three kinds | Read `SyncRunner.PlanAsync` (`SyncRunner.cs:122-158`), `PushAsync` and `PushRefAsync` | `request.NewBranch` now applies to `Push`, `PrepareForcePush` and `ForcePush` alike. The plan is `(remote of the upstream, or PickRemote for "." or none, refs/heads/<branch>, SetUpstream: true)`. `ForcePush` still calls `RequireLease` first and adds `--force-with-lease=refs/heads/<branch>:<lease>` next to `--set-upstream`. A lease failure is `[rejected] (stale info)`, which `IsBehind` does not offer again. This is the same lease rule as in step 8. | Correct on the server |
| Flag from the notice to the force push | Read `with-sync.ts:105-110, 205-212, 270-305`, `main-view.html:33-38`, `overlays.ts:53-61`, `with-ref-writes.ts:47-48` | The prepared force push takes `newBranch` from the notice as it is when the check ends, not from the request that started the check. The notice can go away while the check runs. | ANALYSIS-181 |
| Push routes and the upstream check | grep for `kind: "push"`, `.push()`, `startSync(`; read `RefActions.push`/`askPushToOtherName` | Toolbar (`repo-toolbar.ts:51`), command panel (`actions.ts:255`) and branch menu (`actions.ts:301`) all call `RefActions.push()`. Each of its four exits sends `upstream`: `""` for a first push with a choice of remote, the shown upstream for a same-named push, and `tracked` for both buttons of the question. The server refuses a mismatch only for `Push`. `prepareForcePush` and `forcePush` send none. Their target is named in the question from the server's own answer (`prepared.remoteBranch`), and the lease covers a change after that. | No push route skips the check or the question. The force-push residual is ANALYSIS-181. |
| Parsing of `%(upstream:remotename)` / `%(upstream:remoteref)` | Read `GitClient.cs:152`, `ReferenceReader.cs:76-113`. Probed git 2.51.0.windows.2 in a disposable repository with isolated configuration: no upstream, local upstream, same-named, other-named, nested remote `team/x` (set through config), a fetch refspec that does not map the merge ref, a URL as the branch's remote, and a missing remote | Output: none, URL, unmapped and missing remote all print `up= rn= rr=` (all three empty together). Local prints `rn=. rr=refs/heads/main`. Nested prints `up=refs/remotes/team/x/develop rn=team/x rr=refs/heads/develop`. Remote-tracking refs and tags print both empty. `fields.Length < 9` matches the 9 fields. `isOther` needs a remote name that is neither empty nor `.`, and a remote ref that is not `refs/heads/<name>`. So both `OtherUpstream` and `OtherUpstreamRemote` are set together or not at all. Git 2.51 also refuses `git remote add team/x` beside `team` ("is a subset of existing remote"), so nested names can only come from hand-edited configuration. | Correct for empty and nested values. The probe folder was in the session's temporary folder and was deleted. |
| Confirmation options for other dialogs | Read `overlays.html:33-44`, `overlays.scss:31-41`, `with-overlay.ts:70-84`; grep for `primaryConfirm`, `alternate`, `after:` | `primaryConfirm` and `alternate` are set only in `askPushToOtherName`. `.confirm.danger` can only match the alternate button, because the confirm button has no `danger` binding. Other dialogs' confirm button keeps `[class.primary]="defaultConfirm"`. Every confirm button now also gets `title` and `aria-label` equal to its visible text. The accessible name is unchanged, and the tooltip repeats the label. Footer `flex-wrap` with `flex: 0 1 auto` wraps short labels before it shrinks any of them, so two-button dialogs look the same. `.label` truncates, because `button-plain` is `inline-flex` with `white-space: nowrap`. | No change to other dialogs beyond the repeated tooltip. QA measures the layout. |
| Remaining `splitRemoteBranch` callers | grep; read `ref-actions.ts:24-29, 127-138, 172-184`, `RepositoryEndpoints.cs:330-345`, `RefWriter.cs:210-216` | `deleteRemoteBranch` takes the full name from the sidebar, whose server grouping also uses the longest remote. The server checks `refs/remotes/<remote>/<branch>` against the hash anyway, so a wrong split is refused. `prepareForcePush` uses the split only for a first push with several remotes. The name comes from `{plan.Remote}/{branch}`, which the longest match gets right unless a remote `team` has a branch `x/...` while a remote `team/x` also exists (impossible through `git remote add`, see above). Remote checkout no longer splits: it reads the sidebar listing. | Correct |
| Duplication introduced by the round | Inspection | `SyncRunner.cs:136` rebuilds the shown form of the upstream inline. That is a second copy of `ReferenceReader.cs:99`. | ANALYSIS-183 |
| Decision 12 | Read the store and component diffs | `newBranchPushes` is closure state inside the `withSync` feature, changed only by its methods, like the timer maps there. `announceCheckout` and `flashedBranch` are in `withRefWrites`. `main-view` only forwards the notice's flag. | No drift |
| Test quality | Read the new .NET tests, `ref-actions.spec.ts`, `with-ref-writes.spec.ts`, `with-sync.spec.ts`, `branch-trial-fixes.spec.ts:196-295` | The PM-008 matrix runs at 1440 and 500 px, where the question box is the same 388 px. The remote-state assertions of the QA-171 browser test repeat the new .NET test. | ANALYSIS-182 |
| Builds, unit and browser suites | Not run | QA 9 runs them at the same time, and the assignment asks to avoid them | Not performed |

## Findings

### ANALYSIS-181: The prepared force push reads the new-branch flag from the notice, so a notice dismissed during the check sends the force push to the other-named upstream

- Severity: warning
- Related task / requirement: ANALYSIS-161, QA-171, TRIAL-004; decision 2 (force push only after a fresh look at the branch it goes to)
- Locations: `ui/src/app/state/with-sync.ts:279-282` (the flag is read from `store.notices()` when the check ends), `:207-210` (`newBranchPushes` is kept only for `push`); `ui/src/app/layout/main-view/main-view.html:38` (Dismiss is available while the check runs); `ui/src/app/state/with-ref-writes.ts:48` (every branch, tag or stash write clears the notice); `ui/src/app/layout/overlays/overlays.ts:53-61` (the question is asked whether or not the notice is still there); `ui/src/app/layout/overlays/ref-actions.ts:156`
- Observation: After a rejected "Push to new origin/feature/x", Force push starts `prepareForcePush` with `newBranch: true`. While that check runs, the user can click Dismiss, or start any branch, tag or stash write. Any of these sets the notice to null. When the check ends, `newBranch` is computed as `false`. The question is still asked from the server's answer: "Force push to origin/feature/x?", with feature/x's commits listed. Confirming then sends `{ kind: "forcePush", lease: <feature/x hash> }` without `newBranch`. The server plans from the upstream and pushes `refs/heads/feature/x:refs/heads/develop` with `--force-with-lease=refs/heads/develop:<feature/x hash>`. Usually git refuses this as stale, which gives a confusing failure. When the remote `develop` and `feature/x` point at the same commit, the lease matches and `develop` is overwritten. That is the TRIAL-004 accident, under a question that names another branch. The path is rare: it needs an action during the check, and for loss it needs equal hashes. But the question and the request disagree about the target.
- Proposed improvement and benefit: Take the flag from the request, not from the notice. In `startSync`, record it for both kinds: `if (request.newBranch) newBranchPushes.add(id); else if (...) delete`, covering `push` and `prepareForcePush`. Then read `newBranchPushes.has(result.id)` in both the rejected notice and the prepared force push. This removes the inline IIFE and adds no code, and the question and the request then always agree. A stronger, optional alternative is for `forcePush` to send the target the question named (`prepared.remoteBranch`), with `PlanAsync` refusing with "look again" when its plan targets another branch. That also covers an upstream that an agent changes between the check and the confirmation (about 6 lines).
- Behavior-preservation risks: A plain rejected push must keep `newBranch: false` through prepare. The `with-sync.spec.ts` case "carries a push to a new branch through..." keeps passing.
- Evidence type: source observation (the lease behavior is git's documented `--force-with-lease=<ref>:<expect>` semantics; not probed here)
- Verification / measurement plan: Extend the existing `with-sync.spec.ts` case: `dismissNotice("a")` between the `prepareForcePush` start and its finish, then `takePreparedForcePush("a").newBranch` is still `true`.
- Relationship: residual of ANALYSIS-161 / QA-171

### ANALYSIS-182: The PM-008 browser matrix runs the same layout twice, and the QA-171 browser test repeats the .NET remote assertions

- Severity: suggestion
- Related task / requirement: project facts, "One test per behavior"; ANALYSIS-166
- Locations: `ui/e2e/branch-trial-fixes.spec.ts:278-293` (widths `[1440, 500, 400]` × two names = 6 tests); `ui/src/app/layout/overlays/overlays.scss:22` (`.question { width: min(388px, 90vw) }`); `ui/e2e/branch-trial-fixes.spec.ts:247-261` compared with `tests/ZeusApps.Git.Tests/SyncTests.cs` (`After_a_rejected_push_to_a_new_branch_the_force_push_acts_on_that_branch_and_never_on_the_other_upstream`); `expectPushLooks` in 7 browser tests
- Observation: The question box is 388 px wide at any viewport of 432 px and wider. So the 1440 and 500 px cases lay out the footer identically, and 2 of the 6 matrix tests (each with its own repository and remote) check nothing new. The colour check `expectPushLooks` runs in all 6 and again in the ANALYSIS-167 test. The QA-171 browser test asserts the remote's `feature/x`, `develop` and the upstream after the force push. The new .NET test already checks exactly these with real git.
- Proposed improvement and benefit: Keep the widths 1440 and 400, so 4 matrix tests instead of 6. Check the colours once, in the ANALYSIS-167 test. In the QA-171 browser test, keep the route (no Pull, the question names `origin/feature/x`, the request carries `newBranch`) and one end-to-end assertion (`develop` unchanged). This saves 2 browser runs with setup and about 6 assertions.
- Behavior-preservation risks: PM-008's measured failure (short name at 1440, long name at 500 and 400) stays covered by 1440 and 400. The narrowest width is the strictest case.
- Evidence type: source observation
- Verification / measurement plan: The browser suite still covers PM-008, PM-009 and QA-171 after the reduction.
- Relationship: continues ANALYSIS-166

### ANALYSIS-183: The push's upstream check rebuilds the shown form of the upstream instead of sharing it with the reference reader

- Severity: suggestion
- Related task / requirement: ANALYSIS-163
- Locations: `src/ZeusApps.Git.Core/Repositories/SyncRunner.cs:135-136`; `src/ZeusApps.Git.Core/Repositories/ReferenceReader.cs:99`
- Observation: The interface sends `LocalBranch.Upstream`, which `ReferenceReader` derives as "`%(upstream)` without `refs/remotes/`, else as is". `PlanAsync` repeats that rule inline with its own `"refs/remotes/"` literal, in a two-line expression. If one copy changes, every push is refused. That failure is safe, but it is a second copy of one rule.
- Proposed improvement and benefit: Use one small static helper, for example `ReferenceReader.ShortUpstream(string full)`, in both places. That is about 2 lines net and keeps the rule in one place.
- Behavior-preservation risks: None. The value is the same.
- Evidence type: source observation
- Verification / measurement plan: The existing `A_push_is_refused_when_the_upstream_is_not_the_one_that_was_shown` covers it.
- Relationship: new, introduced by the ANALYSIS-163 fix

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-161 | `diff=2e755ba9bc46` | `PlanAsync` honors `NewBranch` for `Push`, `PrepareForcePush` and `ForcePush`. `ForcePush` keeps `RequireLease` and `--force-with-lease`. The UI carries the flag through the notice (`with-sync.ts:302`), `prepareForcePush(…, true)` and `askForcePush` (`ref-actions.ts:156`). Pull is hidden for a new-branch rejection (`main-view.html:34`). The .NET test pushes, rejects, prepares and forces with real git and asserts `develop` unchanged. | verified, with a residual path: ANALYSIS-181 |
| QA-171 | same | Same route as ANALYSIS-161. The QA-171 browser test drives notice, Force push, question and remote. | verified by source, same residual (ANALYSIS-181). QA 9 runs the browser check. |
| ANALYSIS-162 | same | `GitCommands.References` adds the two atoms. `ReferenceReader` no longer guesses the remote prefix. The probe confirmed the field shapes, including nested and empty values. `splitRemoteBranch` takes the longest remote (unit case). The remaining callers are correct (see the table). | verified |
| ANALYSIS-163 | same | Every `push` request carries `upstream`. `PlanAsync` refuses a mismatch with "look again". The .NET test checks the refusal and the matching push. | verified (copy of the rule: ANALYSIS-183) |
| ANALYSIS-164 | same | `announceCheckout` is now called inside `createBranch` (only with `checkout`), `checkoutBranch` and `checkoutRemoteBranch`. RefActions has no chains left. The local name of a remote checkout comes from the sidebar listing. A store-level unit test covers it. | verified |
| ANALYSIS-165 | same | The regex is `^(WIP on [^:]*): [0-9a-f]{7,40} `. The unit test keeps `On main: deadbeef fix`. | verified |
| ANALYSIS-166 | same | "A same-named upstream pushes without a question" and "lists ten files" are gone from the browser suite. The choice tests are merged into one menu-route test. | verified. New repeats were added in Build 11: ANALYSIS-182 |
| ANALYSIS-167 | same | `askPushToOtherName` checks `refs.remotes` for `<remote>/<branch>` and says "Push to origin/feature/x … exists … update". There is a unit and a browser case. | verified |
| PM-008 | same | Footer `flex-wrap: wrap`. Buttons `flex: 0 1 auto; min-width: 0; max-width: 100%`, with Cancel `flex: none`. The `.label` span is truncated with an ellipsis (`nowrap` from `button-plain`). `title` and `aria-label` carry the full label. | verified by source. The layout is measured by QA 9. |
| PM-009 | same | Confirm (same-named) gets `.primary` through `primaryConfirm`. The alternate (other-named) gets `.confirm.danger`. Cancel keeps the focus. | verified by source. The colours are measured by QA 9. |

## Assessment and limitations

Covered: every Build 11 change in the scoped paths, with the neighbors listed above. The new-branch choice goes through the push, the check and the force push, under the same lease rule as step 8. No push route skips the question or the upstream check. The git-derived fields parse correctly for empty, local and nested upstreams, confirmed with real git 2.51. `primaryConfirm` and `danger` change only the push question. Decision 12 is kept.

The one warning is ANALYSIS-181. The prepared force push still decides its target from UI state that the user can clear while the check runs. Then the question names `origin/feature/x` but the request goes to the upstream. The fix replaces an inline read of the notice with the flag the request already had. ANALYSIS-182 and ANALYSIS-183 are small cleanups.

Not performed: builds, .NET, unit and browser runs (QA 9 runs them at the same time), a layout or colour measurement (QA's), and a probe of the equal-hash overwrite in ANALYSIS-181 (it follows from git's documented lease semantics). PM-010 (the mascot's steam inside the dialog) is a picture matter. I did not analyze it beyond seeing `dialog:has(.question) { overflow: visible }`. Unexpected writes: none. The disposable probe repository was created in the session's temporary folder and deleted.
