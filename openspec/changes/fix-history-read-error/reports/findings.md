# Findings ledger: fix-history-read-error

## Decisions

- 2026-12-21: the user reported that the installed 0.1.0 cannot show the history of one of their repositories (graph request 500, sidebar stays on "Reading the repository", nothing in the log). Diagnosis by the developer, checked by the PM: that repository's `refs/remotes/origin/HEAD` is 30 NUL bytes, last modified at 08:05 that day; `git log --branches --remotes --tags HEAD` exits 128 with `fatal: bad object origin/HEAD`, while `for-each-ref` only warns. The 500 is not logged because the endpoint wrapper returns the `GitException` without a logger.
- 2026-12-21: the user decided to leave that repository as it is and to test the fix through the 0.1.1 update ("two birds with one stone"); the plan, with the three levels (keep working, notice, Repair for a remote HEAD only), was approved with "Start the plan" (gate A).
