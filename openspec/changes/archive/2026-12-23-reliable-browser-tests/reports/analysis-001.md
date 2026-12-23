# Analysis report: reliable-browser-tests / analysis-001

**Result:** no blocking finding. Four suggestions. ANALYSIS-001 is a small cleanup that this change caused. The other three are optional simplifications.

## Review target

- Reviewer / role: independent reviewer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.356 (from `claude --version`) / subagent / `claude-opus-5-6`
- Date: 2026-12-22T23:09Z
- Change root / assignment: `openspec/changes/reliable-browser-tests` / analysis-001
- Task and requirement references: tasks 1.1-3.1 in [tasks.md](../tasks.md); [local-checks](../specs/local-checks/spec.md), [repository-sidebar](../specs/repository-sidebar/spec.md), [release-publishing](../specs/release-publishing/spec.md); [design.md](../design.md)
- Scope and relevant neighboring paths: `scripts/quiet.ps1`, `ui/src/app/state/with-references.ts`, `ui/src/app/state/app.store.ts`, `ui/src/app/core/repository-service.ts`, `ui/e2e/`, `ui/playwright.config.ts`, `.github/workflows/`, `docs/development.md`. Neighbors read: `with-preferences.ts`, `api-client.ts`
- Baseline commit: `62906c7`
- Implementation identity: `Summary: head=4c08bd7 baseline=62906c7 files=43 diff=2a620d4f89c8 untracked=0/e3b0c44298fc`; full tracked diff SHA-256 `2a620d4f89c898f5e9b79a2c55d3f30722e5401f4c360fcb09313c27494245a8`
- Before/after identity: the same command after the analysis gave the same output, with no difference
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| `quiet.ps1`: lock | Reading | The stream is opened with `FileShare.None` and disposed in `finally` (lines 119, 227). The system releases it when the process ends. The holder text is only a message, so an old text cannot block a run | Sound for its requirement |
| `quiet.ps1`: session | Reading | Environment, affinity and priority are saved before each change and restored in `finally` (lines 224-226). Preference variables have script scope | The session is restored. Not run by me |
| `quiet.ps1`: size | Reading; a two-line PowerShell probe of argument passing on 7.6.11, Windows | 230 lines, about 50 of them for the arguments | ANALYSIS-002, ANALYSIS-003 |
| Sidebar saves: order | Reading of the code and its unit tests | One save runs and only the newest state waits. A flush sends the waiting state and keeps it for one more send after both requests | Correct within the accepted limitation. ANALYSIS-004 for its size |
| Sidebar saves: cost | Reading | The state is serialised twice for each save. It is a short list of names. Fewer requests are sent than before, because waiting states are replaced | No finding. The second pass is negligible beside the request and the file write |
| `keepalive` limit | Reading | Two saves of at most 30 KiB and one small preferences save stay below 64 KiB | Sound |
| Browser helpers | Search for local row definitions, clicks on the row, scroll waits, unused names and imports | Every plain selection uses `selectWorkingTree`. The direct clicks that stay are in tests of the click itself. The three local scroll waits call `scrollSettled` | ANALYSIS-001 |
| Fixed pauses | Search for `waitForTimeout` | 40 stay. Each has a reason beside it, or the assertion after it says what it proves | No finding |
| Retry removal | Search for the variable, the reporter and its file | No use is left outside planning files | Complete |
| Tests | Reading | The unit tests cover order and flush; the browser test covers the reload | No behavior is tested twice |

## Findings

### ANALYSIS-001: Local copies of `wipRow` stayed after the shared helper came

- Severity: suggestion
- Related task / requirement: 2.2, design decision 7
- Locations: unused: `ui/e2e/all-files.spec.ts:15`, `ui/e2e/code-diff-view.spec.ts:18`, `ui/e2e/sticky-group-headers.spec.ts:16`. Used copies: `ui/e2e/changed-files.spec.ts:15`, `ui/e2e/commit-comparison.spec.ts:13`, `ui/e2e/repository-refresh.spec.ts:15`
- Observation: this change removed the last use of three local definitions. Three more files keep a definition equal to the one in `ui/e2e/writing.ts:8`, although they now import from that file.
- Proposed improvement and benefit: delete the three unused lines. In the other three files, delete the local line and add `wipRow` to the import. This removes six lines, and the row's selector then has one definition in these files.
- Behavior-preservation risks: none; the selectors are equal.
- Evidence type: source observation
- Verification / measurement plan: Playwright loads all specs (`npx playwright test --list`).
- Relationship: none. `openUnchanged` (`all-files`), `iconOf` (`file-icons`) and two unused type imports are older than this change and are not part of this finding.

