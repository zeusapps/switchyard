# Analysis report: operate-by-keyboard / 4

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-28 09:34 UTC
- Change root / assignment: `openspec/changes/operate-by-keyboard` / Analysis 4, recheck of fix round 3
- Task and requirement references: [tasks](../tasks.md) B.5; [design](../design.md) decisions 4 and 12; [keyboard-operation spec](../specs/keyboard-operation/spec.md), "Stage and unstage by one key" and "Nothing is staged unseen"
- Scope and relevant neighboring paths: `layout/file-list/`, the callers of the list in `layout/overlays/actions.ts` and `layout/keyboard/`, the reads of the lists in `state/`, the panel widths in `layout/workspace/workspace.ts`, `docs/architecture.md`
- Baseline commit: `9c79b06`
- Implementation identity, before: `Summary: head=f6eda0d baseline=9c79b06 files=86 diff=63d6d0856620 untracked=24/3b92142b4274`
- Identity, after: `Summary: head=f6eda0d baseline=9c79b06 files=86 diff=63d6d0856620 untracked=24/3b92142b4274`. The same as before and as the assignment expects
- Prior reports / rechecked findings: [analysis-003.md](analysis-003.md), ANALYSIS-021; regression of ANALYSIS-001

Paths below without a root are under `ui/src/app/`. Line numbers are those of the reviewed working tree.

## Verdicts

| Finding | Verdict |
| --- | --- |
| ANALYSIS-021 | **verified** |
| ANALYSIS-001 (regression) | still holds in all five cases |
| ANALYSIS-061 | new, suggestion: the row's badges are not measured again when only the panel's width changes |
| ANALYSIS-062 | new, suggestion: a cursor that nobody set still goes to the first row |

No critical finding and no warning.

## Analysis performed

"Probe" means a temporary unit test in a scratch copy of `ui` outside the repository. The copy had no `.git` and is deleted.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS-021 | 30 probes on the real `FileList`; read of the store | "ANALYSIS-021" below | Verified |
| ANALYSIS-001 | 5 probes, each after a change of the tab and back | "ANALYSIS-001" below | No regression |
| `badge-room.ts` | Read; 1 probe on the real template with 2,000 files and a recording `ResizeObserver`; the same probe with a trial fix | "The badges of a row" | One suggestion. The unit tests have no layout, so widths and times are by reading |
| Unit tests | `quiet.ps1 npx ng test --watch=false --include <probe> --include src/app/layout/file-list/file-list.spec.ts`, then the badge probe alone | All 46 existing tests of `file-list.spec.ts` passed | Two runs, on Windows. Probes that print end as failed on purpose |
| Browser tests, full suites, builds, Mac | none | none | Not performed: excluded by the assignment |

## Findings

### ANALYSIS-061: The badges are not measured again when only the panel's width changes

- Severity: suggestion
- Related task / requirement: QA-061; design decision 4; `docs/architecture.md`, "The changed files list", last paragraph
- Locations: `layout/file-list/badge-room.ts` 20-22
- Observation: the directive wants to observe the badge and its row. It looks for the row in its constructor. The badge stands in its own `@if`, and Angular puts that view into the button only after the constructor ran. So `closest(".row")` finds nothing, and the row is never observed. Probe with the real template: of 22 badges that were made, all 22 observed only themselves. Lines 21 and 22 have no effect.
- Effect: the answer is right each time the cursor comes to a row, and each time the badges appear again with the focus, because then the badge gets its size. It becomes old when the list's width changes while the keyboard stays in the list and the cursor stays on its row. By the numbers of `workspace.ts`, the default panels shrink in a window below 1,000 px. In a window of 960 px, half of a 1920 px screen, the details panel goes from 360 to 340 px. The buttons then reach about 8 px past the middle, and further in a narrower window. A click there stages the file, as in QA-061, until the next arrow. In the other direction the badges only stay hidden until the next arrow.
- Why only a suggestion: it needs a resize of the window, then no arrow, then a click in that place. A stage can be undone. The handle between the panels does not cause it, because it takes the focus from the list.
- Proposed improvement and benefit: look for the row in `ngOnInit` in place of the constructor. Trial in the scratch copy: all 22 badges observe the badge and the row, and all observers are released. If it is not fixed, remove lines 21 and 22 and correct the comment on line 18.
- Behavior-preservation risks: low. The row's width does not depend on the class, so the second observation cannot loop.
- Evidence type: test (what is observed); source observation (the widths). Not tried in a browser
- Verification / measurement plan: in the existing browser test of the row's middle, change the window's width to 960 px after the arrows and not before them
- Relationship: remainder of QA-061

