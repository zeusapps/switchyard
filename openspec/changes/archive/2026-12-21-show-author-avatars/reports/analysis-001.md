# Analysis report: show-author-avatars / final review (analysis-1)

## Review target

- Reviewer / role: analysis-1 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code (version 2.1.353 as the ledger records it; not checked independently) / subagent in auto mode / `claude-opus-5-5`
- Date: 2026-12-21T19:57Z
- Change root / assignment: `openspec/changes/show-author-avatars` in the worktree of branch `change/show-author-avatars` / analysis-1
- Task and requirement references: tasks 2.1-2.5 and 3.1-3.5 in [tasks.md](../tasks.md); [design.md](../design.md) decisions 1-9; [specs/author-pictures/spec.md](../specs/author-pictures/spec.md); [specs/commit-graph/spec.md](../specs/commit-graph/spec.md)
- Scope and relevant neighboring paths: `src/ZeusApps.Git.Core/Avatars/`, `src/ZeusApps.Git.Core/DataFolder.cs`, `src/ZeusApps.Git.Core/Preferences.cs`, `src/ZeusApps.Git.Server/Avatars/`, `src/ZeusApps.Git.Server/LocalServer.cs`, `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs`, `ui/src/app/state/with-author-pictures.ts`, `ui/src/app/state/app.store.ts`, `ui/src/app/state/with-preferences.ts`, `ui/src/app/layout/person-picture/`, `ui/src/app/layout/graph/graph-row.*`, `ui/src/app/layout/graph/graph-geometry.ts`, `ui/src/app/layout/details-panel/`, `ui/src/app/layout/overlays/actions.ts`, `ui/angular.json`, the new and changed tests, `scripts/collect-licenses.ps1`, `docs/architecture.md`. Neighbors read: `ui/src/app/layout/graph/graph-view.*`, `ui/src/app/layout/file-list/file-list.ts`, `ui/src/app/core/http.ts`, `ui/e2e/app.ts`, `ui/e2e/measure-graph.spec.ts`, `src/ZeusApps.Git.Server/Updates/UpdateManager.cs`, "Shared decisions" of `docs/roadmaps/v1.md`.
- Baseline commit: `adc9308`
- Implementation identity (before): `head=adc9308 baseline=adc9308 files=43 diff=42bc14a00cba untracked=19/6853570af8f6` (tracked diff SHA-256 `42bc14a00cba9fdf4781651114dafa4942414e9290b1cd5246ae475961bde30b`; 19 untracked files, 24 modified files, as the assignment expected)
- Before/after identity: after the analysis: `head=adc9308 baseline=adc9308 files=43 diff=42bc14a00cba untracked=19/6853570af8f6`. Same as before. No unexpected edit.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Concurrency of the server cache | Read `AvatarService.cs`, `AvatarCache.cs`, `AvatarEndpointTests.cs`, `FakeAvatars.cs` | `Fetch` uses `ConcurrentDictionary.GetOrAdd` with a factory that starts `Task.Run` | Semaphore of 4, background refresh, backoff and timeout are sound. The shared fetch per email has a race: ANALYSIS-002. Temporary files can stay: ANALYSIS-011 |
| Outside requests from automated checks | Read `ui/e2e/app.ts` and every spec that starts its own backend | `measure-graph.spec.ts` uses `start()` and `browser.newContext()`, not `openApp` | ANALYSIS-001 |
| Interface store state machine | Read `with-author-pictures.ts`, `with-preferences.ts`, `app.store.ts` | States `loading`, `none` (with time), `picture`, `agent`; generation counter; 10-minute re-ask on the next `wantPicture` | Correct against design decision 5. The 10-minute re-ask happens only when a row or panel calls again (a row that stays on screen does not); the design and the known limitations say so. No finding |
| Architecture | Compared with shared decision 12 and the file icon pattern (`file-list.ts` `iconFor` input) | `GraphRow` had only inputs and outputs before this change; it and `PersonPicture` now inject `AppStore` | ANALYSIS-003 |
| Duplication graph versus panel | Read `graph-row.ts`, `graph-row.html`, `person-picture.ts`, `person-picture.scss` | Same ask effect twice; `"agent-pictures/"` prefix test in 3 places; `#f1f3f5` twice | ANALYSIS-005 |
| Render work of the rows | Read `graph-row.ts` computeds | `picture` returns a new object on every change of the `pictures` map | ANALYSIS-006 (hypothesis) |
| Browser connection use | Read `api-client.ts`, `http.ts`, `LocalServer.cs` (loopback HTTP, so HTTP/1.1 in the page) | One lookup per new person, all at once, and each waits for the outside fetch | ANALYSIS-004 (hypothesis) |
| Memory of `authorEmail` | Read `with-graph.ts` (pages of 200, never evicted), `docs/architecture.md` "Speed of the graph" | No string sharing in the interface | ANALYSIS-007 (estimate, not measured) |
| Docs drift | Read `docs/architecture.md` line 45 and the new section | Row field list not updated | ANALYSIS-008 |
| Fit with existing patterns | Compared `AvatarOptions` with `UpdateOptions`, the preference with `automaticUpdateChecks`, the store join with the 15-feature limit | Same shapes, same flows, joined with `withPreferences` and a comment | Good fit. No finding |
| Assets and licenses | Read `ui/angular.json`, `scripts/collect-licenses.ps1` | `claude.svg` copied twice | ANALYSIS-009 |
| Small simplifications | Read `AvatarEndpoints.cs`, `RepositoryEndpoints.cs` | Per-request JSON options; stash email blanked on both sides | ANALYSIS-010, ANALYSIS-013 |
| Tests | Read the .NET and interface test names and bodies, compared layers | Same rule tested in two layers in several places | ANALYSIS-012 |
| Builds, tests, measurements | Not run | The assignment forbids builds, `dotnet test`, `npm test` and browser tests while QA runs the suite | Every performance claim here is a hypothesis with a measurement plan |

