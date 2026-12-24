# Analysis report: explain-merge-and-rebase / analysis-004

Result: task 1.6 is sound. No critical finding and no warning. Two suggestions: the menu can set its first focus once instead of twice, and the rule for "Open worktree" can be shorter.

## Review target

- Reviewer / role: code-analyzer
- Client / version / mode / model (resolved ID): Claude Code, 2.1.357 (as observed in analysis-001), subagent, `claude-opus-5-6`
- Date: 2026-12-24 (UTC)
- Change root / assignment: `openspec/changes/explain-merge-and-rebase`, analysis-004
- Task and requirement references: task 1.6 of [tasks.md](../tasks.md); "Entries that cannot run here" of the [delta spec](../specs/branch-integration/spec.md); decision 4 of [design.md](../design.md)
- Scope and relevant neighboring paths: `git diff e20a62a 22b6ec8 -- src tests ui docs/architecture.md`. Neighbors: the menu of Angular CDK 21.2.14, `_controls.scss`, `color-pairs.ts`, `IntegrationRunner.cs`, `branch-drag.ts`
- Baseline commit: `4bb3398`
- Implementation identity: `head=22b6ec8 baseline=4bb3398 files=31 diff=98b4de358201 untracked=0/e3b0c44298fc`, as expected
- Before/after identity: the same summary line before and after. No unexpected difference
- Prior reports / rechecked findings: none rechecked

## Analysis performed

All results come from reading the code. No suite and no browser ran, as assigned.

| Area | Evidence | Outcome |
| --- | --- | --- |
| Index of the DOM buttons in `menu.items` | Every button in the menu template is a menu item, also the color choices. The CDK collects the items in template order, and one menu has no items of another. So the two orders agree today | Correct. It depends on a rule that nothing states: ANALYSIS-051 |
| Double focus | The first entry gets the focus and then the entry that can run, in one step | ANALYSIS-051 |
| Other menus | Without an element of class `unavailable`, `FocusMenu` returns after the first focus, as before. Only the drop menu makes such an element | No effect on other menus |
| Arrows, Enter, Space, click, typing | The CDK menu skips no disabled entry, so the arrows and typing reach it. A disabled item stops the click and does not close the menu | As the spec says |
| Fields of `Action` | `dropEntries` is the only place that sets `unavailable` and `attached`. It always sets `disabled` with `unavailable`, and `attached` only on an entry that can be chosen. The types would allow a contradiction, but no code makes one | No finding |
| Place of "Open worktree" | Correct for every state that the server can send | Correct. Can be shorter: ANALYSIS-052 |
| Line height and padding | The new rule is under `.menu.history`, so only the drop menu has it. Entries with a picture set their own padding and had this line height before. So only "Open worktree" changes: a long name now wraps with room between its lines | Correct |
| Colors | The words use `muted`, `warning` and `text` on the surface of the menu. `color-pairs.ts` has these pairs, so every theme is corrected for them. The bar and the dimmed picture carry no meaning alone | Correct |
| Duplication with an entry that can run | One template block and one `picture` and `detail` for both. Only the title, the mark and the action differ | Good. No finding |
| Truth of the sentences | The counts and the words about a remote do not depend on the worktree, so the server fills them for a held branch too | Correct |
| Tests | See "Would the tests fail without the change?" | They would |
| Architecture document | Compared with the code | Matches |

### Would the tests fail without the change?

| Test | What fails on the old code |
| --- | --- |
| Unit test of the held entries | The titles, `unavailable`, the picture, and the order with two worktrees |
| "names the worktree that holds the target and offers to open it", `drag-and-drop.spec.ts:157` | The names and the place of "Open worktree" |
| "shows an entry that cannot run here as such" | The mark, the picture, the outline and the place |
| "starts on the entry that can run when the first one cannot" | The focus, which was on Merge |
| Contrast in both themes | The mark and the reason do not exist |

One path has no browser test: every entry is held, and the focus goes to "Open worktree". I report it only as a fact.

## Findings

### ANALYSIS-051: The first focus goes to an entry that cannot run and then moves on

- Severity: suggestion
- Related task / requirement: 1.6; "An entry that can run SHALL have the first focus"
- Locations: `ui/src/app/layout/overlays/overlays.ts:25-32`
- Observation: `focusFirstItem` focuses the first entry. When it cannot run, `setActiveMenuItem` then focuses another one. Both happen in one step, so the eye sees only the second. A screen reader gets two focus events and can start to read the entry that cannot run, with its long description, before it reads the right one. The first call is also not needed: its origin `"keyboard"` has no effect, because `CdkMenuItem.focus()` of the CDK takes no origin.
  The code also finds the item by its place among the DOM buttons. A later button in this menu that is no menu item would move the index and put the focus on a wrong entry, with no error.
- Proposed improvement and benefit: choose the item first and focus once. For example, compare elements and not places: find the first `.pictured:not(.unavailable)` element, else take the first item that is not disabled when an entry is marked, else the first item. Then call `setActiveMenuItem` one time. The code gets no longer.
- Behavior-preservation risks: for all other menus the first item must stay the start. The first arrow must still move from the focused entry; `setActiveMenuItem` sets that place too.
- Evidence type: source observation. What a screen reader says is a hypothesis; none was tried
- Verification / measurement plan: the existing focus tests of the menus. A trial with a real screen reader, if the PM plans one.
- Relationship: none

### ANALYSIS-052: The rule for the place of "Open worktree" covers states that cannot occur

- Severity: suggestion
- Related task / requirement: 1.6; "the way to open that worktree SHALL stand with it"
- Locations: `ui/src/app/layout/overlays/actions.ts:584-601`
- Observation: for each held entry the code looks through all later entries for the same worktree. The possible states are fewer:
  - Fast-forward and Merge change the same branch, so they always have the same holder. When Fast-forward is offered, Merge is offered too.
  - Rebase changes the other branch. One worktree has one branch, so its holder is always another one.

  So "Open worktree" stands after every held entry except Fast-forward.
- Proposed improvement and benefit: replace the search with `action !== "fastForward"` and a comment with this reason. The list `offered`, the index and the search go away, and the loop can stay as it was before this task.
- Behavior-preservation risks: a new action would need a new look at the rule. The unit test with two worktrees covers the order.
- Evidence type: source observation, with the rules of `BuildOptionsAsync`
- Verification / measurement plan: the existing unit test.
- Relationship: none

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| none | not applicable | not applicable | no recheck in this round |

## Assessment and limitations

- Nothing here stops the user's trial. Both suggestions can wait.
- For QA and the PM: when Fast-forward and Merge are both held, the entry that can run is the last one. By my estimate from the styles the menu is then about 750 px high. In a lower window it opens scrolled down to Rebase, and the picture of now is out of view. This follows from the rule for the first focus. I did not measure it.
- The description of a held entry starts "Not available here feature is checked out ...", with no pause between the mark and the reason. A screen reader may read it as one sentence. The entry is also announced as unavailable, so the meaning stays clear.
- Known and not raised again: the drop menu stays open when another tab becomes active (QA-041).
- Not performed: test suites, a browser, a screen reader, WebKit and a real Mac.
- Unexpected writes: none. No process was started that is still running.
