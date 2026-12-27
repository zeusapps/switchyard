## Context

Measured from the CI run of 2026-12-27 on Windows (run 52031519997): 667 browser tests take 3,396 seconds of test time together, about 5 seconds a test, and 29 minutes on the clock. The dearest files are `markdown-diff-view` (233 s for 39 tests), `commit-graph` (206 s for 38), `repository-tabs` (176 s for 44), `commit-message-drafts`, `remote-sync`, `sidebar` (8.8 s a test) and `update-branches` (9.4 s a test). Single tests take up to 28 seconds. An average of 5 seconds over 667 tests is a hypothesis for a fixed cost that every test pays before its own checks: starting a backend, building a repository with git commands, loading the page. It is not measured yet. The .NET tests take 545 s on Windows and 845 s on macOS in CI for about 1,240 tests; no time per test is known yet.

The roadmap notes of 2026-12-25 name three places to look: waits, time limits that fail under load, and tests that share no setup.

## Goals / Non-Goals

**Goals:**

- Know, by measurement, where the time of both suites goes.
- At least a quarter less time on the clock for each suite, on the user's computer at the same settings before and after, and in CI.
- No check lost.
- Tests that pass under load as they pass alone.

**Non-Goals:**

- Faster product code.
- A new test framework, a new runner or a split of the suites into tiers.
- Fewer tests.

## Decisions

The user was away when this plan was approved. The decisions marked "PM's choice" were made in the user's place and are listed in the ledger.

1. **Measure first, then change.** The developer records the time of every test of both suites, at full speed (`quiet.ps1 -Full`) and with the settings named, before any change, and finds the fixed cost of a test by taking apart a few typical ones: how long the backend start, the repository setup, the page load and the test's own steps take. Changes follow the measurement, dearest first.
2. **What counts as not dropping a check (PM's choice).** No test is deleted, skipped, or folded into another. The number of tests of each suite does not go down. An assertion changes only when a fixed wait becomes a wait for a state. A test may get its starting state from a shared or copied setup when the state is the same as before and no test can see what another test wrote.
3. **Allowed means.** Shared setup for one worker or one class (one backend, one built helper); a repository built once and copied for each test in place of the same git commands again; a wait for a state in place of a fixed sleep; less work in a fixture that tests do not use; more workers where the measurement shows that the machine has room and three runs in a row pass. The alternative, a shared repository that tests change in turn, is rejected: it makes tests depend on their order.
4. **Time limits stay.** A limit that guards a test under load is not shortened to win time. A test that fails under load gets a wait for the right state.
5. **The target and when to stop (PM's choice).** A quarter less time on the clock for each suite. When a suite does not reach it after the dearest causes are handled, the developer stops and reports what stands in the way; the PM decides. The other choice, to go on until nothing is left, has no end.
6. **Product code.** `src/` changes only for a seam that a test needs, and each one is named in the handoff. A product change that would make the app itself faster belongs to another step.
7. **CI.** The settings of the test steps in `.github/workflows/` may change (workers, a cache) when the measurement supports it. Both systems must stay in the run.
8. **Proof.** After the changes: each full suite three times in a row at full speed with no failure, once in a quiet run, the WebKit run once, and the Validate run on both systems. The times before and after stand in `docs/development.md` with the date, the machine, the settings and the number of tests.

## Risks / Trade-offs

- A shared setup can let one test see another's state -> a copy for each test, and three runs in a row, also in another order where the runner allows it.
- More workers can bring back the overload that crashed git and Bell Tower on 2026-12-2x -> the worker count of quiet runs does not change; only full-speed runs and CI may get more.
- The measurement on the user's computer varies with what else runs -> the same settings before and after, at night, and the CI times as a second reference.
- macOS cannot be tried locally -> the Validate run is its only proof.
