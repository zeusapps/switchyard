> Saved by the orchestrator (PM). Reviewer: code-analyzer subagent, assignment A13. Client: Claude Code 2.1.341, subagent in auto permission mode. Model: claude-opus-5-5. The client refused the reviewer's own write with the message "Subagents should return findings as text, not write report files. Include this content in your final response instead." The text below is the reviewer's returned report, saved verbatim.

# Analysis report: browse-repository-graph / A13

## Review target

- Reviewer / role: A13 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.341, subagent (auto mode), claude-opus-5-5 (role default, no override)
- Date: 2026-12-10T18:53Z
- Change root / assignment: `openspec/changes/browse-repository-graph`, A13 (structural completion review before the push)
- Task and requirement references: task 5.7 (TRIAL-006, design decision 5); D14 fixes TRIAL-001 to 005 (tasks 3.1, 3.2, 4.2, 4.3, 4.4); D13 fixes ANALYSIS-170 and QA-150 ([findings](findings.md))
- Scope and relevant neighboring paths:
  - D15, uncommitted: `ui/src/app/layout/graph/graph-geometry.ts`, `graph-row.ts`, `graph-row.html`, `ui/src/app/state/with-graph.ts`, `graph-geometry.spec.ts`, `ui/e2e/repository.ts`, `ui/e2e/commit-graph.spec.ts`, `docs/architecture.md`.
  - D14, in `git diff 690dfd8 bbbcfd3`: `tab-bar.ts`, `tab-bar.scss`, `details-panel.scss`, `sidebar.ts`, `StartupOptions.cs`, `StartupTests.cs`.
  - D13, in `690dfd8`: `ProcessRunner.cs`, `RepositoryTab.cs`, `RepositoryTabFirstReadTests.cs`, `RepositoryRefreshTests.cs`, `LocalServerAccessTests.cs`.
  - Neighbors read: `src/ZeusApps.Git.Core/Repositories/GraphLayout.cs`, `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs` (page DTO, worktree DTO), `RepositoryManager.OpenAsync`, `graph-view.ts/.html`, `with-repositories.ts`, `live-connection.ts`, `docs/development.md`, `docs/architecture.md`, design decision 5.
- Baseline commit: `bbbcfd3`
- Implementation identity (before), from `pwsh -NoProfile -File scripts/review-identity.ps1 -Baseline bbbcfd3 -Paths scripts docs/architecture.md docs/development.md ui src tests`:
  - HEAD `bbbcfd30caa3e8d3b76f4298a2dc1c717b6b70c1`; the baseline is the same commit.
  - Manifest (all M): `docs/architecture.md`, `ui/e2e/commit-graph.spec.ts`, `ui/e2e/repository.ts`, `ui/src/app/layout/graph/graph-geometry.spec.ts`, `graph-geometry.ts`, `graph-row.html`, `graph-row.ts`, `ui/src/app/state/with-graph.ts`.
  - Tracked diff SHA-256 `b0f6c1dee3c14d83b52365abf1d6b829611c4cc7091d4764b94bc6c519f474f0`; no untracked files.
  - `Summary: head=bbbcfd3 baseline=bbbcfd3 files=8 diff=b0f6c1dee3c1 untracked=0/e3b0c44298fc`, which is the expected summary.
- Before/after identity: after the analysis, the same command printed `Summary: head=bbbcfd3 baseline=bbbcfd3 files=8 diff=b0f6c1dee3c1 untracked=0/e3b0c44298fc`. It is identical, so the target did not change.
- Prior reports / rechecked findings: [analysis-012](analysis-012.md) (ANALYSIS-171 to 173 are deferred and not reported again) and [analysis-007](analysis-007.md) (the `RowView` built on every check was measured there, with no finding). No recheck was assigned.

