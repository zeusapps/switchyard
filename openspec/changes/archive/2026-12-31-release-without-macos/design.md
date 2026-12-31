# Design

## Context

`release.yml` runs for a version tag. Its first job calls `validate.yml`, and its `publish` job needs that job. `validate.yml` has two jobs, `windows` and `macos`. The Windows job builds the package that is published. When GitHub has no hosted Mac machine, the macOS job is cancelled with no step run, the called workflow does not succeed, and `publish` never starts.

## Goals / Non-Goals

**Goals:** the run of a version tag has no macOS job; a push to a branch is unchanged.

**Non-Goals:** any change of what the two jobs check, of the package, of the signature, of the steps of the `publish` job, or of the Mac probe.

## Decisions

### D1. The macOS job is skipped by a condition on the kind of the ref

The `macos` job of `validate.yml` gets a condition that is false when the run is for a tag. A job that its own condition skips does not fail the workflow, so the calling job succeeds on the Windows job alone and `publish` starts. The developer confirms both points against GitHub's documentation before the edit: what a skipped job means for the result of a called workflow and for `needs`, and that the context of a called workflow names the ref of the caller.

Result of that check (Build 1): the context names the caller's ref. The documentation does not say whether a job that is skipped inside a called workflow also skips a job of the caller that needs the call, and a report of a user says that it does. So the `publish` job of `release.yml` gets a condition of its own: it starts when the run is not cancelled and the result of the call is a success. It still never starts after a failed Validate.

Alternative: an input of the called workflow that only the release sets. It needs text in two files for the same effect. Rejected.

Alternative: let the macOS job go on after a failure. The job would still wait for a machine, which is the fault to remove. Rejected.

### D2. The proof is the next version tag

The path of a tag cannot run without a tag. A failed release run publishes nothing, and by the release rules the version of that tag is not used again: the next try gets the next number.

## Risks / Trade-offs

- [A fault that only a Mac shows reaches a release] -> A push to `main` still runs the macOS job when a machine is free. No Mac package is published, and a Mac runs a build from the repository.
- [The condition is wrong and the first release run fails] -> D2. The condition is one line and is checked against the documentation.
