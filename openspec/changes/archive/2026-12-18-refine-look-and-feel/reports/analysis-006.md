> Saved by the orchestrator from the text that the reviewer returned. Reviewer: Analysis 6, code-analyzer. Client: Claude Code 2.1.352, delegated subagent. Model: `claude-opus-5-5`. The reviewer did not attempt the write and quoted no refusal message; it stated that its client instructions forbid subagents from writing report files. The text below is unchanged.

# Analysis report: refine-look-and-feel / round 6

## Review target

- Reviewer / role: Analysis 6 / code-analyzer.
- Client / version / mode / model: Claude Code 2.1.352, delegated independent milestone review, `claude-opus-5-5`.
- Date: 2026-12-17 19:20 UTC.
- Change root / assignment: `openspec/changes/refine-look-and-feel`, Analysis 6, Build 7 resumed.
- Task and requirement references: [tasks 4.1–4.5](../tasks.md), [design decisions 6 and 7](../design.md), [mascot](../specs/mascot/spec.md), `docs/mascot.md`, `docs/development.md`, `docs/architecture.md`, decision 12 in `docs/roadmaps/v1.md`.
- Scope and neighboring paths: `ui/src/app/shared/mascot/*`, `ui/src/app/state/with-mascot.ts` and its spec, `ui/e2e/mascot.spec.ts`, and the rest of `git diff aacae86`. Also read: `app.store.ts`, `with-graph.ts`, `with-search.ts`, `with-repositories.ts`, `with-connection.ts`, `OpenRepository.cs`, `StatusReader.cs`, `PreferencesStore.cs`.
- Baseline commit and HEAD: `aacae867eee8eaddcf67d28fb8babf581da1ad45`.
- Identity command, before and after: `./scripts/review-identity.ps1 -Baseline aacae86 -Paths docs,scripts,src,tests,ui`.
- Both summary lines: `head=aacae86 baseline=aacae86 files=39 diff=3d2f6b25a115 untracked=9/d3d6eb90dd5f`.
- Tracked diff SHA-256, both times: `3d2f6b25a115b445b124202ab5da82f31632fcf2acb930c77415645ce89bfe4c`.
- Manifest: 30 modified and 9 untracked files, the same before and after.
  - Modified, outside `ui/`: `docs/architecture.md`; `src/ZeusApps.Git.Core/{Preferences,Repositories/RepositorySnapshot}.cs`; `src/ZeusApps.Git.Server/{LocalServer,Repositories/RepositoryManager,Repositories/RepositoryTab}.cs`; `tests/ZeusApps.Git.Tests/{PreferencesTests,RepositoryTabFirstReadTests}.cs`.
  - Modified, in `ui/`: `e2e/app.ts`; `src/app/core/{api-client,repository-types}.ts`; `src/app/layout/{details-panel,graph,main-view,status-bar}/*`; `src/app/layout/overlays/actions{,.spec}.ts`; `src/app/state/{app.store,with-overlay,with-preferences,with-preferences.spec}.ts`.
- Untracked files, identical before and after:

| Path relative to `ui/` | SHA-256 |
| --- | --- |
| `e2e/mascot.spec.ts` | `36c4d2e64e2e2cae8d1fb3f96c3add1830919ef40be13a411ccd837b3b1854ca` |
| `src/app/shared/mascot/mascot-art.html` | `e224df8b7010a339e3ecc4b73a98ea5c55ddaee5d11301e16ff8a68e28065acd` |
| `src/app/shared/mascot/mascot-art.scss` | `deacd4a0196424be740c1d2226dc9cb9ae252db735b1dc4968f62027429e32a8` |
| `src/app/shared/mascot/mascot-art.ts` | `b6302e91e54efabec6da83caabfc3f8a0fb96effcbddc9047a188644a9c262a9` |
| `src/app/shared/mascot/mascot.html` | `8dc52562437634a8cd6108e5d7ffbf0b37e13f25b0e90622482834b045c0cdaa` |
| `src/app/shared/mascot/mascot.scss` | `c75be2efbf3ab339b2db3ca27adced00a7eaa63b0ecb24f0d351de9a9bb6fc86` |
| `src/app/shared/mascot/mascot.ts` | `a02cf1d1927cd3438efafbd4630313406a73815c312b9b3ee17a7b7047ffc18e` |
| `src/app/state/with-mascot.spec.ts` | `78365d70c979a593b9d55108cdeb34e6ce8eec9c64a6b241c26a95bf5ae3b629` |
| `src/app/state/with-mascot.ts` | `1a877daf7eb48529a545f806f05a2d16867096e336b3c9552dafc62b8b5ec055` |

