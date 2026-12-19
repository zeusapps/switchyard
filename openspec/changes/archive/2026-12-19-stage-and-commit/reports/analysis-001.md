# Analysis report: stage-and-commit / Analysis 1 (milestone 1)

## Review target

- Reviewer / role: code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code (version not exposed to the subagent) / auto mode / `claude-opus-5-5`
- Date: 2026-12-18 (UTC)
- Change root / assignment: `openspec/changes/stage-and-commit` / Analysis 1, milestone review of task group 1
- Task and requirement references: tasks 1.1 to 1.4; [design](../design.md) decisions 1 to 5; [staging](../specs/staging/spec.md), [committing](../specs/committing/spec.md) and [changed-files](../specs/changed-files/spec.md) deltas; ledger section "Build 1" in [findings](findings.md)
- Scope and relevant neighboring paths: `src/ZeusApps.Git.Core/Repositories/{PatchBuilder,RepositoryWriter,WriteRefusedException,OpenRepository,GitClient,FileDiffReader,PatchParser}.cs`, `src/ZeusApps.Git.Server/Repositories/{WriteEndpoints,RepositoryTab,ChangeEndpoints,RepositoryEndpoints,RepositoryManager}.cs`, `src/ZeusApps.Git.Server/LocalServer.cs`, `ui/src/app/core/repository-types.ts`, the five new test files (names only)
- Baseline commit: `11cc17d`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline 11cc17d -Paths docs,scripts,src,tests,ui` → HEAD `11cc17da1a72`, 7 modified and 9 untracked files, tracked diff `62da08a7a626…`, summary `head=11cc17d baseline=11cc17d files=16 diff=62da08a7a626 untracked=9/b1da19fbbe18` (matches the assignment)
- Before/after identity: the same command afterwards gave the same summary line. No unexpected mutation.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Patch building | Property probe: a copy of `PatchBuilder` (without `PatchGuard`) compiled in a disposable project outside the worktree. Random files of up to 9 lines with LF, CRLF and mixed endings and optional missing final newlines. Every non-empty choice of changed lines (or 30 random choices), both directions, applied with real `git apply`, and the result compared with the expected multiset of lines. | Missing final newlines allowed: 2373 correct, 0 refused by git, **177 wrong content**. All final newlines present: 2136 correct, 0 wrong. | All recounts, pairings and endings were correct. Every failure involves the no-final-newline marker, see ANALYSIS-001. |
| Patch building | Disposable repositories, isolated git configuration (`GIT_CONFIG_GLOBAL` at an empty file, `GIT_CONFIG_NOSYSTEM=1`, `GIT_CEILING_DIRECTORIES`) | Reproductions for ANALYSIS-001, 002 and 003. A line discard with `core.autocrlf=true` kept CRLF. | Findings 001 to 003. CRLF under autocrlf is fine. |
| Queue and refresh | Source inspection of `OpenRepository.WriteAsync`, `WaitForWritesAsync`, `RepositoryTab.CheckAsync`/`CheckCoreAsync`, `MarkReady`, `RepositoryManager.PublishAsync` | Lock order is always `writing` → `refreshing`, and nothing takes `writing` while it holds `refreshing` or `loading`. Watcher checks and `AfterWrite` exclude each other through `writing`. | No deadlock, and no write escapes the queue. See the assessment for the notes on cancellation, exceptions and `ownWrite`. |
| Discard safety | Inspection, plus a probe of `ls-files --others` on an untracked nested repository | `nested/` is listed and reaches `DeleteUntracked` | ANALYSIS-006. The untracked, ignored, link and containment checks are sound. |
| Unstage before first commit | Probe of `git rm --cached -q`, `git reset -q --` and `git restore --staged` on an unborn branch, and of `git reset -q --` with `HEAD` (including a rename) | `rm --cached` refuses a file that was staged and then edited. `reset` works in both cases with exit code 0. | ANALYSIS-004 |
| Commit | Probe of `-F -` cleanup. Probe of `log -1 --format=%B` with `log.showSignature=true` on a commit signed with a throwaway SSH key. Inspection of in-progress detection. | `#` lines are kept (git's `whitespace` default for `-F`). The signature check line leaks into the last message. `GitFolder` is `--absolute-git-dir`, which is per worktree. | ANALYSIS-005 and ANALYSIS-007. In-progress detection is correct for linked worktrees. |
| Duplication / architecture | Comparison with `GitCommands`, `PatchParser`, `ChangeEndpoints`, `WriteEndpoints` | Two parsers of one diff, and a local copy of the `log` options | ANALYSIS-005 and ANALYSIS-008 |
| Error mapping and docs | Design and spec compared with the code | Mismatches on 400/409, cleanup and the time record | ANALYSIS-007 |
| Form content type 404 | Source inspection of `LocalServer.cs:228`. Context7 `/dotnet/aspnetcore` shows that a minimal API handler answers 415 itself. The route-level accepts policy is framework knowledge and was not measured. | See the assessment | No finding |
| Builds and suites | Not run, by assignment (QA 1 runs them) | n/a | n/a |

