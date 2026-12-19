# Design

## Context

Two defects found by reading and by a browser check during the reviews of steps 6 and 6a. Both are in the interface only.

- **Command panel.** `marked` in `command-panel.ts` is a linked signal over the query, the page and the entries. When the query and page are unchanged and the list changes, it keeps the previously marked entry's id. That rule exists so that a repository refresh does not move the user's choice. But when the user never moved the mark, the previous entry is the default one, the commit search entry, which is the only entry before the branches load. So the mark stays there when the branches arrive.
- **All files.** Leaving All files calls `forgetFolders`, which drops the folder reads and keeps the expanded and collapsed folders. Returning calls `syncFolders`, which reads only the root and the changed folders. A folder the user expanded is then drawn expanded with no rows, and the first click collapses it.

## Decisions

1. **Remember whether the user moved the mark.** The panel keeps a flag, set by the arrow keys and by hovering an entry after a real pointer movement (the panel has no Page, Home or End keys for the mark: Home and End move the caret in the text box; corrected by the PM on 2026-12-19 after Build 1), and cleared when the query or the page changes. While it is clear, the mark is the default: the first entry, or on a theme page the current theme. While it is set, the existing rule applies: the marked entry keeps its place by id while it is listed. This keeps the refresh behavior the user already has and changes only the unmoved case. Alternative rejected: delaying Enter until the branches load, which would make Enter feel slow on large repositories.
2. **Read the expanded folders again on return.** `syncFolders` reads the root, the changed folders, and the folders the user expanded that lie under folders being shown, in the same parallel way. Folders the user collapsed stay collapsed and are not read, except a collapsed folder above an open one, which is read so that the open folder shows its contents when the parent is opened again (corrected by the PM after Analysis 1). Alternative rejected: keeping the reads when leaving All files, which keeps memory for a mode not in view and would show stale contents after a refresh.

## Risks

- A hover that happens only because the list moved under a still pointer could count as a move. Hover counts only after a real pointer movement, as the panel's existing hover handling does; the developer checks it.
- Reading many expanded folders at once on return. They are the folders the user opened by hand, so few; the reads already run in parallel and do not delay the list.

## Testing

- Unit tests for the mark: unmoved mark with entries arriving later, moved mark with a refresh, query change clearing the flag, theme page default.
- Unit tests for `syncFolders` after `forgetFolders` with expanded folders.
- Browser tests: the step 6 race in `overlays.spec.ts` without its wait for the branch commands, with the branches delayed; All files, expand an unchanged folder, List, back, contents shown and one click collapses. Edge, and WebKit for Windows for these specs.
