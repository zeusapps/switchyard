# Design

## Context

"Stage all", "Unstage all" and "Discard all" are commands of `actions.ts` that act on the lists of the shown working tree. The row of the uncommitted changes has no menu target (`commitTarget` in `graph-view.ts` answers with nothing for it). Writes go through one queue for each repository (shared decision 6). No code of the app writes `.gitignore`.

## Goals / Non-Goals

**Goals:** the actions that exist, from one more place; one new, narrow write.

**Non-Goals:** a second path for staging or discarding.

## Decisions

1. **"Ignore all" means `.gitignore`.** The user's word was read as ignoring untracked files and not as discarding changes, and the user was told so.
2. **`.gitignore` at the top of the checkout** only, also when a folder has one of its own. One place is easy to find and to undo by hand. PM's choice.
3. **The lines.** A file: `/` and its path. A folder: `/`, its path and `/`. An ending: `*` and the last part of the name from its last dot; a name without a dot, or with only a leading one, offers no ending. Special characters, a leading `#` or `!` and spaces at the end are escaped.
4. **The write** runs in the queue of the repository. It reads the bytes, adds the lines with the line end that the file uses most, writes a temporary file beside it and replaces the old one, after a check that the file did not change meanwhile. It does not stage `.gitignore`, so the user sees the change and can discard it.
5. **The menu of the row** does not select the row. It reads the lists first when they are not shown, and "Discard all" lists what it read.

## Risks / Trade-offs

- [Another program writes `.gitignore` at the same time] -> the check before the replacement; on a difference it reads again once and else says that nothing was changed.
- [An ending can hide more than the user sees] -> the entry names the pattern, such as "Ignore *.log".
- [A rule further down in a nested `.gitignore` brings the file back] -> known limitation: the file stays in the list.
