> Saved verbatim by the orchestrator. Reviewer: code-analyzer (assignment A2), Claude Code 2.1.346, subagent in auto mode, model claude-opus-5-5. The client refused the reviewer's own write with the message: "Subagents should return findings as text, not write report files. Include this content in your final response instead." The reviewer wrote `analysis-002-probes.txt` itself.

# Analysis report: review-code-diffs / analysis-002 (group 2 milestone)

## Review target

- Reviewer / role: assignment A2 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.346 (`claude --version`), Agent SDK subagent, auto mode / claude-opus-5-5
- Date: 2026-12-11T21:48Z
- Change root / assignment: `openspec/changes/review-code-diffs` / A2
- Task and requirement references: [tasks.md](../tasks.md) 2.1; [design.md](../design.md) decisions 1, 3, 4, 10 and 12
- Scope and relevant neighboring paths:
  - Target files: `src/ZeusApps.Git.Server/Repositories/ChangeEndpoints.cs` (new), `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs` (`WithTab` made internal, map call added), `tests/ZeusApps.Git.Tests/ChangeEndpointTests.cs` (new).
  - Context: the DTOs and mappings in `RepositoryEndpoints.cs`; `src/ZeusApps.Git.Core/Repositories/{ChangeList,ChangeTarget,FileDiff}.cs`; `tests/ZeusApps.Git.Tests/{ChangeReaderTests,FileDiffReaderTests,FileDiffSizeLimitTests,LocalServerAccessTests}.cs`; `src/ZeusApps.Git.Server/LocalServer.cs`; `docs/architecture.md`; `docs/development.md`.
- Baseline commit: `d882d12`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline d882d12 -Paths src tests`
  - HEAD `d882d1220ba6c9f8b093c056afb8c7a0330c9147`, baseline the same
  - Manifest: `? src/ZeusApps.Git.Server/Repositories/ChangeEndpoints.cs`, `? tests/ZeusApps.Git.Tests/ChangeEndpointTests.cs`, `M src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs`
  - Tracked diff SHA-256 `e4976e3863000aa47c8f02972d6b44722a75d36b059308efe7020de232ae5929`
  - Untracked: `f3e16a4f0d4c...` ChangeEndpoints.cs, `7e30802fedfa...` ChangeEndpointTests.cs
  - Summary: `head=d882d12 baseline=d882d12 files=3 diff=e4976e386300 untracked=2/96eeb6093941` (matches the assignment)
- Before/after identity: the same command after the analysis printed the same summary line. No unexpected change.
- Prior reports / rechecked findings: [analysis-001](analysis-001.md). ANALYSIS-001 to 005 are deferred ([findings](findings.md)). The endpoints send the list whole and do not change how it is read, so their basis is unchanged and they are not raised again.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Performance: list wire size | Serialized 5,000 entries in the endpoint's record shape with the Web defaults. Timed `JSON.parse` in Node 24. | [Probes](analysis-002-probes.txt) 1 and 3. Current shape: 1,540,089 bytes, 4.4 ms to serialize, 1.8 ms to parse. Without modes and blob IDs: 820,041 bytes, 2.6 ms and 1.0 ms. Leaving out nulls saves 5 %. | Lean enough. Design 2 expects "a few hundred kilobytes"; the real size is about 1.5 MB, which costs a few ms against the 1 s target. Modes and blob IDs are 47 % of the bytes and no list scenario uses them; group 3 can drop them if the interface does not use them. No finding. |
| Performance: diff wire shape | Serialized a 100,000-line `FileDiffDto`. Probed which encoder the minimal API uses. | Probes 1 to 3. The server writes relaxed escaping (`+`, `<`, `>`, `&` stay one byte). So `kinds` costs 1 byte per line, and a line costs its text plus about 3 bytes plus escapes for `"` and `\`. Code with quotes on every line: 6.3 MB of text became 7.4 MB of JSON, 8.5 ms to serialize, under 8 ms to parse. | Lean. An object per line would add about 14 bytes per line. `Lines` is passed through without a copy. No finding. |
| Duplication: hand mapping | Compared the DTOs with the core records. Serialized the enums with `JsonStringEnumConverter(CamelCase)`. | Probe 4: the converter's names match the hand mapping exactly. `ChangedFileDto` and `FileDiffDto` have the same fields in the same order as `ChangedFile` and `FileDiff`. | ANALYSIS-020. The mapping copies the core records. It does not repeat any existing mapping in `RepositoryEndpoints.cs`, which maps other enums. |
| Simplification: query binding | Read both `MapGet` lambdas and `WithTarget`. Probed `[AsParameters]` on SDK 10.0.115. | Probe 5: one record with `[FromQuery(Name = "base")]` binds the same fields and gives the same 400 for a bad bool. | ANALYSIS-021 |
| Simplification: refusal mapping | Compared `catch (ArgumentException)` in both endpoint files with the core throw sites. | Probe 6: `FileDiffReader.cs:317` and `CommitSummary.cs:18` add ` (Parameter 'path')` (or `'hash'`) to the message. The summary endpoint hides it behind a fixed text; the change endpoints pass it on. | ANALYSIS-022 |
| Architecture | Compared with `docs/architecture.md` and `docs/development.md`. | Reads go through `WithTab` (404, 409, 500) and pass the request token. Core stays free of ASP.NET. `ChangeEndpoints.Map` is called from `RepositoryEndpoints.Map`, so the access rules and the route listing still apply. | No drift. Making `WithTab` internal is the smallest way to share it. |
| Tests: duplication across layers | Compared each endpoint test with the reader tests and the route-wide access test. Ran the tests. | Probe 7. `LocalServerAccessTests` line 100 walks every endpoint (`LocalServer.cs:68`), so it already covers both new routes. Several endpoint tests repeat reader policies. | ANALYSIS-023 |
| Checks | `dotnet build -c Release --no-restore`; `dotnet test -c Release --no-build --no-restore --filter "FullyQualifiedName~ChangeEndpointTests\|FullyQualifiedName~Only_the_connect_exchange"`; `dotnet format ZeusApps.Git.slnx --no-restore --verify-no-changes --include <3 files>` | Build: 0 warnings. Tests: 11/11 passed in 10.5 s. Format: exit 0. | Windows only; macOS not run. Full suite not run: the scope is the endpoints, and the developer reported 298 passing. |

