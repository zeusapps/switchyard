# Analysis report: show-author-avatars / recheck after fix round 1 (analysis-2)

## Review target

- Reviewer / role: analysis-2 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code (version as the ledger records it; not checked independently) / subagent in auto mode / `claude-opus-5-5`
- Date: 2026-12-21T20:38Z
- Change root / assignment: `openspec/changes/show-author-avatars` in the worktree of branch `change/show-author-avatars` / analysis-2 (recheck)
- Task and requirement references: tasks 2.3, 3.1-3.5 in [tasks.md](../tasks.md); [design.md](../design.md) decisions 4 and 5; [specs/author-pictures/spec.md](../specs/author-pictures/spec.md); roadmap shared decision 12; brief "Decisions every specialist needs"
- Scope and relevant neighboring paths: the files of fix round 1: `src/ZeusApps.Git.Server/Avatars/AvatarService.cs`, `tests/ZeusApps.Git.Tests/AvatarEndpointTests.cs`, `ui/e2e/measure-graph.spec.ts`, `ui/src/app/state/{with-preferences.ts,with-author-pictures.ts,with-author-pictures.spec.ts}`, `ui/src/app/layout/graph/{graph-row.ts,graph-row.spec.ts,graph-view.html,graph-geometry.ts}`, `ui/src/app/layout/person-picture/{person-picture.ts,person-picture.spec.ts}`, `ui/src/app/layout/details-panel/{details-panel.html,details-panel.spec.ts}`. Neighbors read: `ui/e2e/app.ts` (sign-in and preferences), `src/ZeusApps.Git.Server/LocalServer.cs` (`/connect`, sender and session checks), `ui/src/app/state/app.store.ts` (callers of `savePending`), `ui/src/app/layout/graph/graph-row.html:98-101`, `ui/src/app/layout/person-picture/person-picture.scss:21-25`, profile "Tests" and "Scope of robustness".
- Baseline commit: `adc9308`
- Implementation identity (before): `head=adc9308 baseline=adc9308 files=45 diff=6f402ae1905b untracked=19/02dd8c0fbe91` (tracked diff SHA-256 `6f402ae1905bc413b55f51fdae33be590a8dae183785c5a91a4e946e3012d6c7`). Same as the assignment expected.
- Before/after identity: after the analysis: `head=adc9308 baseline=adc9308 files=45 diff=6f402ae1905b untracked=19/02dd8c0fbe91`. Same as before. No unexpected edit.
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md) ANALYSIS-001 to ANALYSIS-005; QA-001 in [qa-001.md](qa-001.md) only as far as its fix touches the store's lookup queue.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Probe safety (ANALYSIS-001) | Read `measure-graph.spec.ts:56-64`, `app.ts:57,109-125`, `LocalServer.cs` `/connect`, `CheckSenderAsync`, `CheckEndpointAsync` | The probe signs in with `context.request.get(connectUrl)`, which stores the `HttpOnly` cookie in the context, then `PUT /api/preferences` `{ authorPictures: false }` before the page opens. API requests send no `Origin` or `Sec-Fetch-Site`, so the sender check passes, as for `app.ts:125` | Fixed, by reading. The probe was not run |
| Shared fetch (ANALYSIS-002) | Read `AvatarService.cs:35,91-124` | `GetOrAdd` stores a `Lazy`; only the stored `Lazy` is returned and read; `Lazy` default mode runs its factory once | Fixed. See re-verification |
| Store access (ANALYSIS-003) | `grep inject\|AppStore` in `graph-row.ts`, `person-picture.ts` and their specs; read `graph-view.html:89-90`, `details-panel.html` | No match. Both take `pictureFor` as input and emit an output; containers bind `store.pictureFor()` and `store.wantPicture($event)` | Fixed |
| Lookup queue (ANALYSIS-004, QA-001 interplay) | Read `with-author-pictures.ts:41-106`, `with-preferences.ts:37-68,115`, callers in `app.store.ts:315,576` | `inTurn` hands its place to the next waiter in `finally`; `saved` is awaited before `inTurn`; the generation is checked inside the turn, before `api.avatar` | Fixed. No endless wait found. See re-verification |
| Duplication (ANALYSIS-005) | `grep "agent-pictures/"`; compared the two effects; `grep f1f3f5` | Prefix test at `graph-row.ts:145` (twice) and `person-picture.ts:37`; same effect at `graph-row.ts:126-131` and `person-picture.ts:40-45`; `#f1f3f5` at `graph-row.html:100` and `person-picture.scss:25` | Not gone. The PM deferred it; the ledger's note that the fix of 003 removes it is not correct |
| New tests of fix round 1 | Read `AvatarEndpointTests.cs:255-297`, the new store tests at `with-author-pictures.spec.ts:120-155` | The new service test repeats the behavior of `Many_asks_for_one_person_make_one_request` and does not force the race | ANALYSIS-031 |
| Regressions in touched files | Read the diff of each file listed above | A doc comment lost its place in `with-author-pictures.ts:9-13` | ANALYSIS-032 |
| Builds, tests, measurements | Not run | The assignment forbids them while QA runs the suite | Static analysis only. Windows only, by reading |