Platform: every check below ran on Windows only. Nothing ran on macOS.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| `linePath` rules: complete for every layout case | Read `GraphLayout.Compute`. Probe: copied `GraphLayout.cs` unchanged into a temporary console project and ran it on 3,000 random histories in random topological order, with merges, octopus merges, several tips, stashes and parents outside the list. That is 180,710 rows and 1,995,243 lines. | [probes, part 1](analysis-013-probes.txt) | **D15's claim holds; the probe found 0 failures.** Lines that only pass a row are always `(c, c)`. Lanes never move sideways, and `TrimEnd` only drops empty lanes at the right. So every column change starts at the node's column. The interface's test `lineTo == next node column` is also exact: 0 failures for "a line ends in the next row's node exactly when its column equals that node's column". The next node either takes the lane that waits for it, or takes a free column where no line ends. The rules cover all four cases that occur. In the probe: into a node going left 22,933; into a node going right 23,305; leaving to the left 30,038; leaving to the right 34,821. ANALYSIS-191 covers a visual consequence of leaving to the left. |
| `linePath` geometry: halves meet at row borders | Worked out the path strings for `ROW_HEIGHT` 26, `LANE_WIDTH` 20 and `CORNER_RADIUS` 12; with these values `r` is always 12. Read the row's `path()`. | `graph-geometry.ts`, `graph-row.ts` | **The halves meet.** A leaving line's corner lies at y 13 to 25 in the upper row, so both rows cross the border at the target lane. An into-node line's corner lies at y 1 to 13 in the lower row, so both rows cross the border at the start lane. Both rows pick the shape from the same fact (`nextColumn` above, `layout.column` below; the probe shows they are equal) and sort the lines the same way. A shared trunk therefore keeps one color across the border. The only exception is the last row of a page (next row). The arc sweep flags turn the right way. |
| `RowView.nextColumn` and the page-end limitation | Read `rowAt`, `graph-view.html` (`minBufferPx="400"`, `maxBufferPx="800"`), the `ensureRows` call on the rendered range, and the server's `Page()`. | `with-graph.ts`, `graph-view.ts` | **Keep it; no contract change needed.** The data already on the wire cannot give the next row's column. Seen from one row, a lane that waits for the next commit looks the same as a new tip in a free column. In practice the gap is already short. The list renders at least 400 px, about 15 rows, past the visible end, and `ensureRows` fetches every page in that range. So when a page's last row is on screen, the next page is already requested. The default shape shows only while the row below is still a placeholder. When the page arrives, `viewFor` builds a new `RowView` and the row redraws. If the PM wants it gone anyway: add `nextColumn` to `GraphPageDto` next to `linesAbove` (`Rows[from + rows.Count].Column` when that row exists), keep it in `CachedPage`, and read it in `rowAt` for the last offset. That is about 5 lines, built the same way as `linesAbove`. A per-line "ends in a node" bit would change the packed format for the same result. |
| Cost per row and the octopus drawing order | Bundled `graph-geometry.ts` with esbuild and ran it in Node 24. A wide case: 80 rendered rows × (24 passing + 3 node lines) × 2 halves, 2,000 runs after a warm-up. | [probes, part 2](analysis-013-probes.txt) | **Measured: 203 µs per graph-view check with D15, against 130 µs without `drawingOrder`.** Each row copies and sorts its two lists on every check, because `viewFor` builds a new `RowView` each time (pre-existing, measured in A7). About 70 µs more per check on a very wide graph is negligible next to a 16 ms frame, so no finding. Drawing the farthest line first is right for an octopus merge, and both halves sort the same way. One wording issue: the comment's second example ("several branches that end in one commit") cannot happen within one row's list, because other children join the parent's lane at their own rows. |
| D14 key handler (`tab-bar.ts`) | Read every `keydown` listener in `ui/src/app`. Traced `event.code` on other layouts using the UI Events `code` values, which are named after QWERTY key positions. | `tab-bar.ts:19-26, 68-71`, `graph-view.ts:31, 350-351`, `live-connection.ts:105` | **It cannot fire twice.** There is one capture listener, the old host binding is gone, and the listener is removed on destroy. The other document listeners only handle Ctrl/Cmd+F and report the first key press. The graph and sidebar handlers return early when Ctrl is held. In text inputs, Ctrl+O, Ctrl+W, Ctrl+Tab and Ctrl+Shift+PageUp/Down do no editing. IME: the handler does not check `isComposing`, but every shortcut needs Ctrl/Cmd, which composition does not use. No finding on these points. **Layouts: see ANALYSIS-190.** The physical key wins, so on AZERTY Ctrl/Cmd+Z (code `KeyW`) closes the active tab, even in a text box. Ctrl+F in `graph-view.ts` uses a second, different rule. |
| D14 `CleanFolder` | Read the code. Probe: copied CleanFolder unchanged into a small program, started it with raw command lines through CreateProcess, then applied `Path.GetFullPath`. | [probes, part 3](analysis-013-probes.txt) | UNC paths, `\\?\` paths with a folder, unquoted drive roots, a trailing `\\"` and a quote in the middle all come out correct or unchanged. A real Windows path cannot contain `"`, so dropping a trailing quote never damages one. **A quoted drive root breaks: see ANALYSIS-192.** `"D:\"` becomes `D:`, which means the current folder of drive D. `"\\?\D:\"` becomes `\\?\D:`, the volume device. The rule is also tested twice: see ANALYSIS-193. |
| D14 sidebar worktree reopen | Read `sidebar.ts`, the `WorktreeDto` built in `RepositoryEndpoints.cs:350-353`, `RepositoryManager.OpenAsync` and the store's `openPath`. | `RepositoryManager.cs:156-166` | The fix is correct. But `OpenAsync` already activates an open tab with the same top folder (`AlreadyOpen`) and revives a tab that is not ready. So the server-sent `TabId`, plus the client check that it is still valid, is a second mechanism for the same job: ANALYSIS-194. |
| D14 details panel and "+" alignment | Read the SCSS diffs. | `details-panel.scss`, `tab-bar.scss` | Local layout fixes, verified in Q12. Nothing structural. |
| D13 `ProcessRunner` seam | Read `ProcessRunner.cs`, the test's override, and other ways to hold a read. | `ProcessRunner.cs:29-46`, `RepositoryTabFirstReadTests.cs:12-31` | **Acceptable; no finding.** The class has a single virtual method. `RunAsync` goes through it, so one override covers both paths, and production behavior is unchanged. The hold has to fall between the reference read and `git log`. A hook in `RepositoryTab`, like the existing `ChangeSources`/`Time` seams, would hold before the read starts: it would either miss the race or need to know the read's inner steps. A fake git executable would need a script per platform. Unsealing is the smallest seam that still tests the real race. |
| D13 post-read `EnqueueAsync` | Read `RepositoryTab.GetSnapshotAsync` and `OpenRepository.CheckAsync`. | `RepositoryTab.cs:115-140` | The simplest correct fix, and it does not delay the first rows. It costs one check (5 git processes, including status) after each tab's first read; not measured. No finding. Making the check conditional ("only if a check ran during the read") would add a race to reason about for a small saving. |
| D13 test helpers | Read the `RepositoryRefreshTests` and `LocalServerAccessTests` diffs. | `RepositoryRefreshTests.cs`, `LocalServerAccessTests.cs:290-309` | `ChecksSinceLoad` subtracts the post-read check in one place. The buffered `ReceiveAsync` splits records correctly. No finding. |
| Duplication and drift against `docs/development.md`, `docs/architecture.md` and the design | Read and searched. | design decision 5 (`design.md:95`), `development.md:75-88` | D15 matches decision 5 ("a straight run along the row at the level of the node it leaves or reaches"). `docs/architecture.md` does not describe line shapes, so nothing there is out of date. The `createGraphShapes` fixture is used only by the screenshot tests, which run only when `SWITCHYARD_SCREENSHOT_DIR` is set. Two jobs have two mechanisms each: shortcut matching (ANALYSIS-190) and worktree activation (ANALYSIS-194). |
| Interface unit tests | `npm test` in `ui/` (the boundary check, then `ng test --watch=false`) | 16 files, 146 tests | Passed (Windows). The .NET build and tests were not run: QA owns the full run, and D15 changes no .NET code. CleanFolder was checked through the copied probe, so the shared Release binaries were not locked. |

