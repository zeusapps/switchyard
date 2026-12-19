# Analysis report: draft-commit-messages / Analysis 2 (milestone 2, interface, and rechecks)

## Review target

- Reviewer / role: code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code subagent in auto mode (client version not observed in this run; Analysis 1 recorded 2.1.353), `claude-opus-5-5`
- Date: 2026-12-19 (UTC)
- Change root / assignment: `openspec/changes/draft-commit-messages` / Analysis 2
- Task and requirement references: tasks 2.1–2.3 in [tasks.md](../tasks.md); "Draft a commit message", "Choosing the client", "Cancel and failures", "What a draft sends" in [spec.md](../specs/commit-message-drafts/spec.md); "Mascot during a draft" in [mascot spec](../specs/mascot/spec.md); decisions 3, 4, 6 and 7 in [design.md](../design.md); the Build 2 entry in [findings.md](findings.md)
- Scope and relevant neighboring paths: rechecks in `src/ZeusApps.Git.Core/Drafts/DraftInput.cs`, `ProgramLocator.cs`, `DraftClientService.cs`, `DraftRunner.cs`, `src/ZeusApps.Git.Core/ProcessRunner.cs`, `src/ZeusApps.Git.Core/Repositories/GitClient.cs`, `src/ZeusApps.Git.Server/Repositories/DraftManager.cs` and their tests; interface `ui/src/app/core/draft-service.ts`, `live-connection.ts`, `state/with-drafts.ts`, `with-overlay.ts`, `with-mascot.ts`, `app.store.ts`, `layout/draft-settings/*`, `layout/details-panel/commit-box.*`, `layout/overlays/actions.ts`, `overlays.*`, `shared/mascot/mascot-art.*`; test harness `ui/e2e/fake-client.mjs`, `fake-clients.ts`, `app.ts`, `ui/playwright.config.ts`; neighbors `state/with-writes.ts`, `layout/mascot/mascot.html`, `docs/architecture.md`, `docs/mascot.md`
- Baseline commit: `92a4102`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline 92a4102 -Paths docs scripts src tests ui` → HEAD `92a4102148cc58a6a72a1946ca7516c6961f3d14`, 45 files (33 modified, 12 untracked), tracked diff SHA-256 `1597715221d68020721cb73f2adfcb9e4112ae8823ba00955f81fdf4cbc4ed00`; summary `head=92a4102 baseline=92a4102 files=45 diff=1597715221d6 untracked=12/d9585b58c3a7`
- Before/after identity: the same command after the analysis printed the same summary line. No unexpected change in the target. Outside the target, QA's `reports/evidence/qa-002/` appeared during the analysis (QA's own output). The only write of this analysis in the worktree is this report.
- Prior reports / rechecked findings: [Analysis 1](analysis-001.md): ANALYSIS-001, 002, 003, 004, 008, 009

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Build in a copy | Copy from `git ls-files -co --exclude-standard` (no `.git`), interface `node_modules` linked read-only; `dotnet restore --locked-mode`, `dotnet build -c Release --no-restore` | 0 warnings, 0 errors, after pointing the copy's `global.json` at the installed SDK (see limitations) | Passed (Windows) |
| .NET tests | `dotnet test -c Release --no-build --no-restore --filter "FullyQualifiedName~Draft"` in the copy | 71 passed, 0 failed, 19 s | Passed (Windows). No live or paid drafts |
| Interface unit tests | `npm test` in the copy's `ui/` | Boundaries check passed; 45 files, 733 passed | Passed (Windows) |
| .NET mutations | One change at a time in the copy, rebuilt, the related tests run, file restored | M1 skipped sections counted toward the 8 MB scan → caught. M2 every header ends a section (type change loses its first half) → **survived**. M3 sections mapped by position, not header → caught by 4 tests. M4 file list unbounded → caught. M5 no cancel check before `DraftReady` → caught. M6 tab freed after the event → **survived 3 of 3 runs**. M7 the old exception filter → caught. M8 login shell `PATH` ignored → caught. M9 program folder not first → caught by 3 tests | See re-verification and ANALYSIS-028 |
| Interface mutations | Same method, `ng test --watch=false` | U1 "text changed while it ran" check removed → caught. U2 a result after Cancel used → caught | The two central store rules have tests that can fail |
| Patch without paths: cost | Disposable repository (isolated git configuration, git 2.51.0.windows.2): a 30 MB `linguist-generated` file and an 8 MB `package-lock.json`, every 7th line changed, plus a 1-line change in `small.txt`. Three runs each of the patch read with and without a pathspec | Without paths: 43.5 MB of patch in 6.3–7.3 s. With the one candidate path: 117 bytes in 0.11–0.12 s. With `-c core.bigFileThreshold=4m` and no paths: both big files appear as `Binary files ... differ`, 127 ms | Measured; ANALYSIS-021 |
| Patch without paths: unmerged entries | Disposable repository in a merge conflict on `z.txt`, with `a.txt` staged | `git diff --cached` without paths prints `* Unmerged path z.txt` straight after `a.txt`'s hunk, with no `diff --git` header of its own | Measured; ANALYSIS-022 |
| Draft state per tab | Read `with-drafts.ts`, `app.store.ts`, `commit-box.ts` | Runs, messages and the message box are keyed by tab; tab switch keeps them, tab close forgets them (`applyTabList` → `forgetDrafts`) and the server cancels; an event of an older draft is ignored by `runOf`; a result before the start's answer is accepted | Sound. Reconnect gap in ANALYSIS-024 |
| "Text changed while it ran" | Read `startDraft`, `applyDraftReady`; U1 | The box's summary and description at start are the baseline; the draft fills the box only if they are unchanged, otherwise a message says why | Sound; tested |
| Replace question | Read `requestDraft` | Asked before the start when the box holds text; Cancel keeps the text; the confirmed draft then follows the same baseline rule | Matches the spec |
| Cancel races | Read `cancelDraft`, `startDraft`, `DraftManager.CancelAsync`, `ActiveDraft.Cancel` | Cancel before the start's answer is sent when the answer arrives; a 404 ends the run at once; `Cancel` on a disposed source is caught; the last race (cancel after the server's check, before it frees the tab) gives 204 and `DraftReady`, which the interface drops because the run is `cancelling` (U2) | Sound |
| Command panel | Read `actions.ts` | Draft and Cancel follow the commit box's rule but only with the working tree selected; client and instructions entries always | ANALYSIS-025 |
| Mascot precedence | Read `with-mascot.ts`, `mascot.html`, `mascot-art.html` | `problem` > `think` > napping > reading > searching > resting. In the question place `think` is kept, drawn without the lantern, which stays on the rail, so `docs/mascot.md` holds. One-shot reactions (ear perk, cap tip, shrug) briefly replace `think`, as for every base pose. The ticket is refused in calm mode, with reduced motion, during a problem, during a move and while the window is inactive. The ticket is not limited to the active tab | ANALYSIS-023 |
| Client checks | Read `DraftClientService`, `DraftManager.RunAsync`, `with-drafts.ts`, `draft-settings.ts` | After a failure, the server and the interface each refresh; after a refusal, the server's start and the interface each refresh; the settings dialog waits for a refresh before it can be edited | ANALYSIS-026 (cost is a hypothesis) |
| Step 6 patterns | Compare with `with-writes.ts`, `keyed.ts` | `put` and `drop`, `forget…` on tab close, per-tab message with Dismiss, the shared question dialog: reused. Small copies remain | ANALYSIS-027 |
| Test harness | Read `fake-client.mjs`, `fake-clients.ts`, `app.ts`, `playwright.config.ts`, `angular.json` and `tsconfig.app.json` inputs, the server's `UiInput` | The fakes live in the backend's disposable data folder and are prepended to the backend's `PATH` only in `e2e/app.ts`. Nothing under `e2e/` is in the Angular build or in the server's embedded assets. With one worker and one backend, every spec now finds the fakes first, so no spec can start a real client's `auth status` or `--version` (before Build 2, any spec that showed the commit box would have run the real ones from the developer's `PATH`). The drafts spec resets the choice and refreshes in `beforeEach`; the last drafts test leaves the default state. The launcher's script path is free text in the `.cmd` body, not on `cmd.exe`'s checked line | No finding. Each backend start now runs four fake processes the first time a commit box shows; small |
| Duplication with server | Compare `DraftText.Split` with `splitMessage` | The server splits the answer; the interface does not split again | No finding |

## Findings

### ANALYSIS-021: Without a pathspec, git diffs every list-only file in full; a large generated or lock file adds seconds, and the 8 MB read limit no longer bounds it

- Severity: suggestion
- Related task / requirement: 1.2, ANALYSIS-001's fix; "What a draft sends"
- Locations: `src/ZeusApps.Git.Core/Repositories/GitClient.cs` (`GitCommands.DiffDraft`, no paths); `src/ZeusApps.Git.Core/Drafts/DraftInput.cs:178-199` (skipped sections are read past before the scan count); `docs/architecture.md:353` ("Git's output is read at most 8 MB")
- Observation: before Build 2 the patch read named only the candidates, so git never diffed lock, generated or minified files. Now git diffs them in full and the reader reads past their sections with no limit. Measured on Windows: a staged change to a 30 MB generated file and an 8 MB lock file produced 43.5 MB of patch in 6.3–7.3 s, against 0.11–0.12 s for the same read limited to the one candidate. This time comes before the two-minute client limit, while the raccoon thinks. Cancel still works. The architecture sentence about the 8 MB read is no longer true for skipped sections. Ordinary lock file updates (hundreds of kB of patch) cost little.
- Proposed improvement and benefit: the PM chooses one of these.
  - Add `-c core.bigFileThreshold=<about 1 MB>` to `DiffDraft` only. Git then writes `Binary files … differ` for any file above it without diffing it (measured: 127 ms for the case above). That is one argument. Side effect: a candidate text file above the threshold, with a small change, is no longer shown whole and only its header line is sent. Such a file rarely fits the 100 kB budget anyway.
  - Or record a one-line known limitation ("a staged change to a very large generated or lock file adds the time git needs to diff it") and correct the architecture sentence to "candidate sections are read at most 8 MB".
- Behavior-preservation risks: with the threshold, records from `DiffList` still say text for such a file, while its section says binary. Keep the threshold on the patch read only, so the list's counts are unchanged.
- Evidence type: measured result (disposable repository, three runs each), source observation
- Verification / measurement plan: repeat the probe through `BuildAsync` with the chosen option; expect under 1 s, and the small file's diff still sent.
- Relationship: side effect of ANALYSIS-001's fix

### ANALYSIS-022: An unmerged path's line is appended to the previous file's diff

- Severity: suggestion
- Related task / requirement: 1.2, ANALYSIS-002's fix
- Locations: `src/ZeusApps.Git.Core/Drafts/DraftInput.cs:123-128` (summary says an unmerged path cannot move a diff), `:178-192`; neighbor `ui/src/app/state/with-drafts.ts` `draftReason` (Draft is offered during a merge while Commit says "Finishing a merge comes in a later version")
- Observation: unmerged records are dropped from the list, and the old pathspec kept them out of the patch. Without paths, git writes `* Unmerged path z.txt` with no `diff --git` header (measured). The reader is still inside the previous candidate's section, so that line is sent as part of `a.txt`'s diff and counted in its size. No diff moves, but the model sees a stray line in another file's diff. This only happens while a merge, rebase or cherry-pick has conflicts, which is also when Commit is unavailable.
- Proposed improvement and benefit: treat a line that starts with `* Unmerged path ` like a header: call `Finish()`, then set `current` and `lastHeader` to null. That is two lines. Alternatively, make Draft unavailable while an operation is in progress, as Commit is.
- Behavior-preservation risks: none for ordinary changes.
- Evidence type: measured result (git output in a disposable repository), source observation
- Verification / measurement plan: read the code; optionally a `DraftInputTests` case with a conflicted path after a staged file, where the staged file's diff does not contain `Unmerged`.
- Relationship: ANALYSIS-002

### ANALYSIS-023: The ticket reaction plays for a draft of another tab

- Severity: suggestion
- Related task / requirement: 2.3; mascot "Mascot during a draft"; design decision 7
- Locations: `ui/src/app/state/app.store.ts:367` (`if (store.applyDraftReady(draft)) store.showTicket();`); `ui/src/app/state/with-mascot.ts:92` (`drafting` follows the active tab), `:287`
- Observation: `think` is shown only while the active tab has a draft. The ticket, though, plays for any tab's ready draft. If the user starts a draft in tab A and switches to tab B, the raccoon rests in B and then holds a ticket out when A's box fills, although B's box is unchanged. The outside-change notice uses the opposite rule (`change.id !== store.activeId()` returns early).
- Proposed improvement and benefit: `if (store.applyDraftReady(draft) && draft.id === store.activeId()) store.showTicket();`. That is one condition, and `think` and the ticket then follow the same tab.
- Behavior-preservation risks: none. A draft that fills a background tab shows no reaction, as it showed no `think`.
- Evidence type: source observation
- Verification / measurement plan: read the code; the existing mascot unit tests still pass.
- Relationship: none

### ANALYSIS-024: After a reconnect, "Draft again" is refused while the server still runs the old draft

- Severity: suggestion
- Related task / requirement: 2.1; "Cancel and failures"
- Locations: `ui/src/app/state/with-drafts.ts:158-163` (`endDraftsAfterLostConnection`), `ui/src/app/state/app.store.ts:243`; `src/ZeusApps.Git.Server/Repositories/DraftManager.cs` (`StartAsync` → "A draft is already running in this tab.")
- Observation: when the live connection comes back, the interface ends every running draft with "The connection to the app was lost while the draft was made. Draft again." The server is not told and keeps the draft, which holds the tab until the client answers or the two-minute limit ends it. A Draft click in that time gets the 409 refusal, and no Cancel is shown, because the run is gone. Only a lost connection triggers this, for example after sleep, so it is rare.
- Proposed improvement and benefit: in `endDraftsAfterLostConnection`, for each run with a `draftId`, also call `void service.cancel(id, run.draftId).catch(() => {})`. That is one line. The message then holds, and the client process ends instead of running on unseen.
- Behavior-preservation risks: a draft that would have finished during the gap is cancelled instead. Its result was going to be dropped anyway.
- Evidence type: source observation
- Verification / measurement plan: unit test, if the developer wants one: after `endDraftsAfterLostConnection`, the fake service received a cancel for the run's ID.
- Relationship: none

### ANALYSIS-025: The command panel hides Cancel for a running draft unless the working tree is selected

- Severity: suggestion
- Related task / requirement: 2.2; "Draft a commit message" (command panel), "Cancel and failures"; `docs/mascot.md` (`think` is "always shown next to a Cancel button")
- Locations: `ui/src/app/layout/overlays/actions.ts:197-201`
- Observation: a draft keeps running when the user selects a commit in the graph, and the raccoon keeps thinking, because `drafting` follows the tab and not the view. In that view the commit box is not shown, and the command panel offers "Cancel the commit message draft" only with the working tree selected. So no Cancel is reachable until the user goes back to the working tree.
- Proposed improvement and benefit: offer `draft-cancel` whenever `store.activeDraftRunning()`. Keep the Draft entry under the working tree condition. That is a move of one line.
- Behavior-preservation risks: none.
- Evidence type: source observation
- Verification / measurement plan: read the code; `actions.spec.ts` still passes.
- Relationship: none

### ANALYSIS-026: The clients are checked twice after a failure or a refusal, and the settings dialog waits for a full check

- Severity: suggestion
- Related task / requirement: 2.1, 2.2; design decision 2 ("checked again when the user opens the commit box after a failure")
- Locations: `src/ZeusApps.Git.Server/Repositories/DraftManager.cs:155`, `:189`, `:203-206` (refresh after a failure, not awaited); `StartAsync` (refresh when the selected client is not usable); `ui/src/app/state/with-drafts.ts:121` (refresh after any refused start, including "already running"), `:146` (refresh after every failure); `ui/src/app/layout/draft-settings/draft-settings.ts:42-53` (`loaded` waits for `loadDraftClients(true)`); `src/ZeusApps.Git.Core/Drafts/DraftClientService.cs` (`RefreshAsync` is serialized by a semaphore, not shared)
- Observation: two mechanisms do one job. After a failed draft, the server starts a refresh and the interface asks for another with `refresh=true`, and the second waits for the first. Each refresh runs the sign-in check and `--version` for both clients, four processes. On macOS `Forget()` also asks the login shell again for each client not on the app's `PATH`, and a client found there needs a second shell for its `PATH`. A refusal is checked twice in the same way, and a 409 because a draft already runs triggers a check that cannot change anything. Separately, the dialog's textareas stay read-only and Save disabled until that refresh ends.
- Proposed improvement and benefit:
  - Keep the interface's refresh as the one mechanism. Delete the server's refresh after a failure (`refresh` and its block, about 6 lines).
  - In the dialog, start `loadDraftClients(true)` without making `loaded` wait for it. The client lines update when it answers.
  - Optionally, skip the interface's refresh after a refusal, because the server's start has just refreshed when the client was not usable.
- Behavior-preservation risks: the server's cached state after a failure then changes only when the interface asks. The interface always asks after a failure, so the box's reason is still fresh.
- Evidence type: source observation (duplication); performance hypothesis (time of the extra checks, not measured, because that would start the real clients)
- Verification / measurement plan: QA can time `GET /api/draft/clients?refresh=true` once on Windows with the real clients. Repeat on the Mac checklist, where the login shell is involved.
- Relationship: none

### ANALYSIS-027: Small copies in the interface: an unused staged count, a second running check and a copied error helper

- Severity: suggestion
- Related task / requirement: 2.1
- Locations: `ui/src/app/state/app.store.ts:48`, `:60` (`activeStagedCount` is never used); `ui/src/app/layout/details-panel/commit-box.ts:32-35` (its own `staged`, the same rule as `stagedCount`), `:46` (`drafting` repeats `store.activeDraftRunning`); `ui/src/app/state/with-drafts.ts:35` and `ui/src/app/state/with-writes.ts:100` (the same `errorText`)
- Observation: one rule ("staged files of the tab") is written twice, and one of the two copies is unused. The running check exists in the store and again in the commit box. `errorText` is copied word for word.
- Proposed improvement and benefit: in the commit box, use `store.activeStagedCount` for `staged` and `store.activeDraftRunning` for `drafting`. Export `errorText` from one module. This removes about 6 lines and leaves one copy of each rule. `with-mascot.ts:92` has to keep its own check, because that feature comes before the store's computed values.
- Behavior-preservation risks: none.
- Evidence type: source observation (grep across `ui/src/app`)
- Verification / measurement plan: `npm test`.
- Relationship: none

### ANALYSIS-028: One new server test cannot fail

- Severity: suggestion
- Related task / requirement: ANALYSIS-004's fix; project facts "Tests"
- Locations: `tests/ZeusApps.Git.Tests/DraftEndpointTests.cs` (`The_tab_is_free_when_the_final_event_arrives`)
- Observation: with the tab freed after the event instead of before it (mutation M6), the test passed in 3 of 3 runs. The server frees the tab right after `SendAsync` returns. The browser-side client then still has to receive the event, parse it and send a new HTTP request, which always takes longer. The ordering is correct by reading, and five drafts in a row are already covered by the other endpoint tests.
- Proposed improvement and benefit: delete the test (about 14 lines). It checks nothing that the others do not.
- Behavior-preservation risks: none. The order stays documented in `docs/architecture.md` and in the method's summary.
- Evidence type: measured result (mutation, 3 runs)
- Verification / measurement plan: none.
- Relationship: ANALYSIS-004

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `head=92a4102 … diff=1597715221d6 untracked=12/d9585b58c3a7` | `DiffDraft` takes no paths, so the command line has a fixed length. The 1,100-file test with long paths (about 88,000 characters of paths) passes. M1 and M3 were caught. Skipped sections no longer count toward the scan limit | Verified. Side effects: ANALYSIS-021 (measured cost of diffing list-only files) and ANALYSIS-022 (unmerged line) |
| ANALYSIS-002 | same | Sections map to records by the exact header `diff --git a/<old or path> b/<path>`, which also handles names that contain ` b/`. Consecutive identical headers continue one entry (type change). The type change and copy-of-a-list-only-file tests pass. M3 (positional mapping) failed 4 tests. M2 survived: the type-change test does not notice if the deletion half is dropped. The acceptance in Analysis 1 (later files' diffs sent, `Partial` false) is met | Verified. The continuation clause has no test that can fail; information only, no fix round requested |
| ANALYSIS-003 | same | Read: on macOS the child's `PATH` is the program's own folder first, then the login shell's `PATH` when the shell found the program, otherwise the app's `PATH`. Windows is unchanged. The folder is taken from the unresolved path, so npm's symlinked launchers get the folder where Homebrew's or nvm's `node` sits. The sign-in check and the draft both receive it. Injected tests on Windows: M8 and M9 caught. Remaining Mac items: a login shell without `-i` does not read `.zshrc`, so nvm set up only there is still not found. A client found through the shell now costs two shell runs (up to 5 s each). With fish, `"$PATH"` is joined with spaces, so only the program's folder is usable, which is enough for `node` | Verified by reading and injected tests. **Not tried on a Mac**; the Mac checklist items in the ledger still apply |
| ANALYSIS-004 (with QA-001) | same | Every exception now ends in one event (M7 caught), with an app message and no exception text. The cancel check before `DraftReady` works (M5 caught). The tab is freed before the event (order correct by reading; its test cannot fail, ANALYSIS-028). The documentation is corrected. A cancel that slips in after that check gives 204 and `DraftReady`, and the interface drops that event (U2 caught) | Verified |
| ANALYSIS-008 | same | `RawArguments` is `internal init`, and the summary of `ProcessRequest` names the exception. `.bat` is gone from `ResolvedProgram`'s summary, and the impossible `"` check is gone. The build has 0 warnings | Verified |
| ANALYSIS-009 | same | The file list is limited to half the budget (50 kB). The names of files whose diff is sent are always listed. The rest are summarized as "and N more files (+A -R lines)". The 1,100-file test asserts the list's size (M4 caught). The whole input is then at most about 100 kB of diff, about 50 kB of list (more only if hundreds of tiny diffs fit), 8 kB of instructions and the prompt | Verified. The ledger's wording "within the 100 kB budget" is met as a separate 50 kB share next to the diff's 100 kB, not inside it; the spec limits only the diff |

