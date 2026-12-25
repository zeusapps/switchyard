# Analysis report: create-worktrees / 001

Verdict: **two blocking warnings** (ANALYSIS-001, ANALYSIS-002), both with a small fix. No critical finding. In total 0 critical, 4 warnings, 4 suggestions.

## Review target

- Reviewer / role: analysis-001 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-25T01:30Z
- Change root / assignment: `openspec/changes/create-worktrees` / analysis-001
- Task and requirement references: [tasks](../tasks.md) 1.1 to 3.1; [worktree-creation](../specs/worktree-creation/spec.md); [changed-files](../specs/changed-files/spec.md); [design](../design.md)
- Scope and relevant neighboring paths: `src`, `tests`, `ui/src`, `ui/e2e`, `docs/architecture.md`; for comparison `Repositories/Removal`, `RefWriter`, `RemovalManager`, `RemovalEndpoints`, `SyncManager`, the create-branch prompt and the removal windows
- Baseline commit: `e52d7ed`
- Implementation identity: `head=5024910 baseline=e52d7ed files=40 diff=e3f4a5336a2e untracked=0/e3b0c44298fc` (tracked diff SHA-256 `e3f4a5336a2e697d72fff640fc8ab1dc5d4230eb654f85bca2f009063a3db34d`)
- Before/after identity: the same summary line and the same hash after the analysis
- Prior reports / rechecked findings: none

## Analysis performed

The probes ran on Windows with git 2.51, through `scripts/quiet.ps1`. They used Core built from `git archive` of the target, in a temporary folder, with an empty global and no system git configuration. The probe folder is removed: its five links first, without following them.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Order and races of a creation | Read `WorktreeCreation`, `CreationManager`, `RepositoryFolder`, `GitClient`; probe with `BeforeAdd` | See ANALYSIS-001 and ANALYSIS-003 | Two findings |
| Cancellation, shutdown, write queue | Read | The token ends only the waits and the checks. After the last check before `worktree add`, every step runs without it. The order (shared queue, then tab locks) is that of the other writes and of a removal, so there is no deadlock | No finding. An app that is killed in the middle was not tried |
| `LinkMaker`, `WorktreeLinks` | Read; probe with a path of about 300 characters, a target of about 300, a target of 9000 and a UNC target | Long path and long target: made and read back the same. Target of 9000: refused by Windows, and the empty folder is taken back. The buffer sizes are right, and a target that is too long fails before the 16-bit lengths can overflow | No finding. macOS only read |
| Endpoints | Read | The new routes are under `/api` and pass the same sender and sign-in checks. A creation takes link IDs only. Opening takes a path, reads the target itself, refuses a path behind a link, a network target and a file, and adds a separator so that no program is started | No finding |
| Split of the fetch | Read the diff of `SyncRunner` and `with-sync.ts`, and every caller of `startSync` | No older caller sends `remote` with a fetch, so `--all --prune` is unchanged for them. The body of `startSync` moved without a change. Each way in which a run ends tells the waiting window once. A closed window ignores a late answer | No finding |
| Window | Read `create-window.ts`, its template and `with-creation.ts` | The answer of a check counts only for exactly the present name, folder and epoch | ANALYSIS-002, ANALYSIS-005, ANALYSIS-006 |
| Cost of reading links | Measured, see ANALYSIS-004 | | One finding |
| Duplication | Compared with step 9a, `RefWriter` and the prompt | The name rules, group chips and completion are shared with the prompt | ANALYSIS-007 |
| Bundle | Read the built `ui/dist` of the developer | See ANALYSIS-008 | One suggestion. No trial build |
| Architecture | Compared with `docs/architecture.md` and the design | Agrees, except for ANALYSIS-001 and one sentence, see the end | |

## Findings

### ANALYSIS-001: After a failure the app can delete a branch that another program made

- Severity: warning, **blocking**
- Related task / requirement: 1.2; "Nothing left after a failure" ("SHALL remove only what it made in this run")
- Locations: `src/ZeusApps.Git.Core/Repositories/Creation/WorktreeCreation.cs` 206 to 252 (creation) and 395 to 408 (`TakeBackAsync`)
- Observation: The run takes a branch for its own when the check did not find it. It does not know whether git made it. When another program makes the same branch at the same commit after the check, `git worktree add -b` fails with "already exists". `TakeBackAsync` then finds the branch at the start commit and in no worktree, and deletes it. The probe shows it: the outcome is `Failed`, nothing is named as left, and the other program's branch is gone. The time between the check and `worktree add` is not short, because all links of all worktrees are read in it (`ReadLinksAsync`, line 231; seconds with many worktrees, see ANALYSIS-004).
- Trigger: an agent or a terminal runs `git branch ABC-123 origin/main` while the app creates `ABC-123`. No commit is lost, because the branch is at the start commit.
- Proposed improvement and benefit: for a new name, make the branch in its own step: `git branch --no-track <name> <commit>`. It fails when the branch exists. Only when it ends with 0 did this run make the branch. Then run `git worktree add -- <folder> <name>`, the form that a local branch uses already. Give `TakeBackAsync` the commit only in that case. This also ends the two forms of `worktree add`.
- Behavior-preservation risks: small. The new branch still tracks nothing, and Track still sets its upstream after the checkout. A failure of the first step must return `Failed` with git's message and take back nothing.
- Evidence type: measured result (probe)
- Verification / measurement plan: one test with the present `BeforeAdd`, which makes the branch at the same commit; the branch must stay.
- Relationship: in the same way an empty folder that another program made after the check is deleted (probe). It holds nothing, so a line under the known limits is enough.

