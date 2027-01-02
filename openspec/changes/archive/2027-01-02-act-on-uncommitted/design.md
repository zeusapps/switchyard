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
4. **The write** runs in the queue of the repository. It opens the file once, reads it, and writes only the new lines at its end, with the line end that the file uses most. While the file is open, no other program can write it on Windows. When the write fails half way, the file gets its old length back. A replacement by a temporary file was built first and dropped: a line that another program added between the check and the replacement was lost. It does not stage `.gitignore`, so the user sees the change and can discard it.
5. **The menu of the row** does not select the row. It reads the lists first when they are not shown, and "Discard all" lists what it read.
6. **The width of dialog buttons.** Step 10h kept free room for the hint of Enter, so that nothing moved with the focus. The user found the button too wide and chose the other way. The buttons now change their width when Tab moves the hint.
7. **The mouse does not move Enter.** At first a pressed button took the focus, as browsers do by themselves, so the hint jumped to "Cancel" under the pointer. The user rejected that. A press on a button now leaves the focus where it is, and the click still reaches the button. So no button moves during a press, in either engine.

## Risks / Trade-offs

- [Another program writes `.gitignore` at the same time] -> one open file for the read and the write; when another program holds it, the app tries once more and else says that nothing was changed. On macOS another program is not kept out, so a very short window stays.
- [An ending can hide more than the user sees] -> the entry names the pattern, such as "Ignore *.log".
- [A rule further down in a nested `.gitignore` brings the file back] -> known limitation: the file stays in the list.