## Findings

### ANALYSIS-190: Shortcut key matching puts the physical key first, and uses two rules

- Severity: suggestion
- Related task / requirement: TRIAL-001; 3.1, 4.2 (repository-tabs shortcuts); Ctrl+F search (commit-graph)
- Locations: `ui/src/app/layout/tab-bar/tab-bar.ts:70` at `bbbcfd3`; `ui/src/app/layout/graph/graph-view.ts:351`
- Observation: `const key = event.code === "KeyO" ? "o" : event.code === "KeyW" ? "w" : event.key.toLowerCase()` checks the physical key before the character. `event.code` names QWERTY positions, so on Latin layouts that are not QWERTY some other key also triggers the shortcut:
  - On AZERTY (French, Belgian), the key labelled Z has code `KeyW`. Ctrl+Z (Cmd+Z on macOS) therefore closes the active tab. The listener runs in the capture phase and calls `preventDefault`, so this also happens inside the search and filter boxes, where it replaces undo.
  - On Dvorak, Ctrl+R opens the folder dialog. Q12 already noted this.

  Separately, Ctrl/Cmd+F in `graph-view.ts` matches only `event.key`. On a Cyrillic layout, O and W work but F does not. That is two rules for one job.
- Proposed improvement and benefit: add one helper in `shared/platform.ts` and use it in both places. It uses the character when that is a Latin letter, and the physical key otherwise:

  ```ts
  /^[a-z]$/i.test(event.key)
    ? event.key.toLowerCase()
    : event.code.startsWith("Key")
      ? event.code.slice(3).toLowerCase()
      : event.key.toLowerCase();
  ```

  Non-Latin layouts keep the D14 fix and also get Ctrl+F. AZERTY and Dvorak keep their own keys. The code does not grow.