### ANALYSIS-002: A new branch can start at another commit than the window shows

- Severity: warning, **blocking**
- Related task / requirement: 2.1; "Fresh starting point" ("The new branch SHALL start at exactly the commit that the window shows"); design decision 1
- Locations: `ui/src/app/layout/overlays/create-window.ts` 276 (sends `check.commit`), 320 to 328 (shows `read.start.commit`); `create-window.html` 44 to 52
- Observation: The window reads the start when it opens and after the fetch, and shows that commit and its subject. Each check of the name reads the start again on the server and returns the commit of that moment. For a new branch the window shows the first one and sends the second one. The server rightly takes the commit that it gets, so its own protection does not help.
- Trigger: New worktree from here on a branch in which an agent works. The window shows `a1`. The agent commits `a2`. The user types a name and presses Enter. The window says "New branch X from feature at a1", and X starts at `a2`. A fetch by another program does the same to `origin/main`.
- Proposed improvement and benefit: send what is shown: `commit: check.action === "new" ? this.read()!.start.commit! : check.commit!`. The server accepts it already (test `A_local_branch_that_moved_is_refused_and_a_new_branch_keeps_the_shown_commit`).
- Behavior-preservation risks: none seen. Local and Track show and send the commit of the check, as now.
- Evidence type: source observation
- Verification / measurement plan: one unit test of the window: the check answers with another commit than the start, and the request has the commit of the start.

### ANALYSIS-003: A worktree behind a link in the typed path is made but reported as failed

- Severity: warning, not blocking
- Related task / requirement: 1.2; "Nothing left after a failure" ("A worktree that git made completely SHALL stay and open")
- Locations: `src/ZeusApps.Git.Core/Repositories/Creation/WorktreeCreation.cs` 244 to 252
- Observation: Git lists the real path of a worktree. The app compares it with the path that the user typed. When a parent folder is a junction or a symbolic link, the two differ. In the probe git made the complete worktree, and the app said "git made no worktree", named the branch and the folder as left, made no links and opened no tab. Nothing was deleted.
- Trigger: the user types a folder below a link. The usual folder is not affected, also when the repository was opened through a junction (probe). On macOS `/tmp` is such a link.
- Proposed improvement and benefit: compare `Real(entry.Path)` with `Real(folder)`. `Real` is in this class already.
- Behavior-preservation risks: none seen.
- Evidence type: measured result (probe)
- Verification / measurement plan: one test with a junction as the parent folder. Without the fix: one line under the known limits.

### ANALYSIS-004: The window opens slowly in a project with many worktrees or many ignored files

- Severity: warning, not blocking
- Related task / requirement: 1.3, 1.4; design decision 7
- Locations: `src/ZeusApps.Git.Core/Repositories/Creation/WorktreeLinks.cs` 101 to 127; `WorktreeCreation.cs` 115 to 140 and 231; `ui/src/app/layout/overlays/create-window.ts` 157 to 172 and 193
- Observation: Until the links of all worktrees are read, the window says "Reading the repository…" and has no name field. The worktrees are read one after the other. The same read runs again after the fetch, and a third time during the creation, while the write queue and the tabs are held. Two costs add up:
  - Each path that git's status names is looked at with its own file call. 5100 ignored files in one folder took 490 to 590 ms. One listing of that folder, which gives the same attributes, took 3 ms. All files pays this cost too, each time the changes are read.
  - Each worktree needs two or more git processes, about 70 to 90 ms each here.
