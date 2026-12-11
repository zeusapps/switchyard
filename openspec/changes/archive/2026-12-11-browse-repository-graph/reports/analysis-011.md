> Saved by the orchestrator (PM). Reviewer: code-analyzer subagent, assignment A11. Client: Claude Code 2.1.341, Agent SDK subagent in auto permission mode. Model: claude-opus-5-5. The client refused the reviewer's own write with the message "Subagents should return findings as text, not write report files. Include this content in your final response instead." The text below is the reviewer's returned report, saved verbatim; the appendix was meant for a separate `analysis-011-measurements.md` and stays in this file.

# Analysis report: browse-repository-graph / A11 (task 5.6 speed and memory investigation)

## Review target

- Reviewer / role: code-analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.341 / Agent SDK subagent, auto mode / claude-opus-5-5
- Date: 2026-12-10T10:48Z
- Change root / assignment: `openspec/changes/browse-repository-graph` / A11
- Task and requirement references: [tasks.md](../tasks.md) 5.6; [design.md](../design.md) decisions 3, 4, 6, 7, 12, 13 (including the note of 2026-12-10)
- Scope and relevant neighboring paths:
  - `src/ZeusApps.Git.Core/ProcessRunner.cs`
  - `src/ZeusApps.Git.Core/Repositories/{HistoryReader,GraphLayout,GraphRow,RepositorySnapshot,OpenRepository,ReferenceReader,GitClient}.cs`
  - `src/ZeusApps.Git.Server/Repositories/{RepositoryTab,RepositoryEndpoints}.cs`
  - `ui/src/app/state/with-graph.ts`, `ui/src/app/core/repository-types.ts`, `ui/src/app/layout/graph/*`
  - `scripts/measure-graph.ps1`
- Baseline commit: `b121611`
- Implementation identity before the analysis: `head=b121611 baseline=b121611 files=4 diff=0ae4ea8fd13d untracked=1/6ba24b2f8278`
  - Manifest: `? scripts/measure-graph.ps1`, `M docs/architecture.md`, `M docs/development.md`, `M docs/roadmaps/v1.md`.
  - Tracked diff SHA-256: `0ae4ea8fd13d483486e57d5c3f401ea16237e5eb4507bc5d21d8ac172093ad45`. Untracked: `d5edb4fe…80c5 scripts/measure-graph.ps1`.
- Before/after identity: the line after the analysis is identical. It does **not** match the expected `files=3 diff=bc71e7e4ab26`. The extra file is `docs/development.md` (a new "Measure the graph" row and a "Measuring the graph" section). It was already modified in the git status taken when this session started, so it is not my edit. The untracked hash matches. Please confirm which identity the developer round should use as its baseline.
- Prior reports / rechecked findings: none.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Baseline timing and memory | `scripts/measure-graph.ps1 -Runs 5` on a fresh git/git clone, Release build | Appendix §1 | Measured. D11's numbers confirmed within 3 percent. |
| Interface timing and heap | Headless Edge through the repo's `playwright-core`, `--no-window` backend; CDP heap after GC | Appendix §2 | Measured. Heap 290 MB confirms D11's 286. First rows 1.75 s and outside commit 2.0 s are lower than D11's 1.99 s and 2.47 s; D11's probe is not in the repo, so the start and end points could not be compared. |
| Backend memory by generation | `dotnet-counters` (temp tool path) on the real backend, before and after an induced full GC, after the first read and after a refresh | Appendix §3 | Measured. `dotnet-gcdump` 10 runs lossy on .NET 10, so only its total was used. |
| Snapshot by type and field | Console harness in temp calling the product's `ParseCommits`, `GraphLayout.Compute` and `RefreshAsync`; component deltas after compacting GC plus a size walk of the live snapshot | Appendix §4 | Measured. The walk sum (251 MB) matches the component deltas (80 + 168 MB). |
| Git processes and parallelism | Harness timing each command alone, sequentially and in parallel (7 runs, medians) | Appendix §5 | Measured |
| Parse, lanes and snapshot cost | Harness phase timing (5 runs) | Appendix §5 | Measured |
| Recommended changes | Throwaway prototypes in temp (streamed parse, packed lines, interned names, aggressive GC); interface shapes in Edge | Appendix §6–7 | Prototype measurements, not product code |
| Duplication / simplification | Source inspection | Findings 151 and 153 | Duplicate git processes; unused wire fields |
| Architecture drift | Checked against `docs/development.md`, `docs/architecture.md` and design decisions | none | No drift. Every recommendation stays inside existing boundaries (Core reads, Server DTOs, `withGraph`). |