## Assessment and limitations

The interface keeps draft state per tab in the step 6 style. The two central rules are sound and have tests that can fail: a draft never replaces text that changed while it ran, and a result after Cancel is dropped. Each Build 2 fix of a recheck finding is in place. ANALYSIS-003 is verified only by reading and injected tests. Parity holds in the interface: nothing there depends on the client beyond its name and the backend's words. The test harness keeps the fakes out of the shipped app. It also stops the browser suite from running the developer's real clients' status checks.

The eight new findings are all suggestions and none blocks the trial:

- ANALYSIS-021 is the only measured cost. It needs a decision: one git option, or a known limitation and a corrected sentence in the documentation.
- ANALYSIS-023, 024 and 025 are one-line interface fixes.
- ANALYSIS-022, 026, 027 and 028 are small simplifications.

Not performed:

- No browser suite and no live or paid drafts.
- No macOS run.
- The cost of the doubled client checks (ANALYSIS-026) was not measured, because that would start the real clients.
- No format check, which QA runs on the same target.

Environment limitation (Windows): `global.json` pins SDK 10.0.115 with roll-forward disabled, and that SDK is not installed now; 10.0.116 is. `dotnet` fails in the worktree, so the required build and tests cannot run there as the repository stands. This analysis built and tested a disposable copy whose `global.json` named 10.0.116. The PM should decide whether to update the pin. The change is outside this target.

Process note: the first copy for this analysis was extracted by mistake into an existing folder of another agent in the session's shared scratch folder. No file in that folder had the same path as a copied file. The copied files were removed again by their list, which left that folder as it was. All later work used a folder of its own, which was removed at the end. The link to the interface's `node_modules` was removed before the folder, and the worktree's `node_modules` was checked afterwards and is unchanged. Probes used disposable repositories with git configuration isolated from the user's.