- Prior reports / rechecked findings: none rechecked. The deferred findings ANALYSIS-005, 006, 009 and 052 are not raised again.

## Analysis performed

All executions used a disposable copy of `ui/` outside the checkout, with its own build output, and browsers that this review started. Nothing was built or run in the checkout.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Pose and priority (question 1) | Inspection of `with-mascot.ts`, `with-*.ts` and the four templates | The base pose is `computed` from the store. Priority is in `_mascotBase` plus the `mascot` computed. No feature code sets a pose | Agrees with decision 6. The view conditions exist twice, see ANALYSIS-088 |
| Timers and effects (question 2) | Inspection, and a unit probe with fake timers in the copy (`ng test --include`) | No timer can show a notice or reaction for another tab. The probe shows a lost notice part and repeated shrugs | ANALYSIS-083, 084, 090 |
| Outside-change data (question 3) | Inspection of the path from `RepositoryTab` to the store | See the assessment | No finding. The comparison was not timed |
| Rendering cost (question 4) | The real `MascotArt` component alone on a page, headless Edge with GPU compositing, processor time of the whole browser process tree, five samples of 8.4 s per case, then one trace per case | Table in ANALYSIS-081 | Not the desktop window. QA may have loaded the machine at the same time, so medians are used |
| Pivots (question 5) | Fixed point of each transform, and the painted box of a test shape, in Edge 159 and Playwright WebKit 27.2 on Windows | Both engines measure the pivot in drawing coordinates | ANALYSIS-082 |
| Deferred chunk (question 5) | `ng build` with and without the `@defer` block | 702.49 kB against 715.29 kB initial | ANALYSIS-087 |
| Containment | A fixed-position box inside a `container-type: size` element in both engines | The box keeps its window position | The new `container-type` on `main` does not move the labels popover |
| Tests (question 6) | Inspection, and the polling code of Playwright 1.64.1 | Unit tests use fake timers, including `Date` | ANALYSIS-092 |

## Findings

### ANALYSIS-081: The napping raccoon costs several times more than the head, and pauses inside an endless animation save little

- Severity: warning
- Related task / requirement: 4.5, design decision 6 (Motion) and the risk "An idle animation could use the processor all day"
- Locations: `ui/src/app/shared/mascot/mascot-art.scss:27-36` (blink, ear), `59-76` (nap, bubbles), `78-80` (signal); `docs/architecture.md:98-106`
- Observation: the recorded figures cover only the small head. A repository that is open with nothing selected shows the medium nap. That is the state after every start and in every newly opened tab. The nap moves the head and the bubbles continuously.

| Component alone, 8.4 s | Processor time, median (range) | `DrawFrame` events in 8.4 s |
| --- | ---: | ---: |
| Absent | 25 ms (14–1680) | 0 |
| Nap, medium, calm | 33 ms (27–71) | 0 |
| Head as built | 634 ms (494–708) | 6 |
| Head, same gestures started by a timer | 121 ms (99–184) | 10 |
| Nap, medium, as built | 3465 ms (2734–3820) | 1512 |

  - The small head does not draw too much: it draws a frame only when a gesture changes.
  - Its cost comes from animations that never end. A separate run with the blink alone cost about the same as blink and ear together.
  - The nap draws about 180 frames a second and costs about five times as much as the head.
  - Change detection, style and layout work stayed at zero while idle.
