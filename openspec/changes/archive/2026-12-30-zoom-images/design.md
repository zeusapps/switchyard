## Context

The diff view shows a changed PNG, JPEG, GIF or WebP as one or two `<img>` elements in frames (`raster-canvas`), fitted by CSS, with the sizes above them (`ui/src/app/layout/diff-view/diff-view.html`, the case `binary`). The picture's data is already in the page in full, up to 5 MiB a side, so zooming needs nothing from the backend. The same preview shows an unchanged image in All files, as one side.

Since step 10a a picture in the diff view takes the keyboard focus like every other view of a diff, and the diff's keys work there: Left and Escape go back to the file list, Space stages the file, and the keys for the next and the previous file and change step on. Every key that runs an action is an entry of the one key map (`layout/overlays/keymap.ts`) and runs a command of `layout/overlays/actions.ts`; moving inside a control by the arrows is the control's own and is not in the map.

The user's case is a screenshot of a window, 1,200 to 2,600 pixels wide, in a diff view that is often 600 to 900 pixels wide, and with Before and After side by side each frame has half of that.

## Goals / Non-Goals

**Goals:**

- Read the text in a screenshot without leaving the app.
- Compare the same detail of Before and After.
- Everything by mouse and by keyboard.

**Non-Goals:**

- An overlay that shows the picture over the whole window (see decision 1; it is the main choice for the user).
- A blend, a swipe or a difference view of the two pictures.
- Zoom for SVG or for pictures in a Markdown preview: neither is previewed as a picture today.
- Remembering the zoom.

## Decisions

The user decided decisions 1, 2 and 5 at gate A on 2026-12-29: each as written here.

1. **Zoom in place, not in an overlay.** The picture zooms inside its frame in the diff view. Why: Before and After stay side by side, the file list and the next-file buttons stay in reach, and no new kind of window is needed. Its cost: the frame is as large as the diff view, so at the actual size the user sees a part and moves. The alternative is an overlay over the whole window; it gives the most room for one picture and loses the comparison and the place in the list. Step 10b (collapse the side panels) gives the in-place zoom more room.
2. **How it is operated.** A row of controls at the right of the preview's header: zoom out, the percentage, zoom in, Fit, 100%. Ctrl+wheel (Cmd on a Mac) zooms at the pointer. A double click switches between the fit and the actual size, at the point clicked. Keys with the focus in the diff: `+` and `-` zoom, `0` fits, `1` is the actual size. These are four commands of the diff with default keys in the key map (the plus is the key that the map names `=`, so no Shift is needed), so the controls show them as key hints, the command panel offers the commands while a picture is shown, the shortcuts screen lists them, and the user's key file can change them. None of the four keys is taken in the diff by the default key map or by the user's trial layout for the left hand. The arrows move a zoomed picture, as the control's own keys. Left is also "Go back" in every diff: while the picture is larger than its frame, the four arrows move it and Escape goes back; while it fits, Left goes back as today. The other keys of the diff do not change. A plain wheel moves a zoomed picture and scrolls the diff view otherwise. The pointer shows a hand over a picture that can be moved. The alternative of a plain click to zoom is rejected: a click is too easy to make by accident.
3. **Steps and limits.** Steps: 25, 33, 50, 67, 100, 150, 200, 300, 400, 600, 800 percent, and the fit as its own value between them. The smallest is the fit or 25%, whichever is smaller; the largest 800%. Above 200% the picture is drawn with sharp pixels (`image-rendering: pixelated`), and so it is at exactly 100%, where one picture pixel is one screen pixel and smoothing would blur it on a scaled screen (added on 2026-12-29 after the first review).
4. **Both sides together.** One zoom state for the preview: the scale and the place as a share of the picture (0 to 1 in each direction). Each side applies it to its own picture, so pictures of different sizes still show the same share. "Fit" is computed for each side from its own frame.
5. **Nothing is remembered.** The zoom resets when the file, the comparison or the picture's data changes. The alternative, to keep the last zoom for the next image, would make a list of screenshots quicker to read at 100% and would surprise with small icons; the user decides.
6. **How it is built.** The picture keeps its `<img>`; the frame gets `overflow: hidden` and the picture a CSS transform from the zoom state. No canvas, no library. The state is a small signal store beside the diff view, with pure functions for the steps, the clamp and the zoom at a point; these get the unit tests.
7. **Tests and pictures.** Unit tests for the pure functions and the controls' states. A browser spec with a generated screenshot-sized PNG and a small icon: the fit, 100%, the wheel at the pointer, the drag to the edge, both sides together, the keys with their hints, a key changed by the key file, Left in a fitted and in a zoomed picture, the reset on the next file. Screenshots of the preview fitted and at 100%, in light and dark.

## Risks / Trade-offs

- A wheel over the picture could trap the scroll of the diff view -> a plain wheel moves the picture only when it is zoomed and can still move in that direction; at its edge the diff view scrolls.
- Ctrl+wheel is the browser's own zoom in a browser; in the app's window the page zoom is off -> the developer checks both hosts (WebView2 and the Mac's WKWebView through WebKit) and prevents the default only over the picture.
- Left moves a zoomed picture and goes back from a fitted one, so one key does two things -> the picture shows a hand and its percentage while it can move, Escape always goes back, and Left never goes back from a picture that is larger than its frame, also at its left edge.
- Large pictures at 800% -> a transform scales the decoded picture and allocates no larger one; the developer measures one 5 MiB picture.

## Open Questions

- None. The user approved decisions 1, 2 and 5 as written on 2026-12-29.