## Findings

### ANALYSIS-031: The new race test repeats an existing test and does not force the race

- Severity: suggestion. Does not break acceptance or safety.
- Related task / requirement: task 2.3; profile "Tests" ("One test per behavior"); ANALYSIS-002
- Locations: `tests/ZeusApps.Git.Tests/AvatarEndpointTests.cs:272-297` (`Simultaneous_asks_that_start_together_make_one_request_and_the_fetch_leaves_the_list`), and `:255-270` (`Many_asks_for_one_person_make_one_request`)
- Observation: both tests check one rule: many asks for one person make one request. The new test builds its own `AvatarService` (about 10 lines of setup) and starts 64 `Task.Run` calls behind a `ManualResetEventSlim`. `start.Set()` runs right after the tasks are queued, so most tasks start later, one after the other, on the thread pool. The window of the old race was the few microseconds in which two threads run the `GetOrAdd` factory together. So the test would pass on the old code in most runs. It does not prove the fix. The ledger calls it "a test that forces the race"; it does not force it. The `Lazy` fix is correct by construction (see re-verification), and analysis-001 said that no new test is needed for a race. The one extra check, "the fetch leaves the list", is already covered: every endpoint test of the background fetch calls `WhenIdleAsync`, which would not end if a key stayed in `inFlight`.
- Proposed improvement and benefit: remove the new test. About 26 lines less, and no test that looks like proof but passes on the broken code.
- Behavior-preservation risks: none for the product.
- Evidence type: source observation
- Verification / measurement plan: the remaining .NET tests.
- Relationship: follows from ANALYSIS-002; same kind as ANALYSIS-012

### ANALYSIS-032: The clock's doc comment now sits above `MAX_LOOKUPS`