- Measured: 7 worktrees with 5000 files each, all but one with 5000 more ignored files. One folder took 0.8 to 1.4 s; all took 6 to 13 s. Four at a time took 2.4 to 4.3 s. The computer was busy and the runs had half of the processors, so read the numbers as a ratio.
- Proposed improvement and benefit: (1) List each distinct parent folder of the paths once, and keep the entries that are reparse points. The code does this for the top folder already. (2) Read four worktrees at a time, as `RemovalManager.ReadFinishedAsync` does.
- Behavior-preservation risks: a parent that is itself a link must still end the search, and the order of the result must stay sorted. On macOS a symbolic link has the reparse attribute in .NET as well.
- Evidence type: measured result
- Verification / measurement plan: the present link tests; the same measurement again.

### ANALYSIS-005: The reason for a refused creation disappears at once

- Severity: suggestion
- Related task / requirement: 2.1
- Locations: `ui/src/app/layout/overlays/create-window.ts` 114 and 284 to 289
- Observation: After the outcome `changed` the window shows the message and starts a new check. The answer of that check clears the message about 0.2 s later. "The branches changed; look again." cannot be read. The new state is shown, so nothing wrong is made.
- Proposed improvement and benefit: keep this message until the user types.
- Behavior-preservation risks: the message of a check that failed must still go when a later check succeeds.
- Evidence type: source observation
- Verification / measurement plan: reading is enough.

### ANALYSIS-006: An Enter that waits can create a name that was changed afterwards

- Severity: suggestion
- Related task / requirement: 2.1
- Locations: `ui/src/app/layout/overlays/create-window.ts` 228 to 231 and 234 to 243; compare 218 to 226
- Observation: Typing drops a waiting Enter. A click on a group and the completion with Tab change the name too, but keep the waiting Enter. When the fetch ends, the worktree is made with the new name without another Enter.
- Proposed improvement and benefit: `this.wanted.set(false)` in both methods.
- Behavior-preservation risks: none.
- Evidence type: source observation
- Verification / measurement plan: reading is enough.

### ANALYSIS-007: Three pieces of the removal's server code are copied

- Severity: suggestion
- Related task / requirement: 1.2
- Locations: `src/ZeusApps.Git.Server/Repositories/CreationManager.cs` 70 to 106 and 159 to 168, with `RemovalManager.cs` 186 to 204, 270 to 286 and 292 to 301; `CreationEndpoints.cs` 113 to 142 with `RemovalEndpoints.cs` 40 to 65
- Observation: Taking the queue and the tab locks, then checking and releasing each tab, is a rule with an order that matters, and it now exists twice. Opening the common folder and `Guarded` are copies too. Together about 60 lines.
- Proposed improvement and benefit: one method that holds the queue and the given tabs and runs the work, one method that opens the common folder, and one `Guarded` (with the `ArgumentException` case).
- Behavior-preservation risks: a removal pauses its own tab between the locks and the work, and closes it before the others are released. That order must stay. It is best done with the next change of this code.
- Evidence type: source observation
- Verification / measurement plan: the present removal and creation tests.

### ANALYSIS-008: The bundle has no accidental cause; the windows could load on demand

- Severity: suggestion
- Related task / requirement: 2.1
- Locations: `ui/src/app/layout/overlays/overlays.html` 57 to 63; `overlays.ts` 55 to 57
- Observation: The initial files are 1,046,585 bytes. The new window is about 20 kB of the 30.5 kB that were added; the menus, the link rows and the store are the rest. No new library came in. The create, removal and cleanup windows with their results are about 67 kB of the initial script, and most sessions do not open them. `removal.scss` is in the bundle five times, about 4.3 kB each.
- Proposed improvement and benefit: put the three windows in `@defer (on immediate)` blocks in `overlays.html`. That should bring the bundle under 1 MB. The `viewChild(RemovalWindow)` lines must then use template names, because a class used there stays in the main file. This can be a follow-up; the app loads from the same computer, so the size has little effect.
- Behavior-preservation risks: the focus of a window is set after it was loaded.
- Evidence type: the sizes are measured in the developer's build; the gain is a hypothesis.
- Verification / measurement plan: one build, and the browser specs of the three windows.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| none | | | |

## Assessment and limitations

- ANALYSIS-001 and ANALYSIS-002 break sentences of the agreed specification and have fixes of a few lines. ANALYSIS-003 and ANALYSIS-004 are worth doing in the same round: the first is one line, and the second is felt each time the window opens. The suggestions can wait.
- No path was found that deletes a file or a commit, or that writes through a link.
- `docs/architecture.md` says that a name makes a tracking branch when only one remote has it, or the start remote has it. The code takes `origin` first and then any other remote, also when several have the name (`WorktreeCreation.cs` 182 to 184). It matters only with three or more remotes, so correcting the sentence is enough.
- Not verified: the full test suites (QA runs them), a real file manager, macOS, a network share as a real target, an app that is killed during `git worktree add`, and a build with deferred windows.
- Unexpected writes: none. `reports/qa-001.md` and `reports/evidence/` appeared during the analysis; they are QA's.
