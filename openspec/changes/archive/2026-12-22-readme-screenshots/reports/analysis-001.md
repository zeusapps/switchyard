# Analysis report: readme-screenshots / final review 1

## Review target

- Reviewer / role: code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.354 / subagent, auto mode / claude-opus-5-5
- Date: 2026-12-21T23:15Z (machine clock, UTC)
- Change root / assignment: `openspec/changes/readme-screenshots` in the worktree of branch `change/readme-screenshots` / Analysis 1, final review
- Task and requirement references: tasks 1.1, 1.2, 1.3, 2.1 ([tasks.md](../tasks.md)); design decisions 1-7 ([design.md](../design.md)); the accepted deviation from decision 5 in the [ledger](ledger.md) History
- Scope and relevant neighboring paths: `ui/e2e/readme-screenshots.spec.ts`, `ui/e2e/repository.ts`, `scripts/readme-screenshots.ps1`, `docs/images/readme/*.png`, `README.md`, `docs/development.md`. Neighbors read: `ui/e2e/app.ts`, `ui/e2e/look-screenshots.spec.ts`, `ui/e2e/author-pictures.spec.ts`, `ui/playwright.config.ts`, `src/ZeusApps.Git.Core/Avatars/AvatarSources.cs`, `src/ZeusApps.Git.Server/Avatars/AvatarService.cs`, `src/ZeusApps.Git.Server/Avatars/AvatarEndpoints.cs`, `ui/src/app/core/api-client.ts`, `.github/workflows/validate.yml`, `docs/roadmaps/v1.md`
- Baseline commit: `e803b47`
- Implementation identity (before): `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline e803b47 -Paths ui/e2e scripts README.md docs/development.md docs/images` -> `head=50d3b06 baseline=e803b47 files=13 diff=3b962c76de87 untracked=0/e3b0c44298fc`. HEAD is the ledger commit `50d3b06` after `0b8efe3`; it does not touch these paths, and the diff hash equals the assigned target's (`3b962c76de87`).
- Before/after identity: see "Assessment and limitations".
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Outside-request blocking | Read the spec's proxy block, `app.ts` (worker-scoped `backend`), the avatar code path in the backend and the interface | The backend fetches a picture only inside `AvatarService.LookupAsync`, which only `GET /api/avatars/lookup` calls; the interface calls that endpoint from the page (`api-client.ts:93`). Claude's email resolves to `Agent` with no request (`AvatarSources.cs`). | A simpler and sounder way exists: ANALYSIS-001 |
| Duplication with screenshot specs and helpers | Compared with `look-screenshots.spec.ts`, `author-pictures.spec.ts`, `commit-message-drafts-screenshots.spec.ts`, `Repo.commit` | `author-pictures.spec.ts` already answers `/api/avatars/**` in the page. `commitFiles` repeats the tail of `commit`. `row`, `shot` and the draft-reset triplet are copies of a per-spec pattern that exists in many specs (17 copies of `row` before this change). | ANALYSIS-004; the per-spec pattern is not raised (pre-existing, no defect) |
| Capture spec simplicity | Inspection | Four times the same three steps: move the mouse, wait 500 ms, take the picture. Fixed waits match the other picture specs. | ANALYSIS-005 |
| Script on Windows and macOS | Inspection of `scripts/readme-screenshots.ps1` and `playwright.config.ts` | PowerShell 7, `dotnet`, `npx` and paths work on both systems. On macOS the config selects WebKit and Mac fonts; the script's help and `docs/development.md` say to run it on Windows. It does not refuse on macOS. | Holds: it says Windows. The automatic scale-1 retake is ANALYSIS-003 |
| macOS browser suite | One run without the variable: `SWITCHYARD_E2E_WORKERS=1 npx playwright test e2e/readme-screenshots.spec.ts --reporter=list` in `ui/` (Windows) | `2 skipped`; `git status` clean afterwards. The proxy block is guarded by `folder`; `repository.ts` adds only definitions. | Holds by inspection for macOS: the file-level skip and the guard do not depend on the system. Not run on a Mac. |
| README truth | Compared README description and Status with `docs/roadmaps/v1.md` table and `validate.yml` | Description matches steps 2-10 except worktree management (not claimed). Status says "Steps 1 to 8 ... are done"; 8b, 8c, 8d and 8e are open, and step 10 is done but not in the count. | ANALYSIS-002 |
| Pictures | Read all 8 PNGs (2560 x 1600, 2.64 MB in all) | No path, user name, host or real email. Emails shown: `noreply@anthropic.com` only. Tab and worktree show `demo-app`. Status bar shows `Git 2.51.0.windows.2`, `Version 0.1.1 (21ef3f7)`, `development build`. | ANALYSIS-006, ANALYSIS-007, ANALYSIS-008 (none private) |
| Performance | Not applicable | A one-off capture script | Not performed |

## Findings

### ANALYSIS-001: Answer author-picture lookups in the page instead of a refusing proxy on a fixed port