### ANALYSIS-002: The recovery of a typed `--` is the largest part of the script

- Severity: suggestion
- Related task / requirement: 1.1, "The command behaves as without the script"
- Locations: `scripts/quiet.ps1:32-34` and `:36-60`
- Observation: about 28 lines parse the caller's statement to put back one `--` that PowerShell removes. They handle splatted arrays, `&` calls and script targets. The need is real: `npm run <script> -- --grep x` loses its option without it. A quoted `'--'` arrives unchanged (probe: six arguments instead of five).
- Proposed improvement and benefit: replace the block with a check that stops with "put '--' in quotes" when the statement has a bare `--` and the values have none. Add one sentence to `docs/development.md`. This removes about 25 lines. Keep lines 62-67, which join `-p:Name=value` again.
- Behavior-preservation risks: a bare `--` would be refused instead of passed on, so the requirement's wording needs a small change. A simple text check could also refuse a `--` that belongs to another command of the same statement.
- Evidence type: source observation, and a probe of PowerShell
- Verification / measurement plan: the call forms that Build 3 tried, with a bare and a quoted `--`.
- Relationship: none. The present code works by the ledger's evidence, so leaving it is also reasonable. The PM decides.

### ANALYSIS-003: `-Full` inside a quiet run has no user

- Severity: suggestion
- Related task / requirement: 1.1, "One quiet run at a time"
- Locations: `scripts/quiet.ps1:146`, `:169-174`, `:215`; `docs/development.md:58`
- Observation: the marker variable carries the earlier environment as JSON only so that a nested `-Full` can take the outer limits back. No script in the repository starts `quiet.ps1`, and no scenario asks for a nested `-Full`. The scenario for a nested run asks for the same limits.
- Proposed improvement and benefit: set the marker to `1`, delete lines 169-174, let a nested `-Full` run under the outer limits, and correct the last sentence of the documentation. This removes about 8 lines and one data format.
- Behavior-preservation risks: a nested `-Full` would keep the outer limits. The `-Full` branch must then also skip the priority and affinity change when it is nested.
- Evidence type: source observation
- Verification / measurement plan: one nested run and one nested `-Full` run with a short command.
- Relationship: none

### ANALYSIS-004: The flush keeps more state than its use needs

- Severity: suggestion
- Related task / requirement: 2.6, "Sidebar sections"
- Locations: `ui/src/app/state/with-references.ts:10-17`, `:43-55`, `:96-103`
- Observation: `sentEarly` stops a second equal request when the page is hidden and then closed. `early` protects a page that comes back and changes again while a flushed request still runs. The first case is harmless without it, because the request repeats the same state. The second needs hide, return and a new choice within one local request.
- Proposed improvement and benefit: keep only the waiting state for each repository. A flush sends it, and the loop sends it again later. The `Saves` interface and both fields go away, about 10 lines.
- Behavior-preservation risks: an older flushed state could arrive last in the second case. `design.md` accepts the same kind of case for a page that goes away; this one would need to be added there. Near the size limit, a third equal request could be refused after the second was accepted.
- Evidence type: source observation
- Verification / measurement plan: the unit test for the flush changes its expected number of requests; `sidebar.spec.ts` stays as it is.
- Relationship: none. The present code is correct. This is not worth a fix round alone.

## Re-verification

Not applicable; this is the first analysis.

## Assessment and limitations

- Structure: the changes follow the profile's "Layout". The save order stays in the store's feature and the request stays in the service.
- Recommendation: fix ANALYSIS-001 with the next fix, or defer it. ANALYSIS-002 to 004 can be deferred or dismissed.
- Not run: builds, tests, browsers and `quiet.ps1` itself, because QA uses the same worktree. The statements about the lock and the session come from reading.
- Not judged: the longer pose list in `mascot-merge.spec.ts` and `iconsLoaded` in `file-icons.spec.ts`, which the ledger gives to QA. The macOS branch of the script was only read.
- Not raised again: BUILD-001 and the limitations in `design.md`.
- Unexpected writes: none seen in the target.
