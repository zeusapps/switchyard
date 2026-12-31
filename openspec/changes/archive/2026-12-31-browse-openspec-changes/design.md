## Context

See `proposal.md` for the need. What the code does today:

- The file list has three modes, saved as one value for every tab (`FileListModes` in `src/ZeusApps.Git.Core/Preferences.cs`). A value that a build does not know falls back to List when the preferences are read.
- List, Tree and All files show a version that git knows. For the working folder, `VersionFiles` reads only what git lists: a tracked file, or an untracked one that is not ignored. The main spec `changed-files` says that All files lists no ignored file.
- One reader goes beyond git today: `LinkFiles` lists and reads the files behind a link of the working folder, one level at a time. It follows no link below the target and enters no `.git`. A request names a link and a path below it, never a target.
- The file list of the interface (`ui/src/app/layout/file-list/file-list.ts`) is built around groups of changed files, writes of them, and a cursor that follows a file which leaves its group.
- A tab watches its working folder, its git folder and the common folder. A file event starts a check, and the check sends a notice that names the parts that changed. An edit of an ignored file changes no part, so no notice follows. Events from behind a link are not expected to arrive.
- Preferences for one repository are kept by git's common folder, so that all worktrees share them (`DraftInstructionsByRepository`, `GroupColors`).
- An unchanged Markdown file already opens rendered when that is the remembered view (main spec `code-diff-view`, "Reading an unchanged file").

## Goals / Non-Goals

**Goals:**