## Findings

### ANALYSIS-001: The graph measurement probe now sends real requests to Gravatar and GitHub

- Severity: warning. Breaks an agreed safety decision.
- Related task / requirement: brief "Decisions every specialist needs" (no real outside request in any automated test); profile "Safety" (contact no remote other than package registries and documentation); task 3.5
- Locations: `ui/e2e/measure-graph.spec.ts:56-60` (unchanged file, changed behavior); `ui/e2e/app.ts:57`; `src/ZeusApps.Git.Core/Preferences.cs` (`AuthorPictures = true`)
- Observation: `app.ts` turns pictures off for every spec that uses `openApp`. `measure-graph.spec.ts` does not use `openApp`. It starts its own backend with a new data folder and opens the page in a plain `browser.newContext()`. So pictures are on by default there. The probe scrolls through the whole git/git history (about 86,600 commits). Each rendered row asks for its author, and the backend then asks Gravatar or GitHub for every distinct author email it sees (some thousands). The roadmap exception allows only the clone of git/git. The requests would also distort the numbers that the probe reports (connections, heap).
- Proposed improvement and benefit: in `measure-graph.spec.ts`, before `page.goto`, turn pictures off for the run, for example `await context.request.put(origin + "/api/preferences", { data: { authorPictures: false } })` after the connect, or a `page.route("**/api/avatars/**", ...)` that answers `{ kind: "none" }`. One or two lines. A probe that should include pictures can answer the lookups from `page.route`, as `author-pictures.spec.ts` does.
- Behavior-preservation risks: none for the product. The heap number stays comparable with the recorded 81 MB.
- Evidence type: source observation
- Verification / measurement plan: read the probe. Optionally run it once on a disposable clone with the backend's network blocked and check that the backend log has no `Picture ... was not fetched` line.
- Relationship: none

### ANALYSIS-002: The shared fetch per email can start twice, or stay stuck

