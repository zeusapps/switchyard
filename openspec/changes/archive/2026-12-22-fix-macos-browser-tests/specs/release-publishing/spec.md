## MODIFIED Requirements

### Requirement: Publishing from a tag
Pushing a tag `vMAJOR.MINOR.PATCH` SHALL run the full Validate checks on that commit and, only if they pass, publish a GitHub release with the exact package Validate built and checked, its SHA-256 file, its description and the description's signature. A version that already has a release SHALL NOT be published again.

#### Scenario: Tag that passes
- **WHEN** the user pushes `v0.1.0` and Validate passes on Windows and macOS, the macOS browser tests included
- **THEN** release `v0.1.0` appears with the four files, and the ZIP's hash matches the SHA-256 file and the description

#### Scenario: Tag that fails
- **WHEN** Validate fails for the tagged commit
- **THEN** no release is published

#### Scenario: Version already released
- **WHEN** a tag names a version that already has a release
- **THEN** publishing stops and the existing release is unchanged

#### Scenario: Version mismatch
- **WHEN** the tag's version differs from the version the package was built with
- **THEN** publishing stops without a release

## ADDED Requirements

### Requirement: Validate on both systems
Validate SHALL run on every push to any branch of the public repository except a Mac probe branch (`mac-probe/...`), on Windows and macOS, and the Windows job SHALL also build the release package and keep it for the release job. A failure of any check on either system, the macOS browser tests included, SHALL fail Validate. A browser spec MAY be skipped on macOS only when it tests something that cannot happen on a Mac; the skip SHALL state its reason, and the run SHALL report it as skipped.

#### Scenario: Push to main
- **WHEN** `main` is pushed
- **THEN** Validate runs on Windows and macOS and reports its result on the commit

#### Scenario: Push to a Mac probe branch
- **WHEN** a branch named `mac-probe/...` is pushed
- **THEN** Validate does not run, and only the Mac probe runs the specs that the branch lists, with no retry

#### Scenario: macOS browser test fails
- **WHEN** a macOS browser spec fails and every other check passes
- **THEN** Validate fails, and the run keeps the browser test report

#### Scenario: Spec skipped on macOS
- **WHEN** a spec tests something that cannot happen on a Mac, such as a directory junction
- **THEN** the macOS run reports it as skipped with its reason, and Validate does not fail because of it

## REMOVED Requirements

### Requirement: Validate on every push
**Reason**: Its exception let the macOS browser tests fail without failing Validate until step 8b. Step 8b ends that exception.
**Migration**: Replaced by "Validate on both systems", which keeps the rest of the requirement and makes every macOS check, the browser tests included, fail Validate.