## Findings

### ANALYSIS-150: Layout lines take two thirds of the snapshot and four fifths of the interface cache

- Severity: warning
- Related task / requirement: 5.6; decisions 4, 13
- Locations:
  - `src/ZeusApps.Git.Core/Repositories/GraphLayout.cs:10` (16-byte `LayoutLine`), `:16`, `:70-75` (a new `List<LayoutLine>` per row holding every lane that passes it)
  - `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs:32-34`, `:371-373` (one `LineDto` object per line)
  - `ui/src/app/core/repository-types.ts:65`
  - `ui/src/app/layout/graph/graph-row.html:70-74`, `graph-view.ts:108`
- Observation (measured): git/git in `--date-order` keeps up to 190 lanes open, so each row carries **84.5 lines on average** (7.32 million in total).
  - Backend: the lines take **168 MB of the 251 MB snapshot** (2,036 B per row). List growth leaves the arrays at 121 capacity on average.
  - Layout time: 205 ms, almost all of it list growth.
  - Page JSON: 4,471 B per row; the first page is 698 KB.
  - Edge: line objects are about 2.8 KB of the 3.4 KB per cached row.
- Proposed improvement and benefit:
  - Make `LayoutLine` one packed `int`: from 13 bits, to 13 bits, color 3 bits, dashed 1 bit. Keep `FromColumn`, `ToColumn`, `Color` and `Dashed` as computed properties so `GraphLayoutTests` keeps its API.
  - In `GraphLayout`, reuse one scratch list and store `scratch.ToArray()` per row.
  - Send each row's lines, and `linesAbove`, as an array of the same packed ints. The interface unpacks them in `path`/`stroke`/`dash` and in `highestColumn`.
  - Savings:
    - Backend: from about 168 MB to about 31 MB (estimate from the measured line count; the flat-array prototype measured 27.9 MB).
    - Layout time: from 205 ms to about 25–60 ms (25 ms measured on the flat prototype).
    - First page: 698 KB to 240 KB (measured).
    - Interface heap: 280 MB to 85 MB (measured shape in Edge).
- Behavior-preservation risks:
  - The wire contract changes. The backend and the interface ship together, so nothing else depends on it.
  - Columns beyond 8,191 cannot be encoded. That is a rare path: give it a one-line known limitation, or clamp.
  - Stash dashing and color have to survive the packing; the existing layout and graph-row tests cover both.
- Evidence type: measured result (current state); prototype measurement (savings)
- Verification / measurement plan:
  - Existing `GraphLayoutTests` and graph-row unit tests unchanged or adapted.
  - `measure-graph.ps1`: first page time and working set.
  - Edge probe: heap after reading every page.
- Relationship: new

### ANALYSIS-151: The first read and every refresh run git one process at a time, and the read repeats four of the check's commands

- Severity: warning
- Related task / requirement: 5.6; decisions 6, 9, 13
- Locations:
  - `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs:37-48` (`RefreshAsync`: stash, for-each-ref, remote, symbolic-ref, rev-parse, then log, all in sequence) and `:67-78` (`CheckAsync`: six commands in sequence)
  - `src/ZeusApps.Git.Core/Repositories/ReferenceReader.cs:40-58`
  - `src/ZeusApps.Git.Server/Repositories/RepositoryTab.cs:127-128`, `:196-208`