- Severity: warning. Can break the agreed rule "at most once at a time" and can hang a test. Rare.
- Related task / requirement: task 2.3; spec "Requests that leave the app" (at most one request per person at a time); design decision 4
- Locations: `src/ZeusApps.Git.Server/Avatars/AvatarService.cs:110-121` (`Fetch`), `:92-98` (`WhenIdleAsync`)
- Observation: `Fetch` calls `inFlight.GetOrAdd(key, _ => Task.Run(...))`. The documented behavior of `GetOrAdd` with a factory is that two threads can both run the factory; only one value is stored. Here the factory starts the work, so:
  1. Two lookups for the same key at the same time can send two outside requests. The losing task's `finally` then removes the winner's entry with `TryRemove(key, out _)`, so a third lookup can start a third request.
  2. `Task.Run` can finish before `GetOrAdd` stores the task (for example a fast failure while the calling thread is preempted). The `finally` then finds nothing to remove, and the completed task stays in `inFlight` for the rest of the run. Every later `Fetch` for that email returns the old result: the email never gets a picture or a refresh until a restart. `WhenIdleAsync` then loops for ever, because `Task.WhenAll` of a completed task completes at once and the dictionary never empties.
  The interface asks once per email, so (1) needs a background refresh and a lookup together, or a test such as `Many_asks_for_one_person_make_one_request`. (2) needs thread preemption at the wrong moment. Both are rare, but the fix is small.
- Proposed improvement and benefit: add the task to the dictionary before the work starts, and remove only that task. For example:

  ```csharp
  var started = new TaskCompletionSource<AvatarEntry?>(TaskCreationOptions.RunContinuationsAsynchronously);
  var shared = inFlight.GetOrAdd(remote.Key, started.Task);
  if (shared == started.Task) _ = RunAsync(remote, started); // try { result = await FetchCoreAsync } finally { inFlight.TryRemove(KeyValuePair.Create(remote.Key, started.Task)); started.SetResult(result); }
  return shared;
  ```

  This keeps one request per email under any timing, and `WhenIdleAsync` always ends.
- Behavior-preservation risks: the existing tests for one request, the background fetch and the backoff cover the change. An exception that is not caught in `FetchCoreAsync` must still complete the task (use `TrySetException`).
- Evidence type: source observation, with the documented `GetOrAdd` behavior
- Verification / measurement plan: the existing tests `Many_asks_for_one_person_make_one_request`, `An_old_picture_is_served_while_one_background_fetch_replaces_it` and the backoff tests. No new test is needed for a race.
- Relationship: none

### ANALYSIS-003: The graph row and the person picture read the store, against shared decision 12

- Severity: warning. Drift from an agreed architecture rule; the change records no exception.
- Related task / requirement: tasks 3.2 and 3.3; roadmap shared decision 12 ("Container components read the store and call its methods. Presentational components use only inputs and outputs.")
- Locations: `ui/src/app/layout/graph/graph-row.ts:122-146`; `ui/src/app/layout/person-picture/person-picture.ts:21-44`; containers `ui/src/app/layout/graph/graph-view.ts:65,153,171-174` and `ui/src/app/layout/details-panel/details-panel.html`
- Observation: before this change `GraphRow` had only inputs and outputs. Now it injects `AppStore`, reads `authorPictures` and `pictureSource`, and calls `wantPicture` from an effect in every row. `PersonPicture` does the same. The app already solved the same problem for file icons (step 6a): the container passes a lookup function as an input (`[iconFor]="store.fileIconFor()"` in `details-panel.html`, `iconFor` in `file-list.ts`). The graph view already tracks the rendered range (`range`) and asks the store for those rows (`ensureRows`); that is the natural place to ask for the pictures of the same rows.
- Proposed improvement and benefit: let the containers own the store access.
  - `GraphView` passes the picture source to each row as an input (for example `[picture]="pictureFor(index)"` or a `pictureFor` function input as with `iconFor`), and asks for the authors of the rendered range in its existing range effect.
  - `DetailsPanel` passes `[src]` to `PersonPicture` and asks for the author and co-authors of the shown commit.
  - `PersonPicture` keeps only inputs (source, name, size) and its local `failed` state.
  This keeps the rule, removes the per-row effect, and removes the duplication in ANALYSIS-005. The row stays testable without a store.