- Proposed improvement and benefit: let idle animations end.
  - Head: one timer in `MascotArt`, running only while `active()` and not `calm()`, starts a finite blink about every four seconds and an ear twitch every second time.
  - Nap and signal: a small `animation-iteration-count`, after which the drawing rests in the pose that the style sheet already defines, or one breath from the same timer.
  - Reading and searching may stay endless, because they end with the work.
- Behavior-preservation risks: the spec asks the head to blink now and then, so the timer must keep running. It must stop in the background and in calm mode. The `empty` state in `docs/mascot.md` says "slow loop", so a nap that comes to rest needs a word there.
- Evidence type: measured result for the component alone. Hypotheses: the browser keeps a frame loop alive for each endless animation, and the nap costs the desktop app about five times the recorded 516 ms.
- Verification / measurement plan: repeat the existing desktop measurement with nothing selected and with no repository open, moving and calm, before and after the fix. Add those rows to the table in `docs/architecture.md`.
- Relationship: none

### ANALYSIS-082: Rotating parts turn around the wrong point, so the perked ear sinks or comes off

- Severity: warning
- Related task / requirement: 4.2, Small reactions (an ear perks up), and the pivot rule in `docs/mascot.md` under "SVG specifics"
- Locations: `ui/src/app/shared/mascot/mascot-art.scss:2-12`, `34`, `39`, `44`, `50`, `60`, `66`, `88`, `94`, `108`, `114`; `mascot-art.html:272`
- Observation: the style sheet adds `--view-x` and `--view-y` to every pivot, as if `transform-box: view-box` measured from the corner of the `viewBox`. Edge and WebKit both measure from the origin of the drawing coordinates, as `docs/mascot.md` says. Every pivot is therefore off by 60 units at the large and medium sizes, and by 78 units in both directions at the small size.
  - Ear perk, large: pivot (332,152) instead of (272,152). The center of the ear moves from (272,124) to about (261,130), so the ear sinks behind the head.
  - Ear perk, small: pivot (194,74). The ear slides outward and looks detached.
  - Cap tip, nap, small shrug and small ear twitch are shifted too.
  - The lantern is correct only because an inline `transform-origin` in the template overrides the style sheet.
- Proposed improvement and benefit: delete the two custom properties and write all pivots in drawing coordinates, as in the reference pages. Remove the inline origin. This is less code and repairs the ear perk, the sign of an outside change.
- Behavior-preservation risks: the resting poses of the nap, cap tip and shrug were tuned against the wrong pivots and need another look at all sizes.
- Evidence type: measured result in both engines, and rendered comparison
- Verification / measurement plan: repeat the pose screenshots of task 4.2 in both themes and compare the ear perk with `docs/mascot-reactions.html`.
- Relationship: see ANALYSIS-085 for leftovers in the same drawing

### ANALYSIS-083: A second burst erases what the notice said on return

- Severity: warning
- Related task / requirement: 4.4, Notice of outside changes, scenario "Back from a terminal"
- Locations: `ui/src/app/state/with-mascot.ts:150-155` and `229-248`
- Observation: changes are combined only while the window is inactive. When it is active, `showNotice` replaces the text. In the unit probe the return showed "history changed · 0 files have uncommitted changes". A burst 1.5 s later replaced it with "3 files have uncommitted changes". The scenario says that the history notice stays for 10 seconds from the return. An agent that keeps working while the user returns makes this ordinary.
- Proposed improvement and benefit: use the existing merge for both cases, taking the shown notice of the same repository as the previous value when the window is active. One merge rule replaces two behaviors.
- Behavior-preservation risks: during constant outside work, "history changed" stays as long as bursts arrive within ten seconds of each other. The file count must still take the newest value. The ear still perks once for each burst.
- Evidence type: measured result (unit probe with fake timers)
- Verification / measurement plan: extend the existing unit test "combines pending outside changes while inactive" by one burst after the return.
- Relationship: none

