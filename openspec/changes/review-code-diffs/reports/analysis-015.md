# Analysis report: review-code-diffs / A15

## Review target

- Reviewer / role: delegated A15 / code-analyzer.
- Client / version / mode / model (resolved ID): Windows Codex CLI 0.177.4 / native delegated session, high reasoning, role default / `gpt-6.1-sol` (assignment-provided identity).
- Date: 2026-12-14T08:29:15Z.
- Change root / assignment: `openspec/changes/review-code-diffs` / D19 corrections for CI-002 through CI-004 and adjacent regression only.
- Task and requirement references: [tasks](../tasks.md) 3.2, 3.7, 3.12 and 4.4; [repository refresh](../specs/repository-refresh/spec.md), [commit graph](../specs/commit-graph/spec.md), [code diff view](../specs/code-diff-view/spec.md); [design](../design.md) decisions 8 and 13; [findings](findings.md) CI-002 through CI-004.
- Scope: the six modified files in the manifest below; neighboring `ReferenceReader.cs`, the UI store's notice/status handling, diff scroll handlers/template, browser fixture/configuration, and the development/architecture responsibility boundaries.
- Baseline and HEAD: `573d7dfbc72da3fbac9af434c79df6ba00303ab1`.
- Before/after command: `./scripts/review-identity.ps1 -Baseline 573d7df -Paths ui src tests scripts`.
- Tracked diff SHA-256, before and after: `06563394b8881d3842befe5dffb44ddbfb8c849da8bc4ee9ee3840c44315c137`.
- Summary, before and after: `head=573d7df baseline=573d7df files=6 diff=06563394b888 untracked=0/e3b0c44298fc`.
- Manifest, identical before and after (all modified):
  - `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs`
  - `src/ZeusApps.Git.Server/Repositories/RepositoryTab.cs`
  - `tests/ZeusApps.Git.Tests/RepositoryRefreshTests.cs`
  - `tests/ZeusApps.Git.Tests/RepositoryTabFirstReadTests.cs`
  - `ui/e2e/code-diff-view.spec.ts`
  - `ui/e2e/commit-graph.spec.ts`
