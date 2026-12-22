# Tasks

## 1. Quiet mode

- [ ] 1.1 Add `scripts/quiet.ps1` with the limits, the single run, the nested run and `-Full` (design decisions 1 to 4). Check each scenario of `local-checks` on Windows, with short commands and disposable folders
- [ ] 1.2 Describe it in `docs/development.md`, with the missing processor limit on macOS and the known limitation
- [ ] 1.3 PM: make it the default for agents in `.agents/profile.md`

## 2. Reliable tests and app fixes

- [ ] 2.1 Run the suspect specs repeatedly with the slowdown and without a retry, and list each failure with its cause
- [ ] 2.2 Use one shared helper for opening the working tree in all specs that select its row
- [ ] 2.3 Fix the mascot burst spec (QA-121), the slow `settle()` waits (QA-162), and the failures found in 2.1
- [ ] 2.4 Review every `waitForTimeout`: replace the guesses, and give the reason for each that stays
- [ ] 2.5 Investigate `RepositoryRefreshTests.A_burst_of_events_gives_one_check_and_one_notice` with repeated runs under load; fix the cause, or report that none was found
- [ ] 2.6 Keep a collapse that is made right before a reload or close (CI-012), with a unit test for the order and the flush, and a browser test for the reload
- [ ] 2.7 Show with a test in a disposable repository that the app's `git status` leaves the index file unchanged (QA-042); fix it only if the test fails

## 3. No retry

- [ ] 3.1 Remove the retry from Validate and the Playwright configuration, remove the flaky-spec reporter, and correct `docs/development.md`

## 4. Acceptance

- [ ] 4.1 QA and code analysis of the finished change, with the full browser suite once at normal page speed and once with slowdown 6, both through the quiet script
- [ ] 4.2 PM: three Validate runs in a row whose Windows job passes on the final code, and one green macOS job or the user's decision
- [ ] 4.3 PM: update the status and the notes of step 8d in `docs/roadmaps/v1.md`
