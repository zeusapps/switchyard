# Tasks

## 1. Measure

- [x] 1.1 Record the time of every .NET test and every browser test (Edge) before any change, at full speed, with the settings, the date and the number of tests. Verify by the recorded lists: the 30 dearest tests and the 15 dearest files of each suite, in `docs/development.md` under a heading for test times.
- [x] 1.2 Take apart a few typical tests of each suite and record how long the fixed parts take: the backend start, the repository setup, the page load, the build of the helper, the test's own steps. Verify by the recorded numbers, with how each was measured.
- [x] 1.3 List the fixed waits (sleeps and timeouts used as waits) of both suites and the tests that share no setup. Verify by the list in the handoff.

## 2. The .NET suite

- [x] 2.1 Apply the changes that the measurement supports, dearest first, by the rules of design decisions 2 to 4 and 6. Verify with the full suite: the same number of tests or more, all passing.

## 3. The browser suite

- [x] 3.1 Apply the changes that the measurement supports, dearest first, by the same rules. Verify with the full suite in Edge: the same number of tests or more, all passing.
- [x] 3.2 Give every test that the measurement or a failure shows to depend on timing a wait for its state. Verify with a repeated run of each such test.

## 4. Proof

- [x] 4.1 Change the settings of the test steps in CI only where the measurement supports it (design decision 7). Verify by reading the workflow; the PM's push shows the run.
- [x] 4.2 Run each full suite three times in a row at full speed, once in a quiet run, and the WebKit run once. Verify that all pass, and record the times after the change beside the times before.
- [x] 4.3 Run the format check and the interface unit tests. Verify that both pass and name them in the handoff.
- [ ] 4.4 Update the status of step 9f in `docs/roadmaps/v1.md`, with its completion note; verify that the row links the change.