- Observation (measured):
  - Before the history log the first read runs 11 short processes, one after the other, in **477 ms**. The commands take about 35 ms each, `for-each-ref` 48 ms and `status` 101 ms.
  - Of those 11, the read repeats `for-each-ref`, `stash list`, `symbolic-ref` and `rev-parse`, which the check ran moments earlier.
  - Running the 7 distinct commands in parallel takes 135 ms (bound by `status`). Without `status`, 60 ms.
  - `git log` slows from 725 ms to 760 ms when the other 7 run beside it.
  - A refresh runs the 6 check commands (about 290 ms) and then the 5 read commands (about 185 ms) before the log.
  - Every call already sets `GIT_OPTIONAL_LOCKS=0` (`GitClient.cs:28`, `ProcessRunner.cs`), which has the same effect as `--no-optional-locks`. So `git status` takes no `index.lock`, and running these read-only commands in parallel is safe.
- Proposed improvement and benefit:
  1. Run the check's commands with `Task.WhenAll`.
  2. Let `RefreshAsync` take the check's output (references text, HEAD, stash text) and parse it instead of running those commands again.
  3. Run `git remote` and `git status` alongside `git log`.
  4. Keep the rule that references and stashes are read before `git log` starts (`RepositoryTab.cs:126`): run the short checks first, then the log, never the log before the reference checks.
  - Savings (estimate from measured parts): first read about 415 ms (477 → about 60 ms before the log); refresh about 340 ms (about 290 → 135 for the check, and the 185 ms repeat removed).
- Behavior-preservation risks:
  - Ordering: if the log started before the references were read, a reference change in between could be missed. The stated order avoids that and keeps today's guarantee.
  - Errors: one failing command must still fail the whole check with git's message. `Task.WhenAll` propagates the first exception, and cancellation still kills every process.
- Evidence type: measured result
- Verification / measurement plan:
  - Existing refresh and check tests in `tests/`.
  - `measure-graph.ps1`: "First page" and "From the commit to the change notice".
- Relationship: new. This also fixes a "two mechanisms for one job" duplication. A smaller duplicate, not worth a fix: after a notice, `/references` runs `worktree list` and `/status` runs `status` again (`RepositoryEndpoints.cs:176`, `:183`). They run in parallel with the graph reload and do not delay it.

### ANALYSIS-152: The history read holds three full copies of git's output, and the working set never gives them back

- Severity: warning
- Related task / requirement: 5.6; decision 13
- Locations:
  - `src/ZeusApps.Git.Core/ProcessRunner.cs:65`, `:83-87` (`MemoryStream` growth, then `ToArray`) and `:24` (`StandardOutputText` decodes the whole output to UTF-16)
  - `src/ZeusApps.Git.Core/Repositories/HistoryReader.cs:31`
- Observation (measured):
  - Each read allocates on the large object heap: about 128 MB of `MemoryStream` growth buffers, a 53 MB `ToArray` copy and a 107 MB UTF-16 string.
  - After the first read and a full GC, the live heap is about **268 MB**: gen2 268 MB, of which about 251 MB is the snapshot. Yet committed memory is 312–368 MB, the working set 522–577 MB and private bytes about 480 MB.
  - After a refresh and a full GC, the live heap is one snapshot (262 MB). Committed memory stays at 569 MB and the working set at 935–981 MB.
  - **So about half of the 577 MB and two thirds of the 1,020 MB is memory the GC kept but does not use, not live data.** At the last GC during the refresh there were two snapshots in gen2 (525 MB) and 393 MB on the large object heap.
- Proposed improvement and benefit:
  - Read `git log` stdout in 64 KB chunks and parse each NUL-terminated record as it arrives, decoding fields straight from UTF-8. Two shapes work: a streaming overload in `GitClient`/`ProcessRunner` that hands the stream to a reader, or a record callback.
  - NUL and 0x1f never appear inside a multi-byte UTF-8 sequence, so splitting at them is safe.
  - Parsing then overlaps with git's output.
  - Prototype, measured together with packed lines and interned names:
    - First read: working set 211 MB instead of 487 MB.
    - Old and new snapshot alive together: 332–347 MB instead of 906–910 MB.
    - Read: 978 ms instead of about 1,150–1,225 ms of comparable work (current `RefreshAsync` minus its five short git commands).
