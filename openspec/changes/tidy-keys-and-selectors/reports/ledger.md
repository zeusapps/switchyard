Ledger format: 1

# Ledger: tidy-keys-and-selectors

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2027-01-02 12:53
- Stage: 6. Close; the round is verified, and the delivery is approved at gate B
- Target: `34dac73`, `head=53cf79f files=59 diff=ad9deb428db1`, the reviewed tree; the records commit follows it
- Waiting for the user: nothing
- Next: the push of the branch; the hosted check Validate on its head; the merge into `main` and its push; the archive and its push; the clean-up

## Current orchestrator

- Client / version: Claude Code 2.1.358
- Session identity: 816b282a-7db9-4a4d-9049-d9aad653a550
- Since (UTC): 2027-01-02 09:15
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2027-01-02 09:15 | The user agreed that the PM plans step 10l now, up to the approval of its plan | Planning only; no build before gate A |
| 2027-01-02 09:31 | Gate A: the user approved the plan after a summary of the four corrections, the two visible changes (one word in a tooltip, a new tooltip on "Open repository" in the empty view), the corrected counts and what is left out | Groups 1 and 2 may be built, one after the other |
| 2027-01-02 12:15 | Gate B: the user allowed one more round for the small leftovers that the PM named at the gate, then told the PM to close the change and to start the next one. The PM's question had named the two actions of closing: the push of the branch with the merge into `main` after the hosted check, and the archive with its commit and push. The PM reads the answer as the approval of both. The user did not say that they tried the package | One fix round for ANALYSIS-002, ANALYSIS-003 and the two observations of analysis-002, with rechecks. Then the push, the merge after the hosted check, the archive and the clean-up. Then the plan of step 10m, up to gate A; its plan is not approved |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dev-001 | developer | Claude Code / sonnet (role default) | none | Group 1, tasks 1.1-1.4 | `34dac73`, `diff=e3b0c44298fc` (no change yet) | 2027-01-02 09:33 | 2027-01-02 09:45 | handed off | the code of group 1, `screenshots/` | none |
| dev-002 | developer | Claude Code / sonnet (role default) | none | Group 2, tasks 2.1-2.4 | `34dac73`, `diff=140e0b58597a` | 2027-01-02 09:45 | 2027-01-02 10:12 | handed off | the code of group 2, `docs/architecture.md` | none |
| qa-001 | QA | Claude Code / claude-sonnet-5-6 (role default) | none | Final review of the finished change, with the full suites and WebKit | `34dac73`, `diff=98f2436278da` | 2027-01-02 10:12 | 2027-01-02 11:13 | handed off | `reports/qa-001.md`, `reports/evidence/qa-001/`, `screenshots/qa-001-*` | QA-001 to QA-030 |
| analysis-001 | code analyzer | Claude Code / claude-opus-5-6, effort high (role default) | none | Final review of the finished change | `34dac73`, `diff=98f2436278da` | 2027-01-02 10:12 | 2027-01-02 10:17 | handed off | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-030 |
| dev-003 | developer | Claude Code / claude-sonnet-5-6 (role default) | none | Fix round 1 for ANALYSIS-001 (QA-001 is the same defect) | `34dac73`, `diff=98f2436278da` | 2027-01-02 11:19 | 2027-01-02 11:35 | handed off | the fix in the two style files, their templates, the check and its test, `docs/architecture.md`, `screenshots/step10l-fix-*` | none |
| qa-002 | QA | Claude Code / claude-sonnet-5-6 (role default) | none | Recheck of QA-001 (ANALYSIS-001) with the regression of fix round 1; the full .NET suite on the last target | `34dac73`, `diff=aeae5ce9c7e8` | 2027-01-02 11:36 | 2027-01-02 12:01 | handed off | `reports/qa-002.md`, `reports/evidence/qa-002/`, `screenshots/qa-002-*` | QA-031 to QA-050 |
| analysis-002 | code analyzer | Claude Code / claude-opus-5-6, effort high (role default) | none | Recheck of ANALYSIS-001 with the regression of fix round 1 | `34dac73`, `diff=aeae5ce9c7e8` | 2027-01-02 11:36 | 2027-01-02 11:38 | handed off | `reports/analysis-002.md` | ANALYSIS-031 to ANALYSIS-050 |
| dev-004 | developer | Claude Code / claude-sonnet-5-6 (role default) | none | Fix round at the user's request: ANALYSIS-002, ANALYSIS-003 and the two observations of analysis-002 | `34dac73`, `head=85c1909`, `diff=34c550328c54` | 2027-01-02 12:15 | 2027-01-02 12:25 | handed off | the four small corrections in `ui/src/app/layout/keyboard/`, `ui/src/app/layout/overlays/`, `ui/scripts/` and two browser specs | none |
| qa-003 | QA | Claude Code / claude-sonnet-5-6 (role default) | none | Regression of the round at the user's request; the full .NET suite before the push | `34dac73`, `head=85c1909`, `diff=ad9deb428db1` | 2027-01-02 12:25 | 2027-01-02 12:50 | handed off | `reports/qa-003.md`, `reports/evidence/qa-003/` | QA-051 to QA-070 |
| analysis-003 | code analyzer | Claude Code / claude-opus-5-6, effort high (role default) | none | Recheck of ANALYSIS-002, ANALYSIS-003 and the two observations of analysis-002 | `34dac73`, `head=85c1909`, `diff=ad9deb428db1` | 2027-01-02 12:25 | 2027-01-02 12:27 | handed off | `reports/analysis-003.md` | ANALYSIS-051 to ANALYSIS-070 |

