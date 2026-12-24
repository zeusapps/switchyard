# Design

## Context

A drop reads `IntegrationOptions` from the server: which of the three actions can run, which branch changes, and how many commits are already pushed. The drop menu, the branch menu and the command panel build their entries from it or from the checked-out branch. The diverged notice offers Pull and merge, and Pull and rebase. A rebase of pushed commits already asks a question.

## Goals / Non-Goals

**Goals:** the pictures are drawings of the user's two branches with true counts; one component draws them everywhere; no action behaves differently.

**Non-Goals:** drawing real commits; animation.

## Decisions

1. **Counts come from the server.** `IntegrationOptions` gets the number of commits that only the source has and that only the target has. The server reads them with one `git rev-list --left-right --count`, or takes them from what it already reads. For a diverged pull the interface reads the same options for the branch and its upstream.
2. **One drawing component.** It gets the action (or "now"), the two names and the two counts, and draws an inline SVG with at most three dots for a side and the number when there are more. The target and the source have the first two lane colors. Color is never the only sign: a merge commit is a ring, a copied commit has a dashed outline, and the replaced commits are faint. Names are text beside the dots, cut with an ellipsis; the hover shows the full name.
3. **One picture of now for the menu.** It stands above the entries, so that each entry needs only its result. Alternative: before and after for each entry. Rejected: three equal pictures make the menu too high.
4. **Entries keep their names.** The accessible name of an entry is its title, and the sentence is its description. The pictures are hidden from a screen reader. An entry whose branch is in another worktree cannot run here; it shows its picture dimmed, with a mark, the reason and the way to open that worktree (changed after the trial by the user: a line of gray text was not seen as unavailable).
5. **One explanation window** for the diverged notice, the branch menu and the command panel. It has the longer text, one everyday comparison for each action, and buttons with the names of the entries. A button does what the entry does: the same request with the hashes that were read, and the same question. The branch menu keeps its short entries, because three pictures would bury its other entries.
6. **Comparisons.** Merge: a wedding, where both families keep their history. Rebase: a move, where the same things stand in a new house. Squash: a family photo, where many moments become one picture. They stand in the window only.

## Risks / Trade-offs

- [The menu gets high] → it scrolls inside the window; a browser test covers a small window.
- [A rebase drops commits that the target already has, and merge commits] → the text speaks of copies and gives no exact number for the result; the picture shows the count of the branch's own commits.
- [Long branch names] → cut in the picture, full in the entry's title as today.
