# release-publishing Specification

## Purpose

Lets the user publish a versioned Windows release of Switchyard from a public repository, built and checked by GitHub, with the license texts it needs and a signature the installed app can trust.

## Requirements

### Requirement: License
The repository SHALL carry the PolyForm Noncommercial License 1.0.0 as its license, with a required notice that names the copyright holder. The README SHALL say that noncommercial use is free and how to ask for a commercial license.

#### Scenario: License in the repository
- **WHEN** someone opens the repository on GitHub
- **THEN** GitHub shows the license file, and the README names the license and the way to ask for a commercial license

### Requirement: Release package
Packaging SHALL produce, for one version, a ZIP for 64-bit Windows, a SHA-256 file of the ZIP, and a release description that names the version and the commit and lists every file of the version with its size and SHA-256. The ZIP SHALL contain the launcher, the version's folder and the license texts, and SHALL run without an installed .NET runtime, Node.js or administrator rights.

#### Scenario: Contents of the package
- **WHEN** packaging finishes for version 0.1.0
- **THEN** the ZIP holds `switchyard.exe` (the launcher) and `versions/0.1.0/` with the app, and every file of that folder is listed in the description with a matching hash

#### Scenario: Refused version
- **WHEN** packaging is asked for a version that is not `MAJOR.MINOR.PATCH`, or the working tree has uncommitted changes
- **THEN** it stops with a message and produces no package

### Requirement: Third-party license texts
The package SHALL contain the license texts of everything it ships: the .NET runtime and NuGet packages, the interface's npm packages, the Material Icon Theme and the WebView2 loader. Packaging SHALL fail with the package's name when a shipped package has no license text.

#### Scenario: Notices in the package
- **WHEN** the user opens the license folder of an installed release
- **THEN** it holds Switchyard's license and a notices file with the name, version and license text of each shipped package

#### Scenario: Missing license text
- **WHEN** a shipped package has no license text that packaging can find
- **THEN** packaging fails and names that package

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

### Requirement: Release signature
The release description SHALL be signed with a private key that only the publishing job can read, and the job SHALL check the signature against the public key in the repository before it publishes. Without the key the job SHALL fail rather than publish an unsigned release. The public key and its fingerprint SHALL be in the repository's release documentation.

#### Scenario: Key missing
- **WHEN** the release job runs without the signing key
- **THEN** it fails and publishes nothing

#### Scenario: Manual check
- **WHEN** someone checks a downloaded description and signature with the documented command and the published public key
- **THEN** the check reports that the signature is valid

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

### Requirement: Browser specs run once
Validate SHALL run each browser spec once on each system that the run covers, with no retry. The run of a version tag covers Windows only.

#### Scenario: Browser spec fails once
- **WHEN** a browser spec fails on either system
- **THEN** it is not run again, Validate fails, and the run keeps the browser test report

#### Scenario: Browser specs for a version tag
- **WHEN** Validate runs for a version tag
- **THEN** each browser spec runs once on Windows, and none runs on macOS
