# Design

## Context

See the [proposal](proposal.md) for the reasons. What the code looks like today:

- `ChangeReader` and `FileDiffReader` in Core read a target's changes and one file's diff. `ChangeTarget` names commit, stash, unstaged, staged and compare by full hashes only. `ChangeEndpoints` serves both under `/api/repositories/{id}/changes`.
- `FileDiffKind.Unchanged` exists for a file that has no changes any more; the interface shows a sentence for it.
- The file list's rows come from the pure function `listRows(groups, mode, collapsed)` in `file-rows.ts`, and the mode is the preference `fileListMode` with the values `path` and `tree`. The list is virtual and handles 5,000 entries.
- The diff view renders unified and side-by-side rows from one `kinds` string and the lines, highlights in a worker, and renders Markdown from the same lines.

## Goals / Non-Goals

**Goals:** read only what the user opens; reuse the diff view for reading; one place that decides which version a target shows.

**Non-Goals:** a file system watcher of its own, a cache of file contents, or a new component library for trees.

## Decisions

### 1. One version for each target

A function in Core maps a `ChangeTarget` to what is listed and read: a tree for commit (the commit), stash (the stash commit, plus the files of its untracked parent), and compare (`Other`); the index for staged; the working folder for unstaged. Both new readers use it, so the list and the content can never disagree.

### 2. Listing one folder

`GET /api/repositories/{id}/files?kind=…&folder=…` with the target's usual query fields returns the folder's entries: name, path, and type (file, folder, symbolic link, submodule). A tree is listed with `git ls-tree -z <hash> -- <folder>/`, one level. The index and the working folder have no tree to list without writing objects, so they use `git ls-files -z` (`--cached`, and for the working folder also `--others --exclude-standard`) limited to the folder, and the server keeps the next level only. Paths are passed after `--` with `--literal-pathspecs`. The folder must be a relative path without `..`; anything else is a 400. Entries come back sorted as the list shows them: folders first, then files, by name.

The interface asks for the root and for every folder on the way to a changed file when All files opens, in parallel, and for other folders when they are expanded. It keeps the read folders for the target until the target changes or the repository is refreshed.

Alternative: one recursive listing of the whole version. It is simpler but slow and large for a repository like git/git with the working folder, and the user asked to start with the folders that contain changes.

### 3. Reading an unchanged file

`GET /api/repositories/{id}/files/content?kind=…&path=…&force=…` returns the existing diff record with the status `unchanged`, every line as unchanged, and the old side equal to the new one. A tree's file is found with `git ls-tree -z <hash> -- <path>` and read by its blob ID; the index's with `git ls-files -s -z`. A working folder file is read from disk only after `git ls-files` lists it, only when it is a regular file, and only when its resolved full path is inside the repository's top folder. A symbolic link returns its target as text and is never followed. Size limit, binary check, line endings and image previews reuse the helpers of `FileDiffReader`, so the limits are the same as for a diff.

### 4. The interface

`FileListMode` gets the value `all`. The backend accepts it in the preference; an older build reads an unknown value as `path`.

`listRows` gets the unchanged entries as a second input: a map from folder to its entries, or a marker that the folder is being read or failed. A folder of changes merges its changed files with the listed entries by path; a deleted file stays because it comes from the changes. Unchanged rows carry a flag that the template dims and that the badge column leaves empty. Collapsed folders are kept as today, with the folders of changes expanded at first. Expand all expands every folder that has entries or changes. The store feature for changes holds the folder map for the active target and asks the repository service for a folder when the list expands it.

In the uncommitted changes, the unstaged group gets the working folder's entries and is shown in All files even without changes; the staged group shows only its changes.

### 5. Reading in the diff view

The diff state gets a flag that the open file is unchanged, with the content record from decision 3. The view then draws one column in both layouts: unified rows with only unchanged lines, without the folds that hide unchanged lines, without signs and without the whole-file overview. Highlighting and Markdown rendering use the same paths as a diff with no changes. Previous and next work on the list's changed entries only. The header shows "Unchanged" where a diff shows its status, and the version: the short hash, "Index" or "Working folder".

### 6. Refresh

A repository change clears the folder map of the active target, reads the expanded folders again and keeps the expansion. An open unchanged file is read again; if it now has changes or is gone, the view says so and offers to close, like a diff whose file changed.

## Risks / Trade-offs

- A working folder with a very large number of untracked files makes `ls-files` slow for every folder of that part. → Accepted: it only runs for the unstaged group in All files, and step 2's speed targets do not cover it.
- Reading from disk can follow a link out of the repository. → Never follow symbolic links, check the resolved path, and read only what `git ls-files` lists.
- `ls-files` for each expanded folder repeats work. → Folders are read once per target and refresh; measure on git/git if the trial shows a delay.
- macOS stays unverified, as for every step since 4: nothing here is platform-specific except paths, and the tests run on Windows with real git.

## Migration Plan

No data changes. The preference value `all` is new; older builds treat it as `path`.
