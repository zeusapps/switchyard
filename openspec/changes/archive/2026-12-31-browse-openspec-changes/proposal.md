## Why

OpenSpec files are a main part of the user's work with agents. The user looks for the state of a change, the progress of its tasks and the screenshots of its reviews, and the app shows none of this in one place. Where git tracks the OpenSpec folder, its files are in the git views, but nothing shows the progress. Where git ignores the folder and each worktree holds a link to it, the main checkout shows nothing at all, and a worktree shows every change behind the link, where the user has to find the right one by hand. The user asked for a view of its own on 2026-12-30.

## What Changes

- The file list gets a fourth mode, OpenSpec, between Tree and All files. It is offered only in a tab whose checkout has an OpenSpec folder: a folder or a link named `openspec` at the top of the checkout that holds `changes` or `specs`.
- A setting of the repository names another place for that folder, as a path relative to the top of the checkout. It holds for every worktree of the repository and is kept with the app's preferences. A path that leaves the checkout is refused.
- The mode reads the folder from the disk as it is now, also when git ignores it, whatever commit is chosen. A caption says so. List, Tree and All files do not change: they still list no file that git ignores.
- The mode lists the change of the current worktree first and open, then the other open changes, the specs and the archive. The change of a worktree is found by name: the name of the worktree's folder, else the branch.
- Each open change shows its task progress: checked of total, and the heading of the first open task. Where a change has a Crew ledger, one line gives its stage and what waits for the user.
- A file opens read-only in the main view as it is on the disk: Markdown rendered or as source, a picture with zoom. The mode stages and discards nothing.
- A file with an uncommitted change that git sees carries its status badge.
- The list follows the disk while it is shown: a task that an agent checks shows without a reload.
- A file that is open from the mode follows the disk too, whatever is selected in the history, and keeps its scroll place.
- In the mode the specs, the archive and the other changes carry the icons of their folders, every change carries the same plain folder icon, and the proposal, the design and the tasks of a change carry icons of their own.
- The mode and the setting are commands, with an entry in the command panel; the mode has a key in the key map. The panel lists the command of the mode only in a tab that has the folder. All files, which had a command and no key, gets a key too, so that each view of the list is one key away.
- When the app goes to the uncommitted changes while the list shows OpenSpec, the list switches to Tree, so that the keyboard lands on a changed file.
- A tab without an OpenSpec folder shows Tree while OpenSpec is the remembered mode, and the remembered mode stays.
- Roadmap step 10f in [the roadmap](../../../docs/roadmaps/v1.md).

## Non-goals

- All screenshots of a change on one sheet. In this step a picture opens one at a time, which the user accepted.
- The progress of every worktree in the sidebar or on the tabs.
- An OpenSpec store outside the checkout, as Crew's overlay mode keeps it. The setting stays inside the checkout in this step.
- Checking a task, or any other edit of a file, from the app.
- An older version of a plan in this mode. It stays in the List and Tree of its commit, where git tracks the folder.
- A diff with change marks in this mode. The diff of a changed file stays in List, Tree and All files.
- Any use of the OpenSpec command-line tool: the app reads the folder itself.
- Step 10e `keep-file-cursor-in-view`, which another change delivers first, and the later steps 9g `show-sibling-worktrees`, 11 `resolve-conflicts`, 12 `comment-on-changes` and 13 `package-and-update`.

## Capabilities

### New Capabilities

- `openspec-changes`: browsing the OpenSpec folder of a checkout in the file list: where the mode is offered, the setting for the folder's place, the rows, the change of a worktree, task progress, the status line, opening a file, following the disk, the keyboard, and the move to the uncommitted changes.

### Modified Capabilities

- `changed-files`: the requirement "Path list and folder tree" names the fourth mode and where it stands, and a new requirement gives each mode of the list a key of its own. The requirement "All files" keeps its text.

The specs `keyboard-operation` and `command-panel` keep their text: their rules for commands, keys and key hints already cover a new command.

## Impact

- Backend: a reader for the OpenSpec folder in `src/ZeusApps.Git.Core`, with the task count, the name matching and the ledger's status; endpoints in `src/ZeusApps.Git.Server`; the saved file list mode gets a fourth value; a setting for each repository in the preferences; the tab's watcher also follows the OpenSpec folder.
- Interface: a list for the mode in the details panel, a store feature and service calls, the read-only view of a file from the disk, two commands and one key, in `ui/src`; browser specs in `ui/e2e`.
- `docs/architecture.md`: the reader and its limits, and the new command in "The keyboard". `README.md`: the mode and its key.
- Preferences: a build that does not know the fourth mode shows List, so the preferences survive in both directions.
- Not an AI feature: the parity of Claude Code and Codex does not apply.