## Findings

### ANALYSIS-001: A missing final newline that is not chosen joins two lines; discard rewrites the working tree and stage rewrites the index

- Severity: critical
- Related task / requirement: 1.3; staging "Staging hunks and lines" ("Lines that are not chosen SHALL stay as they are"), "Discarding changes"
- Locations: `src/ZeusApps.Git.Core/Repositories/PatchBuilder.cs:114-127` (roles), `:207-217` (the marker is written after any line that carried it)
- Observation: when the line that carries `\ No newline at end of file` becomes context, or stays removed or added, while a later item of the patch sits on the same side, the builder still writes the marker in the middle of the hunk. Git does **not** refuse this patch. It applies it and joins the marked line with the next one. Reproduced with the copied builder and real `git apply` in a disposable repository:
  - Committed `a\nb` with no final newline. The user appends `c`, so the working tree is `a\nb\nc\n` and the diff is ` a`, `-b`, marker, `+b`, `+c`. Staging only `+c` gives exit 0, and the index becomes `a\nbc\n`.
  - Same base, working tree `a\nB\nc\n`. Discarding only the edit (`-b`, `+B`) and keeping `c` gives exit 0, and the **working tree** becomes `a\nbc\n`. The user's line `c` is now part of another line, and nothing can restore the edited file.
  - In the property probe, all 177 wrong results were of this kind, in both directions. This also answers the developer's open note: the layout is not refused by git, it corrupts the file. Adding a line to a file without a final newline is common (several Windows tools write files that way).
- Proposed improvement and benefit: in `WriteHunks`, after the items are known, refuse the write when an item with `NoNewline` has a later item on a side it belongs to. Context belongs to both sides, a removed line to the old side, an added line to the new side. Use `WriteRefusedException` with a sentence such as "Choose the change at the end of the file too". This takes about ten lines. Automatically including the paired change would also work, but adds rules.
- Behavior-preservation risks: choices that are valid today keep their patch. Only the layouts that corrupt files become refusals.
- Evidence type: measured result (disposable repository and property probe)
- Verification / measurement plan: a real-git test of the first example (stage only `+c`) expecting a refusal and an unchanged index, and one of the discard example expecting an unchanged working tree.
- Relationship: replaces the ledger's open question "a rare no-final-newline layout that git refuses".

### ANALYSIS-002: A mode change rides along with chosen lines

- Severity: warning
- Related task / requirement: 1.3; staging "Lines that are not chosen SHALL stay as they are"; spec "for a change of mode or type only" (lines are refused only when the mode is the only change)
- Locations: `src/ZeusApps.Git.Core/Repositories/PatchBuilder.cs:129-134` (header copied whole), `:300-308` (header parse)
- Observation: the patch header keeps git's `old mode` and `new mode` lines. Probe: a committed `100644` file got two added lines and `update-index --chmod=+x`, all staged. Unstaging one added line with the builder's patch (`apply --cached --reverse`) also put the index back to `100644`. On Windows, `core.filemode=false` means the working tree has no executable bit, so the staged `+x` is lost and has to be set again by hand. On macOS, staging lines also stages a mode change of the working tree, and discarding lines resets it.
- Proposed improvement and benefit: drop `old mode ` and `new mode ` lines from the header in `Build`, next to `ModifyHeader`. A mode change then stays a file-level action. This takes about four lines.
- Behavior-preservation risks: new-file and deleted-file headers keep their mode, so creation and deletion are unchanged.
- Evidence type: measured result
- Verification / measurement plan: a real-git test that unstages one line of a file with a staged `--chmod=+x` and checks that the index mode stays `100755`.

### ANALYSIS-003: Diff reads take the user's prefix settings, so a line patch can land in another file

- Severity: warning
- Related task / requirement: 1.3; design decision 4
- Locations: `src/ZeusApps.Git.Core/Repositories/GitClient.cs:143-147` (`DiffBase`), `:158-159` (`DiffPatch`); `RepositoryWriter.cs:194-196` (`git apply` with the default `-p1`)
- Observation: the diff read sets color, external diff and text conversion but not the path prefixes. With `diff.noprefix=true` in the user's configuration, the header reads `diff --git dir/x.txt dir/x.txt`, and `git apply` strips `dir/`. Probe: staging one line of `dir/x.txt` staged it into the top-level `x.txt` (`MM x.txt`, and `dir/x.txt` unchanged). A discard would change the working tree file of the other path. When no such file exists, git only fails. `diff.srcPrefix`/`diff.dstPrefix` have the same effect, while `diff.mnemonicPrefix` is harmless with `-p1`.
- Proposed improvement and benefit: add `--src-prefix=a/` and `--dst-prefix=b/` to `DiffBase` (every git version accepts them, unlike `--default-prefix`). `PatchParser` does not read the header, so the diff view is unaffected.
- Behavior-preservation risks: none for users with default settings. `ModifyHeader` already handles `b/` and quoted `"b/`.
- Evidence type: measured result
- Verification / measurement plan: a real-git test with `diff.noprefix=true` in the isolated configuration that stages a line of a file in a subfolder.