- Behavior-preservation risks:
  - The unborn-HEAD retry (`HistoryReader.cs:18-29`) must discard partial rows and run again.
  - Cancellation must still end the process tree, and stderr must still be collected for `GitException`.
  - The body preview must still be cut at 200 characters without splitting a surrogate pair: decode the body field of each record, then call the existing `Preview`.
- Evidence type: measured result (cause); prototype measurement (effect)
- Verification / measurement plan:
  - Existing `HistoryReader` tests: unborn HEAD, stash merge, preview, UTF-8.
  - `measure-graph.ps1` working set after the read and at the end.
- Relationship: new

### ANALYSIS-153: Row strings are duplicated, and three row fields go to the interface unused

- Severity: suggestion
- Related task / requirement: 5.6; decisions 3, 13
- Locations:
  - `src/ZeusApps.Git.Core/Repositories/HistoryReader.cs:72-79`, `:220`
  - `src/ZeusApps.Git.Core/Repositories/GraphRow.cs:13`
  - `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs:18-30`
  - `ui/src/app/core/repository-types.ts:49-61`
- Observation (measured):
  - Every row has its own author name string and email string: 9.4 MB in total for 2,532 unique names and 2,769 unique emails.
  - Parent hashes are separate copies of the parent rows' hash strings: 10.8 MB, plus 2.8 MB of arrays.
  - `RowDto` sends `parents`, `authorEmail` and `committerTime`, but the graph view never reads them. The details panel reads the commit summary instead.
  - Body previews (29 MB) are now the largest string cost.
- Proposed improvement and benefit:
  - Intern names and emails with a per-read dictionary. Use the span alternate lookup to avoid allocating while searching. Saves about 9 MB (estimate).
  - After parsing, replace each parent string with the parent row's `Hash` instance through the index. Saves about 10.8 MB (estimate).
  - Drop the three unused DTO fields. Saves 145 B per row of JSON and about 180 B per row of Edge heap (measured: 1,027 → 849 B/row).
  - Shortening the preview below 200 characters would save about 11 MB at 120 characters (estimate), but that is **a decision for the PM** (decision 3 sets 200).
- Behavior-preservation risks: search in the backend still uses `AuthorEmail`, so keep it in the snapshot. The interface types and specs need updating.
- Evidence type: measured result; estimate for savings
- Verification / measurement plan: unit tests for parsing; Edge heap probe.
- Relationship: new

### ANALYSIS-154: The interface caches every page and never evicts any

- Severity: suggestion
- Related task / requirement: 5.6; decisions 12, 13
- Locations: `ui/src/app/state/with-graph.ts:90-92`, `:183`
- Observation (measured): 290 MB of JS heap after reading every page (3.4 KB per row). It grows linearly with history size: about 3 GB for a million commits.
- Proposed improvement and benefit:
  - **Eviction is the simpler fix for the interface heap alone.** It needs only `withGraph`: keep page access order and drop the least recently used pages beyond a cap, for example 50 pages (10,000 rows), never the pages in view. No contract change. It bounds the heap for any history (estimate: about 10–15 MB at about 1 KB per row after 150).
  - The leaner line shape (150) is still needed for backend memory and page size, and on its own it brings git/git to 70–85 MB (measured).
  - Recommendation: 150 first; eviction as the second step if the round has room. It is not needed to meet the budget below on git/git.
- Behavior-preservation risks:
  - An evicted page is fetched again when scrolled back to (18 ms per page measured). The "no empty row once scrolling stops" target is unaffected.
  - `selectIndex` already calls `ensureRows` first, and place and selection use lookups by hash.
- Evidence type: measured result (current state); estimate (eviction)
- Verification / measurement plan: one unit test in `with-graph.spec.ts` for the cap; the scroll e2e already covers empty rows.
- Relationship: new

### ANALYSIS-155: The old and new snapshot coexist during a refresh by design; shrink them rather than drop the old one early