## Findings

### ANALYSIS-020: the two DTOs copy the core records field for field, and their enum maps fall back silently

- Severity: suggestion
- Related task / requirement: 2.1; design 3, 10
- Locations: `src/ZeusApps.Git.Server/Repositories/ChangeEndpoints.cs` lines 10-48 (`ChangedFileDto`, `FileDiffDto`), 123-173 (both `ToDto`), 175-183 (`ChangeName`); fallback arms at 155 and 182. `src/ZeusApps.Git.Core/Repositories/ChangeList.cs`, `FileDiff.cs`.
- Observation:
  - `ChangedFileDto` (12 fields) and `FileDiffDto` (18 fields) repeat `ChangedFile` and `FileDiff` field for field. The only difference is the two enums.
  - The enums are mapped by hand to exactly the names `JsonStringEnumConverter(JsonNamingPolicy.CamelCase)` produces (measured, probe 4). That is about 95 of the file's 184 lines.
  - The maps end in `_ => "unchanged"` and `_ => "typeChanged"`. If a later step adds a `FileDiffKind` or `ChangeKind` value, nothing reports the missing arm. The new value goes out as a real but wrong kind; for `unchanged`, the interface would show "no changes any more".
  - `RepositoryEndpoints.cs` uses the same `_ =>` style, but its DTOs reshape their data; these two do not.
- Proposed improvement and benefit, one of:
  - (a) Return `ChangeList` and `FileDiff` directly, with `JsonStringEnumConverter<ChangeKind>` and `JsonStringEnumConverter<FileDiffKind>` (camelCase policy) added to the server's JSON options. The wire stays byte-identical, about 95 lines go, and a new enum value goes out under its own name.
  - (b) Keep the DTOs, in line with the project's explicit-DTO convention. Name the last value in each switch and end with `_ => throw new UnreachableException()`, or use a switch the compiler checks for exhaustiveness. About two lines, and a new value fails loudly.
