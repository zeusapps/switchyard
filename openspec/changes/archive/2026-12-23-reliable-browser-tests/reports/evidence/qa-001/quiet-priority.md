# Priority in a quiet `dotnet test` (QA-001)

Windows, 24 logical processors, 2026-12-23. Command: `./scripts/quiet.ps1 dotnet test -c Release --no-build --no-restore` at 4c08bd7. Read from the running processes. `aff=FFF000` is 12 of 24 processors.

| Process | Parent | Priority | Affinity |
| --- | --- | --- | --- |
| dotnet test | pwsh (quiet.ps1, BelowNormal) | BelowNormal | FFF000 |
| MSBuild worker node (`/nodemode:1 /nodeReuse:false /low:false`) | dotnet test | Normal | FFF000 |
| dotnet exec vstest.console.dll | MSBuild node | Normal | FFF000 |
| testhost | vstest.console | Normal | FFF000 |
| git (7 processes sampled) | testhost | Normal | FFF000 |

The MSBuild node sets its own priority. vstest, testhost and git do not; they inherit Normal from the node.

## Second sample, and the switch `-low:true`

Same day and tree. Priorities of the processes under `quiet.ps1`, sampled about every 100 ms. The test runs had `--filter` for `ReadOnlyReadingTests` and `RepositoryRefreshTests`.

| Run | MSBuild worker node | vstest.console, testhost, git |
| --- | --- | --- |
| `dotnet test`, as the script runs it | Normal | BelowNormal in this run |
| `dotnet test ... -low:true` | BelowNormal | BelowNormal |
| `dotnet build --no-incremental` | BelowNormal | (no such processes) |

The test task can run in the entry node or in the worker node. It ran under the worker node in the first run (table above) and apparently not in this one, so testhost and git are at Normal only in some runs. `conhost.exe` showed at both levels and is a system process.