## Findings

Open 0 · deferred 0 · verified 3 · dismissed 0 · duplicate 1

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 2.3; design decision 6 | suggestion | no | verified | dev-004 | [analysis-003](analysis-003.md), [qa-003](qa-003.md) |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 2.1; design decision 4 | suggestion | no | verified | dev-004 | [analysis-003](analysis-003.md), [qa-003](qa-003.md) |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 2.1, 2.2, 2.4; design decisions 4 and 5 | warning | yes: the plan says that test ids are for tests only, and six style rules select by one | verified | dev-003 | [analysis-002](analysis-002.md), [qa-002](qa-002.md) |
| QA-001 | [qa-001](qa-001.md) | 2.1, 2.2, 2.4; design decisions 4 and 5 | warning | yes, through ANALYSIS-001 | duplicate of ANALYSIS-001 | dev-003, with ANALYSIS-001 | [qa-002](qa-002.md), with ANALYSIS-001 |

## History

### 2027-01-02 09:24 · Planned, waiting at gate A

- The change has its own worktree, the folder `tidy-keys-and-selectors` in `ZeusApps.Git-worktrees` beside the repository, on the branch `change/tidy-keys-and-selectors` from `34dac73`. The base commit has the profile.
- The plan passes `openspec validate --strict`.
- Counted on the base commit while planning: five texts with a key written by hand, four copied badges, five files of product code that select by a test id (the panels alone about twenty ids), and ten optional calls that exist for the specs. The roadmap note of the review named nine of the ten, and fewer places with test ids; the plan has the counts of the code.
- Two small things in the plan are the PM's choices and are named at gate A: "Open repository" in the empty main view gets a tooltip with its key, because the shared badge is hidden from screen readers; and the check before the unit tests learns the rule on test ids.

### 2027-01-02 09:33 · Build started

- The plan is committed on the change branch as `86d37dd`. It holds records only.
- dev-001 gets group 1. Its browser specs in Edge: the search, the completion of a name (in the prompt and in the window for a new worktree), the commit box with its drafts, the keyboard operation, the hints, the key layouts, and the new spec for the pictures.

### 2027-01-02 09:45 · Group 1 handed off

- dev-001: tasks 1.1 to 1.4 are built. On Windows: the restore, the Release build, the unit tests of the interface (1450) and the format check passed. In Edge with two workers, the seven named browser specs and the new spec for the pictures passed. Not run: the full browser suite, WebKit, the .NET tests, macOS.
- The PM read the diff and the identity, which matches the handoff. The five texts use `keyWords`. The four buttons use `app-key-hint`, and the shared badge itself did not change. The empty main view has the tooltip of the tab bar's button.
- Pictures: the PM compared the eight pairs byte for byte. Seven are the same. The empty view in dark differs; the developer says that the difference lies only inside the animated mascot, above the badge. QA checks this pair.
- Two notes of the developer, both accepted: a badge that the setting hides keeps its element, so one line of a browser spec that counted the element of Commit's badge went, and the line before it covers the case; the words on a Mac have a unit test for "Open repository" only, and the tooltips of the search are checked in Edge on Windows, because the graph view has no unit spec.
- dev-002 gets group 2. Its browser specs in Edge: the keyboard operation, the keyboard scenario, the diff by keyboard, the hints, the side panels, the OpenSpec mode, the tabs, the removal of a worktree and the overlays.

