# Analysis report: explain-merge-and-rebase / analysis-001

Result: two warnings and four suggestions. No finding risks a commit, uncommitted work or a stash. Both warnings are about words that are untrue in ordinary use.

## Review target

- Reviewer / role: code-analyzer
- Client / version / mode / model (resolved ID): Claude Code, 2.1.357 (from the command line tool), subagent, `claude-opus-5-6`
- Date: 2026-12-24T01:14Z
- Change root / assignment: `openspec/changes/explain-merge-and-rebase`, analysis-001
- Task and requirement references: tasks 1.1-1.5 and 2.1 of [tasks.md](../tasks.md); [branch-integration delta](../specs/branch-integration/spec.md); [design.md](../design.md)
- Scope and relevant neighboring paths: `git diff 4bb3398 1d5b291 -- src tests ui docs/architecture.md`. Neighbors: `ref-actions.ts`, `actions.ts`, `overlays.ts`, `with-integration.ts`, `with-overlay.ts`, `with-sync.ts`, `SyncRunner.cs`, and the main spec `openspec/specs/branch-integration/spec.md`
- Baseline commit: `4bb3398`
- Implementation identity: `head=1d5b291 baseline=4bb3398 files=26 diff=700cc789324d untracked=0/e3b0c44298fc`; tracked diff SHA-256 `700cc789324d68713a8dd5e935ab737c3bd8434fca260d56a0507134bfdbc088`; no untracked files
- Before/after identity: the same summary line before and after. No unexpected difference
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Truth of the sentences and counts | Read `effectOf`, `sentenceOf`, `copiesOf`, `BuildOptionsAsync`. Ran real git 2.51 in four disposable repositories with isolated configuration | Transcript under "Git trials" | ANALYSIS-001, ANALYSIS-002 |
| Hashes of the window's actions | Traced each button to its request | Merge and Rebase go through `RefActions.integrate` with the hashes of the read, as the menu does. The pull buttons compare both hashes first and then send a request with no hash; `docs/architecture.md` says so | As designed. ANALYSIS-005 for the check itself |
| Window state: pushes, tab changes, slow read | Traced `showExplanation`, `open()`, the tab effect and `run()` | `open()` does nothing while another overlay is open, so a slow read cannot replace a question or a prompt. The window closes on a tab change. A push leaves the old picture, and the hashes then refuse the action | No defect in the window. ANALYSIS-003 for a notice that is out of date |
| Git reads | Counted processes and timed five commands, ten runs each, on this repository (330 commits) | About 110 to 140 ms for each process, on a busy computer, with the start of the process included | ANALYSIS-004. No large repository was measured |
| Drawing layout | Ran the real `draw` outside Angular for 6128 pictures: all actions, counts 0 to 1200, names of 4 to 40 characters, 0 to 2 merge commits | 0 names over each other, 0 names outside, 0 dots outside. Widths are the component's own estimate of 6.6 units a character | Sound. ANALYSIS-006 for a field with no use |
| One place for each rule | Read the callers | The drawing is only in `history-picture.ts`, the sentences only in `integration-words.ts`. The choice of entries is in `dropEntries`, `branchIntegration` and `ExplainWindow.choices` | ANALYSIS-003 makes the third one trivial |
| Accessibility wiring | Read the templates | Each entry's name is its title and its description is the sentence. The IDs are unique in one menu and one window. The type-ahead label is the title. The focus goes back through `previous` | No defect found by reading. QA runs the checks |
| Architecture document | Compared with the code | "The drop menu's read" and "Pictures and explanations" match the code | Matches. It needs an edit if ANALYSIS-002 or ANALYSIS-004 is fixed |

### Git trials

Each case is a new repository with a local bare remote. "Pushed" is what `BuildOptionsAsync` computes.

| Case | Counts | After the rebase |
| --- | --- | --- |
| A. `feature` diverged from `origin/feature`; its own commit is also on `origin/mine`. Rebase onto `origin/feature` | pushed 1 | `git push origin feature` succeeds with no force |
| B. `two` stands on `one`; only `one` is pushed. Rebase `two` onto `main` | pushed 1 | `git push -u origin two` succeeds with no force |
| C. `feature` is pushed, is two ahead of `main` and has no merge commit. Rebase onto `main` | pushed 2, target 0, merges 0 | "Current branch feature is up to date."; the hash is unchanged |
| D. `feature` has a pushed commit, then a merge of a side branch that is not pushed; `main` has not moved. Rebase onto `main` | pushed 1, target 0, merges 1 | `git push origin feature` succeeds with no force; git kept the pushed commit |

## Findings

### ANALYSIS-001: "will need a force push" is untrue for every Pull and rebase, and for a stacked branch