- Severity: suggestion
- Related task / requirement: 5.6; decisions 3, 7, 12
- Locations: `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs:37-48` (the old snapshot stays referenced until `Volatile.Write` at `:48`)
- Observation (measured): both are alive while the new one is built: 525 MB in gen2 at the last GC during the refresh. That overlap is required:
  - Page and lookup requests during the read are answered from the old version.
  - Stale detection (decisions 7 and 12) compares against it.
  - "A failed refresh keeps the last snapshot" (`OpenRepository` doc comment, `RepositoryTab.cs:237-243`).

  Nothing holds the old snapshot after the swap: after a full GC only one snapshot is live, and `LabelCache` is a `ConditionalWeakTable`.
- Proposed improvement and benefit:
  - No structural change. The peak is fixed by 150, 152 and 153: two snapshots of about 100 MB plus streaming buffers instead of 2 × 251 MB plus 290 MB of large-object churn.
  - Releasing the old snapshot before the new one exists would need a "refreshing" answer for page requests and would lose the graph on a failed refresh. **That would change agreed behavior, so it is a PM decision. Not recommended.**
  - Fallback only if the budget is still missed after 150–153: one `GC.Collect(2, GCCollectionMode.Aggressive, blocking: true, compacting: true)` after a swap. This is documented as "decommit as much memory as possible". Measured on the current heap: a 114–118 ms pause that blocks requests, and the working set fell from 906 to 345 MB.
- Behavior-preservation risks: the GC fallback is a stop-the-world pause on every refresh.
- Evidence type: measured result
- Verification / measurement plan: `measure-graph.ps1` "peak working set at the end".
- Relationship: depends on 150, 152 and 153

## Answers to the assignment's questions

1. **Backend snapshot memory (measured).**
   - Live snapshot: 251 MB, made of
     - layout lines 168 MB
     - body previews 29 MB
     - parent hash strings and arrays 13.6 MB
     - row objects 9.3 MB
     - subjects 9.6 MB
     - hashes 8.6 MB
     - names and emails 9.4 MB
     - arrays and index 4.3 MB
   - The raw `git log` output is **not** kept alive after the read.
   - Of the 577 MB working set, about 268 MB is live heap. Roughly 55 MB is the runtime baseline. The rest is large-object-heap churn from the read (about 288 MB allocated per read) that the GC keeps committed or does not return.
2. **Refresh peak.** See 155. The overlap is required; its cost comes from 150, 152 and 153.
3. **Interface heap.** About 82 percent is line objects. Packed lines (with or without lean rows) give 849–1,027 B per row (measured). Eviction is the simpler fix for the heap alone (154); the line shape is worth doing anyway because of 150.
4. **First read and refresh time.**
   - The processes and the safe parallelism are in 151. `--no-optional-locks` is already in effect through the environment.
   - Parse, layout and snapshot cost about 354 ms (parse 111, layout 205, constructor 22, decode 16). The obvious cuts are the layout's list growth (150) and parsing while git writes (152).
   - In the Edge probe the interface adds only about 25 ms after the page arrives.
5. **Recommendation.** Below.

## Recommended round, in order

| # | Change | Expected saving | Label |
|---|---|---|---|
| 1 | 151: parallel checks, reuse check output, status and remote beside the log | first read about −415 ms; refresh about −340 ms | estimate from measured parts |
| 2 | 150: packed lines in Core, the wire and the interface | backend about −137 MB; layout about −150 to −180 ms; first page 698 → 240 KB; interface heap 280 → 85 MB | measured shape and prototype |
| 3 | 152: streamed parse of `git log` | first-read working set about −270 MB; refresh peak about −560 MB (with 2); read about −100 ms | prototype |
| 4 | 153: interned names, shared parent strings, three unused DTO fields dropped | about −20 MB backend; −180 B per row in the interface | estimate and measured |
| 5 | 154: interface page eviction (optional) | bounds the heap for any history | estimate |
| 6 | 155 fallback: aggressive GC after a swap, only if the budget is missed | working set to about live + 35 MB; 40–120 ms pause | measured on the current heap |

Expected after 1–4 (estimates):
- Backend open and first page about 1.15–1.25 s (now 1.89 s).
- Interface first rows about 1.2–1.3 s in my probe, or about 1.4 s if D11's probe offset holds.
- Commit to notice about 1.45 s (now 2.02 s); shown about 1.5–1.9 s.
- Snapshot about 100 MB live.
- Search is unchanged (0.61–0.66 s).
- Three worktree tabs: about 0.45–0.5 GB instead of 2.7 GB (estimate; sharing stays in step 8).