- Behavior-preservation risks: rows must still ask only for their own author (the rendered range is the same set). The tests of the row and the panel change from a fake store to inputs.
- Evidence type: source observation
- Verification / measurement plan: the existing unit tests of the row, the panel and the store, rewritten to inputs; the browser spec `author-pictures.spec.ts`.
- Relationship: resolves ANALYSIS-005 when applied

### ANALYSIS-004: Waiting lookups can take every browser connection to the local server

- Severity: warning. Performance hypothesis; not measured.
- Related task / requirement: design decisions 1 and 5; the graph speed targets in `docs/architecture.md` "Speed of the graph" (no empty row once scrolling stops)
- Locations: `ui/src/app/state/with-author-pictures.ts:47-65`; `src/ZeusApps.Git.Server/Avatars/AvatarService.cs:62-88` (`LookupAsync` waits for the fetch); `src/ZeusApps.Git.Server/LocalServer.cs:132-136` (plain HTTP on loopback)
- Observation: the page talks to the server over plain HTTP, so the browser uses HTTP/1.1 and keeps at most 6 connections to it. The store sends one lookup for each new person at once, with no limit. A lookup for an unknown person waits on the server for the outside fetch: first for one of the 4 slots, then up to 8 seconds. With 30 new authors on one screen, the 6 connections stay busy until the lookups end. During that time a page of graph rows, the commit details or a diff waits in the browser's queue.
  - Normal network (about 0.2 s per picture): about 8 rounds of 4, about 1.5 s of busy connections. Hypothesis: a scroll or a selection waits a few hundred ms more.
  - A network that drops packets to Gravatar (firewall, VPN, captive portal): each round of 4 ends at the 8-second timeout, so 30 lookups hold the connections for about a minute. Hypothesis: graph pages and details do not load in that time. Without any network the requests fail fast, so the offline case is not affected.
- Proposed improvement and benefit: keep connections free for the app's own requests. The smallest change is in the store: at most 2 lookups in flight, the rest in a small queue (about 10 lines). An alternative is a server lookup that does not wait longer than a short time, but that delays pictures until the next ask, so the queue is better.
- Behavior-preservation risks: pictures appear in a slightly different order. The "one lookup per email" rule stays.
- Evidence type: performance hypothesis
- Verification / measurement plan: a one-off browser probe (not a suite test): `page.route("**/api/avatars/lookup**")` that answers after 8 seconds for 30 emails, then select a commit and measure the time to the details panel and to a new graph page, with pictures on and off. Run it in Edge on Windows only.
- Relationship: none

### ANALYSIS-005: The graph node and the panel picture repeat the same picture logic

- Severity: suggestion
- Related task / requirement: tasks 3.2-3.4
- Locations: `ui/src/app/layout/graph/graph-row.ts:126-130` and `ui/src/app/layout/person-picture/person-picture.ts:38-43` (same effect); `graph-row.ts:144` (prefix test written twice in one line), `person-picture.ts:34`, `with-author-pictures.ts:13-14` (the `"agent-pictures/"` prefix); `graph-row.html:100` and `person-picture.scss:25` (`#f1f3f5`)
- Observation: the store knows whether an answer is an agent (`state: "agent"`), but `pictureSource` returns only the address. Both components then find out again from the address prefix. The ask effect is copied. The agent background color is written twice, once in a template and once in a style sheet. The graph needs its own SVG drawing, so two renderers are justified; the copied knowledge is not.
- Proposed improvement and benefit: let the store answer `{ src, agent }` (or the `AuthorPicture` itself) and drop the prefix tests. Put the background in one CSS custom property, for example `--agent-picture-background`, and use it in both places. With ANALYSIS-003 the effect goes away; without it, one helper that creates the ask effect removes the copy. Removes about 6 lines and one hidden coupling to the asset folder name.
- Behavior-preservation risks: none; the same pictures and colors.
- Evidence type: source observation
- Verification / measurement plan: existing unit tests of the row, the picture and the store.
- Relationship: ANALYSIS-003 resolves most of it