### ANALYSIS-004: Unstaging before the first commit fails for a file that was staged and then edited; one command covers both cases

- Severity: warning
- Related task / requirement: 1.2; staging "Staging files", scenario "Before the first commit"; design decision 3
- Locations: `src/ZeusApps.Git.Core/Repositories/RepositoryWriter.cs:59-67`
- Observation: on an unborn branch, `git rm --cached -q` refuses a file whose working tree differs from the index (`AM`), with "staged content different from both the file and the HEAD (use -f to force removal)". Staging and then editing is the usual state. `git reset -q -- <paths>` turned the same file untracked with its content kept, and with `HEAD` it behaves like `git restore --staged`, including both paths of a rename (probed, exit 0). `git restore --staged` itself fails on an unborn branch ("could not resolve HEAD").
- Proposed improvement and benefit: use `git --literal-pathspecs reset -q -- <paths>` for every unstage. This removes the `HEAD` probe and the branch (about four lines) and fixes the case. Update decision 3.
- Behavior-preservation risks: index-only, like both current commands. The working tree is untouched.
- Evidence type: measured result
- Verification / measurement plan: extend the existing "before the first commit" test with an edit after staging.

### ANALYSIS-005: The last message is read without `log.showSignature=false`, so a signature check can fill the Amend box

- Severity: warning
- Related task / requirement: 1.4; committing "Amend" ("Choosing it SHALL fill an empty box with the last commit's message")
- Locations: `src/ZeusApps.Git.Core/Repositories/RepositoryWriter.cs:232`; compare `GitClient.cs:100` (`GitCommands.Plain`) and `GitCommands.Show`
- Observation: the command repeats part of `GitCommands.Plain` by hand and leaves out `log.showSignature=false`. Probe, on a commit signed with a throwaway SSH key and `log.showSignature=true`: `log -1 --format=%B` printed `Good "git" signature for … with ED25519 key …` on standard output before the message. Amend would offer that line as part of the message, and a commit would keep it. Users who sign often set this option.
- Proposed improvement and benefit: build the command from `GitCommands.Plain`, or reuse the existing summary read (`GitCommands.Show` returns `%B`). This removes the copy of the rule and fixes the leak.
- Behavior-preservation risks: none.
- Evidence type: measured result
- Verification / measurement plan: inspection is enough. A test would need a signing key in the test setup.

### ANALYSIS-006: Discard checks for a folder only after it has already restored and deleted other paths

- Severity: suggestion
- Related task / requirement: 1.2; design decision 3 ("a folder is never deleted"); `DiscardAsync` doc ("a folder … is refused before anything changes")
- Locations: `src/ZeusApps.Git.Core/Repositories/RepositoryWriter.cs:97-116`, `:133-138`
- Observation: an untracked nested repository is listed by `status` as `? nested/` and by `ls-files --others` as `nested/` (probed), so it enters the delete list. The folder check happens only in `DeleteUntracked`, after `git restore` and after the deletions that came earlier in the same request. Nothing is deleted from the folder itself. However, the request fails with 400 after part of it has run, which contradicts the doc comment.
- Proposed improvement and benefit: move the attribute check (folder that is not a link) into the existing containment loop at lines 97-106, so every refusal happens before any change. This moves about six lines.
- Behavior-preservation risks: none.
- Evidence type: source observation plus a probe of git's listing
- Verification / measurement plan: inspection, or the existing folder test with a nested repository alongside a tracked file.

### ANALYSIS-007: The design and some comments disagree with the code

- Severity: suggestion
- Related task / requirement: design decisions 1, 2 and 5; `WriteRefusedException` and `WriteEndpoints` docs
- Locations: `openspec/changes/stage-and-commit/design.md` decisions 1, 2 and 5; `src/ZeusApps.Git.Core/Repositories/WriteRefusedException.cs:3-7`; `PatchBuilder.cs:88-97`; `src/ZeusApps.Git.Server/Repositories/WriteEndpoints.cs:22-27`, `:85-104`
- Observation:
  - Decision 2 says "a refusal is a 400 and git's failure a 409 with git's message as text". The code sends 400 for invalid input, and 409 for app refusals (as decision 4 requires for the guard) and for git's failure, both as JSON `{ error }`. The code is internally consistent; the decision text is not.
  - Decision 5 says "`--cleanup=strip` as git's default". No option is passed, and git's default for `-F` is `whitespace`, which keeps `#` lines (probed). The code and the committing spec agree; the design does not.
  - Decision 1 says "the tab records the time of its last own write". The code marks the after-write check with `ownWrite` and records no time.
  - `WriteRefusedException` says an invalid line number is an `ArgumentException`, and `WriteEndpoints` says an invalid line is a 400. `PatchBuilder` throws `WriteRefusedException` for an index that is not a changed line, so the answer is 409.