### 2027-01-02 10:12 · Group 2 handed off, final review started

- dev-002: tasks 2.1 to 2.4 are built. On Windows: the check, 16 tests of the scripts, the unit tests of the interface (1450), the Release build and the format check passed. In Edge with two workers, the nine named browser specs passed. Not run: the full browser suite, WebKit, the .NET tests, macOS.
- The PM read the product side of the diff and the identity, which matches the handoff. A search finds no selector by test id and no optional call on the store or the panels service in product code. Eight notices carry `data-part="notice"`. The active tab is found by the tab bar's selector and the role.
- 17 unit specs got store members. Six specs also changed their stand-in pages from test ids to `data-part`; the developer says that no expected value changed. QA checks this.
- The check script takes the folder as an argument, so that its test can give it small folders. Accepted.
- Seen by the PM while reading, left to the analyzer: the key layout still has a fallback value after its optional call went.
- qa-001 runs the full .NET suite, the unit tests, the full browser suite in Edge and the specs of the changed views in WebKit. analysis-001 runs only single tests. No visible check applies.

### 2027-01-02 10:17 · Analyzer's report triaged

- analysis-001: the identity is the same before and after. The analyzer ran no test; its findings come from reading.
- ANALYSIS-001, gated: two style files of the app select by a test id in six rules, the check reads only `.ts` files, and the new sentence of `docs/architecture.md` is therefore false for styles. The rules are older than the change; the plan counted only code files, which was the PM's miss. The fix is clear and inside the scope: the rules use classes, the look stays, and the check reads the style files too. The other choice, to narrow the sentence of the document, would leave the plan's own statement half done. The fix waits for QA's report, because a write now would change QA's target.
- The PM narrows the analyzer's proposal in one point: the class `primary` of the confirm button stays, so that no spec loses an expected value.
- ANALYSIS-002, deferred by the `triage` policy (a suggestion, and `review.suggestions` is `defer`): four fallbacks stayed after their optional calls went. They do no harm. Named at gate B, so that the user can ask for them.
- ANALYSIS-003, deferred in the same way: the place "graph" of the key handler has a second selector that can never match by itself.
- The analyzer had no finding on the repeated names of the parts, the folder argument of the check, or the repeated defaults in the specs. It names for step 10o that the tooltip "name (key)" is written by hand in five places.

### 2027-01-02 11:19 · QA's report triaged, fix round 1 assigned

- qa-001: the identity is the same before and after. All checks ran on Windows. Passed: the Release build, the full .NET suite (1340), the unit tests of the interface (1450, and 16 tests of the scripts), the format check, and 14 specs in WebKit for Windows (229 passed, 20 skipped). The four scenarios hold. The words for a Mac are checked only on Windows, by a unit test and by a probe with a replaced platform name. The macOS check is open.
- The full browser suite in Edge: 813 passed, 141 skipped, 1 failed. The failed test is `worktree-removal.spec.ts:186`, the cleanup of finished worktrees. It ran out of its 60 seconds in the full run, which took 38.7 minutes with two workers. It passed alone in Edge in 11 seconds and in the WebKit run. The change touches neither the backend nor the cleanup window. QA did not run it on the base commit. The PM's decision: it is not a finding of this change, and it gets no ID. It is named at gate B as a test that can run out of time under load.
- QA-001: a duplicate of ANALYSIS-001. QA found the same six style rules and the same gap in the check before it read the analyzer's report. ANALYSIS-001 is the canonical finding, and both reports stay.
- The picture pair of the empty main view in dark: QA counted 857 different pixels, all inside the mascot, with at most 2 of 255 in one channel. The heading, the button and the badge are the same. Accepted.
- QA confirms two notes of the build: no expected value changed in the unit specs, and the line that went from a browser spec is still covered by the line before it.
- ANALYSIS-001, fix round 1, to dev-003: the six rules select by a class, with the same look; the check reads the style files for the rule on test ids, with a case in its test; the sentence of `docs/architecture.md` is true. The class `primary` of the confirm button stays. Pictures of the touched states before and after, in light and dark, prove the look.
- The rechecks after the fix: the analyzer rechecks ANALYSIS-001, and QA rechecks QA-001 with the regression. QA runs the unit tests, the browser specs of the touched views in Edge and in WebKit for Windows, and the full .NET suite, because this is the last target before the trial package. The full browser suite does not run again: the fix changes three style rules of the question, three of the file list and the check script, and the profile gives a recheck of a small fix only the related tests. The coverage of qa-001 carries forward for the rest of the suite.