**Recommended memory budget for decision 13** (git/git, Windows, Release, measured with `measure-graph.ps1` and the Edge heap probe):

| Measure | Budget | Expected after 1–4 | Today |
|---|---|---|---|
| Backend peak working set after the first read | ≤ 300 MB | about 250 MB | 576 MB |
| Backend peak working set at the end (during and after a refresh) | ≤ 500 MB | about 400 MB | 1,019 MB |
| Interface JS heap after reading every page | ≤ 100 MB | 70–85 MB (about 15 MB with eviction) | 290 MB |

Without 152 these budgets are likely missed: about 415 MB after the read (estimate). In that case either do 152 or apply the 155 fallback and raise the refresh budget to about 550 MB.

## Decisions for the PM

- Shortening the 200-character body preview (decision 3). Optional, about −11 MB.
- Any early release of the old snapshot that would change refresh behavior. Not recommended.
- Whether to use eviction (a new interface behavior: pages are re-fetched) or rely on packed lines alone.
- Defining the interface probe's start and end points for the 5.6 verification. My probe (start = open request sent, end = first row with a subject) reads about 0.2 s lower than D11's for first rows and about 0.45 s lower for the outside commit, and D11's probe is not in the repository.
- Which identity the developer should use as the baseline, given the `files=4` mismatch.

## Assessment and limitations

- Covered: the backend and interface paths of the history read, refresh, page delivery and interface cache, on Windows only. macOS was not measured.
- The `dotnet-gcdump` type table was unusable (lossy on .NET 10), so the type breakdown comes from harness deltas plus a size walk, which agree.
- The harness's in-process "live delta" after `RefreshAsync` read about 380 MB. That is about 127 MB above the backend's own GC counters, which I attribute to the unoptimized JIT stage keeping references alive in the harness. I used the backend's counters.
- Prototype figures come from throwaway code; the product implementation will differ somewhat.
- No unexpected writes: the identity is unchanged before and after.
- The clone, harness, tools (`dotnet-gcdump` and `dotnet-counters` installed with `--tool-path` in temp), dumps, saved pages and data folders were all deleted. I stopped only processes I started, and none were left running. The clone received empty commits from the measuring runs before it was deleted.
- The `sy-trial` folder in temp was not touched.

## Appendix: evidence (intended for `analysis-011-measurements.md`)

Setup: Windows 11, 24 logical processors, git 2.51.0 for Windows, .NET SDK 10.0.115, Release build of `b121611` (the uncommitted edits are docs and the script only). Fresh clone of git/git in `%TEMP%\switchyard-a11-*` with 86,609 commits; each run added one empty commit. Git ran with an empty global configuration and `GIT_CONFIG_NOSYSTEM=1`. The backend ran with `--no-window` and a disposable `--data-dir`.

**§1 `measure-graph.ps1 -Runs 5`** (median, min–max):
- Backend at start: 54.8 MB
- Open request: 106.3 ms (102.8–117.6)
- First page: 1,779.2 ms (1,735.9–1,818.8)
- Open and first page: 1,886.1 ms (1,853.5–1,923.4)
- Working set after the read: 576.2 MB (571.8–577.2); private 556.8 MB
- A page from the snapshot: 18.0 ms
- `git log` alone: 731.7 ms; output 53.4 MB
- `for-each-ref` alone: 50.9 ms
- Search "fix": 661.2 ms; search "rebase": 612.4 ms
- The commit itself: 113.1 ms
- Commit to notice: 2,016.0 ms (1,973.3–2,036.8)
- Commit to refreshed page: 2,022.7 ms
- Working set at the end: 1,019.3 MB (1,015.7–1,022.2)

**§2 Edge probe** (start = open POST sent):
- First rows: 1,740–1,794 ms. The page itself was done at 1,713–1,769 ms (about 25 ms earlier).
- Outside commit shown: 1,970 / 2,034 / 2,009 ms; refreshed page done 15 ms earlier.
- Heap: 3.5 MB before opening, 9.4 MB after the first page, 290.1 MB after scrolling through every page.