- Severity: warning
- Related task / requirement: 1.3, 1.4; "Words of the explanations"; "Safeguards of merge and rebase" in the main spec
- Locations: `ui/src/app/layout/overlays/integration-words.ts:61`; the older question in `ui/src/app/layout/overlays/ref-actions.ts:290`
- Observation: `pushedCommits` counts own commits that any remote-tracking branch has. The sentence concludes from it that the rebased branch needs a force push. That is true only when the remote branch that this branch pushes to has those commits.
  - In the pull window the target is the upstream. The own commits are by definition not in the upstream, and after the rebase the branch contains the upstream. So a normal push to the upstream always works, and the sentence is untrue each time it appears there (case A). The browser test at `ui/e2e/explain-integration.spec.ts:121` expects the untrue sentence.
  - A branch that stands on another pushed branch and was never pushed itself gets the same untrue sentence (case B).
  - The effect is a wrong lesson in a window that exists to teach when a force push is needed. The user can then force a push that needs no force.
- Proposed improvement and benefit: change the words, not the logic. Say what is true in cases A and B and for a branch that is pushed itself. For example: "2 of them are already on a remote. A branch there that has them keeps the old ones until a force push." Use the same meaning in `askRebase`, so that the window and the question agree. No new read is needed.
- Behavior-preservation risks: the delta spec, and the main spec for the question, ask for a sentence that says that a force push will be needed. The PM must decide the words and adjust the delta. If only the new sentence changes, it disagrees with the question. The old words are in one browser check of `explain-integration.spec.ts`, one of `integrate.spec.ts` and two unit checks of `history-picture.spec.ts`.
- Evidence type: measured result (cases A and B) and source observation
- Verification / measurement plan: correct the expected text in the existing tests. No new test is needed.
- Relationship: none

### ANALYSIS-002: The menu says "nothing changes", and the click then asks about rewritten commits

- Severity: warning
- Related task / requirement: 1.1, 1.3; "Words of the explanations"; "Safeguards of merge and rebase" in the main spec
- Locations: `src/ZeusApps.Git.Core/Repositories/IntegrationRunner.cs:130-137`; `ui/src/app/layout/overlays/integration-words.ts:42,57`; `ui/src/app/layout/overlays/ref-actions.ts:309`
- Observation: take a pushed `feature` that is ahead of `main`, with no merge commit and no new commit on `main`. This is an everyday state. The Rebase entry says "feature already has every commit of main, so nothing changes." The user chooses it. The app then asks: "2 commits of feature are already on a remote branch. The rebase rewrites them. feature will need a force push afterwards". Git changes nothing (case C). The question is older than this change. The sentence beside it is new, so the app now contradicts itself in two steps. The main spec asks for the question only "before a rebase that rewrites commits".
- Proposed improvement and benefit: let the server count only commits that the rebase rewrites. When `targetOnly == 0 && merges == 0`, leave `pushed` at 0. This is one condition in `BuildOptionsAsync`, and it also saves one `rev-list` in that case. The question and the sentence then follow from the same facts, with no change in the interface.
- Behavior-preservation risks: a rebase that git leaves alone runs with no question. It still checks the branch out first, as the entry's title says. If a commit reaches the target in between, the hash check refuses the action. The existing test at `IntegrationOptionsTests.cs:216` and the two question tests in `integrate.spec.ts` use diverged branches, so they are not affected. `docs/architecture.md` describes `pushedCommits` and needs a few words. The PM must confirm the change, because the brief says that no action changes its behavior.
- Evidence type: measured result (case C) and source observation
- Verification / measurement plan: add the count to the first row of the existing theory `The_merge_commits_of_the_source_tell_what_a_real_rebase_leaves`, with a remote.
- Relationship: case D is the rare neighbor. Git keeps the pushed commits below a side merge, and the app still speaks of a force push. A one-line known limitation is enough for it.

### ANALYSIS-003: The window handles states that it cannot show, and one that it should refuse

- Severity: suggestion
- Related task / requirement: 1.4; "Explanation window"
- Locations: `ui/src/app/layout/overlays/explain-window.ts:19,45-65`; `ui/src/app/layout/overlays/explain-window.html:16-21`; `ui/src/app/layout/overlays/integration-words.ts:77-79`; `ui/src/app/layout/overlays/ref-actions.ts:125-131`
- Observation: the branch menu offers the window only when both Merge and Rebase are available. Then neither branch contains the other, so both sides have commits.
  - A fast-forward is never available there, and a pull skips it. So the window can never show Fast-forward. Its heading, its place in the loop and the skip for a pull have no use.
  - The effect is always `join` or `copy`. The empty values of `changesOf` and `comparison`, and the two `@if` blocks for them, have no use.
  - Only `explainPull` can reach other states, because it does not check that the two branches are still diverged. From a diverged notice that is out of date, for example after a merge in a terminal, the window can open with no action at all. It then still says "Both buttons get the newest commits from the remote first."
- Proposed improvement and benefit: in `explainPull`, open the window only when `intoHead.merge.available && headOnto.rebase.available`. Otherwise set the notice that the branches changed. Then the window always has two choices, and about ten lines and four conditions go away: the fast-forward parts, the special case for a pull at line 53, the empty texts and the `@if` blocks. The rule of which read serves which action also gets shorter.
- Behavior-preservation risks: a pull window for a branch that is only ahead or only behind no longer opens. It offered nothing useful there. The requirement "for each action that can run" still holds.
- Evidence type: source observation
- Verification / measurement plan: the existing unit and browser tests of the window cover both choices.
- Relationship: none