### ANALYSIS-062: A cursor that nobody set still goes to the first row when its file leaves

- Severity: suggestion
- Related task / requirement: requirement "Nothing is staged unseen"; design decision 12
- Locations: `layout/file-list/file-list.ts` 101-110 (`cursor`), 645-652 (`hold`), 711-716 (`noticeGone`)
- Observation: all of the protection needs a cursor that is set. Two states are left without one:
  - **Nothing is chosen, and the focus came by Tab or by the key for the next panel.** The first file is drawn as the cursor. When another program takes it, the next file is drawn, and Space writes that one. The keys "Go to uncommitted changes", "Go in" and "Go back" set the cursor, so they are not affected.
  - **The list lost the chosen file while another tab was shown.** The store reads a tab again only when it is active, so this needs a read that was under way when the user changed the tab. On the way back the list has no `m`. The first row is drawn as the cursor and Space writes it, while the diff still shows `m`.
- Effect: the key writes the file that is drawn as the cursor at that moment, so the first sentence of the requirement holds. The second sentence, that the cursor does not go to another entry, does not hold. A stage can be undone, and a discard asks with the file's name.
- Proposed improvement and benefit: accept it as a known limitation. In the text of decision 12, "a cursor that the user or the chosen file has put" is enough. A fix in code would give an unset cursor a memory, which makes the list harder for a rare case.
- Behavior-preservation risks: none when left
- Evidence type: test (the list); source observation (the ways into the list and the store's reads)
- Verification / measurement plan: none
- Relationship: neighbor of ANALYSIS-021. Report 2 kept the default cursor writable on purpose; reports 2 and 3 did not name the outside change in that state. Report 3 said that a change of the tab does not come to the second state; a read under way can bring it

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-021 | the identity above | The probes below | **verified** |

### ANALYSIS-021

Tab A lists `aa`, `m`, `n`, and `m` is chosen. The user goes to tab B and back, and then `m` leaves.

| Case | Result |
| --- | --- |
| In B: a file chosen; none chosen; no changes; the same path `m` chosen; `m` listed and not chosen; a staged `m` chosen | In all six: back in A the cursor is set on `m`. After `m` left, no row is drawn, nothing is written, no diff is asked for. "Go back" and `hold` do not change that. Down goes to `n` |
| A list that is built again while `m` is chosen | The same |
| Built again, `m` is the last unstaged file, and a staged file is listed | The same; Down goes to the staged file |
| Space on `m`, then B and back, with git's answer before the switch, in B, or after the return | No other file is written. After the read no row is the cursor, and no file is opened |
| No file chosen, with a change of the tab and back | As before: the first row is drawn, the cursor is not set, Space writes that file and goes on to the next |

Two notes on the user's own write followed by a change of the tab:

- Back in A and before the read, Space can write `m` once more. That is the known limit of the second write.
- After the read, the cursor does not go on to `n`, although the user ran the command. The memory of the write ends with the change of the tab. This is on the safe side.

When B had no changes and the same list was kept, the list still waited for the write and wrote nothing. The app usually builds the list again in that case.

**Is a way left?** No way was found by which a key writes a file that is not under the drawn cursor. ANALYSIS-062 names the two states in which the drawn cursor itself can still move to another file.

**A side effect.** On the way back to a tab in tree mode, when the folder of the chosen file is closed, the cursor is now set on the hidden file. The first row is drawn as the cursor, and the keys that write do nothing. This is ANALYSIS-041, which was deferred, by one more way. Nothing is written.

### ANALYSIS-001

The five cases of report 2, each after a change of the tab and back, so with the cursor that the new call sets: an older read that ends during the write; one that ends after git's answer; the last unstaged file with the unstaged list read first; Space, Down, Space with a late first answer; T while git writes. In each, nothing but the cursor's file was written, and the cursor went on as before.

## The badges of a row

`layout/file-list/badge-room.ts` is correct, except for ANALYSIS-061.

| Question | Answer |
| --- | --- |
| When does it measure | When a badge gets a size: the cursor comes to a row, the list gets the keyboard, or the key changes. Not when the width changes (ANALYSIS-061) |
| How many rows | Only the cursor's row and the row that keeps the room, so at most two rows with two badges each. Probe with 2,000 files: 31 rows drawn, 2 observers live |
| On each arrow | Yes: two badges are made and two released, and the row is measured twice. This runs after the page's own layout, so it reads values that are ready. Only when the class changes does the second badge cause one more layout, of a page where one row changed. That happens in a panel that is too narrow. The comment "a stroke costs no layout of its own" is true but for that case |
| On scroll | No, but for a cursor's row that comes into view again |
| Can it loop | No, by reading. The class takes the badge out of the flow; its text does not wrap, so its size stays. The directive adds the width and the gap back when it judges a crowded row. The answer is the same before and after the class |
| 2,000 files | The cost does not depend on the number of files |
| Released | Yes. Ten arrows made 22 observers; 2 stayed live, and none after the list went away |
| A reused row | A row can keep the class from an earlier file. It has no effect without badges, and the row is measured again when the cursor comes |

I expect no cost that the user feels while holding an arrow. This is by reading and by the counts above; no time was measured.

**The slimmer buttons** are a style of the file rows only (`file-list.scss` 279-282). The buttons of a file in conflict and of a group keep their size.

## The document

"The keyboard (step 10a)" in `docs/architecture.md`:

| Sentence | True |
| --- | --- |
| When the file leaves for another reason, the list draws no cursor, and no stroke writes until the user moves it; also after another tab and after the list was built again | yes, for a new list that holds the chosen file, as the text says. The exception is a cursor that nobody set (ANALYSIS-062) |
| No stroke writes a file that the user did not see under the cursor | yes: the file is always the one under the drawn cursor. ANALYSIS-062 is the limit |
| A second write of the same file is still possible until the list is read again | yes |
| New: the buttons with their badges never reach the middle; where they would not fit, the badges are not shown and keep no room | yes when the cursor comes to a row; not after a change of the width alone (ANALYSIS-061) |
| New: the buttons are tight, so that the default keys fit at the default width | by the browser test of the developer; not run here |

## The requirement and decision 12

- **"Nothing is staged unseen"**: true of the code for a cursor that is set, which is the case of both scenarios. Its second sentence is not true for a cursor that nobody set (ANALYSIS-062).
- **"Stage and unstage by one key"**: true, but for the user's own write followed by a change of the tab before the read. The cursor then does not go on.
- **Decision 12**: true, with the same two exceptions. "The next Down or Up continues from the place where the file was" holds in every probe.

ANALYSIS-043 is answered: the text now has the condition, and it agrees with `repository-refresh`.

## Assessment and limitations

- ANALYSIS-021 can be closed by the PM. Two suggestions are new. ANALYSIS-061 is a move of two lines and is worth taking if another build is made. ANALYSIS-062 needs at most a sentence.
- Not verified: the built app, a real browser layout, the 2 px that the ledger names, WebKit, and a Mac.
- Unexpected writes: none. The only file written in the repository is this report.
- ANALYSIS-063 to 080 are not used.