- No scoped untracked files. No unexpected implementation mutation.
- Prior reports / rechecked findings: [A13](analysis-013.md) and its unaffected evidence chain carry forward. A14 was interrupted and has no report. This review independently rechecks only CI-002, CI-003 and CI-004.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Inconsistent first read and WIP invalidation | Traced initial `OpenRepository.ReadAsync`, `RepositoryTab.GetSnapshotAsync`/`CheckAsync`, and notice handling through `AppStore.applyChange` and `withGraph.loadStatus` | `OpenRepository.cs:18,153` retains the already-read HEAD; `RepositoryTab.cs:209,222` includes status when this HEAD differs. An old HEAD/history plus new clean status therefore still triggers a subsequent status reread. The store clears the working-tree selection on clean status and ignores superseded status responses. | CI-002 correction verified by source inspection. Runtime execution belongs to QA. |
| First-read regression suitability | Inspected `RepositoryTabFirstReadTests.cs:34,159` | The runner holds only the first status command, waits for history completion, commits through real isolated Git, lets the intervening check finish, then releases status. The assertion requires both graph and status notices and the refreshed two-row snapshot. The release runs in `finally`; timeout guards stop hangs rather than assert speed. | The test specifically constructs the reported old-history/new-status ordering without a scheduling delay. |
| Adjacent worktree and unchanged behavior | Traced per-tab HEAD comparison and read/recovery paths; inspected `RepositoryRefreshTests.cs:98,274` and existing first-read cases | An unrelated reference or another worktree's branch may change the graph without moving this tab's HEAD. The adjusted linked-worktree assertions retain graph/sidebar-only for the main tab and add status only for the committing tab. A no-change first read still has equal HEAD and status. Failures still retain the previous baseline/snapshot for retry. | No adjacent regression found. The existing equality/hash contract remains consistent: the references fingerprint already contains HEAD branch/hash. |
| Horizontal movement synchronization | Inspected `code-diff-view.spec.ts:728` and `diff-view.ts:276`, `diff-view.html:81,88,112` | The new polls wait for rendered translation zero before taking the starting geometry, then require translation -100 after actual wheel input. Both panes still bind to the same horizontal offset. Existing exact rail and geometry movement, input from either pane, diagonal input, drag, tail reach and independent vertical checks remain enabled. | CI-003 corrects a stale test starting measurement; it does not weaken the movement contract or alter product scrolling. |
| First graph readiness and stashes | Inspected `commit-graph.spec.ts:181`, its open helper, `RepositoryService` graph URL construction and isolated browser fixture | The response waiter is registered before opening the repository and matches a successful first graph page (`start=0`). Retrying DOM assertions then require exactly two stash rows, newest first. Other tabs are cleared by the fixture. No sleep, retry policy or configured timeout was added. | CI-004 now waits for graph loading before spending the assertion window on count/order. This does not claim a new graph speed measurement. |
| Current test API documentation | `npx ctx7@latest library Playwright "waitForResponse register before action and expect.poll asynchronous DOM style synchronization"`, then `npx ctx7@latest docs /microsoft/playwright "waitForResponse create promise before action response event predicate and expect.poll retry custom DOM computed style until expected value"` | Primary [response-wait documentation](https://github.com/microsoft/playwright/blob/main/docs/src/api/class-page.md) specifies registering the promise before the action; [polling assertions](https://github.com/microsoft/playwright/blob/main/docs/src/test-assertions-js.md) support retrying a custom observed value. Commands succeeded in the unrestricted environment. | Both synchronization changes follow the documented API. |
| Structural soundness, scope and simplification | Inspected the complete six-file diff against `docs/development.md` and `docs/architecture.md` | One existing HEAD value crosses the existing Core/Server boundary; one status condition uses it. No extra Git command, OS branch, dependency, compatibility mechanism or duplicate refresh pipeline is introduced. Test-only waits observe the required readiness states. | No correction or simplification finding within this recheck scope. Product changes are platform-neutral and unrelated to AI clients. |
| Whitespace and target stability | `git diff --check -- src tests ui scripts`; before/after review identity | Diff check passed; Git printed only its existing CRLF-to-LF normalization warning for `commit-graph.spec.ts`. Both identities match the assigned target exactly. | No implementation or ledger writes. |

## Findings

**No new findings.** ANALYSIS-280 through ANALYSIS-299 are unused.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| CI-002 | D19 identity above; `OpenRepository.cs:18,153`, `RepositoryTab.cs:209,222`, `RepositoryTabFirstReadTests.cs:159` | Local HEAD change now invalidates status even when the baseline already captured post-commit clean status. The deterministic regression constructs that exact ordering. Neighboring UI handling removes WIP and clears its selection on a clean reread. | Correction verified by source inspection; QA owns execution and PM owns fresh macOS CI. |
| CI-003 | D19 identity above; `ui/e2e/code-diff-view.spec.ts:753` | The starting geometry is measured only after the actual code translation resets; subsequent polls still require the precise rendered 100 px movement and retain the other horizontal/vertical assertions. | Correction verified by source inspection; browser execution belongs to QA. |
| CI-004 | D19 identity above; `ui/e2e/commit-graph.spec.ts:187` | The graph-response waiter is armed before open, then both original count and stash-order assertions run after the first successful graph response. | Correction verified by source inspection; browser execution belongs to QA. |

## Assessment and limitations

No additional correction is requested. This is a bounded independent source review, not a repeated full product review. Prior unaffected evidence remains applicable. Runtime tests, builds and formatting execution are assigned to QA; this reviewer did not repeat them. No performance measurement was performed, and neither the wait changes nor source review establish a graph speed result.

Review ran on Windows. The changed product logic has no host-specific behavior, but this report does not claim macOS execution, a successful Validate run or a real Mac trial. PM owns the fresh Windows/macOS CI result and finding disposition. No real window, user repository, Git remote or AI provider was invoked. The only persistent reviewer write is this report; the implementation identity remained unchanged.