### 2027-01-02 11:36 · Fix round 1 handed off, rechecks started

- dev-003, ANALYSIS-001 and QA-001: the six style rules select by classes. In the question, Cancel has the class `cancel`, and the confirm button has `danger` when it is not primary, so the two rules by test id went and the older rule for `danger` gives the look. The class `primary` keeps its condition. In the file list, the target of a link in a file row has `file-link-target`, and the tag of the entry type has `entry-type`. The check reads the style files for the rule on test ids: those of the given folder, and without an argument all of `ui/src`, the five shared style files included. Its test has a case for a style file. The sentence of `docs/architecture.md` names the style files.
- On Windows, by the developer: the unit tests of the interface (1450, and 17 tests of the scripts), the Release build and the format check passed. In Edge with two workers, the seven named browser specs passed (128 passed, 8 skipped picture tests), and the picture spec passed. Not run: the full browser suite, WebKit, the .NET tests, macOS.
- The PM read the fix and the identity, which matches the handoff: `files=58 diff=aeae5ce9c7e8 untracked=2/2b8dc39edf6a`. No style file of `ui/src` names a test id, and the check passes on the app. The PM compared the weight of the rules: the new rule for the danger look weighs more than the old one, but less than the plain button's rules for hover and for a pressed button, so these states look as before. It weighs more than the rule for a disabled button; the confirm button is never disabled. QA probes the states.
- Pictures: 20 new ones, ten pairs of before and after, for a question with a danger button, a primary button and an alternate button, and for the rows of a link at normal width and in a narrow list, in light and dark. The PM compared the pairs byte for byte: eight are the same. The primary question in light differs because the picture of before has no mascot yet; the buttons look the same. The narrow list in dark differs in a few pixels at the edge, by the developer's count ten. QA judges both pairs. The 16 earlier pictures were not written again.
- qa-002 rechecks QA-001 and the regression: the unit tests, the seven browser specs of the touched views in Edge and in WebKit for Windows, the pictures, a probe of the buttons' states, and the full .NET suite. analysis-002 rechecks ANALYSIS-001 by reading and runs no heavy test.

### 2027-01-02 11:39 · analysis-002 returned

- analysis-002, ANALYSIS-001: the analyzer reports the finding as corrected, with no new finding. The identity is the same before and after. It ran the check on the app (passes), on a temporary folder with the two style files of the base commit (fails and names both), and the four tests of the script (pass). It compared the weight and the order of the rules by reading: the buttons of a question look the same at rest, on hover, pressed and with the focus. Only a disabled button would differ, and no button of a question can be disabled. The rules for the rows of a link keep their weight, order and declarations. The new class names collide with no other rule.
- Two observations of the analyzer with no finding: the class `primary` of the confirm button has no style rule any more and only browser specs read it, which the PM decided; and the message of the check names `data-part` also for a style file, where a class is meant. The message names the right file.
- The PM waits for qa-002, which measures the states in a browser and compares the pictures, before it marks ANALYSIS-001 verified.

### 2027-01-02 12:03 · Rechecks triaged, the change accepted