- Behavior-preservation risks:
  - (a): renaming a core field changes the wire, and the interface's TypeScript types would not catch it. The DTOs do not catch it either, because the interface has no compiled link to them. Converters scoped to these two types leave the existing hand-mapped enums alone.
  - (b): none.
- Evidence type: measured result (identical names); source observation (copied fields, fallback arms)
- Verification / measurement plan: the existing endpoint tests assert `status` and `kind` by name, so they pass unchanged if the names are identical.
- Relationship: none

### ANALYSIS-021: the five target query fields are declared twice and passed through an eight-parameter helper

- Severity: suggestion
- Related task / requirement: 2.1; design 1, 10
- Locations: `src/ZeusApps.Git.Server/Repositories/ChangeEndpoints.cs` lines 59-66 and 70-76 (the same `kind`, `hash`, `base`, `other` and `sinceSplit` parameters); 88-121 (`WithTarget`, 8 parameters)
- Observation: both lambdas declare the five target fields, including the `[FromQuery(Name = "base")]` rename. Both pass them, with `manager`, `id` and the read, to `WithTarget`. Design 1 says step 6 adds actions per target, so every new endpoint would repeat the block.
- Proposed improvement and benefit:
  - Add `record TargetQuery(string? Kind, string? Hash, [FromQuery(Name = "base")] string? Base, string? Other, bool? SinceSplit)`, bound with `[AsParameters]`, with a `ToTarget()` method that holds the `kind` switch.
  - Probe 5 shows it binds the same fields, works next to loose `path` and `force` parameters, and gives the same 400 for a malformed bool.
  - It removes about 15 lines now, gives the target's query shape one home for step 6, and cuts `WithTarget` to 4 parameters.
- Behavior-preservation risks: none expected. The query names stay the same, including `base`, and query matching stays case-insensitive.
- Evidence type: measured result (binding probe); source observation
- Verification / measurement plan: the existing endpoint tests cover all five kinds and the refusals, and should pass unchanged.
- Relationship: none

### ANALYSIS-022: one exception type is turned into a 400 by two catches with two message rules

- Severity: suggestion
- Related task / requirement: 2.1; design 12 (refused paths)
- Locations: `src/ZeusApps.Git.Server/Repositories/ChangeEndpoints.cs` lines 112-120; `src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs` lines 144-153 (summary endpoint) and the catch in `WithTab`; `src/ZeusApps.Git.Core/Repositories/FileDiffReader.cs:317`; `CommitSummary.cs:18`
- Observation:
  - The summary endpoint catches `ArgumentException` and answers with a fixed text.
  - `WithTarget` catches it and passes `e.Message`. For a refused path that is "A path inside the repository is expected. (Parameter 'path')" (probe 6).
  - So one rule has two catches, and one of them shows .NET's parameter suffix.
  - The interface only sends hashes and paths it got from the server, so the user does not normally see either message.
- Proposed improvement and benefit:
  - Map `ArgumentException` to a 400 with `e.Message` once, in `WithTab`, next to its `GitException` catch.
  - Drop `nameof(...)` at the two throw sites.
  - This removes both endpoint catches (about 12 lines) and the suffix. The summary endpoint's text changes from "A full commit hash is needed." to core's "A full commit hash is expected."
- Behavior-preservation risks: a broad catch in `WithTab` would turn an `ArgumentOutOfRangeException` from a parsing bug into a 400 for every read. `WithTarget` already does that for the change reads. If the PM prefers a narrow contract, a dedicated exception type in core does the same job.
- Evidence type: measured result (message text); source observation
- Verification / measurement plan: the existing 400 assertions in the endpoint and graph-endpoint tests. If the summary text changes, grep `ui/` for code that compares it.
- Relationship: none

### ANALYSIS-023: the endpoint tests repeat policies already tested at the reader layer and by the route-wide access test

