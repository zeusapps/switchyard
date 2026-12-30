# Spec Delta

## MODIFIED Requirements

### Requirement: Publishing from a tag
Pushing a tag `vMAJOR.MINOR.PATCH` SHALL run the Windows checks of Validate on that commit and, only if they pass, publish a GitHub release with the exact package Validate built and checked, its SHA-256 file, its description and the description's signature. The macOS checks SHALL NOT run for a tag and SHALL NOT hold a release. A version that already has a release SHALL NOT be published again.

#### Scenario: Tag that passes
- **WHEN** the user pushes `v0.1.0` and the Windows checks of Validate pass
- **THEN** release `v0.1.0` appears with the four files, and the ZIP's hash matches the SHA-256 file and the description

#### Scenario: No Mac machine for the run
- **GIVEN** GitHub has no hosted Mac machine free
- **WHEN** the user pushes a version tag and the Windows checks of Validate pass
- **THEN** the release is published without waiting for a Mac machine

#### Scenario: Tag that fails
- **WHEN** a Windows check of Validate fails for the tagged commit
- **THEN** no release is published

#### Scenario: Version already released
- **WHEN** a tag names a version that already has a release
- **THEN** publishing stops and the existing release is unchanged

#### Scenario: Version mismatch
- **WHEN** the tag's version differs from the version the package was built with
- **THEN** publishing stops without a release

### Requirement: Browser specs run once
Validate SHALL run each browser spec once on each system that the run covers, with no retry. The run of a version tag covers Windows only.

#### Scenario: Browser spec fails once
- **WHEN** a browser spec fails on either system
- **THEN** it is not run again, Validate fails, and the run keeps the browser test report

#### Scenario: Browser specs for a version tag
- **WHEN** Validate runs for a version tag
- **THEN** each browser spec runs once on Windows, and none runs on macOS