### ANALYSIS-006: Rows with a picture redraw on every answer for any person

- Severity: suggestion. Performance hypothesis; small.
- Related task / requirement: task 3.2 ("Rows ask only for their own author"), design goal "work grows with the number of different people"
- Locations: `ui/src/app/layout/graph/graph-row.ts:138-145`
- Observation: `picture` reads `pictureSource(email)`, which reads the whole `pictures` map. Every answer (and every `loading` mark) makes a new map, so `picture` runs again in every rendered row. A row with a picture returns a new object each time, so its template is checked again. With about 40 rows on screen and 30 answers, that is about 1,200 row checks with no change in the DOM. A row without a picture returns `null` and is not checked again. `PersonPicture.source` returns a string, so it is not affected.
- Proposed improvement and benefit: split the computed. A `pictureSrc` computed returns the string (stable), and `picture` builds the box from `pictureSrc` and `node`. Then a row redraws only when its own picture changes. About 2 lines.
- Behavior-preservation risks: none.
- Evidence type: performance hypothesis
- Verification / measurement plan: in the Performance panel of Edge, record the first screen of a repository with many authors (lookups answered by `page.route`) and compare the scripting time of change detection before and after.
- Relationship: none

### ANALYSIS-007: `authorEmail` costs about 3.5 MB of interface heap on the git/git history; the design's "no extra copy" claim has no code behind it

- Severity: suggestion. Estimate; not measured.
- Related task / requirement: design decision 5 ("The interface keeps it the way it keeps the shared author name, so a long history holds no extra copy for each row"); ledger PM decision ("treats the email like the shared author name to keep the memory budget"); the interface heap budget of 100 MB in `docs/architecture.md` "Speed of the graph"
- Locations: `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs:22,326`; `ui/src/app/core/repository-types.ts:56-57`; `ui/src/app/state/with-graph.ts:140-141` (`toCached` keeps the parsed rows as they are)
- Observation: the sharing of names is in the backend (`CommitStreamParser`). The interface keeps each page as `JSON.parse` made it. `authorName` is not shared there, and neither is `authorEmail`. V8 makes only very short parsed strings shared, and most emails are longer. Estimate for one row: a one-byte string of about 22 characters (about 36 bytes with its header) plus one property slot (4 bytes), so about 40 bytes. For 86,600 rows that is about 3.5 MB, so the recorded 81 MB would become about 85 MB, still under the 100 MB budget. On the wire it adds about 7.5 KB to a page of 200 rows. The server holds no new data, because Core's `GraphRow` already has the email.
- Proposed improvement and benefit: no code change is needed while the budget holds. Correct the sentence in `design.md` (PM) so it does not claim sharing in the interface. If a later measurement comes close to 100 MB, intern `authorName` and `authorEmail` in `toCached` with one `Map<string, string>` per repository. That would save more than the email costs, but it adds code, so only with a measured need.
- Behavior-preservation risks: none for the doc fix.
- Evidence type: performance hypothesis (estimate)
- Verification / measurement plan: `ui/e2e/measure-graph.spec.ts` on a disposable git/git clone, after ANALYSIS-001 is fixed, and compare the "JavaScript heap after reading every page" with 81 MB. Edge on Windows only.
- Relationship: ANALYSIS-008 (same field, other document)

### ANALYSIS-008: `docs/architecture.md` still lists the row fields without the author email