- Behavior-preservation risks: TRIAL-001's root cause is still unconfirmed. If Chromium reported a Latin `event.key` while Ctrl was held on the user's layout, the old and new rules behave the same there. If it reported the layout's own character, the fallback covers it. Ctrl+Tab and PageUp/PageDown are not affected.
- Evidence type: source observation. The mapping follows the UI Events `code` values; no keyboard-layout trial was run.
- Verification / measurement plan: unit-test the helper with `{key: "z", code: "KeyW"}`, which must not match "w", and `{key: "щ", code: "KeyO"}`, which must match "o". Then the user retries Ctrl+O, Ctrl+W and Ctrl+F on their non-Latin layout in the real window.
- Relationship: extends the Q12 Dvorak observation, which the PM accepted on 2026-12-10 (log in [findings](findings.md)). The Ctrl/Cmd+Z case and the Ctrl+F mismatch are new.

### ANALYSIS-191: A line that leaves its node to the left runs under the label's join line

- Severity: suggestion
- Related task / requirement: 5.7, TRIAL-006, design decision 5
- Locations: `ui/src/app/layout/graph/graph-geometry.ts` (`linePath`, the default leaving shape); `ui/src/app/layout/graph/graph-row.html:76-78` (the join line `M0 center H node.x`, drawn after the lines)
- Observation: when a line leaves the node toward a lane on the left and does not end in the next row's node, `linePath` draws its horizontal run at the node's row level. The label join line uses the same y and runs from x 0 to the node.
  - It happens when a branch tip's parent is already waited for in a lane to the left, and when a merge's second parent lies to the left. In the probe, 30,038 of 111,099 column changes left to the left.
  - For a first-parent line, both lines have the node's color. The run disappears under the join line, and the corner seems to branch off the label connector at the target lane instead of leaving the node.
  - [The probe strip](../screenshots/analysis-013-left-line-and-label.png) shows it on "feature" (one commit, parent two rows down). "fix" (parent in the next row, so it uses the into-node shape) is unaffected.
  - Before D15, the S-curve left the node downwards, so this overlap is new. The D15 screenshots have no labelled row whose line leaves to the left.
