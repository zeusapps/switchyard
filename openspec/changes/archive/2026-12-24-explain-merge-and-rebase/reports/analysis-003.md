# Analysis report: explain-merge-and-rebase / analysis-003

Result: ANALYSIS-031, 032 and 033 are verified. Both side effects are sound. **No findings.**

## Review target

- Reviewer / role: code-analyzer
- Client / version / mode / model (resolved ID): Claude Code, 2.1.357 (as observed in analysis-001), subagent, `claude-opus-5-6`
- Date: 2026-12-24 (UTC)
- Change root / assignment: `openspec/changes/explain-merge-and-rebase`, analysis-003, recheck after fix round 2
- Task and requirement references: tasks 1.1-1.4; [branch-integration delta](../specs/branch-integration/spec.md)
- Scope and relevant neighboring paths: `git diff af2502a 62a465e -- src tests ui docs/architecture.md`. Neighbors: the push plan in `SyncRunner.cs`, `RefActions.push`, `ReferenceReader.cs`, `actions.ts`, `tab-bar.html`, `menu-target.ts`, `styles.scss`
- Baseline commit: `4bb3398`
- Implementation identity: `head=62a465e baseline=4bb3398 files=31 diff=8273697c2b85 untracked=0/e3b0c44298fc`, as expected
- Before/after identity: the same summary line before and after. No unexpected difference
- Prior reports / rechecked findings: [analysis-002](analysis-002.md); ANALYSIS-031, 032, 033

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Push rule | Compared `PushTrackingRefAsync` with `RefActions.push`, `askPushToOtherName` and `PlanAsync`. Ran the rule's git reads and one real push in throwaway repositories, git 2.51 | See "Push rule" | The rules agree |
| Unused reads | Read every use of `options` in `IntegrationRunner.cs` | `RunAsync` and `NotAvailable` read only the three choices and `Contained`. These are built as before. No other method calls `BuildOptionsAsync` | Correct |
| Shift+Tab | Calculated the index for a focus that is no control | Shift+Tab goes to the last control, Tab to the first. A focus on a control moves as before | Correct by reading; not tried in a browser |
| Menus that stay | Traced every entry of a tab, group and mascot menu, and every way such a menu closes | See "Menus that stay" | Correct by reading |
| Measured width | Compared the font of the canvas with the styles of the picture; read the cache | See "Measured width" | Correct by reading; the real width was not measured here |
| Architecture document | Compared the three changed paragraphs with the code | They match | Correct |

### Push rule

| State of the branch | Rule of the read | Push of the interface |
| --- | --- | --- |
| Tracks another name; the own name exists on that remote | The branch of the own name | The primary button goes there |
| Tracks another name; the own name does not exist there | The tracked branch | Case B of QA-031, kept by the PM's decision |
| Tracks another name that is gone from the remote; the own name exists | The branch of the own name | The primary button goes there |
| Tracks its own name | The upstream | The same |
| Remote `team/fork`, branch `zeus/topic/deep` | `refs/remotes/team/fork/zeus/topic/deep`, found | The same. After a real rebase the push was rejected, as the read says |
| The remote is gone, by `git remote remove` or by an edit of the configuration | Git reports no upstream, so the rule for a first push applies | The interface also sees no upstream and does the same |

### Menus that stay

- **No action reaches the wrong tab.** Close, rename, color and copy use the ID or the path of the menu's own tab. The entries of a group use the IDs of its members. Fetch of a group prefers the active tab, but only among the members of that group, and any of them is right. The entry of the mascot is a setting of the app.
- **The menu does not outlive its target.** It still closes when the tab or the group is gone. A tab and a group keep their element by their ID, so an element is not used again for another one. If the element is removed, for example a mascot of the old tab, the observer reports it as not visible and the menu closes.
- Menus of a commit, a file, a reference and the toolbar still close when the active tab changes. These use the active tab, so this is needed.

### Measured width

- **The font is the one that the picture uses.** The canvas measures `600 11px system-ui, "Segoe UI", sans-serif`. The text of the picture is 11px and 600, and inherits the family of the page, which also starts with `system-ui`. Buttons inherit the font (`button { font: inherit }`), so the pictures inside menu entries have it too. No style adds letter spacing there. The picture is scaled as a whole, so the text and its place scale together.
- **No web font can load late.** The interface has no `@font-face` and no font file. All fonts are of the system.
- **The shared cache cannot hold a wrong width.** It now keeps only measured widths, in one font. Before, it also kept estimates. A caller's estimate is returned but never stored, so the two estimates cannot mix.

## Findings

**No findings.** ANALYSIS-041 to ANALYSIS-050 are not used.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-031 | `62a465e` | The table "Push rule", with a rejected real push in the case of the finding. The new .NET test covers the published and the unpublished branch | verified |
| ANALYSIS-032 | `62a465e` | `RunAsync` passes `forDisplay: false`; none of the values that are now empty is read there | verified |
| ANALYSIS-033 | `62a465e` | The index calculation; the browser test of the notice now presses Shift+Tab and then Tab | verified |

## Assessment and limitations

- I see no reason for another fix round from this analysis.
- For the PM, with no action needed now: the estimate in `history-picture.ts:43-46`, with its range for wide scripts, runs only where nothing can measure, which is the unit tests. It can go when someone next changes this file.
- Outside this target and older than this change: the drop menu is not opened by a row, so the rule in `context-menus.ts` does not close it when another tab becomes active. Its action then goes to the tab that is active at the click. The hashes stop it in another repository, but not always in another worktree of the same project. It needs a tab change from outside while the menu is open, so it is rare, and no commit is lost. I did not try it. The PM can note it as a follow-up.
- Not performed, as assigned: test suites and any browser check. QA runs them.
- Unexpected writes: none. The trials were in a temporary folder outside the repository. No process is left running.