- qa-002: the identity is the same before and after. On Windows: the Release build, the full .NET suite (1340), the unit tests of the interface (1450, and 17 tests of the scripts), eight specs in Edge (142 passed), the seven specs of the touched views in WebKit for Windows (128 passed, 8 that the specs skip there) and the format check passed. No finding. QA repeated the reproduction of QA-001: the check fails on a style file that selects by a test id and names it, also for a shared style file.
- The buttons of a question, measured by QA in the built app in Edge, in light and dark: Cancel, a danger confirm button, a primary confirm button and an alternate button with danger have the colors of their rules at rest, and the plain button's backgrounds on hover and while pressed. That this is the same as before the fix is derived from the rules, by QA and by the analyzer; nobody built the base commit to measure it. An alternate button without danger was not opened; its rules did not change.
- Pictures: QA confirms that eight of the ten pairs are the same byte for byte. The narrow list in dark differs in 10 pixels at the edges, by at most 7 of 255, which is smoothing. The primary question in light differs only in the place of the mascot, which the picture of before does not have. QA took the pictures of after again: the danger questions are the same bytes, and the others differ at the edges or in the mascot only. So the picture spec can take a question before the mascot is drawn. This is a limit of the picture spec and not of the app. No finding; the PM leaves it and names it in the completion note.
- QA also found: no expected value of an existing spec changed in fix round 1, no test id left a template, and the hygiene check passes over the files of the fix, the 20 pictures, the ledger, and its own report and evidence.
- ANALYSIS-001: verified by the PM, with analysis-002 and qa-002 as independent evidence. QA-001 closes with it as its duplicate.
- The PM's own look at the result: the probe of qa-001 ran again on the accepted target, with the built app and no window. It reads "Open repository (Ctrl+O)" in the empty main view and in the tab bar, also with the key hints off; the badge with its words; the three tooltips of the search, with "Esc"; and "Press Tab to complete" with the name. With a replaced platform name it reads "Command+O". The PM viewed pictures of the commit box, the empty main view, the questions and the rows of a link.
- Coverage that carries forward from qa-001 and analysis-001 to the accepted target: everything that fix round 1 did not touch. The fix changed three style rules of the question, three of the file list, four lines of two templates, the check script with its test, one sentence of the document and the picture spec. The full .NET suite ran again on the accepted target.
- The PM accepts the change. Tasks 1.1 to 2.4 are checked. Task 3.1, the roadmap status with the completion note, follows the user's decision at gate B, because the note says what the user tried.

### 2027-01-02 12:07 · Waiting at gate B

- The change is committed on its branch as `212d590`: 56 changed files and 2 new files of the implementation, and the records of the change (the reports, their evidence, 36 pictures, the task boxes and the ledger). The PM compared the list of the commit with the reviewed files. The identity of the committed tree is `head=212d590 baseline=34dac73 files=58 diff=34c550328c54 untracked=0/e3b0c44298fc`. Its numbers differ from the reviewed ones only because the two new files are tracked now: the working tree did not change between the reviewers' last identity and the commit.
- The PM's hygiene search over every added line and every new file of the change found no personal or machine value, no secret and no residue. The hits are the names of the patterns in the two QA reports and the example identity of the probes. The pictures have no text chunks.
- The trial package is a development build of `212d590` in a temporary folder, with a sample repository of its own and an empty data folder of its own. The PM did not start its window. A search finds the new attribute in the packaged interface.
- Named to the user at gate B: the two deferred suggestions (ANALYSIS-002 and ANALYSIS-003); the two observations of analysis-002; the test that ran out of time once in the full run; and that nothing ran on a Mac.

### 2027-01-02 12:15 · Gate B: one more round, then close

- The user's decision is in User decisions. The `triage` policy defers a suggestion unless the user asks for its fix. The user asked, so ANALYSIS-002 and ANALYSIS-003 leave the deferred state and go to the developer.
- The round, to dev-004, has four items. ANALYSIS-002: the fallback of the key layout and the three `!!` go. ANALYSIS-003: the place "graph" of the key handler has one selector. From the observations of analysis-002, which have no finding ID: the class `primary` of the confirm button goes, and the two browser specs that read it check that the button has no danger class; and the message of the check names a class for a style file.
- After the round: the analyzer rechecks its two findings and its two observations. QA checks the regression with the unit tests, the related browser specs in Edge and in WebKit for Windows, and the full .NET suite, which the profile asks for before the push when no new package is made. The user asked for no new trial.

### 2027-01-02 12:25 · The round at the user's request handed off, rechecks started

- dev-004: all four items are done. ANALYSIS-002: the fallback of the key layout and the three `!!` went, and the hint of a dialog reads the store's signal; no unit spec needed a new member. ANALYSIS-003: the place "graph" is the component's selector; the attribute stays in the template, because the panels and the navigation read it. The class `primary` went from the confirm button, and its two readers, both browser specs, check that the button has no danger class. The check has a message of its own for a style file.
- On Windows, by the developer: the unit tests of the interface (1450), the Release build and the format command passed. In Edge with two workers, the eight named browser specs passed (109). Not run: the full browser suite, WebKit, the .NET tests, macOS.
- The PM read the whole diff of the round, eight files and about ten changed lines, and the identity, which matches the handoff. Nothing outside the four items changed.
- The developer left pictures of its run in the session's temporary folder. The PM removes them at the clean-up.
- qa-003 checks the regression: the unit tests, the related browser specs in Edge and in WebKit for Windows, and the full .NET suite before the push. analysis-003 rechecks its two findings and its two observations by reading.

