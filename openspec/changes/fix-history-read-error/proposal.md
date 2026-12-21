# Proposal

## Why

On 2026-12-21, the first day of daily use of the installed 0.1.0, one of the user's repositories would not open. The history pane said "GET /api/repositories/…/graph?start=0&count=200 returned 500" and the sidebar stayed on "Reading the repository". The app's log recorded nothing.

The cause is a damaged file in that repository. `refs/remotes/origin/HEAD` holds 30 NUL bytes, probably from a write cut short during a fetch. Git only warns about this broken ref in `for-each-ref` and `branch -r`. But `git log --branches --remotes --tags HEAD` fails with `fatal: bad object origin/HEAD`, and Switchyard gives up on the whole repository because of it. The endpoint wrapper returns the git message without logging it, and the interface shows only the status code.

The user decided to leave that repository as it is, so that it becomes the live test of the fix. The fix ships as 0.1.1, which is also the user's first real update through the installed app. This is step 8a1 of the [roadmap](../../../docs/roadmaps/v1.md).

## What Changes

- **Reading past broken refs.** The history, search and commit lookup read the refs that `for-each-ref` reports and pass exactly those to `git log`, instead of `--branches --remotes --tags`. A broken ref is left out of the history and the sidebar, and the rest of the repository works.
- **A notice for broken refs.** The repository says which refs are broken and that they were skipped.
- **Repair for a broken remote default-branch pointer.** For `refs/remotes/<remote>/HEAD` only, the notice offers Repair. Repair points it at `<remote>/main` or `<remote>/master` when one of them exists, and otherwise removes it. It runs only when the user clicks it.
- **Git's message instead of "returned 500".** A failed read shows the error text the server sent. The sidebar and the tab leave "Reading the repository" for an error state that has a way to try again.
- **Errors in the log.** Every git failure that the server answers with an error is logged as a warning. The entry names the repository's id, the git command and the exit code, and leaves out file contents. Unexpected exceptions are logged and answered as JSON.
- **Version 0.1.1.**

## Capabilities

### New Capabilities

- `damaged-repositories`: how the app reads, reports and repairs a repository with broken refs, and how read failures reach the user and the log.

### Modified Capabilities

None. The existing requirements for the graph, the sidebar and the tabs keep their wording. The new capability adds what happens when a read fails or a ref is broken.

## Non-goals

- Repairing anything other than a broken `refs/remotes/<remote>/HEAD`, such as missing objects, a corrupt index or broken branch or tag refs. These get the notice or the error message, but no repair.
- A general "check repository" command.
- Running development builds beside the release (step 8e).
- Repairing the user's repository by hand. The user decided to leave it as it is.

## Impact

- Core: `GitClient.cs` (`GitCommands.History`, `Log`, `MessageSearch`), `HistoryReader.cs`, the reference reading that feeds the sidebar, and a new repair operation.
- Server: `RepositoryEndpoints.cs` (logging in `WithTab`, the repair endpoint), `LocalServer.cs` (an exception handler), and the repository snapshot (broken refs).
- Interface: `core/http.ts` and the services that read errors, the tab and sidebar error state, and the notice with Repair.
- `Directory.Build.props`: version 0.1.1.
- Docs: `docs/architecture.md` (reading refs, logging), and release notes for 0.1.1.
