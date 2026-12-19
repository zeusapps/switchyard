# Analysis report: show-file-icons / Analysis 5 (fix recheck of Build 5)

## Review target

- Reviewer / role: code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code (this agent cannot see the version), subagent in auto mode / `claude-opus-5-5` (role default)
- Date: 2026-12-19, about 06:45Z to 06:55Z (UTC)
- Change root / assignment: `openspec/changes/show-file-icons` in the worktree of branch `change/show-file-icons` / Analysis 5, fix recheck of Build 5
- Task and requirement references: task 3.2 ([tasks.md](../tasks.md)). Requirements "The icon for a name follows the icon set's rules" and "The icon set's license ships with the app" ([spec](../specs/file-icons/spec.md)). "Build 5" in [findings.md](findings.md)
- Scope and relevant neighboring paths: `docs/architecture.md:330` and `ui/src/app/core/file-icons/file-icon-rules.spec.ts`. Neighbors read: `src/ZeusApps.Git.Server/EmbeddedInterface.cs`, `ui/src/app/core/file-icons/file-icon-rules.ts`, `scripts/format.ps1`, `ui/package.json:7`
- Baseline commit: `bc09665`. The reviewed work is the uncommitted diff against it
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline bc09665 -Paths docs,scripts,src,tests,ui` gave HEAD `bc09665c352042dbd1d5a55b2818dbf6b1039df3`. Manifest: modified `docs/architecture.md`, `docs/development.md`, `docs/roadmaps/v1.md`, `src/ZeusApps.Git.Server/LocalServer.cs`, `tests/ZeusApps.Git.Tests/LocalServerAccessTests.cs`, `ui/e2e/file-icons.spec.ts`, `ui/src/app/core/file-icons/file-icon-rules.spec.ts`, `ui/src/app/core/file-icons/file-icon-rules.ts`, `ui/src/app/layout/details-panel/details-panel.ts`. Tracked diff SHA-256 `08f76101851702c4a36473467ac0af7a2822cd862c2157e4b9527aee134058f4`. No untracked files. `Summary: head=bc09665 baseline=bc09665 files=9 diff=08f761018517 untracked=0/e3b0c44298fc`, which is the identity the assignment named
- Before/after identity: after the analysis and the checks, the same command gave `Summary: head=bc09665 baseline=bc09665 files=9 diff=08f761018517 untracked=0/e3b0c44298fc`, which is identical. `global.json` was not changed. Outside the scoped paths, the orchestrator had already modified `reports/findings.md` and `tasks.md`. This reviewer wrote only this report.
- Prior reports / rechecked findings: [Analysis 4](analysis-004.md). Rechecks of QA-041 (second round) and ANALYSIS-061, and of the removal of `folderNames.src` (ANALYSIS-043 residue)

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| QA-041: license and notice sentence | Read `docs/architecture.md:330` against `EmbeddedInterface.cs:11-14,22-44,67-76` | The resource name table holds every file under the interface prefix, `NOTICE.txt` included. `Find` sends a path with no extension to `index.html` (lines 25-27), so `/file-icons/LICENSE` gets the app page, as the parenthesis says. `NOTICE.txt` has an extension, so `Find` serves it with `text/plain; charset=utf-8` (line 73). QA 3 read it in both engines and in the package. Line 330 now ends: "…so the package carries the license text and the notice. The notice is also served as `/file-icons/NOTICE.txt`; the license text, which has no extension, is only inside the assembly." | Every clause matches the code. The bullet states the license's missing extension twice, once in the parenthesis and once at the end. That repetition does not contradict anything, so it is not a finding. |
| ANALYSIS-061: folder parent-before-name order | Read the fixture (line 18 now has `workflows: "folder-workflows-open"` in `folderNamesOpen`) and the assertion at line 64. Then ran a Node 24.13.0 probe in the session's scratch folder, outside the repository, on copies of the worktree's resolver and spec. It runs the spec's 8 `it` blocks with small shims against the real resolver and 3 mutants (folders try the name first, folders ignore the parent rule, files try the name first). It used three fixtures: the current one, the current one with `folderNames.src` put back, and the Build 4 fixture without `folderNamesOpen.workflows` | Current fixture: the real resolver passes 8 of 8 and all 3 mutants fail exactly one block. The "name first for folders" mutant gives `folder-workflows-open` instead of `folder-gh-workflows-open` at line 64. Build 4 fixture: the "name first for folders" mutant passes 8 of 8, so it survives, which reproduces Analysis 4. The other two mutants fail. | The order is now guarded. Without the new entry the mutant survives. With it the mutant is killed. |
| `folderNames.src` removed | Same probe with `src: "folder-src"` put back in `folderNames`. Searched the spec for other uses of the closed `src` | The results are identical to the current fixture (8/8 real, each mutant fails the same single block). The only closed-folder `"src"` call is `iconFor("src", "folder", "light", null)` at line 79, which returns before any lookup. `folderNamesOpen.src` stays and is used at line 59 | Removed with no loss. |
| Regression | `git diff bc09665 -- ui/src/app/core/file-icons/file-icon-rules.spec.ts`, plus the test run below | The only fixture differences from Build 4 are the two keys above. No assertion changed | No regression. |
| Checks (Windows) | `$env:DOTNET_ROOT = 'D:\Code\ZeusApps.Git\artifacts\sdk-10.0.115'` and the same folder put first on `PATH`; `dotnet --version` gave 10.0.115 from that copy. Then `./scripts/format.ps1 -Verify` from the worktree root, and `npm test` in `ui/` | Format: exit 0 and no changes reported (`dotnet format ZeusApps.Git.slnx --no-restore --verify-no-changes`). `npm test`: the boundary check and the script tests passed (the chain reached `ng test`). Vitest: 42 files and 692 tests passed | Both passed on Windows. Not run, because the assignment did not ask for them: the Release build, the .NET tests and the Playwright suites. Nothing ran on macOS. The reviewed changes are one documentation sentence and test data, with no platform-specific code. |

## Findings

**No findings.**

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| QA-041 | `diff=08f761018517` | `docs/architecture.md:330` now says the notice is also served as `/file-icons/NOTICE.txt` and the license text is only inside the assembly. This matches `EmbeddedInterface.cs:25-27` (no extension gives the app page) and line 73 (`.txt` is served as `text/plain`) | verified |
| ANALYSIS-061 | same | `folderNamesOpen.workflows` in the fixture makes line 64 fail when folders try the name first. The probe shows the mutant killed with the current fixture and surviving with the Build 4 fixture. The real resolver passes, and `npm test` passed (692) | verified |
| ANALYSIS-043 (residue: `folderNames.src`) | same | The key is gone. Putting it back changes no result in the probe, and no assertion reads it | verified |

## Assessment and limitations

Build 5 does what it was assigned. The notice sentence is now true. The folder order of parent rule before name rule is pinned by one fixture entry. The unused closed `src` key is gone with no loss of coverage. The format check that the developer could not run passes with the SDK copy, and `npm test` passes. There are no new findings, and this is a recheck, so no new suggestions are raised.

Limitations: the mutant set has only 3 mutants and covers the order of rules only. It does not cover every possible change. The probe is a throwaway script in the session's scratch folder. It runs the spec through simple `describe`, `it` and `expect` shims, not Vitest. Vitest's own run is the `npm test` result above. All checks ran on Windows, and nothing ran on macOS. This reviewer wrote nothing to the repository except this report. It started no long-running process and made no git writes.
