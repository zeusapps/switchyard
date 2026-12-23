# Spec Delta

## ADDED Requirements

### Requirement: Browser specs run once
Validate SHALL run each browser spec once on each system, with no retry.

#### Scenario: Browser spec fails once
- **WHEN** a browser spec fails on either system
- **THEN** it is not run again, Validate fails, and the run keeps the browser test report
