# Proposal

## Why

A release is published only after Validate passed on Windows and on macOS. GitHub often has no hosted Mac machine for the job: in the last ten runs on `main` the macOS job got none four times, and one release waited about 15 hours for it. The app is at an early stage, no Mac package is published, and a Mac runs a build from the repository. The user decided on 2026-12-30 that a release does not wait for macOS.

## What Changes

- A version tag runs the Windows checks of Validate only. The macOS job does not run for a tag, so it cannot hold a release and cannot fail one.
- A push to a branch still runs Validate on Windows and on macOS, as before. The Mac build and the Mac browser tests stay watched there.
- The release checklist asks for a green Windows job before the tag, and no longer for macOS.
- Roadmap step 10g in [the roadmap](../../../docs/roadmaps/v1.md).

## Non-goals

- Taking the macOS job away from a push to a branch, or changing what it checks.
- Letting a failed macOS job pass Validate on a branch.
- Any change of the package, of the signature or of the version check of a release.
- A macOS package and its release, which is step 13 `package-and-update`. The later steps 9g `show-sibling-worktrees`, 11 `resolve-conflicts` and 12 `comment-on-changes` are not touched either.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-publishing`: the requirement "Publishing from a tag" asks for the Windows checks only and says that the macOS checks do not run for a tag. The requirement "Browser specs run once" speaks of each system that a run covers. The requirement "Validate on both systems" keeps its text: it speaks of a push to a branch.

## Impact

- `.github/workflows/validate.yml`: a condition on the macOS job.
- `.github/workflows/release.yml`: a condition on the `publish` job, so that the skipped macOS job does not skip it. It still needs a successful Validate.
- `docs/releases.md`: the release checklist and the sentence on what a release waits for. `docs/development.md` and `README.md` only where a sentence becomes untrue.
- No product code and no test changes. The first version tag after this change is the proof.