- Severity: warning
- Related task / requirement: task 1.3; design decision 5 and its accepted deviation
- Locations: `ui/e2e/readme-screenshots.spec.ts:14-29` (proxy, fixed port 47831, `TEST_WORKER_INDEX` guard, environment changes), `:114` (log of refused hosts); `scripts/readme-screenshots.ps1:36,44` (`SWITCHYARD_E2E_WORKERS=1`, which protects the fixed port); `docs/development.md:154`; script help lines 9-10
- Observation: the spec sets the proxy variables in the worker's `process.env` when the file loads. The backend is worker-scoped (`app.ts`), so the proxy only applies when this file is the first file of its worker. In a run of several files with `SWITCHYARD_SCREENSHOT_DIR` set (for example all `*-screenshots.spec.ts`, which the development guide names as a group), a backend that an earlier file started has no proxy. The spec then turns author pictures on, the backend asks Gravatar for the `example.test` hashes, and the spec still prints "nothing" and passes. A busy port 47831 throws an unhandled `error` event in the worker. The script's own path (one file, one worker) is sound.
- Proposed improvement and benefit: the backend fetches only inside `GET /api/avatars/lookup`, which the page calls. In the existing `**/*` route, answer `/api/avatars/lookup` with `{ kind: "none" }` for every email but `noreply@anthropic.com`, and let that one go to the real backend (it answers `agent` with no request). `author-pictures.spec.ts` uses the same page-route technique. This deletes about 17 lines (the proxy, the port, the guard, the environment changes, the log line), the `node:net` import and `SWITCHYARD_E2E_WORKERS` in the script. The backend then makes no outside attempt at all, in any run, so design decision 5 holds without its deviation and the Claude mark still shows. The `outside` check of the page stays as the proof for task 1.3.
- Behavior-preservation risks: the pictures stay the same (initials for the made-up authors, the built-in Claude mark). The README and `docs/development.md` text about the proxy and the "refused" log changes to one sentence.
- Evidence type: source observation
- Verification / measurement plan: one capture run with the variable writes 8 files with the Claude mark; the spec fails on any page request to another host; no avatar folder entry with a fetched picture in the disposable data folder.
- Relationship: none

### ANALYSIS-002: README Status says "Steps 1 to 8" are done

- Severity: warning
- Related task / requirement: task 2.1; design decision 7
- Locations: `README.md:39`
- Observation: the roadmap table shows 8b, 8c, 8d and 8e as open (8c closes with this change), and step 10 (merging, rebasing, drag and drop) as done. The sentence counts "Steps 1 to 8" and then lists the items of step 10 under them. A reader takes 8b to 8e as done. The sentence "The macOS build and the browser tests, in WebKit, run on GitHub's hosted Mac for every push" is true, but 9 WebKit specs fail there and the step has `continue-on-error` until 8b merges (`validate.yml:159-163`); it reads correctly only after 8b.
- Proposed improvement and benefit: name the steps exactly, for example "Steps 1 to 8a, 8f, 8g and 10 are done" or "Steps 1 to 8 and 10 are done, apart from 8b, 8d and 8e". Merge after 8b, or say that the Mac browser tests pass from 8b on. One sentence.
- Behavior-preservation risks: none
- Evidence type: source observation
- Verification / measurement plan: the PM reads the sentence against the roadmap table at merge time.
- Relationship: none

### ANALYSIS-003: The automatic retake at scale 1 is code for a path that did not happen

- Severity: suggestion
- Related task / requirement: task 1.2; design decision 4
- Locations: `scripts/readme-screenshots.ps1:20,35,44,51-55`, help lines 10-11; `ui/e2e/readme-screenshots.spec.ts:44-45` (`SWITCHYARD_SCREENSHOT_SCALE`); `docs/development.md:152`
- Observation: the pictures total 2.64 MB against a 4 MB budget. Decision 4 says that scale 1 is used when the budget is exceeded "and the design records it". A silent automatic retake does not record it, and it adds one environment variable, a second capture and a loop in the script.
- Proposed improvement and benefit: keep scale 2 fixed in the spec. In the script, print the total and stop with an error above 4 MB, so that a person decides and records the change. Removes about 8 lines and one variable.
- Behavior-preservation risks: a future look that makes the pictures larger stops the script instead of shrinking them.
- Evidence type: source observation
- Verification / measurement plan: none needed beyond one script run.
- Relationship: none

### ANALYSIS-004: `Repo.commitFiles` repeats the commit steps of `Repo.commit`

- Severity: suggestion
- Related task / requirement: task 1.1
- Locations: `ui/e2e/repository.ts:92-99` and `:101-108`
- Observation: both methods add all files, build the message from subject and body, commit with the author's identity and return the hash. The brief allowed only additions to `repository.ts`, so the developer could not fold them.
- Proposed improvement and benefit: in a later change that may edit `repository.ts`, let `commit` call `commitFiles(subject, { [file]: ... }, options)`. One copy of the commit rule instead of two.
- Behavior-preservation risks: every `git` call ticks the clock through `identity`, and `commit` ticks it once more for the file content; keep the same number and order of ticks so that dates in other specs do not move.
- Evidence type: source observation
- Verification / measurement plan: the specs that use `commit` dates (graph and details specs) in the next full suite.
- Relationship: none. Not for this change (additions only).