- Severity: suggestion
- Related task / requirement: 2.1 (its verification text asks for these cases at the endpoint layer); `docs/development.md` line 86 ("One test per behavior, at the lowest layer that shows it"); project facts, Tests
- Locations: `tests/ZeusApps.Git.Tests/ChangeEndpointTests.cs` lines 26-114 (four per-target tests), 116-141, 143-163, 183-202, 237-246
- Observation: these endpoint tests repeat behavior already tested elsewhere.
  - `The_change_endpoints_refuse_a_request_without_the_credential` repeats `LocalServerAccessTests.Only_the_connect_exchange_..._every_other_route_refuses_every_method`. That test walks every endpoint in `EndpointDataSource` (`LocalServer.cs:68`), so it already covers both new routes.
  - The short-hash, `HEAD`, `HEAD~1` and `--output=x` cases repeat `ChangeReaderTests.Only_full_hashes_are_accepted_for_every_kind_of_target` (line 370).
  - The dash path and the `../` path repeat `FileDiffReaderTests` lines 382 and 404.
  - The size-limit and forced-read details repeat `FileDiffSizeLimitTests`, and the endpoint test commits a 5.5 MB file to do it.
  - The four per-target tests repeat list and diff content that `ChangeReaderTests` and `FileDiffReaderTests` already assert for each target.

  Only the endpoint layer can show:
  - query binding for each kind, including the `base` name;
  - a 400 for an unknown or missing `kind` and for a missing `path`;
  - `ArgumentException` mapped to 400, and `GitException` mapped to 500 with git's message (no other test asserts the 500);
  - the enum names on the wire;
  - the request token reaching git.
- Proposed improvement and benefit:
  - Keep the cancel test, and replace the rest with three tests:
    - Binding: one request per kind, asserting 200 and one field each, plus `force` and `ignoreWhitespace` reaching the reader.
    - Error mapping: 400 for an unknown kind, a missing kind, a missing hash, a missing path and one refused hash; 500 with git's message on git failure.
    - Wire shape: one assertion on `kinds`, `lines` and the enum names.
  - Drop the credential test and the repeated policy cases. This goes from about 10 tests in 247 lines to 4 in about 120, and cuts about 4 s from the 10 s run (probe 7).
  - Every dropped assertion is still tested at a lower layer, so no coverage is lost.
  - The cause is the wording of task 2.1, not the developer's choice, so this needs a PM decision.
- Behavior-preservation risks: none for the product. The reader policies keep failing in the reader tests if they regress.
- Evidence type: source observation; measured test durations (one run)
- Verification / measurement plan: after trimming, `dotnet test --filter ChangeEndpointTests` and the reader test classes pass. A mutation such as passing `null` for `oldPath`, or dropping `force`, still fails the binding test.
- Relationship: none. The cancel test has fixed waits of `Task.Delay(1500)` and `Task.Delay(1000)` at lines 225-227. Whether that breaks "No wall-clock budgets" is a correctness and flakiness question for QA, outside this analysis.

## Re-verification

None assigned.

## Assessment and limitations

The endpoints follow decision 10 and the existing endpoint structure:
- they go through `WithTab` and take the request's cancellation token;
- they keep the server's access rules;
- Core stays free of ASP.NET.

The wire shape is lean for the stated sizes:
- **Diff (100,000 lines):** costs its text plus about 3 bytes per line, and `kinds` costs 1 byte per line, because the minimal API already writes relaxed escaping.
- **List (5,000 entries):** about 1.5 MB rather than the few hundred kilobytes design 2 expects. It serializes in about 4 ms and parses in about 2 ms.
- **Nullable fields:** 5 % of the list, and nothing that matters in the diff.

The four findings are all suggestions:
- ANALYSIS-020: DTOs that copy the core records, with silent enum fallbacks.
- ANALYSIS-021: the target query declared twice.
- ANALYSIS-022: two catches with two message rules for one refusal.
- ANALYSIS-023: endpoint tests that repeat lower-layer tests. This one needs a PM decision on the wording of task 2.1.

Limitations:
- Measurements ran on Windows only, with synthetic records outside the app, using the same record shapes and the same SDK's minimal-API defaults.
- Parse times come from Node 24, not WebView2.
- Nothing was measured end to end through the real server.
- macOS was not run. The full .NET suite was not run, only the 11 tests in scope.

Writes and identity:
- The client refused the write of this report with the message quoted above; the PM saves it.
- My other writes: `analysis-002-probes.txt`, ignored build and test outputs, and probe files in a scratch folder outside the repository.
- No unexpected writes: the identity matched before and after.