- Proposed improvement and benefit: no code now. Show the strip, or a real repository with such a branch, to the user at the next trial and record the decision. If the user objects, the line could go down first and then turn along the row border. That shape needs two corners in one half-row, so it adds code and needs the user's view on the look first.
- Behavior-preservation risks: none while nothing changes.
- Evidence type: rendered probe. Path strings from the reviewed `graph-geometry.ts`, drawn in headless Edge in the row's drawing order (lines above, lines below, join line, node) and clipped to 26 px. This is not the app's own row component.
- Verification / measurement plan: the user looks at it. If the shape changes, add one geometry unit test and one screenshot.
- Relationship: none

### ANALYSIS-192: CleanFolder turns a quoted drive root into a drive-relative path

- Severity: suggestion
- Related task / requirement: TRIAL-005; 3.2 (`switchyard <folder>`)
- Locations: `src/ZeusApps.Git.Desktop/StartupOptions.cs:26-35` at `bbbcfd3`
- Observation: in `"D:\"`, the backslash escapes the closing quote, so the program receives `D:"`. CleanFolder drops the quote, and since the result `D:` counts as a drive root, it is returned with no separator. `Path.GetFullPath("D:")` then gives the current folder of drive D, not `D:\`.
  - In the probe, `"D:\"` resolved to the caller's folder on D, and `"C:\"` to the process's working folder.
  - `"\\?\D:\"` gave `\\?\D:`, which is the volume device, not its root folder.
  - The doc comment ("unless the path is a drive root") promises the opposite, for exactly the quoted form the method exists to fix. Unquoted `D:\` works.
- Proposed improvement and benefit: when a quote or separator was removed and `trimmed` ends with `:`, return `trimmed + "\\"`. That is one expression. Alternatively, record it as a one-line known limitation: opening a drive root as a repository is rare, and PowerShell completion does not quote `D:\`.
- Behavior-preservation risks: a bare `D:` typed on purpose (meaning drive-relative) must stay as it is. The proposed condition leaves it alone, because nothing was removed.
- Evidence type: measured result ([probes, part 3](analysis-013-probes.txt), Windows)
- Verification / measurement plan: add two `InlineData` rows: `D:"` gives `D:\`, and `D:` stays `D:`.
- Relationship: none

### ANALYSIS-193: The folder-cleaning rule is tested twice

- Severity: suggestion
- Related task / requirement: TRIAL-005; `docs/development.md` Tests ("One test per behavior, at the lowest layer that shows it")
- Locations: `tests/ZeusApps.Git.Tests/StartupTests.cs:19-38` at `bbbcfd3`
- Observation: the theory tests `CleanFolder` directly, on both platforms through the `windows` parameter. The fact `The_folder_that_Program_hands_to_a_running_instance_comes_from_the_cleaned_argument` tests the same case again through `Parse`. About 8 lines.
- Proposed improvement and benefit: either drop the fact, or run the theory through `Parse` and keep `CleanFolder` private with its platform parameter. Either way, one test covers the rule.
- Behavior-preservation risks: if the fact is dropped, nothing checks that `Parse` calls `CleanFolder`. That is one line of wiring. Running the theory through `Parse` would cover it on Windows.
- Evidence type: source observation
- Verification / measurement plan: the .NET tests still pass.
- Relationship: none

### ANALYSIS-194: Activating a worktree's tab has two mechanisms