### ANALYSIS-084: The shrug repeats when the user returns to a tab or closes a diff

- Severity: warning
- Related task / requirement: 4.4, Small reactions ("shrugs once when a commit search finds nothing and the user has stopped typing")
- Locations: `ui/src/app/state/with-mascot.ts:70-74`, `82`, `195-208`
- Observation: the shrug is derived from the state "this tab shows an empty search", not from a finished search. The memory of the last shrug is cleared whenever the key changes, and the key becomes null when another tab or a diff is open. In the unit probe the mascot shrugged again 600 ms after returning to the tab, and again 600 ms after closing a diff, without any typing.
- Proposed improvement and benefit: remember the last text that was shrugged at for each tab, in a map, and do not clear it when the key becomes null.
- Behavior-preservation risks: typing another text and then the first one again must still shrug. A map that holds only the last text for each tab does that.
- Evidence type: measured result (unit probe with fake timers)
- Verification / measurement plan: add a tab change and back to the existing unit test "waits for typing and reacts once".
- Relationship: none

### ANALYSIS-085: Leftover shapes in the shrug and the ear

- Severity: suggestion
- Related task / requirement: 4.2
- Locations: `ui/src/app/shared/mascot/mascot-art.html:54`, `70-80`, `109-118`, `273`, `277`
- Observation:
  - The shrug draws the same pair of eyes twice. The first copy stands where the left eyebrow of the reference drawing belongs, so the shrug has one eyebrow.
  - Line 54 repeats the inside of the right ear outside its group. It stays in place when the ear perks, and at the small size the ear shows two dark insides.
  - The class `sy-flicker` has no style.
- Proposed improvement and benefit: remove the second pair of eyes, the extra ellipse and the unused class, and restore the eyebrow `M138 168 Q154 155 176 158`. That is about ten lines less, and the drawing matches the reference.
- Behavior-preservation risks: none beyond the drawing.
- Evidence type: source observation and rendered comparison
- Verification / measurement plan: the screenshots of ANALYSIS-082.
- Relationship: best done together with ANALYSIS-082

### ANALYSIS-086: Art for combinations that the store never shows

- Severity: suggestion
- Related task / requirement: 4.2, 4.3, design Non-Goals ("unused mascot art for later steps")
- Locations: `ui/src/app/state/with-mascot.ts:102-115`; `mascot-art.html:226-238`; `mascot-art.scss:38-46`, `49`, `137-145`
- Observation: resting and searching are always placed in the status bar, so only the small head shows them. These parts never run in the app: the large magnifier with its arm, the moving tail, the breathing body and the resting lantern. That is about 30 lines, and the magnifier is drawn twice because of it.
- Proposed improvement and benefit: remove them. The cap is also drawn three times (lines 61-65, 184-188 and 262-266); one `ng-template` would replace the copies.
- Behavior-preservation risks: task 4.2 asks for the poses "in three sizes", so the PM must decide whether that text means the art or only the places that use it. A later step could want the resting figure.
- Evidence type: source observation
- Verification / measurement plan: the existing browser tests and one look at each reachable pose.
- Relationship: none

### ANALYSIS-087: The deferred chunk does not earn its place

- Severity: suggestion
- Related task / requirement: 4.5
- Locations: `ui/src/app/shared/mascot/mascot.html:4-9`; `docs/architecture.md:92-96`
- Observation: a mascot is visible right after the start, so `@defer (on immediate)` always loads the chunk at once, from the same machine.

| Build | Initial, raw | Initial, estimated transfer | Deferred |
| --- | ---: | ---: | ---: |
| As built | 702.49 kB | 164.99 kB | 21.3 kB |
| Without `@defer` | 715.29 kB | 164.95 kB | none |

  The block saves 12.8 kB of raw startup code, adds about 8.5 kB in total and leaves the button empty until the chunk arrives.
