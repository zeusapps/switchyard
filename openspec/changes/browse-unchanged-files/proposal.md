# Proposal

## Why

A review often needs the files around a change: the caller of a changed function, the rest of a folder an agent touched, or the document that a changed one links to. Today the file list shows only changed files, so the user has to leave Switchyard to read them. This change is step 5a of the [version 1 roadmap](../../../docs/roadmaps/v1.md). The user asked for it on 2026-12-13 (trial point 9), agreed to it on 2026-12-16 as nice to have, and on 2026-12-17 asked for it to be built overnight, with the PM approving the plan.

## What Changes

- **All files.** A third mode of the file list, beside List and Tree. It shows the folder tree of the version being reviewed, with changed and unchanged files together. Changed files keep their status badges; unchanged files have none and are dimmed.
- **Starts with the changes.** The folders that contain changes start expanded. Other folders start collapsed and are read when the user opens them, so a large repository opens as fast as today.
- **The version that is shown.** A commit shows its own tree, also when today's working folder differs. A stash shows the files it saved, a comparison its second side, the staged group the index, and the unstaged group the working folder. Deleted files stay in the list, marked as deleted.
- **Reading an unchanged file.** Opening an unchanged file shows it read-only in the main view, highlighted like a diff and in one column. Markdown follows the remembered Rendered or Source choice. Binary files, images, symbolic links, submodules and large files follow the rules of the diff view.
- List and Tree stay as they are, with changes only.

## Non-goals

- Editing, staging or discarding a file (step 6), and comments on unchanged lines (step 12).
- A search for file names or file contents across the repository.
- Browsing a version that is not under review, such as any branch from the sidebar.
- Expanding the whole repository at once: Expand all opens only folders that are already read or contain changes.
- Grouped worktree tabs (step 9) and anything from step 5's open follow-ups.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `changed-files`: the list gets a third mode, All files, with its own requirement for what it shows and when folders are read.
- `code-diff-view`: a new requirement for reading an unchanged file in the main view.

## Impact

- Core: a reader that lists one folder of a version and one that reads an unchanged file, both with the installed git and its NUL-separated output.
- Server: two read-only endpoints beside the existing change endpoints, and the value `all` for the file list preference.
- Interface: the file list's rows, the changes store, the diff view's one-column mode, and the mode switch.
- No write to a repository, no new dependency and no network access. The preference keeps its old values, so an older build that meets `all` falls back to List.
