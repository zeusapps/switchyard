# Design

## Context

`RasterView` holds the zoom of one picture and starts it fitted for each file; that was decided in step 10c. A fitted picture is limited to 42% of the window's height and 420 pixels, in the styles and again in the code. `previousAndNext` in `diff-view.ts` answers with nothing for a file of the OpenSpec folder. `OpenSpecRules.ChangeOfWorktree` finds the change of the worktree, and the list shows it only by its first place.

## Goals / Non-Goals

**Goals:** read a folder of screenshots with one key.

**Non-Goals:** see the proposal.

## Decisions

The user agreed to these on 2026-12-31; the lines marked so are the PM's choices.

1. **One zoom for the app, in memory.** The zoom moves out of the component into state that lives as long as the page: the way (fit, width, or a scale) and, for a scale or the width, the place. Another file keeps the way and the share across, and starts at the top. The same file with new data keeps the place.
2. **The fit measures the view.** The two fixed limits go. The room is the height that the diff view has below the header and the bar of the picture, at least the least height of a frame today. With Before and After side by side each has the same room.
3. **Fit to the width** is a third way with the default key `2` in the diff, beside `0` and `1`, and a button "Width". PM's choice. It never enlarges a picture.
4. **The next file of an OpenSpec file** comes from the rows that the list already has of that folder. The command for the next change goes on to that file too, as it does from a picture among the changed files. When the folder is folded or not read, there is no next file.
5. **The mark** is the word "current" as a small tag on the row, in the colors of the other tags. PM's choice.
6. **The ticket rule** is the last of the rules, so nothing that is found today changes. The roadmap's note spoke of a name that starts with the folder's name. That would match by chance where the main checkout is named like the product, so only a ticket counts. PM's choice.

## Risks / Trade-offs

- [A small icon after a screenshot at 100% or more] -> it is shown at the same scale, which is right for its size.
- [A frame that follows the view and a picture that sets the height of the frame can chase each other] -> the room is measured on the view and never on the frame.
- [Step 10h changes the same key map and diff view] -> this change starts from the finished branch of 10h, and merges after it.
