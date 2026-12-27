## Context

- `OpenRepository` (one for each tab) reads references, HEAD, stashes and the worktree list, then runs one `git log` over all tips and builds a `RepositorySnapshot`: the rows, the graph layout, a lookup by hash, the references and the stashes. `RepositoryTab` holds it and refreshes it when its own check sees that references or stashes changed.
- The worktrees of one repository share the common git folder (`RepositoryLocation.CommonFolder`, already the key of the shared write queue). Branches, remote branches, tags and stashes are the same for all of them. Only HEAD and a few references of one worktree (bisect, `refs/worktree`) differ.
- The log reads the commits that the reference tips, the stashes and HEAD reach. HEAD adds commits only when it is detached on a commit that nothing else reaches.
- The interface asks for rows by index and quotes the snapshot's version, which counts up for each tab.
- Measured on 2026-12-10 on git/git: three worktree tabs, about 2.7 GB in the backend, about 3.1 s until a commit showed in all three. At the start, each linked worktree's tab runs `git worktree list` (about 1.2 s with 15 tabs).

## Goals / Non-Goals

**Goals:**

- One copy of the rows, the layout and the lookup for the tabs of one repository that read the same commits.
- One history read for the repository after a change, however many of its tabs are open.
- One reading of the worktree list at the start for the tabs of one repository.
- Numbers before and after, on a repository large enough to show the difference.

**Non-Goals:**

- The cheap check of each tab (references, HEAD, stashes, status) stays one for each tab. Sharing it is a later step, if the numbers ask for it.
- The status, the changed files and the diff of a worktree stay its own.
- No change of the messages to the interface, and no change of what the user sees but speed and memory.
- No smaller rows, no paging of the history from git, no history on disk.
- No marks for the other worktrees in the graph. That is step 9g.
- No shared place for the state of the worktrees (branch, counts of changes, agent). Step 9g decides it.

## Decisions

1. **What is shared.** The immutable part of a snapshot that does not depend on the worktree: the rows, the layout, the lookup by hash and the stashes. What depends on the worktree stays in the tab's own, light snapshot: its version, the references with its HEAD, and whether HEAD is in the history. Other option: share whole snapshots and compute HEAD for each request; refused, because the snapshot's HEAD is read in many places and a wrong HEAD is a fault the user sees.
2. **When two tabs may share.** The shared part belongs to the common git folder and to the input of the read: the reference tips, the stashes, and the tab's HEAD only when it is a commit that none of the others names as a tip. Tabs with the same input get the same shared part. A tab with a different input (the detached commit of the spec) reads and keeps its own, exactly as today. Whether an unnamed HEAD is reached by another tip is not looked up; such a tab simply reads for itself, which is correct and only costs what it costs today.
3. **One read at a time for each input.** The first tab that needs a history for an input starts the read; the others that ask for the same input wait for that read and take its result. A failed or cancelled read is not kept, and the next asker reads again. A cancelled waiter does not cancel the read while another tab still waits for it.
4. **Life of the shared part.** It lives as long as a tab's snapshot points to it and is not kept for a closed repository beyond that. The store of the read in flight and of the newest result holds no history that no tab uses. Other option: keep the last history for some minutes after the last tab closed; refused, because a history that no tab uses should not stay in memory.
5. **Versions stay each tab's own.** A tab's snapshot gets a new version when its tab takes a new history, as today, so the interface's page cache and its messages need no change.
6. **The worktree list at the start.** When the session is restored, the tabs of one repository use one reading of the worktree list made for their common git folder. Later readings stay as they are.
7. **Measurement.** A generated repository, made locally with no network: about 60,000 commits with branches, merges and tags, and three worktrees. Measured before and after: the backend's memory with the three tabs open and their history loaded, the time from a commit in one worktree until all three tabs have the new history, and the number of `git log` runs for that commit. The same for the start with 15 tabs of one repository: the number of worktree list runs and the time. The target: one `git log` run for the commit where there were three, and the memory for three tabs clearly nearer to that of one tab than to three times it. The numbers go into `docs/development.md`; the roadmap's completion note quotes them.
8. **Proof in tests.** A test counts the history reads through the test's git client or a seam of the same kind that the tests already use, so that "read once" is checked and not only measured. Tests for: two tabs share after a commit; a second tab opens without a read; the detached commit; the commit gets a branch; one tab closes; a read fails and the next one succeeds; a waiter cancels while another waits.

## Risks / Trade-offs

- [A tab shows another worktree's HEAD] → HEAD never enters the shared part (decision 1); a test opens two worktrees on different branches and checks each tab's checked-out mark.
- [Two tabs refresh at slightly different moments and briefly hold two histories] → accepted: memory is double only until the later tab's check runs; the test for "read once" drives both checks.
- [A read in flight is cancelled by the tab that started it while others wait] → decision 3; a test covers it.
- [The removal of a worktree ends the reads of its folder (`FolderReads`)] → the shared read runs in one worktree's folder. When that worktree is removed, the read ends and the waiting tabs read again from their own folder. A test covers a removal during a shared read.
- [A worktree detached on a commit that a branch contains, but that is no tip, reads and keeps a history of its own] → accepted by the user on 2026-12-27, and the spec says so: it follows from decision 2, the content of its tab is right, and it costs one more read at the open and one more for each later change. Worktrees that agents create stand on branches, so the case is rare.
- [The generated repository is not like a real one] → it is only for the comparison before and after; the notes say what it is.

## Migration Plan

No stored data changes. A fault found later is undone by reverting the change.

## Open Questions

None for the build. For the user at gate B: whether the cheap checks of each tab should be shared in a later step, once the numbers of this one are known. Step 9g needs the state of every worktree in one place for each repository; whether that place also takes over the cheap checks is decided in its plan.