### ANALYSIS-004: The new count makes the two ancestor reads unnecessary, and a write repeats counts that it does not use

- Severity: suggestion
- Related task / requirement: 1.1
- Locations: `src/ZeusApps.Git.Core/Repositories/IntegrationRunner.cs:93-102,113-114,128-137,177`
- Observation: the read now has two mechanisms for one fact. `sourceOnly == 0` is `contained`, and `targetOnly == 0` is the ancestor test of `canFastForward`. Both still have their own `merge-base --is-ancestor`.
  - A drop on two diverged local branches starts 8 git processes. A branch menu starts two such reads at the same time, so about 16. This change added one process to each read.
  - `RunAsync` calls the same method before every merge, rebase and fast-forward. It uses only the choices, so the pushed count and the merge count are wasted there.
  - The side counts use the hashes, but the other two counts use the refs. If a ref moves in between, the numbers do not belong together. `Math.Max(0, ...)` exists only for that.
- Proposed improvement and benefit: take `contained` and `canFastForward` from `CountSidesAsync`, and remove `IsAncestorAsync` (10 lines, no other caller). Use `from.Hash` and `onto.Hash` in the two other counts, and remove `Math.Max`. This saves up to two processes for each read. On this computer that was about 0.25 s of process time for a drop. Optionally, read the pushed and merge counts only in `ReadOptionsAsync`.
- Behavior-preservation risks: the equality also holds for equal hashes and for unrelated histories. An error of `rev-list` is still an exception. A hash and its ref name the same commits, so the counts do not change.
- Evidence type: measured result for the time of each process on this small repository; source observation for the rest. The effect in a large repository is a hypothesis
- Verification / measurement plan: `IntegrationOptionsTests` covers contained, fast-forward and diverged branches. For a number, time `merge-base --is-ancestor` twice against `rev-list --left-right --count` once on a large public clone with two branches far apart.
- Relationship: can go together with ANALYSIS-002, which changes the same lines

### ANALYSIS-005: A pull button of the window can do nothing without a word, and it reads the branches twice

- Severity: suggestion
- Related task / requirement: 1.4; "Run from the window"
- Locations: `ui/src/app/layout/overlays/ref-actions.ts:137-149`, with `pullRebase` at `:111-122`
- Observation:
  - The window closes at once, and the check read then runs with no sign of work. If the user shows another tab before it ends, the function returns with no pull and no notice. The other buttons of the window take the tab's ID at the click and still run.
  - For Pull and rebase, the check reads the two branches, and `pullRebase` then reads them again for the pushed count.
- Proposed improvement and benefit: for a rebase, make the check read in the rebase direction and give its result to the part of `pullRebase` that asks or starts. This removes one read and the gap between the check and the question. When the tab has changed, set a notice on the first tab that the pull did not start.
- Behavior-preservation risks: the question must still come before the pull. `startSync` clears the notice itself, so the diverged notice still goes away.
- Evidence type: source observation
- Verification / measurement plan: the browser tests "runs Pull and rebase with the question" and "refuses a pull button" cover the path.
- Relationship: none

### ANALYSIS-006: Small parts with no use in the picture code

- Severity: suggestion
- Related task / requirement: 1.2
- Locations: `ui/src/app/layout/overlays/integration-words.ts:43`; `ui/src/app/layout/overlays/history-picture.ts:31-32,46,119`
- Observation:
  - `effectOf` returns `move` for a rebase of a branch with no commits of its own. The server never offers that rebase: no own commits means `contained`, and `rebase` needs `!contained`.
  - `Label.line` is written twice and never read. The template and the layout use `y`.
- Proposed improvement and benefit: return `"copy"` at line 43, which makes `mover` in `effectOf` unnecessary. Remove the field `line` with its comment and both writes. About six lines go away.
- Behavior-preservation risks: none found. No test draws a rebase with zero own commits.
- Evidence type: source observation
- Verification / measurement plan: the build and `history-picture.spec.ts`.
- Relationship: none

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| none | not applicable | not applicable | first round |

## Assessment and limitations

- The structure is sound. There is one drawing, one place for the sentences, and the drop menu adds the pictures without a second list of entries. I do not recommend a rewrite of the drawing: the layout held in every combination that I tried.
- I recommend ANALYSIS-001 and ANALYSIS-002 before the user's trial, because they are about whether the app says what is true. ANALYSIS-003 to ANALYSIS-006 only remove code or reads.
- Decisions needed: the words about the force push (ANALYSIS-001, with the delta spec), and whether a rebase that changes nothing may run with no question (ANALYSIS-002).
- Not raised again: `rebase.rebaseMerges`, commits that git skips because they are already there, the age of the pushed count, the height of the menu, and pull requests that carry no hash. The ledger or the architecture document records them.
- Not performed: the test suites, the app, WebKit, a real Mac and a large repository. QA runs the suites. The widths of real letters were not measured.
- Unexpected writes: none. The trial repositories and the copy of the drawing code were in a temporary folder outside the repository.
