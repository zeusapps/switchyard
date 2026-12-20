# Analysis report: working-tree-follow-ups / Analysis 1 (milestone, Build 1)

## Review target

- Reviewer / role: Analysis 1 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, subagent in auto mode, claude-opus-5-5 (role default)
- Date: 2026-12-20T16:02Z
- Change root / assignment: `openspec/changes/working-tree-follow-ups` / Analysis 1
- Task and requirement references: tasks 1.1–1.4, 2.1–2.3 ([tasks.md](../tasks.md)); design decisions 1–6 ([design.md](../design.md)); [stashing](../specs/stashing/spec.md), [staging](../specs/staging/spec.md), [committing](../specs/committing/spec.md) deltas
- Scope and relevant neighboring paths: the diff against `5cdbefd` in `src`, `tests`, `ui`; neighbours read: `src/ZeusApps.Git.Core/Repositories/{IndexCopy,UntrackedFiles,ChangeReader}.cs`, `DraftClients.cs` adapters, `ui/src/app/state/with-changes.ts`, `docs/roadmaps/v1.md` shared decisions 9 and 12
- Baseline commit: `5cdbefd`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline 5cdbefd -Paths src tests ui` → tracked diff SHA-256 `d9e48b4e5638e627…`, untracked `src/ZeusApps.Git.Core/Drafts/StashDraftPrompt.md` (`fd2bb71a…`), `ui/e2e/working-tree-follow-ups.spec.ts` (`9659272c…`), `ui/src/app/layout/overlays/prompt.spec.ts` (`63a7582f…`); `Summary: head=5cdbefd baseline=5cdbefd files=39 diff=d9e48b4e5638 untracked=3/a846de5bff5b`
- Before/after identity: after the analysis the same command printed `Summary: head=5cdbefd baseline=5cdbefd files=39 diff=d9e48b4e5638 untracked=3/a846de5bff5b`. They match. No unexpected mutation.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Parity (decision 9, AGENTS.md) | Inspection of `DraftManager.RunAsync`, `DraftClients.cs` adapters, `DraftEndpoints` | Kind is chosen only for the input builder, the answer parsing and one failure sentence. Both adapters are kind-agnostic (`DraftArguments` are fixed, no commit-specific text). The same `DraftRunner`, temporary folder, limit and Cancel serve both kinds | No client-specific behaviour in the stash path. No finding |
| Stash input builder | Inspection of `DraftInput.cs` 77–216, compared with `BuildAsync`, `ChangeReader`, `UntrackedFiles`; disposable git probe (git 2.51.0.windows.2) | Tracked part reuses `ReadWholeFilesAsync` through a private `IndexCopy` (correct: `git diff HEAD` would otherwise refresh the real index). Untracked part is a second, hand-made patch path | ANALYSIS-001, ANALYSIS-002, ANALYSIS-003 |
| `GitClient.RunStreamingAsync` `extraEnvironment` | Inspection of `GitClient.cs` 21–71 and every caller | `Merge` builds a new dictionary per call and never mutates the client's base environment; `null` returns the base unchanged, as before. Only `BuildStashAsync` passes the index copy; `BuildAsync` passes `null` | Isolated, no leak into other calls. No finding |
| DraftManager kind handling, 72-character cut | Inspection of `DraftManager.cs` 74–193, `DraftEndpoints.cs` 83–99, `DraftText.StashLine` | Unknown kind gives 400; stash ignores `amend`; `StashLine` takes the first non-empty line and cuts at the last space at or before index 72, else hard-cuts at 72; result is always ≤ 72 | Correct. No finding |
| Discard all | Inspection of `actions.ts` `discardAll`, `file-list.ts` `runDiscardAll`, `with-changes.ts` `writable`/`groupsOf`, `details-panel.ts` | Conflicted files are a separate group and also filtered by `writable`; unchanged listing rows filtered by `writable`; the confirmation lists from `entries`, the same array sent in one `writeFiles(id, "discard", entries, "unstaged")` | Never sends conflicted paths; one write. No finding |
| Interface architecture (shared decision 12) | Inspection of store features and services | Stash draft state is added to the existing `withDrafts` feature (no new feature); HTTP stays in `DraftService.start(kind)`; `FileList` stays presentational (emits `act` with `all`); `Prompt` reads the store and calls its methods | Conforms. No finding |
| Prompt draft lifecycle | Inspection of `prompt.ts`, `with-drafts.ts`, `with-mascot.ts`, `app.store.ts` | Close during draft: `DestroyRef` → `endStashDraft` → `cancelDraft` marks `cancelling`, a late ready is dropped. Stale results: `stashDrafts` keyed by tab, cleared at open and close, `runOf` matches `draftId`. Gap: the one-run-per-tab slot is shared by both kinds, and the prompt does not know about a running commit draft | ANALYSIS-004 |
| Commit box CSS | Inspection of `commit-box.scss`, `commit-box.html`, browser spec 285–339 | `container-type: inline-size` is on `.commit-box`, inside the host; `@container (max-width: 300px)` hides only `kbd`; `aria-keyshortcuts` keeps the shortcut accessible; buttons wrap and are `nowrap`/`max-width: 100%`. The browser spec checks boxes, not pixels, at the minimum and four wider widths | Sound. No finding |
| Test quality | Inspection of new and changed .NET, unit and browser tests against "one test per behavior" | Several behaviours are tested again through a second layer, partly because tasks 1.3, 2.1 and 2.2 name both layers | ANALYSIS-005 |
| Performance | Source observation only | Untracked files read in full twice and after the budget is spent | ANALYSIS-002 (hypothesis, not measured) |
| Builds, tests, browser runs | Not run | QA runs them concurrently, per the assignment | Not performed by design |

### Probe (disposable repositories in the session scratch folder, isolated from global and system configuration, removed afterwards)

1. Private index copy plus `git add -N -- <untracked paths>`, then `git diff --raw --numstat -M -C HEAD` and the patch with the same copy. The untracked `.gitignore`, `fresh.txt`, `data.bin` (NUL bytes) and `latin1.txt` (byte `0xE9`) came out as `A` records with git's own numstat (`-	-` for the binary file) and git's own new-file patches. The binary file appeared as `Binary files /dev/null and b/data.bin differ`, and the non-UTF-8 line came through as bytes, as for a tracked file. The ignored file was left out. The real `.git/index` hash was unchanged. One loose object was added to the repository: the empty blob `e69de29…` that intent-to-add records.
2. The same, with `GIT_OBJECT_DIRECTORY=<temp folder>` and `GIT_ALTERNATE_OBJECT_DIRECTORIES=<repo objects>` for the `add -N` call only, paths passed through `--pathspec-from-file=- --pathspec-file-nul`. The repository's object count stayed at 3, one object went to the temporary folder, and `git diff --numstat HEAD` with the copy (and without the temporary object folder) listed `1 0 fresh.txt`.

## Findings

### ANALYSIS-001: The stash input has a second, hand-made diff path for untracked files that disagrees with git's own rules

- Severity: suggestion
- Related task / requirement: task 1.2; design decision 2; stashing "Stash drafts follow the commit draft rules" ("the same limits on large changes")
- Locations: `src/ZeusApps.Git.Core/Drafts/DraftInput.cs` 37–38 (`MaximumUntracked`), 93–117 (untracked loop and second budget counter), 122–143 (`DescribeUntracked`), 145–188 (`NewFileDiff`) at `5cdbefd` plus the uncommitted build
- Observation: tracked changes go through git's patch and `ReadWholeFilesAsync`. Untracked files go through about 95 lines of their own: a `DiffRecord` made by hand, a hand-written new-file patch, a strict UTF-8 decoder, a 5 MB "too large" check, a 1,000-file cap and a second budget counter. The two paths disagree:
  - An untracked symbolic link gets `UntrackedFiles.Describe`'s 1 line and no list-only reason, but `NewFileDiff` returns null for links. It is listed as `[not shown: diff too large]` and the input says "The diff is partial". Git shows the link target.
  - An untracked text file that is not valid UTF-8 (a legacy code page) throws in the strict decoder, with the same false "partial / too large" result. The commit path decodes git's output leniently and sends it.
  - A file over 5 MB gets a third label, `[listed only: too large]`, that the commit path does not have.
  The effect is limited to the wording of the client's input, since `Partial` is not shown in the interface.
- Proposed improvement and benefit: Option A, measured in the probe, is to let git describe the untracked files. In the same `IndexCopy`, run `ls-files --others --exclude-standard -z` and pipe it into `add -N --pathspec-from-file=- --pathspec-file-nul`, with `GIT_OBJECT_DIRECTORY` set to a temporary folder and `GIT_ALTERNATE_OBJECT_DIRECTORIES` to the repository's objects so that nothing is written to the repository. After that, the existing `DiffList(["HEAD"])` and `ReadWholeFilesAsync` see untracked files as ordinary `A` records. `DescribeUntracked`, `NewFileDiff`, the second budget loop, `MaximumUntracked` and the "too large" label go away, which is about 95 lines removed and about 10 added. Binary, symlink, encoding, rename/copy detection, generated-attribute and scan-limit handling then come from the code the commit draft already uses, and the stash input builder becomes `BuildAsync` with different revisions plus a different assembly. Option B is the minimal fix if the orchestrator prefers to keep the path: decode untracked text with the lenient `UTF8Encoding(false)` the commit path uses, and give a symbolic link the list-only reason "symbolic link" (or its target as content). That is about 3 lines.
- Behavior-preservation risks: Option A adds one git process and needs `IndexCopy` to own a temporary object folder (create and delete with the index copy). `-M -C` may then pair an untracked file with a deleted tracked one as a rename, which is git's view and arguably better. Order changes from "tracked first, then untracked" to git's path order, so the budget goes to files in path order, as it does for commit drafts. An embedded repository folder (`sub/`) is today filtered out. With `add -N` it would need the same filter, which `ls-files` output already allows. The existing tests in `DraftInputTests` (stash cases) should pass unchanged, except the exact hunk text of `fresh.txt`, which git writes identically.
- Evidence type: source observation; probe for option A (see Analysis performed)
- Verification / measurement plan: the four existing stash `DraftInputTests` pass unchanged. One run with an untracked non-UTF-8 file shows its lines instead of "partial". `git count-objects` before and after a stash draft is unchanged.
- Relationship: ANALYSIS-002 and ANALYSIS-003 shrink or disappear with option A

### ANALYSIS-002: Untracked files are read in full twice, and still after the budget is spent

- Severity: suggestion
- Related task / requirement: task 1.2; design "Risks / Trade-offs" (untracked files large or many)
- Locations: `src/ZeusApps.Git.Core/Drafts/DraftInput.cs` 101 (`DescribeUntracked` → `UntrackedFiles.Describe` streams each file to count lines), 107–116 (`NewFileDiff` → `File.ReadAllBytes`), 150–157
- Observation: each of up to 1,000 untracked files of up to 5 MB is streamed once to count lines and read again whole into memory to build its patch. The second read happens for every remaining file even when `used` already equals the 100 kB budget. In that case the patch is built and then thrown away.
- Proposed improvement and benefit: with option A of ANALYSIS-001 this goes away, because git's patch is streamed and bounded by `ScanLimitBytes`. If the path stays, skip `NewFileDiff` when the file's length is larger than `budgetBytes - used`, since a patch is never shorter than its file. That is a one-line check that bounds the extra reading to what can still be sent.
- Behavior-preservation risks: none for what is sent, because a file that cannot fit is already dropped.
- Evidence type: performance hypothesis, not measured. The single user rarely has many large untracked, non-ignored files.
- Verification / measurement plan: if wanted, time `BuildStashAsync` on a disposable repository with 200 untracked 1 MB text files before and after the check. Do not add a benchmark.
- Relationship: subsumed by ANALYSIS-001 option A

### ANALYSIS-003: `AssembleStash` copies `Assemble`

- Severity: suggestion
- Related task / requirement: task 1.2; design non-goal "no draft-anything framework" (the proposal stays within it)
- Locations: `src/ZeusApps.Git.Core/Drafts/DraftInput.cs` 190–216 and 418–453
- Observation: the stash assembly repeats the commit assembly's structure: the partial rule, the "The diff is partial: …" sentence (with one word changed), `Files:`, `AppendFileList`, the diff fence loop and the `DraftInput` construction. Only the prompt, the optional instruction/branch/subject sections, the heading and the fence tag differ.
- Proposed improvement and benefit: one private `AppendChanges(text, heading, tag, entries, shown, listBudget, extraListLine)` used by both, so the partial rule and its sentence exist once. About 15 lines removed.
- Behavior-preservation risks: the exact input text of both kinds. The existing `DraftInputTests` assert on it.
- Evidence type: source observation
- Verification / measurement plan: the existing commit and stash `DraftInputTests` pass unchanged.
- Relationship: with option A of ANALYSIS-001, the skipped-untracked line disappears and the two assemblies differ only in their header sections

### ANALYSIS-004: While a commit draft runs, the stash prompt's Draft is enabled but does nothing, and the prompt's raccoon thinks for the commit draft

- Severity: warning
- Related task / requirement: task 2.2; design decision 1 (one draft per tab, shared); stashing "Draft a stash message"
- Locations: `ui/src/app/state/with-drafts.ts` 42–46 (`stashDraftReason`), 162–163 (`start` returns when any run exists); `ui/src/app/state/app.store.ts` 74–77 (`activeStashDraftReason`); `ui/src/app/layout/overlays/prompt.ts` 46–49, 168–174; `ui/src/app/state/with-mascot.ts` 121, 181
- Observation: the server and the store keep one draft per tab, whatever the kind. That is intended and is tested ("keeps one run per tab, whatever the kind"). The commit box tells the user "You can keep working" while it drafts, so the user can open Stash with a message during a commit draft. In that prompt:
  - `drafting()` is false, because the run's kind is `commit`.
  - `activeStashDraftReason` is null, because it knows only changes and clients.
  - Draft is therefore enabled, and a click reaches `start`, which returns silently because a run exists. There is no message and no state change.
  - At the same time `with-mascot`'s `drafting()` counts runs of any kind, so `_mascotQuestion` places the thinking raccoon in the prompt as if its own draft ran.
- Proposed improvement and benefit: give `stashDraftReason` the running state, for example `running: store.draftRuns()[id]?.kind === "commit"` → "A commit message draft is running in this tab.", and make the prompt condition in `_mascotQuestion` require a stash run, as `prompt.drafting()` does. That is about 4 lines. Draft then says why it is unavailable instead of failing silently, and the raccoon matches the prompt.
- Behavior-preservation risks: the commit box keeps its own rule. The order of reasons in `stashDraftReason` (nothing to stash first) needs to stay as tested.
- Evidence type: source observation (store and component logic). Not reproduced in a browser, because browser runs were reserved to QA.
- Verification / measurement plan: one `stashDraftReason` unit case for a running commit draft, and one `with-mascot` case: a prompt that drafts plus a commit run gives no question place.
- Relationship: none

### ANALYSIS-005: Several new tests check the same behaviour again through another layer

- Severity: suggestion
- Related task / requirement: tasks 1.3, 1.4, 2.1, 2.2; project facts "Tests: one test per behavior"
- Locations:
  - `tests/ZeusApps.Git.Tests/DraftEndpointTests.cs`: about 399–436 (`A_stash_draft_can_be_cancelled_fails_with_a_short_message_and_times_out`) against 63–110 (the commit cancel, failure and time-limit tests).
  - `ui/e2e/working-tree-follow-ups.spec.ts` 64–83 ("keeps what is staged") and 85–102 ("leaves a conflicted file alone") against `tests/ZeusApps.Git.Tests/StagingFilesTests.cs` (the new one-request discard test) and `ui/src/app/layout/overlays/actions.spec.ts` ("leaves out conflicted and staged entries").
  - `ui/e2e/working-tree-follow-ups.spec.ts` 241–255 against `ui/src/app/layout/overlays/prompt.spec.ts` 60 (the replace question).
- Observation:
  - Cancel, client failure and the time limit live in `DraftRunner` and `DraftManager` and do not depend on the kind. The stash test starts three app hosts, including a 500 ms limit run, to re-prove policy that the commit tests already prove. The kind-specific parts (stash input, stash line) are already covered by the first stash endpoint theory and the `DraftText` and `DraftInput` tests.
  - The server's discard rule (staged parts kept, untracked deleted, conflicts untouched) is proved by the new .NET test. Two browser tests prove it again with real git, and the "what is sent" part is also in the unit test.
  - The replace question is proved in the unit spec and again in the browser.
  The tasks name both layers, which led to this.
- Proposed improvement and benefit: keep one test per behaviour. Drop the stash cancel, failure and time-limit endpoint test (or keep only its cancel part if the orchestrator wants a kind-specific cancel). Keep one browser Discard all test for the end-to-end path (confirm, new file deleted) and fold "staged part kept" into it as one assertion instead of a separate repository. Drop the browser replace-question test or the unit one. This saves about 3 app startups in .NET and 2–3 browser tests per run, which matters given the limited test load the user asked for.
- Behavior-preservation risks: none for the product. Coverage of the dropped paths stays in the other layer.
- Evidence type: source observation
- Verification / measurement plan: none needed beyond the suites passing. The orchestrator decides whether the task wording ("unit tests and browser specs") requires both.
- Relationship: none

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| none | — | — | not applicable (first analysis) |

## Assessment and limitations

The build follows the design closely. The stash draft is a second kind on the existing endpoint and runner, with no client-specific code, so Claude Code and Codex parity holds by construction. `extraEnvironment` is isolated per call. Discard all sends one write built from the same list it shows, with conflicted and unchanged rows excluded. The interface keeps stash draft state in the existing drafts feature and HTTP in `DraftService`. The commit box's container query is scoped to the box and hides only the key hints.

The main simplification opportunity is ANALYSIS-001: the untracked half of the stash input re-implements what git already does on the private index copy, and it reports symlinks and non-UTF-8 files falsely as "too large". A probe showed that git can do it on the same copy without writing to the repository. ANALYSIS-004 is the one user-visible gap: an enabled Draft button that silently does nothing while a commit draft runs in the same tab.

Not performed: builds, .NET, unit and browser runs (reserved to QA by the assignment), and any timing measurement (ANALYSIS-002 is a hypothesis). Parity was judged by inspection and the existing fake-client tests; no real client was called. Unexpected writes: none. The only files written are this report and disposable probe repositories in the session scratch folder, which were deleted. The tree's pre-existing modification of `reports/findings.md` belongs to the orchestrator and was not touched.
