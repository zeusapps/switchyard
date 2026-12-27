# Spec Delta

## MODIFIED Requirements

### Requirement: Mascot home
The mascot's home SHALL be the bottom left corner of the window, above the status bar: a strip with a rail track along the bottom of the sidebar. The mascot SHALL stand on the rail at its left end, in the same size at every sidebar width, and the lantern it leaves behind SHALL stand on the rail too. The list of branches SHALL end above the strip and scroll there, so the mascot never covers an entry. The mascot SHALL be at home whenever a repository is open and the sidebar is open, also during a problem.

#### Scenario: Long list of branches
- **WHEN** the repository has more branches and tags than fit in the sidebar
- **THEN** the mascot stays in the corner, and the last entry of the list can be scrolled fully into view above it

#### Scenario: On the rail
- **WHEN** the mascot is at home in any pose, or only its lantern is there
- **THEN** its feet or the base of the lantern touch the rail without a gap

#### Scenario: Resized sidebar
- **WHEN** the user makes the sidebar wider or narrower
- **THEN** the mascot keeps its size and its place in the corner, and the track follows the width

#### Scenario: Another tab with a problem
- **WHEN** the user switches between a working tab and one whose folder is gone
- **THEN** the mascot changes its pose and stays in the corner

## ADDED Requirements

### Requirement: Mascot with a collapsed sidebar
While the sidebar is collapsed, the mascot's home and the mascot SHALL NOT be shown, and nothing SHALL take their place in the window. The mascot SHALL keep its state meanwhile and SHALL be at home in that state when the sidebar opens. The mascot in questions SHALL NOT change.

#### Scenario: The sidebar is collapsed
- **GIVEN** a repository is open and the mascot is at home
- **WHEN** the user collapses the sidebar
- **THEN** the home and the mascot are gone with it, the status bar still says what the app does, and the mascot is at home again in its current state when the sidebar opens
