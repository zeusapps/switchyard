# damaged-repositories Specification

## Purpose

TBD - created by archiving change fix-history-read-error. Update Purpose after archive.

## Requirements

### Requirement: Reading past broken refs
When a branch, remote branch, tag or remote default-branch pointer cannot be read (its file is empty, holds bytes that are not a ref, or names an object the repository does not have), the app SHALL leave that ref out. The history, the sidebar, search and commit lookup SHALL work from the remaining refs. The history and the sidebar SHALL show the same set of refs. A repository without broken refs SHALL read exactly as before.

#### Scenario: Remote default-branch pointer full of empty bytes
- **WHEN** `refs/remotes/origin/HEAD` holds only NUL bytes and the user opens the repository
- **THEN** the history shows the commits of all other branches, remote branches and tags, the sidebar lists them, and `origin/HEAD` appears in neither

#### Scenario: Ref naming a missing object
- **WHEN** a remote branch's ref names a commit that is not in the repository
- **THEN** that remote branch is left out, and the history and the sidebar show everything else

#### Scenario: Search past a broken ref
- **WHEN** a ref is broken and the user searches commit messages
- **THEN** the search finds matching commits on the other refs

### Requirement: Broken refs notice
When the app leaves refs out because they are broken, the repository SHALL show a notice that names each broken ref and says that it was skipped. The notice SHALL go away once no ref is broken.

#### Scenario: Notice names the ref
- **WHEN** `refs/remotes/origin/HEAD` is broken and the repository opens
- **THEN** a notice says that the default-branch pointer of `origin` is broken and was skipped

#### Scenario: Notice clears
- **WHEN** the broken ref is fixed outside the app and the repository refreshes
- **THEN** the notice is gone

### Requirement: Repairing a remote default-branch pointer
For a broken `refs/remotes/<remote>/HEAD`, and for no other ref, the notice SHALL offer Repair. Repair SHALL run only when the user chooses it. It SHALL point the ref at `<remote>/main` when that branch exists, otherwise at `<remote>/master` when that exists, and otherwise remove the ref. It SHALL change no other ref, commit or file. When the repair fails, the app SHALL show git's message and SHALL leave the notice in place.

#### Scenario: Repair to main
- **WHEN** `refs/remotes/origin/HEAD` is broken, `origin/main` exists, and the user chooses Repair
- **THEN** `origin/HEAD` points at `origin/main`, the notice is gone, and `origin/HEAD` is read again in the history and the sidebar

#### Scenario: Repair without main or master
- **WHEN** `refs/remotes/origin/HEAD` is broken, the remote has neither `main` nor `master`, and the user chooses Repair
- **THEN** `refs/remotes/origin/HEAD` is removed and the notice is gone

#### Scenario: No repair for other refs
- **WHEN** a local branch's ref is broken
- **THEN** the notice names it and offers no Repair

#### Scenario: Never on its own
- **WHEN** a repository with a broken `origin/HEAD` is opened, refreshed, fetched or left open
- **THEN** the ref stays broken until the user chooses Repair

### Requirement: Read failures are shown
When reading a repository fails, the history pane SHALL show the error message that the server returned instead of only the request and its status code, with a way to try again. The sidebar SHALL show that the repository could not be read instead of staying on "Reading the repository". After a successful retry, both SHALL show the repository.

#### Scenario: Unreadable repository
- **WHEN** the history cannot be read because git fails, for example on a missing object
- **THEN** the history pane shows git's message and Try again, and the sidebar says the repository could not be read

#### Scenario: Retry after the cause is fixed
- **WHEN** the cause is fixed outside the app and the user chooses Try again
- **THEN** the history and the sidebar show the repository

### Requirement: Server errors are logged
Every request that the local server answers with an error because a git command failed SHALL write a warning to the app's log. The warning SHALL name the repository's id, the git command, and the exit code or the error message. It SHALL not include file contents, diffs or commit messages. An unexpected error SHALL be logged as an error and answered as JSON with a message, not as an empty response.

#### Scenario: Failed history read is logged
- **WHEN** the history read fails with a git error
- **THEN** the log has a warning with the repository's id, the command and git's message

#### Scenario: Unexpected error
- **WHEN** a request fails with an error that is not a git failure
- **THEN** the log has an error entry and the response is JSON with a message
