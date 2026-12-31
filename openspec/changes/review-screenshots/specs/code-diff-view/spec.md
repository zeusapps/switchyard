# Spec Delta

## REMOVED Requirements

### Requirement: The zoom starts fresh
**Reason**: Screenshots are read as a series, and a fresh fit for each one costs a step for every picture.
**Migration**: See "The zoom stays between pictures". The fit is one key away.

## MODIFIED Requirements

### Requirement: Zoom into image previews
The first raster image preview of a run SHALL open fitted to its frame, and the user SHALL be able to zoom in, to zoom out, to show the picture at its actual size and to return to the fit. The preview SHALL show the current zoom as a percentage of the actual size. Zooming SHALL keep the point under the pointer, or the middle of the frame when the keys or the controls are used, in place. A picture that is zoomed far in SHALL show its pixels sharp, not blurred.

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
- **THEN** the whole picture is in view again

#### Scenario: Limits
- **WHEN** the user zooms in or out as far as the app allows
- **THEN** the zoom stops at the largest and the smallest value, and the control for that direction is shown as unavailable

#### Scenario: A small picture
- **GIVEN** the preview of an icon that is smaller than its frame, and the fit is in use
- **WHEN** the preview opens
- **THEN** the picture is shown at its actual size, not enlarged, and the user can still zoom in

## ADDED Requirements

### Requirement: The zoom stays between pictures
The way of the zoom SHALL stay when another picture opens: the fit, the fit to the width, or the scale. The picture SHALL start at its top. A new version of the picture in view SHALL keep the zoom and the place. The zoom SHALL last until the app closes and SHALL NOT be saved.

#### Scenario: Next page at the same scale
- **GIVEN** a screenshot is shown at 100% and moved down to its end
- **WHEN** the user goes to the next file, which is also a picture
- **THEN** that picture is shown at 100% from its top

#### Scenario: The fit stays the fit
- **GIVEN** a fitted picture
- **WHEN** the user goes to a picture of another size
- **THEN** that picture is fitted, at its own percentage

#### Scenario: A text file between two pictures
- **GIVEN** a picture is shown at 150%
- **WHEN** the user opens a text file and then another picture
- **THEN** that picture is shown at 150%

#### Scenario: The picture is taken again
- **GIVEN** a zoomed picture of the working tree, moved to a detail
- **WHEN** another program writes a new version of the same size
- **THEN** the new version shows the same detail at the same zoom

### Requirement: The fit uses the room of the view
A fitted picture SHALL be as large as the room of the diff view allows, up to its actual size, and SHALL follow a change of that room.

#### Scenario: A tall screenshot
- **GIVEN** a screenshot that is taller than the view
- **WHEN** it is fitted
- **THEN** it is in view as a whole and takes the height that the view has left for it

#### Scenario: More room
- **GIVEN** a fitted screenshot that is limited by the width
- **WHEN** the user collapses a side panel
- **THEN** the screenshot grows with the view

### Requirement: Fit to the width
A command with a default key and a button SHALL fit a picture to the width of its frame, up to its actual size, so that a tall picture is read from top to bottom.

#### Scenario: Read a tall page
- **GIVEN** a screenshot that is wider and much taller than its frame
- **WHEN** the user chooses the fit to the width
- **THEN** the whole width is in view from the top of the picture, and the arrows and the wheel move it down