- Proposed improvement and benefit: remove the block and keep the two components. One loading step and one empty state less.
- Behavior-preservation risks: the raw startup size grows by 1.8% and stays well below the 1 MB warning. The size note in `docs/architecture.md` needs new numbers.
- Evidence type: measured result (production builds in the copy)
- Verification / measurement plan: the size line of the normal build.
- Relationship: none

### ANALYSIS-088: A shared component injects the store, and twelve call sites repeat its place

- Severity: suggestion
- Related task / requirement: 4.3, decision 12 of the roadmap, `docs/development.md` (Interface)
- Locations: `ui/src/app/shared/mascot/mascot.ts:17`; eight uses in `main-view.html`, two in `graph-view.html`, one each in `details-panel.html` and `status-bar.html`; `docs/architecture.md`, Interface section
- Observation: `shared/` may use only inputs and outputs, but `Mascot` injects `AppStore`. Every caller also wraps it in `@if (store.mascot().place === "…")` and passes the pose of the same store.
- Proposed improvement and benefit: move the button to `layout/mascot` and give it the inputs `place` and `size`. It then shows itself when the store names its place. Twelve guards and pose bindings go away, and `MascotArt` stays the presentational part that knows only pose and size, as decision 6 wants for a later Rive version.
- Behavior-preservation risks: the two banners in `main-view.html` that exist only for the mascot's place keep their own condition. The host element must take no room when it is empty.
- Evidence type: source observation
- Verification / measurement plan: the existing browser tests of the places. Update the lists of store features and shared components in `docs/architecture.md`, which name neither the mascot nor the overlay feature.
- Relationship: none

### ANALYSIS-089: The mascot feature computes the active tab's data again

- Severity: suggestion
- Related task / requirement: 4.3
- Locations: `ui/src/app/state/with-mascot.ts:49-60`, `66-67`, `109-110`; `ui/src/app/state/app.store.ts:21`, `35-50`
- Observation: `withMascot` derives the active graph, diff, selection and working tree selection from four maps. `AppStore` derives the same values directly after it. The store has also reached the limit of 15 features in `signalStore`, so search and overlay were joined in `searchAndOverlay` without a comment that says why.
- Proposed improvement and benefit: place `withMascot` after that `withComputed` block and let it require `activeGraph`, `activeDiff`, `activeSelection` and `activeWorkingTreeSelected`. Two duplicate values and four state maps leave the feature. Add one line at `searchAndOverlay` that names the limit, because the next feature meets it again.
- Behavior-preservation risks: `noticeOutsideChange` must still be defined before the methods block that calls it.
- Evidence type: source observation
- Verification / measurement plan: the existing unit spec with a smaller fixture.
- Relationship: none

### ANALYSIS-090: Bookkeeping to pause a gesture that lasts about a second

- Severity: suggestion
- Related task / requirement: 4.4, Quiet in the background
- Locations: `ui/src/app/state/with-mascot.ts:126-127`, `136-140`, `162`, `167-170`
- Observation: `until`, `remaining` and `runTimer` pause the timer of a one-time reaction of at most 1.1 s when the window loses focus, and resume the rest later. The user would have to leave the window in the middle of a gesture to see a difference.
- Proposed improvement and benefit: end the reaction when the window becomes inactive. About ten lines and two variables go away. The endless poses still pause and continue through the `paused` class, which is what the scenario "Another program is active" describes.
- Behavior-preservation risks: the cap tip test in the unit spec and the paused check in the browser test must use an ordinary pose instead.
- Evidence type: source observation
- Verification / measurement plan: the adjusted existing tests.
- Relationship: none

### ANALYSIS-091: A converter only for an invalid calm mode value

