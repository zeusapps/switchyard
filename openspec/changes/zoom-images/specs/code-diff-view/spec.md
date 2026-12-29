# Spec Delta

## ADDED Requirements

### Requirement: Zoom into image previews
A raster image preview SHALL open fitted to its frame, and the user SHALL be able to zoom in, to zoom out, to show the picture at its actual size and to return to the fit. The preview SHALL show the current zoom as a percentage of the actual size. Zooming SHALL keep the point under the pointer, or the middle of the frame when the keys or the controls are used, in place. A picture that is zoomed far in SHALL show its pixels sharp, not blurred.

#### Scenario: Actual size of a large screenshot
- **GIVEN** the preview of a screenshot that is wider than its frame
- **WHEN** the user chooses the actual size
- **THEN** one pixel of the picture takes one pixel of the screen, the preview says 100%, and the text in the screenshot can be read

#### Scenario: Zoom at the pointer
- **GIVEN** a fitted preview
- **WHEN** the user turns the wheel forward with Ctrl held (Cmd on a Mac) over a detail of the picture
- **THEN** the picture grows and that detail stays under the pointer

#### Scenario: Back to the fit
- **GIVEN** a zoomed preview
- **WHEN** the user chooses the fit
- **THEN** the whole picture is in view again, as when the preview opened

#### Scenario: Limits
- **WHEN** the user zooms in or out as far as the app allows
- **THEN** the zoom stops at the largest and the smallest value, and the control for that direction is shown as unavailable

#### Scenario: A small picture
- **GIVEN** the preview of an icon that is smaller than its frame
- **WHEN** the preview opens
- **THEN** the picture is shown at its actual size, not enlarged, and the user can still zoom in

### Requirement: Move inside a zoomed preview
When a zoomed picture is larger than its frame, the user SHALL be able to move it by dragging, by the wheel and by the arrow keys, and the picture SHALL NOT move beyond its own edges. The wheel without Ctrl or Cmd over a picture that fits its frame SHALL scroll the diff view as it does today.

#### Scenario: Drag
- **GIVEN** a preview at the actual size that is larger than its frame
- **WHEN** the user drags the picture to the left
- **THEN** the part to the right comes into view, and the drag stops at the picture's right edge

#### Scenario: The wheel over a fitted picture
- **GIVEN** a fitted preview in a diff view that can scroll
- **WHEN** the user turns the wheel over the picture without a modifier
- **THEN** the diff view scrolls, and the picture's zoom does not change

### Requirement: Before and After zoom together
When the preview shows a Before and an After picture, both SHALL have the same zoom and SHALL show the same part of the picture, whichever side the user acts on. When the two pictures differ in size, the same part SHALL mean the same share of each picture's width and height.

#### Scenario: Compare a detail
- **GIVEN** a modified screenshot with Before and After side by side
- **WHEN** the user zooms into the upper right corner of the After picture
- **THEN** the Before picture shows its upper right corner at the same zoom

### Requirement: Zoom by keyboard and for a screen reader
Zooming in, zooming out, the actual size and the fit SHALL each be a command with a default key in the key map, for the diff, and their controls SHALL show the keys and SHALL be reachable by Tab. The arrow keys SHALL move a picture that is larger than its frame; in a picture that fits, they SHALL do what they do in every diff. The controls SHALL have names for a screen reader, and a change of the zoom SHALL be announced as its percentage.

#### Scenario: Keys
- **GIVEN** the focus is in a preview
- **WHEN** the user presses the key for zooming in, then an arrow key
- **THEN** the picture grows around the middle of the frame and then moves

#### Scenario: Left in a fitted and in a zoomed picture
- **GIVEN** the focus is in the preview of a changed picture, opened from the changed files
- **WHEN** the user zooms in until the picture is larger than its frame and presses Left, then returns to the fit and presses Left
- **THEN** the first press moves the picture and the diff stays open, and the second goes back to the changed files

#### Scenario: The other keys of the diff
- **GIVEN** a zoomed preview of an unstaged picture
- **WHEN** the user presses the key for stage, and then the key for the next file
- **THEN** the picture is staged and the next file is shown, as from every diff

### Requirement: The zoom starts fresh
The zoom SHALL belong to the picture in view. Opening another file, another comparison or a changed version of the picture SHALL show it fitted again. The app SHALL NOT store the zoom.

#### Scenario: Next file
- **GIVEN** a zoomed preview
- **WHEN** the user moves to the next file, which is also an image
- **THEN** that image opens fitted