- Proposed improvement and benefit: update the three design sentences (PM/plan owner), and either make the line-index check an `ArgumentException` or change the two comments.
- Behavior-preservation risks: none.
- Evidence type: source observation, plus a probe for the cleanup default
- Verification / measurement plan: inspection.

### ANALYSIS-008: Two parsers of the same diff output have to agree on line numbers

- Severity: suggestion
- Related task / requirement: 1.3; design decision 4
- Locations: `src/ZeusApps.Git.Core/Repositories/PatchBuilder.cs:264-312`; `src/ZeusApps.Git.Core/Repositories/PatchParser.cs:26-117`
- Observation: the hash and the user's line indexes come from `PatchParser` (text), while the patch comes from `PatchBuilder.Parse` (bytes). The two walk the same output with slightly different rules: after a line without a prefix, `PatchParser` keeps scanning and `PatchBuilder` stops. They agree for every reachable input today, because a type change, the only diff with two file sections, is refused before `Build`. Still, the guard only proves that `PatchParser` saw the same diff, not that the builder numbers it the same way.
- Proposed improvement and benefit: let one byte-level parse produce both the text lines (for the view and the hash) and the raw lines (for the patch), or have `PatchBuilder` take `PatchParser`'s line count and refuse when its own count differs. The second option is a two-line safety net and keeps both parsers.
- Behavior-preservation risks: `PatchParser` drives the diff view, so a merged parser must keep its endings counts and CR handling.
- Evidence type: source observation, no defect found
- Verification / measurement plan: existing suites.

## Re-verification

None (first analysis of this change).

## Assessment and limitations

Scope covered: everything listed under Focus. Group 1 is in good shape apart from the patch edge cases. Recounting, pairing, the mirrored rules, CRLF (also with `autocrlf=true`), mixed endings and the new-file header rewrite were all correct over about 4,500 random choices. The guard reads the diff again under the queue, so positions are exact. The discard safety checks (untracked and not ignored, containment, a link below the top, a link itself removed, restore before delete) are sound. ANALYSIS-001 should be fixed before the interface exposes line choice. Findings 002 to 005 are small, local fixes.

Answers to the assignment's questions, without findings:

- **Queue and refresh.** No deadlock: the lock order is always `writing` → `refreshing`. Every repository write runs under `writing`. The token only ends the wait in the queue. The watcher's check waits for a running write, so it never sees one half done, and the own write is published once with `ownWrite`. An outside change made between the last check and the end of a write is published in that same notice with `ownWrite=true`: the lists are right, and only the notice is lost. This is what decision 1 accepts, and the window is the watcher's debounce, not only the write itself. If `AfterWrite` threw something other than a git or I/O error, it would replace the write's own result (a successful commit would look failed). `publish` is a SignalR send to all clients, so this is unlikely and only worth a try/log if it ever shows up.
- **Form content type 404.** For a non-JSON body, endpoint routing drops the JSON endpoint before its handler runs (the handler itself would answer 415). The catch-all `app.Map("/api/{**rest}", …)` at `src/ZeusApps.Git.Server/LocalServer.cs:228` still matches and answers 404. Either way the form is refused, so nothing needs to change. This rests on source reading and framework knowledge, not on a measurement.
- **Separate queues for two worktrees.** Correct as built. Each worktree has its own index, `HEAD` and in-progress files (`GitFolder` is the per-worktree folder). The shared refs and objects are protected by git's own lock files, so a shared queue would only make unrelated work wait.
- **Commit.** In-progress detection reads the per-worktree folder, which is right for linked worktrees. The pushed check filters `origin/HEAD ->`. Git's message on failure is standard output plus standard error, which covers hooks that print to either.
- **Not checked.** macOS behavior of `Directory.Delete(link, recursive: false)` on a symbolic link to a folder (it may throw instead of removing the link; Windows only here). Whether the link tests ran on this account (QA 1). A 5 MiB diff shown with `force` cannot have lines chosen, because `ApplyLinesAsync` reads with `force: false`; this is a rare path and at most a one-line limitation.

Unexpected writes: none in the worktree. Disposable probe folders were created in the session scratch folder and deleted. The orchestrator owns triage and ledger status.