### 2027-01-02 12:27 · analysis-003 returned

- analysis-003, ANALYSIS-002 and ANALYSIS-003: the analyzer reports both as corrected, with no new finding. The identity is the same before and after. By the store's types and its defaults at load, no removed fallback could be reached. Only the template of the graph view carries the part "graph", and its two other readers still find it. The two observations of analysis-002 are done: on this button the class `danger` was the exact opposite of `primary`, so the two browser specs check the same state, and the check prints a message of its own for a style file. No dead code is left, and nothing outside the four items changed. It worked by reading, and ran the check and its four tests.
- The PM waits for qa-003 before it marks the two findings verified.

### 2027-01-02 12:52 · qa-003 returned, the round is verified

- qa-003: passed, with no finding. The identity is the same before and after, and the same as analysis-003 recorded. It wrote its report and no evidence file. All checks ran on Windows; none ran on a Mac.
- Checks of qa-003: the Release build; the full .NET suite, 1340 passed; the unit tests of the interface, 1450, with 17 script tests; nine browser specs in Edge, 111 passed and 6 picture tests skipped; the picture spec alone, 6 passed; the same nine specs in WebKit for Windows, 111 passed and 6 skipped; the format check; the hygiene search and the reading for private context over the files of the round and the new parts of this ledger. Not run: the full browser suite, which the hosted check runs after the push.
- qa-003 notes one limit: the key hints of a dialog with the setting off are covered by a unit test, not by a browser spec.
- ANALYSIS-002, ANALYSIS-003: verified. The reporter rechecked both in analysis-003, and qa-003 found no regression on the same target. The two observations of analysis-002 had no finding ID; analysis-003 found both done.
- The PM read both reports: every check is marked, and automated tests, observations and trials are labeled apart.
- No finding is open and none is deferred, so the change has no follow-up from its findings.

### 2027-01-02 12:53 · The round committed, task 3.1 done

- The round is committed as `53cf79f`, with the reports of qa-003 and analysis-003. The identity of the committed tree is `diff=ad9deb428db1`, the one that both reports cover.
- Task 3.1: the roadmap row of step 10l links the change and says done. The completion note names what was built, the gap that the review found, what was checked on Windows and what was not. The Mac checklist has six items for this step.
- The Completion section above was brought up to date: the two findings of the round are verified, so it names no deferred finding, and the Follow-ups table stays empty.
- The developer of the round left pictures in the session's temporary folder. They are outside the repository, and the PM removes them at the clean-up.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

None.

## Completion

- Current reports: for the whole change, [qa-001](qa-001.md) and [analysis-001](analysis-001.md) on `diff=98f2436278da`; for fix round 1, [qa-002](qa-002.md) and [analysis-002](analysis-002.md) on `diff=aeae5ce9c7e8`; for the round at the user's request, [qa-003](qa-003.md) and [analysis-003](analysis-003.md) on the committed tree, `diff=ad9deb428db1`. The History entries of the acceptance and of the round say what carries forward.
- Acceptance: the four scenarios of "Keys named in text" hold on Windows, by browser specs, unit tests and a probe of the built app with no window (qa-001; the PM ran the probe again after fix round 1). Tasks 1.1 to 2.4 hold (qa-001, qa-002 for 2.1, 2.2 and 2.4, qa-003 for the regression of the last round). Task 3.1 is done with the records commit. 18 pairs of pictures of before and after, in light and dark, are in `screenshots/`.
- Findings: 3 verified (ANALYSIS-001, ANALYSIS-002, ANALYSIS-003), 1 duplicate (QA-001). None is open and none is deferred.
- Gaps not verified: nothing ran on a Mac; the words for a Mac are checked on Windows only, by a unit test and by a probe with a replaced platform name. The full browser suite in Edge did not run after the two fix rounds; the specs of the touched views did, and the hosted check runs the full suite after the push. One test of the full suite, `worktree-removal.spec.ts:186`, ran out of time once in the full run before the fixes, and passed alone and in WebKit; nobody ran it on the base commit. The look of the buttons before fix round 1 is derived from the rules, not measured. The user reported no trial of the package, and approved the delivery at gate B.
- Commit: `212d590` and `53cf79f` on the change branch, with the records commit after them; not pushed yet, and its CI run: not run yet
- OpenSpec tasks: 9 of 9 done