- Severity: suggestion
- Related task / requirement: 4.1, design decision 7 ("along the existing path")
- Locations: `src/ZeusApps.Git.Core/Preferences.cs:76`, `114-126`; the second case of the new theory in `tests/ZeusApps.Git.Tests/PreferencesTests.cs`
- Observation: `CalmModeConverter` turns a `calmMode` of the wrong type into false. The other boolean, `IgnoreWhitespace`, has no such rule: the store copies an unreadable file aside and starts with defaults. Only the app writes this value, so a wrong type needs an edit by hand.
- Proposed improvement and benefit: remove the converter, its attribute and the test case, about 17 lines, and use the existing rule for unreadable files.
- Behavior-preservation risks: a hand-edited wrong type would then reset all preferences, with a copy kept. Task 4.1 names the invalid value, so the PM must confirm that the existing rule covers it.
- Evidence type: source observation
- Verification / measurement plan: the existing test `An_unreadable_file_is_copied_aside_and_defaults_are_used`.
- Relationship: none

### ANALYSIS-092: Browser tests must catch a pose of less than a second by polling

- Severity: suggestion
- Related task / requirement: 4.4, project facts (no wall-clock budgets)
- Locations: `ui/e2e/mascot.spec.ts:160-161`, `199-200`, `209-210`, `213-220`
- Observation: the tests first wait for a text and then look for the ear perk (850 ms) or the shrug (900 ms). Playwright 1.64.1 polls at most every 500 ms, so a slow machine has about 350 ms left to see the pose. The end of the same test also has to finish within the ten seconds of the notice. The word "once" in the test names is not checked.
- Proposed improvement and benefit: let `prepareFocus` install a `MutationObserver` that records each `data-pose`, and assert on the record. This removes the race and checks "once" without another test.
- Behavior-preservation risks: none in the product.
- Evidence type: source observation. That the tests fail under load is a hypothesis.
- Verification / measurement plan: run this spec with `SWITCHYARD_E2E_CPU_THROTTLE = 6`.
- Relationship: none

## Re-verification

None assigned.

## Assessment and limitations

1. **Pose.** It is derived, and I found no state that can get stuck. The priority rule is in one place.
2. **Timers.** Each is cleared or harmless after a tab change, tab close, reconnect and destroy, and none can show a notice or a reaction for another tab. The faults are in what is remembered (ANALYSIS-083 and 084). The simpler form is ANALYSIS-090.
3. **Outside changes.** No finding.
   - The added data is small: one boolean and one optional count.
   - Comparing the sets of hashes is correct for commits, amended commits and stashes. A moved branch alone counts as a reference change.
   - The comparison runs only after a history read. It does one dictionary lookup for each row, after the lock on reading is released. Both snapshots already existed together at the end of a refresh, so the peak memory should not change. A cost of a few milliseconds for 80,000 commits is a hypothesis; it was not timed.
   - Step 6 is not made hard. There is one place that publishes and one that shows the notice, and checks run one after another against a baseline. The app's own write can be followed by a marked check that moves the baseline, and later checks then see only outside changes.
4. **Rendering.** Only `transform` and `opacity` animate. Motion stops when the window is hidden or inactive, in calm mode and under reduced motion. The cost is ANALYSIS-081.
5. **Art.** Gradient IDs are unique. See ANALYSIS-082 and 085 to 087.
6. **Tests.** Calm mode and the cap tip are checked in a unit test and in a browser test. Tasks 4.3 to 4.5 ask for browser tests of the scenarios, so this is not a finding.

Recommendation: fix ANALYSIS-081 to 084 before the phase is accepted, and take 085 along with 082 and 090 with 083. The rest can wait or be dismissed.

Not performed: builds or suites in the checkout, processor time in the desktop window, a timing of the snapshot comparison, and anything on macOS. WebKit results come from Playwright's WebKit on Windows. There were no unexpected writes.

Decisions needed from the PM: the nap may come to rest (ANALYSIS-081), the meaning of "in three sizes" (ANALYSIS-086), and the rule for an invalid calm mode value (ANALYSIS-091).
