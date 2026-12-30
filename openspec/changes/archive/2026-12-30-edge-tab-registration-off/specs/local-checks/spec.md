# Spec Delta

## ADDED Requirements

### Requirement: Browser tests leave the shell's objects alone
On Windows, a run of the browser tests in headless Edge SHALL NOT leave the Windows shell with more GUI objects for each page that a test opened. The features that the test runner switches off in the browser SHALL stay switched off. Other browsers, other systems and a run with a visible browser SHALL start as before.

#### Scenario: A run of browser tests on Windows
- **WHEN** at least 30 browser tests run in headless Edge on Windows through the project's test configuration, and no other program drives a browser at that time
- **THEN** the shell registers no tab for a test page, and its counts of GDI and USER objects after the run differ from the counts before it by no more than the change seen in an idle period of the same length

#### Scenario: The runner's own switches stay
- **WHEN** the browser tests start headless Edge on Windows
- **THEN** the browser's command line has one switch that lists the switched-off features, and it names every feature that the test runner lists without this change, plus Edge's tab registration

#### Scenario: Another browser or system
- **WHEN** the browser tests run in WebKit, on macOS, in a browser channel other than Edge, or with a visible browser
- **THEN** the browser starts with the same arguments as without this change

#### Scenario: A browser made visible after the run started
- **WHEN** a run that started headless shows its browser later, as the test runner's interactive mode can
- **THEN** the visible browser may keep the tab registration switched off, and the documentation names this limitation
