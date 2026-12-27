## Why

The tests have become slow faster than they have grown. On the user's computer with quiet runs, the .NET suite took almost 15 minutes and the full browser suite in Edge 42 minutes on 2026-12-25; two days earlier it was 5 and 11 minutes with fewer limits. In CI on 2026-12-27 the browser tests took 29 minutes on Windows and 31 on macOS, and the .NET tests 9 and 14 minutes. Every review round of every later step pays this time, and under load two tests failed in CI on 2026-12-27 only because they did not wait for the right state.

## What Changes

- Measure both suites test by test, and find where the time goes: the work that every test repeats before its own checks, fixed waits, and tests that share no setup.
- Make the slowest parts faster without dropping a check: no test is deleted, skipped or merged away, and no assertion is weakened.
- Make tests that depend on timing wait for a state instead, where the measurement or a failure shows them.
- Record the times before and after, with the settings, in `docs/development.md`.
- No change of the product's behavior. Roadmap step 9f.

## Capabilities

### New Capabilities

None. The change has no behavior at the level of a spec; `.openspec.yaml` sets `skip_specs: true`.

### Modified Capabilities

None.

## Impact

- `tests/` (the .NET tests and the test helper), `ui/e2e/` and the Playwright configuration, `scripts/` and `.github/workflows/` where a setting of a test run changes, `docs/development.md`.
- `src/` only if a test seam is needed; each such change is named in the handoff with its reason.
- No change for a user of the app. Windows and macOS both run the suites in CI.
