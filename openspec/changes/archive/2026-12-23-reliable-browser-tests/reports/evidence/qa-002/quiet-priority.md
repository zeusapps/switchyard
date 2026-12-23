# Priority in a quiet `dotnet test` (QA-001 recheck)

Windows, 24 logical processors, 2026-12-23, commit `ea5ca62`, Release build.

## Method

A sampler outside the run started `pwsh -NoProfile -File scripts/quiet.ps1 dotnet test -c Release --no-build --no-restore` (no `-Full`) and put it in a job object. About every 20 ms it read the priority class and affinity of each process of the job. A job holds every descendant, so no parent ID is used to find the tree. Processes are told apart by ID and creation time. `FFF000` is 12 of 24 processors.

## Complete run

1003 passed, 0 failed, 0 skipped, exit 0, 182 s with the script. The job held 27326 processes; 27020 (98.9%) were read. The other 306 ended before a sample.

| Process | Read | Priority | Affinity |
| --- | --- | --- | --- |
| `pwsh` with `quiet.ps1` (root) | 1 | BelowNormal after its own start (Normal, all processors, before that) | FFF000 |
| `dotnet test -low:true -m:2` | 1 | BelowNormal in all samples | FFF000 |
| MSBuild worker node (`/low:true`) | 1 | Normal in its first sample only, then BelowNormal (5273 samples) | FFF000 |
| `vstest.console`, `testhost` | 2 | BelowNormal in all samples | FFF000 |
| `git.exe` | 14220 | BelowNormal in all samples | FFF000 |
| every other process (conhost, git helpers, sh, pwsh, switchyard, test helper) | rest | BelowNormal in all samples | FFF000 |

In this run `vstest.console` was a child of the `dotnet test` entry process, not of the worker node. The two runs below force the other case.

## Forced worker node, and a control

Same sampler, `MSBUILDNOINPROCNODE=1`, `--filter FullyQualifiedName~ReadOnlyReadingTests` (2 tests, both passed in each run). `vstest.console` was a child of a worker node in both runs.

| Run | Worker nodes | vstest.console, testhost | git (about 225) |
| --- | --- | --- | --- |
| as the script runs it (`-low:true` added) | BelowNormal (Normal in the first sample only) | BelowNormal | BelowNormal |
| control: caller gives `-low:false` | Normal | Normal | Normal |

All processes of both runs were on 12 processors. The control shows that the caller's switch is kept, and that the sampler sees the fault of QA-001.