**§3 `dotnet-counters`:**

| Moment | gen2 | LOH | Committed | Working set | Private |
|---|---|---|---|---|---|
| After the first read, last GC during the read | 260.9 MB | 68.2 MB | 368.0 MB | 522–550 MB | 482 MB |
| After the first read and an induced full GC | 267.9 MB | 14.1 MB | 312.0 MB | about 522–550 MB | 480 MB |
| After a refresh, last GC during the refresh | 525.5 MB | 393.5 MB (129 MB free) | 946.0 MB | 998–1,052 MB | 981 MB |
| After a refresh and an induced full GC | 261.8 MB | 17.7 MB | 569.2 MB | 935–981 MB | 891 MB |

`dotnet-gcdump` total: 265.9 MB (lossy-buffering warning on .NET 10).

**§4 Snapshot.** Component deltas: raw output 53.6 MB; UTF-16 string 106.6 MB; rows 80.2 MB (971 B/row); layout 168.2 MB (2,036 B/row).

Walk over 86,615 rows:

| Part | MB | B/row |
|---|---|---|
| `GraphRow` objects | 9.3 | 112 |
| Hash strings | 8.6 | 104 |
| Parent arrays | 2.8 | 34 |
| Parent hash strings | 10.8 | 130 |
| Author names | 4.5 | 54 |
| Author emails | 4.9 | 60 |
| Subjects (46 chars on average) | 9.6 | 117 |
| Body previews (164 chars on average) | 29.0 | 352 |
| `LayoutRow` objects | 3.3 | 40 |
| `List<LayoutLine>` objects | 2.6 | 32 |
| `LayoutLine[]` arrays (capacity 120.8 on average) | 161.6 | 1,956 |
| Row and layout arrays | 2.0 | 24 |
| Hash index | 2.3 | 28 |
| **Sum** | **251.4** | **3,043** |

Lines: 7,320,783 in total, 84.5 per row, at most 190, 189 columns wide. Exactly sized arrays would take 113.7 MB; packed at 4 bytes per line, 27.9 MB.

**§5 Time.** Phases of the read (mean of 5): log 723.8 ms, decode 16.1, parse 111.2, layout 205.5, constructor 21.5.

Each command alone (median of 7):
- Open: identify 36.2 ms
- Check: for-each-ref 47.6, symbolic-ref 36.9, rev-parse 37.1, stash list 35.7, worktree list 34.6, status 100.8
- Read: stash list 34.6, for-each-ref 47.6, remote 35.8, symbolic-ref 32.6, rev-parse 34.5

Arrangements:
- 11 in sequence: 477.1 ms
- 7 distinct in parallel: 134.8 ms
- 6 without status in parallel: 60.0 ms
- Log alone: 724.8 ms
- Log plus the 7 in parallel: 760.3 ms

**§6 Prototypes** (console harness, base working set 25 MB):
- Current `RefreshAsync`: 1,323–1,331 ms; working set 486–487 MB after the first read and 906–910 MB after the second.
- Then one aggressive GC: 114–118 ms pause; working set 345 MB.
- Streamed parse with interned names, parent row indices and packed lines:
  - Read time: 978 ms. Layout: 25 ms.
  - Working set: 211 MB after the read, 332–347 MB with two snapshots alive.
  - Live heap: 87 MB (1,058 B/row).
  - Parts: body previews 29.7 MB, packed lines 27.9 MB, index 10.9 MB, subjects 10.3 MB.

**§7 Interface shapes in Edge** (all 434 pages):

| Shape | JS heap | Per row |
|---|---|---|
| Current | 280.3 MB | 3,394 B |
| Rows only | 51.1 MB | 619 B |
| Packed lines (plain arrays) | 84.8 MB | 1,027 B |
| Packed lines and lean rows | 70.1 MB | 849 B |
| One `Int32Array` per page | 38.0 MB + 28.3 MB typed arrays | 802 B |

Page JSON per row: 4,471 B now, 1,349 B packed, 1,204 B packed and lean. First page: 698 KB, 240 KB, 208 KB.