- One reader for the OpenSpec folder that works the same for a tracked folder, an ignored folder and a folder behind a link.
- No new way to read a file outside the places that the app already reads, except the OpenSpec folder itself.
- The rules that have a right and a wrong answer (the task count, the change of a worktree, the ledger's status, the check of the setting) are pure functions with their own tests.

**Non-Goals:**

- A general browser of ignored files.
- A parser of OpenSpec artifacts beyond the checkboxes of `tasks.md`.
- A reader of Crew's ledger beyond two entries of its section Now.

## Decisions

### D1. A source of its own, not a filter of All files

The mode reads the disk through a new reader. It is not All files with a start folder.

All files shows the chosen version and lists only what git lists. The OpenSpec mode shows the disk now and lists what git ignores. One list with both rules would have to say for each row which rule it follows.

### D2. The OpenSpec folder of a checkout

The place is the repository's setting, or `openspec`. The reader joins it to the top of the checkout and takes it when it is a folder, or a link to a folder, that holds a folder `changes` or a folder `specs`.

- The last part of the place may be a link. The reader then reads its target, as `LinkFiles` reads a link's target.
- A link above the last part is refused: the place then reads as missing.
- Below the root the reader follows no link and lists no `.git`.

The check runs when a tab opens, when its repository changes, and when the setting changes. It reads at most two folder entries.

### D3. The setting

A new entry of the preferences holds the place for each repository, by git's common folder. A value is valid when it is a relative path whose parts are plain names: no root, no drive, no empty part, no `.` or `..`, no `.git`. The server checks it when it is set and again when it is read, so a value written by hand cannot leave the checkout.

Alternative: a file in the repository. Rejected: the app writes nothing into a repository for its own needs, and a team's repository must stay untouched.

### D4. The reader

A static class in `src/ZeusApps.Git.Core/Repositories`, beside `LinkFiles`, with three reads:

- **The overview:** the open changes with their task progress, their status line and the time of their last edit; which one is the change of the worktree; how many specs and archived changes there are.
- **One folder:** the entries of a folder below the root, one level, in the order of the spec.
- **One file:** the content of a file below the root, through the disk reader that `VersionFiles` and `LinkFiles` use, with its size limits and its handling of pictures, binary files and links.

A request names a path below the OpenSpec root. It never names a target or an absolute path.

The last edit of a change is the newest write time of its `proposal.md`, `design.md`, `tasks.md` and `reports/ledger.md`. The reader does not walk every file of a change for it.

### D5. Task progress: the rule of Bell Tower, copied

A task is a line that, after its indent, starts with `- [ ]`, `- [x]`, `- [X]`, or the same with `*`. The heading of a task is the last line before it that starts with `## `. This is the rule that Bell Tower uses for the same files, so both apps show the same numbers. It is copied, not shared, as the roadmap's rule for reuse says. A `tasks.md` over 1 MiB is not counted, and its change reads as planning.

### D6. The change of a worktree

A pure function takes the name of the worktree's folder, the branch name (or none) and the names of the open changes, and gives one name or none, by the rule of the spec. The folder's name is the last part of the checkout's top folder. With no branch checked out, only the folder's name is tried.

Alternative: read the branch from Crew's brief of each change. Rejected by the user's decision: the names belong together, and a plain OpenSpec change has no brief.

### D7. The status line

The reader takes the first 4 KiB of `reports/ledger.md`. When the first line is `Ledger format: 1`, it takes the text after `- Stage:` and after `- Waiting for the user:` inside the section `## Now`. Anything else gives no status. The interface shows both in one line and cuts a long text, with the whole text in the tooltip.

### D8. Endpoints

Three reads beside the endpoints for files behind a link, and one write of the setting:

- the overview of a tab's OpenSpec folder, which also says whether the tab has one;
- one folder below the root;
- the content of one file below the root;
- set or clear the place for the tab's repository.

The saved file list mode gets the fourth value `openspec`.

### D9. The mode that a tab shows

The saved mode stays one value for every tab. The interface derives the mode that a tab shows: the saved mode, or Tree when the saved mode is OpenSpec and the tab has no OpenSpec folder. Only a choice of the user changes the saved mode.

### D10. A list of its own in the interface

The mode gets its own presentational component beside the file list, and its own store feature and service calls.

The file list's cursor logic exists for groups, for writes and for a file that leaves its group. The OpenSpec rows have none of these: they have sections, progress and a status line, and they are read only. A fourth branch through `file-list.ts` would touch every one of those paths.

What both lists share is taken out into shared pieces and not copied: the look of a row, the file icons, and the scroll rule that keeps the cursor in view (with the new measure of step 10e). The new list registers with the panels as the list of the changed files' place, with the read-only part of that contract.

Alternative: one more mode inside `file-list.ts`. Rejected for the reason above.

### D11. Opening a file

A chosen file carries that it comes from the OpenSpec folder, as a file behind a link carries its link today. The diff view shows it through its read-only path for an unchanged file. The header says "on disk now" in place of the version.

A file that git sees as changed opens the same way: as the document that it is now. Its diff stays one mode away, in List, Tree and All files.

Alternative: open the diff when git sees a change, as All files does. Rejected for this step: the mode would then follow two rules, and the staged and the unstaged version of one file would need two rows.

### D12. Badges

The interface already holds the uncommitted changes of the tab. For a root that is a folder of the checkout, the row of a file takes the badge of the changed file at the root's place plus the file's path. For a root that is a link, no row has a badge: git reports nothing below a link.

### D13. Following the disk

- A file event below the OpenSpec root marks the tab's next notice with a new part, `openspec`. No state is compared for it.
- When the root is a link, the tab also watches the link's target.
- The interface reads the overview, and the folders that are open, again on that part, while the mode is shown. It also reads them when the mode is entered and when the window comes back to the foreground.
- Task 3.1 probes first which events arrive on Windows for an ignored folder and for a folder behind a link. The result decides whether the extra watch is needed for both cases or for the link only.

Alternative: read again on a timer. Rejected: the app has no polling of a working folder today, and a timer would read the folder when nothing changed.

### D14. The keys

Each view of the list has a key of its own. `T` switches tree and flat list, as it does today. The command of the mode gets the key `O`. The command All files, which had an entry in the command panel and no key, gets `L`. `O` and `L` are free in the key map, and both work where `T` works. The hint of each key stands at its button. The command that sets the place has no key; it opens a prompt for the path, as the rename of a tab does.

All files first had the key `A`. The user changed it to `L` on 2026-12-30: the left-hand layout of step 10a, which the user works with, gives `A` to a panel, and a plain key of the file list wins over the same key of a user's key file without a word.

The command panel lists "Show OpenSpec" only in a tab that has the folder, as the main spec `command-panel` asks for every action. In a tab without the folder the key `O` changes nothing and says that the checkout has no OpenSpec folder. The three entries of this change stand after the older entries of the panel, so that no older entry leaves the first 50 of an empty search.

Alternative: one key that walks through all the views. Rejected by the user on 2026-12-30. A view would be up to three presses away, and each stop on the way would read and draw a list that the user did not ask for. A tab without an OpenSpec folder would have three stops and a tab with one four, so the same presses would end in different views.

Alternative: list "Show OpenSpec" as unavailable with its reason, which the first plan asked for. Rejected by the user on 2026-12-30: it contradicts the main spec `command-panel`, and the entry would show in every repository without OpenSpec.

### D15. Tests

- Core: the pure functions with the examples of the spec; the reader on real folders in a temporary repository, with a tracked folder, an ignored folder and a real link (a junction on Windows, a symbolic link elsewhere).
- Server: the endpoints, the check of the setting, and the notice part with an injected source of file events. No test waits on the clock.
- Interface: unit tests for the derived mode, the rows and the commands; one browser spec with the real backend for the scenarios that need a layout or the whole chain.

### D16. To the uncommitted changes from the mode

When the app goes to the uncommitted changes while the list shows OpenSpec, the list switches to Tree, as a click on Tree does, so the saved mode becomes Tree. The keyboard then lands on the first changed file, as the main spec `keyboard-operation` asks in "Go to the uncommitted changes". The key `O` brings the mode back. The rule holds for the command and for the app's own move after a commit that leaves changes, so that there is one rule. With a clean working tree nothing switches.

Alternative: keep the mode and open the diff of the first changed file. Rejected by the user on 2026-12-30: the list would not show the file whose diff is open, the arrows would walk other rows, and the main spec would need another rule for this mode.

### D17. Icons of the mode

- The rows of the specs, of the archive and of the other changes take the icon that the app's icon set gives a folder named `specs`, `archive` and `changes`. So they look as the same folders look in Tree.
- Each change, open or archived, takes the plain folder icon. Its name does not choose an icon: a change named like a known folder would otherwise get that folder's icon.
- The three main documents of a change take icons of the set: `proposal.md` the document, `design.md` the architecture, `tasks.md` the to-do list. The rule looks at the name and at the place, directly in a change's folder.
- Every other file and folder keeps the icon of the set, and List, Tree and All files do not change.

Decided by the user on 2026-12-30, after the first screenshots. The exact pictures are the PM's choice, shown to the user.

Alternative: change the icon rules of the whole app for these names. Rejected: every `tasks.md` and `design.md` of every repository would change its icon.

### D18. The open file follows the disk

A file that was opened from the mode is read again when the tab's notice has the part `openspec`, when the mode is entered and when the window comes back to the foreground. This holds whatever is selected in the history, and for a folder that git ignores or that lies behind a link. The view keeps its scroll place, and a file whose text did not change is not drawn again.

Decided by the user on 2026-12-30. The first build read the open file again only with the uncommitted changes selected, so in a clean checkout the header said "On disk now" over an old text.

## Risks / Trade-offs

- [The mode shows files that git ignores, which no other view does] → It reads only below the OpenSpec root, and the caption and the header say that the content comes from the disk.
- [A setting written by hand points outside the checkout] → D3: the value is checked again when it is read.
- [A link target outside the checkout is read] → The app already reads link targets in All files. The reader follows only the root's own link.
- [An archive with hundreds of changes] → It is read when it is opened, one level at a time, in a virtual list.
- [Crew changes the ledger's format] → D7 reads only a file that starts with `Ledger format: 1`; another first line gives no status line and no error.
- [An event from behind a link does not arrive] → D13: the extra watch, and a read when the mode is entered and when the window comes to the foreground.
- [Where git ignores the folder, a changed plan has no diff] → Stated as a limit in `docs/architecture.md`. Nothing keeps that history.
- [Step 10e changes `file-list.ts` at the same time] → This change is built after step 10e is merged, on a branch moved onto the new `main`.

## Open Questions

- The exact words of the caption and of the header. The developer proposes them, and the user sees them at the trial.