- Severity: suggestion
- Related task / requirement: TRIAL-003; 4.4 (repository-sidebar "Choose a worktree")
- Locations: `ui/src/app/layout/sidebar/sidebar.ts:68-70`; `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs:63, 352-353` (`WorktreeDto.TabId`); `ui/src/app/core/repository-types.ts:151`; `tests/ZeusApps.Git.Tests/RepositoryGraphEndpointTests.cs:216`; `RepositoryManager.cs:156-166`
- Observation: the server sends each worktree's `TabId`, computed when the references were read, and the interface activates that tab. TRIAL-003 showed the id can be stale after the tab is closed, so D14 added a client check. But `RepositoryManager.OpenAsync` already finds an open tab with the same top folder, activates it (`AlreadyOpen`) and revives it if it is not ready. Nothing else uses `TabId`.
- Proposed improvement and benefit: always call `openPath(worktree.path)`, and remove `TabId` from the DTO, the TS type and the endpoint test. That is about 5 lines, and a stale id can no longer happen.
- Behavior-preservation risks:
  - Activating an already-open worktree tab becomes an open request, which includes the git identity read. Not measured; probably tens of ms.
  - Like any open, it clears an open-failure message.
  - A worktree tab whose folder is missing on disk gets a refusal message instead of being activated. A plain activation would also show it as missing.
- Evidence type: source observation
- Verification / measurement plan: the existing browser test "choosing a worktree opens it in its own tab, or makes its tab active, and a missing one does nothing" (`ui/e2e/sidebar.spec.ts:195`) covers the behavior unchanged.
- Relationship: none

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| none assigned | | | not performed (no recheck in this assignment) |

## Assessment and limitations

D15 is sound:
- **Column changes start at the node.** The claim holds for every history the layout can produce. The source shows it, and the random-history probe found 0 counterexamples in 180,710 rows.
- **Lines that end in a node are recognized exactly.** The column comparison the interface uses for this is exact.
- **The halves meet.** The two halves of every line meet at each row border.
- **The page-end limitation is short-lived.** It lasts only while the row below is a placeholder, because the list's buffer requests the next page first. I recommend no contract change. If it must go, a page-level `nextColumn` next to `linesAbove` is the smaller change.
- **The cost is negligible.** The extra cost per check is measured and small.
- **One point for the user.** The only D15 question for the user is visual: ANALYSIS-191, with a rendered strip.

D14:
- **Key handler.** It does not fire twice and does not interfere with text inputs or IME. Its layout rule lets Ctrl/Cmd+Z close the tab on AZERTY and differs from Ctrl+F's rule (ANALYSIS-190).
- **CleanFolder.** It handles UNC, `\\?\` and quote-in-the-middle paths, but not a quoted drive root (ANALYSIS-192). Its rule is also tested twice (ANALYSIS-193).
- **Worktree reopen.** The fix works but keeps a redundant mechanism (ANALYSIS-194).

D13's unsealed `ProcessRunner` is an acceptable seam.

All five findings are suggestions, and none blocks the push.

Limitations:
- Windows only; no macOS run and no real window.
- No keyboard-layout trial: the AZERTY case is worked out from the `code` values, not observed.
- The cost of removing `TabId` is not measured.
- The .NET build and tests were not run; QA owns the full run. The interface unit tests passed.
- Cleanup: the temp folders `switchyard-a13-layoutprobe`, `switchyard-a13-args` and `switchyard-a13-perf` are deleted. The probe programs and headless Edge exited, and no process I started is left running.
- Writes: [analysis-013-probes.txt](analysis-013-probes.txt) and [analysis-013-left-line-and-label.png](../screenshots/analysis-013-left-line-and-label.png). The client refused this report's own write.

Decisions needed (PM):
- Apply ANALYSIS-190 and 192 now (about one line each), or defer or record them.
- Show ANALYSIS-191 to the user before the push, or at the next trial.
