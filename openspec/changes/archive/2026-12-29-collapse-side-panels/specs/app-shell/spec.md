# Spec Delta

## ADDED Requirements

### Requirement: Collapse the side panels
The user SHALL be able to collapse the sidebar and the details panel, each on its own, and to open each again. A collapsed panel SHALL take no room but a thin edge at the window's side, and the main view SHALL take the room. Each panel SHALL have a control that is always in view and a command with a default key in the key map, and each control SHALL say whether its panel is open and SHALL show the key of its command as the other buttons do.

#### Scenario: Collapse the sidebar
- **GIVEN** both panels are open
- **WHEN** the user chooses the control of the sidebar
- **THEN** the sidebar is gone but for its edge, the main view is wider by the sidebar's width, and the details panel is unchanged

#### Scenario: Open it again
- **GIVEN** the sidebar is collapsed
- **WHEN** the user chooses its control, its command, its key or its edge
- **THEN** the sidebar is back at the width that it had

#### Scenario: Collapse the details panel
- **GIVEN** a diff is open in the main view
- **WHEN** the user collapses the details panel
- **THEN** the diff stays open and gets the room

#### Scenario: The user's own key
- **GIVEN** the user's key file gives the command of the sidebar another key
- **WHEN** the user presses that key, and then the default key
- **THEN** the first collapses the sidebar and the second does nothing, and the control and the shortcuts screen show the user's key

#### Scenario: Both collapsed
- **WHEN** both panels are collapsed
- **THEN** the main view takes the whole width between the two edges

### Requirement: Collapse both for reading
One command, with a default key in the key map, SHALL collapse both panels. Used again while both are collapsed, it SHALL open the panels that were open before it.

#### Scenario: Read a diff and come back
- **GIVEN** the sidebar is open and the details panel is collapsed
- **WHEN** the user uses the command, and uses it again
- **THEN** first both are collapsed, and then the sidebar is open and the details panel is still collapsed

### Requirement: Collapse by dragging the border
Dragging a panel's border past its smallest width SHALL collapse the panel when the drag goes clearly further, and dragging the edge of a collapsed panel inward SHALL open it. A drag that ends between the smallest width and the point of collapse SHALL leave the panel at its smallest width.

#### Scenario: Drag the sidebar shut
- **GIVEN** the sidebar at its smallest width
- **WHEN** the user drags its border to the window's left side and lets go
- **THEN** the sidebar is collapsed

#### Scenario: A small overshoot
- **GIVEN** the user drags the sidebar's border a little past its smallest width
- **WHEN** the user lets go
- **THEN** the sidebar stays open at its smallest width

### Requirement: Collapsed panels are remembered
The app SHALL remember between runs which panels are collapsed, as one state for all tabs, together with each panel's width. Saved preferences without this state SHALL mean that both panels are open.

#### Scenario: Restart
- **GIVEN** the details panel is collapsed
- **WHEN** the user closes the app and starts it again
- **THEN** the details panel is collapsed, and it opens at its earlier width

#### Scenario: Another tab
- **GIVEN** the sidebar is collapsed
- **WHEN** the user switches to another repository's tab
- **THEN** the sidebar is collapsed there too

### Requirement: A collapsed panel opens when it is needed
A command or a key that puts the focus into a collapsed panel, such as the panel's own key, SHALL open the panel first. The keys for the next and the previous panel SHALL skip it. A collapsed panel SHALL NOT take the focus: a focus that is inside when the panel collapses, or that the app itself would put there, SHALL go to the main view. Nothing else SHALL open a collapsed panel by itself.

#### Scenario: A command that needs the commit box
- **GIVEN** the details panel is collapsed
- **WHEN** the user runs a command that puts the focus in the commit message
- **THEN** the details panel opens and the commit message has the focus

#### Scenario: The focus was in the panel
- **GIVEN** the focus is in the sidebar's list
- **WHEN** the user collapses the sidebar by its key
- **THEN** the focus is in the main view, and Tab does not reach anything of the sidebar but its control

#### Scenario: The key of a collapsed panel
- **GIVEN** the details panel is collapsed and the focus is in a diff
- **WHEN** the user presses the key of the changed files
- **THEN** the details panel opens and the focus is in the changed files

#### Scenario: The next panel
- **GIVEN** the sidebar is collapsed and the focus is in the tabs
- **WHEN** the user presses the key for the next panel
- **THEN** the focus goes to the toolbar, and the sidebar stays collapsed

#### Scenario: Background events do not open a panel
- **GIVEN** the sidebar is collapsed
- **WHEN** a fetch brings new branches
- **THEN** the sidebar stays collapsed