- Severity: suggestion. Docs drift.
- Related task / requirement: brief, group 3 permitted paths ("the graph-row line of `docs/architecture.md`"); task 2.5
- Locations: `docs/architecture.md:45` ("A row sends only what the graph shows: hash, author name and time, subject, body preview (200 characters), labels and its lines")
- Observation: the brief allowed this line to change, but it was not changed. A row now also sends the author email (empty for a stash). The new "Author pictures" section does not mention the row field either. A later change that trims the row could remove the email and break the pictures.
- Proposed improvement and benefit: add "author email (for its picture; empty for a stash)" to the list on line 45. One line.
- Behavior-preservation risks: none.
- Evidence type: source observation
- Verification / measurement plan: read the line.
- Relationship: ANALYSIS-007

### ANALYSIS-009: Claude's picture is shipped twice

- Severity: suggestion
- Related task / requirement: task 3.4; design decision 8
- Locations: `ui/angular.json:26,28`; `ui/src/app/state/with-author-pictures.ts:13`
- Observation: the glob `*.svg` from `node_modules/material-icon-theme/icons` already copies `claude.svg` to `file-icons/`. The new line copies the same file again to `agent-pictures/`. The `file-icons/` path also gets the one-day browser cache rule in `LocalServer.CheckSenderAsync`; `agent-pictures/` gets `no-store`.
- Proposed improvement and benefit: point `AGENT_PICTURES.claude` at `file-icons/claude.svg` and remove `angular.json` line 28. One build rule less, and the picture is cached like the icons. If ANALYSIS-005 is not applied, the agent test by prefix must then accept both folders, so do this together with ANALYSIS-005.
- Behavior-preservation risks: the browser spec checks `agent-pictures/claude.svg` in the address and needs the new path.
- Evidence type: source observation
- Verification / measurement plan: the agent picture test in `author-pictures.spec.ts`.
- Relationship: ANALYSIS-005

### ANALYSIS-010: The lookup endpoint builds new JSON options for every request

- Severity: suggestion
- Related task / requirement: task 2.4
- Locations: `src/ZeusApps.Git.Server/Avatars/AvatarEndpoints.cs:15-19`
- Observation: every lookup creates a new `JsonSerializerOptions`. System.Text.Json keeps its type data per options instance, so each request builds it again. It is the only endpoint with its own options. The options only leave out `null` fields, and the interface reads `kind` first, so `key: null` or `agent: null` would do no harm.
- Proposed improvement and benefit: return `Results.Json(lookup)` with the app's default options, or keep the options in one `static readonly` field. Removes 4 lines and the per-request work.
- Behavior-preservation risks: with default options the `none` answer gets `"key":null,"agent":null`. The interface type `AvatarLookup` and the tests read only the fields of each kind.
- Evidence type: source observation
- Verification / measurement plan: the endpoint tests.
- Relationship: none

### ANALYSIS-011: A failed rename leaves a temporary file in the cache folder

- Severity: suggestion
- Related task / requirement: task 2.3; design decision 3 (atomic writes for two app copies)
- Locations: `src/ZeusApps.Git.Core/Avatars/AvatarCache.cs:62-67`
- Observation: the temp file and the rename keep readers safe, also with two app copies. But on Windows, `File.Move(..., overwrite: true)` fails while another reader has the target open without delete sharing (`File.ReadAllBytes` in the other copy, or in this copy when the browser loads the picture during a background refresh). The service then treats it as a failed request (correct), but `<key>.img.<guid>.tmp` stays in the folder for ever. Pictures are a few KB, so this is rare and small.
- Proposed improvement and benefit: delete the temp file when the move fails (`try { File.Move(...) } catch { File.Delete(temporary); throw; }`, 3 lines), or add a one-line known limitation to `docs/architecture.md`, as the profile prefers for rare paths.
- Behavior-preservation risks: none.
- Evidence type: source observation
- Verification / measurement plan: none needed; no test requested.
- Relationship: none