### ANALYSIS-005: The capture repeats the same three steps before each picture

- Severity: suggestion
- Related task / requirement: task 1.1
- Locations: `ui/e2e/readme-screenshots.spec.ts:39-40,82-84,89-91,97-99,109-111`
- Observation: each of the four views does `page.mouse.move(640, 790)`, `settle(page)` and `shot(page, view, scheme)`.
- Proposed improvement and benefit: let `shot` move the mouse and wait, and drop `settle`. Eight lines fewer, and one place for the wait.
- Behavior-preservation risks: none
- Evidence type: source observation
- Verification / measurement plan: none beyond the next capture.
- Relationship: may be done together with ANALYSIS-001.

### ANALYSIS-006: The side-by-side code picture cuts lines at the right edge

- Severity: suggestion
- Related task / requirement: task 1.1; design decision 2
- Locations: `docs/images/readme/diff-code-light.png`, `diff-code-dark.png`; `ui/e2e/repository.ts:328` (comment "The lines are short, so that a side-by-side diff shows them whole")
- Observation: in both pictures each pane shows about 40 characters. Lines such as `export function find(notes: Note[], q: string)`, `note.title.toLowerCase()`, `tags.includes(w))` and `return hits.sort(...)` are cut, and a horizontal scroll bar shows. The comment in `repository.ts` is not true at the captured width.
- Proposed improvement and benefit: shorten the longest lines to 40 characters or less (for example `q` parameter on its own line, `const t = note.title.toLowerCase();`), or give the diff more width (smaller sidebar). The picture then shows whole code lines.
- Behavior-preservation risks: none; the markdown and staging pictures do not use these lines except `search.ts` counts in the staging list.
- Evidence type: measured result (picture read)
- Verification / measurement plan: the PM reads the new pair.
- Relationship: none. The user said the pictures can change later; this is not blocking.

### ANALYSIS-007: The staging picture shows almost the same screen as the graph picture

- Severity: suggestion
- Related task / requirement: task 1.1; design decision 2 (fourth view)
- Locations: `docs/images/readme/staging-light.png`, `staging-dark.png`; `ui/e2e/readme-screenshots.spec.ts:101-111`
- Observation: the main area of the staging picture is the commit graph, as in the graph picture. Only the right panel differs (file lists and commit box). The README description promises staging "by file, hunk and line", which no picture shows. Decision 2 is met as written (a partly staged file, a message in the commit box).
- Proposed improvement and benefit: open the unstaged diff of `src/search.ts` before the picture, so that the main area shows the hunk and line staging controls beside the commit box. Two lines in the spec.
- Behavior-preservation risks: none
- Evidence type: measured result (picture read)
- Verification / measurement plan: the PM reads the new pair.
- Relationship: none. A matter of taste; the user said there is nothing to judge, so the PM may leave it.

### ANALYSIS-008: The status bar names a commit that is not in the branch's history

- Severity: suggestion
- Related task / requirement: task 1.3
- Locations: all 8 pictures, status bar: `Version 0.1.1 (21ef3f7)`, `development build`
- Observation: `21ef3f7` ("README pictures (first take)") is not an ancestor of `HEAD`; it is the discarded first take. After the push, the hash in the README pictures names no public commit. Nothing private shows.
- Proposed improvement and benefit: no code change. The next retake from a committed, clean tree whose commit stays in history fixes it. If the PM retakes the pictures for ANALYSIS-001, 006 or 007, this goes away.
- Behavior-preservation risks: none
- Evidence type: measured result (`git merge-base --is-ancestor 21ef3f7 HEAD` -> not ancestor)
- Verification / measurement plan: the hash in a retaken picture is an ancestor of the merged commit.
- Relationship: none

## Re-verification

None: first analysis of this change.

## Assessment and limitations

- Scope covered: tasks 1.1-1.3 and 2.1 and design decisions 1-7, by reading. The capture with the variable, the script and the browser suite were not run, as the assignment said (another change's tests run on this machine). One run of the spec without the variable: 2 skipped, nothing written.
- Pictures: read all eight. No path, user name, host name or real address. Made-up authors show initials; Claude shows the built-in mark. Not misleading apart from ANALYSIS-006 (cut code) and ANALYSIS-008 (an unpublished hash).
- macOS: the spec skips without the variable on any system, and the additions to `repository.ts` are definitions only, so the macOS browser run is not affected. Checked on Windows and by reading; not run on a Mac.
- Script: works on Windows by the developer's run; by reading it also runs on macOS, and its help and `docs/development.md` say to run it on Windows. It deletes every `*.png` in `-OutputDirectory` before a capture; with the default folder that is correct.
- Recommendations: ANALYSIS-001 removes the fixed-port proxy and the deviation from decision 5, and makes the no-outside-request guarantee hold in any run. ANALYSIS-002 is a one-sentence README fix. The others are optional.
- Unexpected writes: none. Ignored outputs only (`ui/test-results/`, `ui/playwright-report/`).
- Identity after the analysis: `head=50d3b06 baseline=e803b47 files=13 diff=3b962c76de87 untracked=0/e3b0c44298fc`, equal to the identity before.
