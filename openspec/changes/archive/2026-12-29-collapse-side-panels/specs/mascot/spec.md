# Spec Delta

## ADDED Requirements

### Requirement: Mascot with a collapsed sidebar
While the sidebar is collapsed, the mascot's home and the mascot SHALL NOT be shown, and nothing SHALL take their place in the window. The mascot SHALL keep its state meanwhile and SHALL be at home in that state when the sidebar opens. The requirement "Mascot home" SHALL apply while the sidebar is open. The mascot in questions SHALL NOT change.

#### Scenario: The sidebar is collapsed
- **GIVEN** a repository is open and the mascot is at home
- **WHEN** the user collapses the sidebar
- **THEN** the home and the mascot are gone with it, the status bar still says what the app does, and the mascot is at home again in its current state when the sidebar opens