### ANALYSIS-012: Several rules are tested twice in two layers

- Severity: suggestion
- Related task / requirement: profile "Tests" ("One test per behavior. Do not test the same policy again through another layer."); tasks 2.1, 2.3, 3.5
- Locations:
  - `tests/ZeusApps.Git.Tests/AvatarCacheTests.cs` (both tests) and `AvatarEndpointTests.cs:166,241` (restart and damaged `.json` through the endpoint)
  - `AvatarEndpointTests.cs:68,80-108` (noreply URL, agents, no email) and `AvatarSourceTests.cs:18,36,60` (the same rules in Core)
  - `ui/e2e/author-pictures.spec.ts:101-111` ("a long run of commits by one person makes one lookup") and `with-author-pictures.spec.ts:21` plus `author-pictures.spec.ts:74`
  - `ui/e2e/author-pictures.spec.ts:137-158` (merge and stash nodes) and `graph-row.spec.ts:62,73`
- Observation: each pair checks the same rule. The endpoint tests add one thing over the Core tests: "no request is made". One case per rule is enough for that. The two browser tests are not in the list of task 3.5, and each starts the app in two browsers.
- Proposed improvement and benefit: remove `AvatarCacheTests.cs` (keep its "missing `.img`" case only if wanted), keep one `InlineData` in the endpoint theories for agents and no email, and remove the two browser tests. Saves about 80 lines and four browser runs (two specs, Edge and WebKit).
- Behavior-preservation risks: QA may have mapped the "Same person many times" scenario to the browser test; the store unit test covers it.
- Evidence type: source observation
- Verification / measurement plan: the remaining suites.
- Relationship: none

### ANALYSIS-013: The stash row's email is blanked on both sides

- Severity: suggestion
- Related task / requirement: task 3.2
- Locations: `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs:326`; `ui/src/app/layout/graph/graph-row.ts:136`
- Observation: the server sends `""` for a stash row, and the row also checks `row.kind === "commit"` before it asks. Two mechanisms do one job. The row check is needed anyway (it also skips merge nodes).
- Proposed improvement and benefit: drop the server ternary and send the email as it is (one line less; a stash's email is the user's own and is not shown). Or keep it and remove the comment "Empty for a stash row" from the type only if the server rule goes. Very small; take it only together with another edit of that file.
- Behavior-preservation risks: `graph-row.spec.ts:83` and the type comment in `repository-types.ts:56`.
- Evidence type: source observation
- Verification / measurement plan: the row unit tests.
- Relationship: none

## Re-verification

Not applicable: first review of this target.

## Assessment and limitations

- Sound: the 4-request semaphore with the timeout inside the slot, the stale-while-revalidate refresh, the 10-minute backoff, the write order (picture, then `.json`), the key-only log lines, the `TimeProvider` use, `AvatarOptions` like `UpdateOptions`, the preference flow (Core default, `PreferencesResponse`, `PreferencesChange`, store default off until read), the feature join under the store's 15-feature limit, and the store's state machine with its generation counter. Merge and stash nodes keep their geometry through `STASH_NODE_RADIUS`.
- Break agreed acceptance, safety or rules: ANALYSIS-001 (safety decision of the brief and the profile), ANALYSIS-002 (spec "at most once at a time", rare race), ANALYSIS-003 (shared decision 12).
- Performance hypotheses to measure: ANALYSIS-004 (connection use, the most likely to matter in daily use), ANALYSIS-006, ANALYSIS-007.
- Suggestions: ANALYSIS-005, ANALYSIS-008 to ANALYSIS-013.
- Not performed: no build, no test run and no measurement, as the assignment requires. Windows only, by reading the code; nothing was tried on macOS.
- Unexpected writes: none. Identity before and after are the same.
- Decisions for the PM: whether ANALYSIS-003 is fixed now or recorded as a justified exception, and whether ANALYSIS-004 needs the probe before a fix.