- Severity: suggestion. Does not break acceptance or safety.
- Related task / requirement: ANALYSIS-004 fix
- Locations: `ui/src/app/state/with-author-pictures.ts:9-13`
- Observation: the fix put `MAX_LOOKUPS` between the comment "The time in milliseconds. Tests replace it." and `AVATAR_CLOCK`. Now `AVATAR_CLOCK` has no doc comment, and `MAX_LOOKUPS` has two, the first of which describes the clock.
- Proposed improvement and benefit: move line 9 down to just above `AVATAR_CLOCK` (line 13). No line added.
- Behavior-preservation risks: none.
- Evidence type: source observation
- Verification / measurement plan: read the lines.
- Relationship: none

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `head=adc9308 ... diff=6f402ae1905b untracked=19/02dd8c0fbe91` | `measure-graph.spec.ts:59-64`: sign-in by API request, then `PUT /api/preferences` with `authorPictures: false`, then `page.goto(origin + "/")`. `/connect` sets the session cookie with `Path=/` and redirects; Playwright keeps the cookie in the context, which the page shares. The PUT has no `Origin`, so `CheckSenderAsync` lets it pass, the same as `app.ts:125`. The preferences endpoint takes a partial change (the interface sends `{ authorPictures }` alone). If the sign-in failed, the page would not load, and no lookup could reach the backend. Limitation: the PUT's status is not checked, as in `app.ts`. The probe was not run. | verified (by reading) |
| ANALYSIS-002 | same | `inFlight` holds `Lazy<Task<AvatarEntry?>>` (`AvatarService.cs:35`). (1) One start per key: `GetOrAdd` can call the factory twice, but each caller gets the one stored `Lazy`; the factory only makes a `Lazy` and starts nothing; `Lazy` in its default mode (`ExecutionAndPublication`) runs `Task.Run` once. (2) The key is always removed: the task starts only after its `Lazy` is stored, and its `finally` removes the key. The removal cannot hit a newer entry, because no new entry can be added while the old one is stored, and only this `finally` removes it. An exception that `FetchCoreAsync` does not catch (for example after `Dispose`) still runs the `finally`. (3) `WhenIdleAsync` ends: the `finally` runs before the task completes, so after `Task.WhenAll` the keys are gone; reading `.Value` of a `Lazy` that its caller has not read yet only starts the one fetch earlier. A faulted fetch makes `WhenIdleAsync` throw; that is test-only. | verified |
| ANALYSIS-003 | same | `graph-row.ts` and `person-picture.ts` import no `inject` and no store. Inputs `pictureFor` (`graph-row.ts:59`, `person-picture.ts:28`), outputs `pictureWanted` and `wanted`. Containers: `graph-view.html:89-90`, `details-panel.html:76,83,110,120`. The component specs set inputs and subscribe to outputs, with no fake store (`graph-row.spec.ts:8-18`, `person-picture.spec.ts:5-16`). Rows still ask only for their own author (`pictureEmail` for commit rows that are not merges). `pictureFor` changes identity only when pictures turn on or off, and reading it inside `picture`/`source` tracks `store.pictures`, so the nodes follow the answers. | verified |
| ANALYSIS-004 | same | `MAX_LOOKUPS = 2`; `inTurn` takes a free place or waits in a FIFO list; in `finally` it gives its place to the next waiter, or frees it. `work` errors go to the `finally` too, so a failed lookup does not keep its place. A lookup can wait only for (a) `saved` and (b) a place. (a) `flush` returns the running `drain()`; `drain` catches every save error and returns, so `saved` settles when the save is answered or fails; a failed save then lets the lookups go (they answer `none`, which is the documented failed-save path). (b) A place frees when `api.avatar` settles; the server ends each lookup within its 4-slot semaphore plus the 8-second timeout. Neither waits forever unless the local server stops answering, which stops the whole app anyway. Turning pictures off while lookups wait: `generation++`; a waiting lookup checks `sent === generation` inside its turn and returns `null` without calling `api.avatar`, then drops its answer. Store test for the order at `with-author-pictures.spec.ts:137-155`. Turning off while lookups are queued has no unit test; the code path was checked by reading only. | verified |
| ANALYSIS-005 | same | The store's `pictureFor` still gives only the address, so both components still test the `"agent-pictures/"` prefix (`graph-row.ts:145` twice, `person-picture.ts:37`). The ask effect is still copied (`graph-row.ts:126-131`, `person-picture.ts:40-45`; now it emits an output). `#f1f3f5` is still in `graph-row.html:100` and `person-picture.scss:25`. | still open (deferred suggestion; not resolved by the fix of 003) |

## Assessment and limitations

- Fix round 1 fixes ANALYSIS-001, 002, 003 and 004. ANALYSIS-005 remains, as a deferred suggestion. The PM's note that the fix of 003 removes it is not correct, because the components still find the agent case from the address.
- New findings from the fix round: ANALYSIS-031 and ANALYSIS-032, both suggestions. Neither breaks agreed acceptance, safety or a rule. No regression in behavior was found.
- Checked with no finding:
  - `flush` now returns the running save, and `app.store.ts:315` waits for it. `drain` never rejects, so this cannot hang the reconnect.
  - There is one small gap: a change made in the microtask between the end of `drain`'s loop and the clear of `running` would wait for the next change. Only a user event or a timer calls `change`, and both are macrotasks, so the user does not hit this. The profile's scope says to add no code for it.
  - Two lookups at a time halve the outside fetches in parallel (the server allows 4). With a network that drops packets, 30 new people take about 2 minutes to fill instead of about 1, and the order stays FIFO, as the browser's own queue was. This is the agreed trade-off of the fix for ANALYSIS-004. Not measured.
- Deferred findings from analysis-001 (006 to 013) were not rechecked. ANALYSIS-012 still applies to the component specs, for example `details-panel.spec.ts:64,73` against `person-picture.spec.ts:19,40`.
- Not performed: no build, no test, no browser run and no probe run, as the assignment requires. Windows only, by reading the code; nothing was tried on macOS.
- Unexpected writes: none. The identity before and after is the same. I wrote only this report.
- Decisions for the PM: whether to take ANALYSIS-031 and ANALYSIS-032 (both small) in fix round 2 if one runs for other reasons.
