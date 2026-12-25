# Project profile

## Product

Switchyard is a desktop git client for one user, who uses it every day on Windows. It must keep working on macOS, but nobody regularly tries it on a real Mac. Its roadmap, `docs/roadmaps/v1.md`, owns the step order and the shared product decisions.

## Commands

Run from the repository root.

Run every build and test command below through `./scripts/quiet.ps1 <command>` (from `ui/`: `../scripts/quiet.ps1`), because the user works on the same computer. It lowers the priority, leaves half of the processors free and lets one heavy run work at a time; a second one waits, so do not end it. Use `-Full` only when the user or the assignment says so. See "Quiet runs" in `docs/development.md`.

- Restore: `dotnet restore --locked-mode`, and `npm ci` in `ui/`
- Build: `dotnet build -c Release --no-restore` (also builds the interface)
- Tests: `dotnet test -c Release --no-build --no-restore`
- Who runs what (the user's decision of 2026-12-25, because the same suites ran several times in each round):
  - The developer runs the .NET test classes (`--filter`) and the browser specs of the code it touched, in Edge, and names them.
  - QA runs the full .NET suite once per review round.
  - A recheck of a small fix runs only the related tests. The full .NET suite runs once more on the last target before the trial package, or before the push when no new package is made.
  - WebKit for Windows runs once per change, on the last target before the trial package. The hosted checks run the full browser suite in it after each push.
- Interface tests, in `ui/`. The developer runs them when `ui/` changes:
  - Unit tests: `npm test`
- Slow suite, in `ui/`: the full browser suite, `npm run test:e2e`. It runs with no window.
  - Run by: QA, once per review target. No other run asks for it.
  - Reason: the user's decision of 2026-12-19; the suite takes about 8 to 10 minutes.
  - Single tests: `npx playwright test <spec files>`, the specs that the assignment names. The assignment names every spec of a view whose shared styles the change touches. The developer names the specs it ran.
- Visible checks, on the built app. They open the real window by design, so they cannot be headless. Needed when the window host, the startup or the packaging changes:
  - Smoke test: `./scripts/smoke-test.ps1 -Executable <path>`
  - Window check: start the built app with `--data-dir` and a disposable folder, on a repository that the check created. Label it a manual trial in the real window.
- Format (developer): `./scripts/format.ps1`. On a tree with unrelated pending edits, run `dotnet format ZeusApps.Git.slnx --no-restore --include <your changed files>` instead.
- Format (reviewers): only `./scripts/format.ps1 -Verify`, or the `dotnet format` command above with `--verify-no-changes`. Report a failure outside your target as unrelated; do not fix it.

## Layout

- `src/ZeusApps.Git.Core`: git process runner, executable search, preferences. No ASP.NET or window dependency.
- `src/ZeusApps.Git.Server`: local server, access rules, live hub, embedded interface.
- `src/ZeusApps.Git.Desktop`: the `switchyard` executable: window host, startup and shutdown. The only project that references the window library.
- `src/ZeusApps.Git.Launcher`: the `switchyard.exe` at the top of an installation: starts the selected version. No window library, no server.
- `ui/`: Angular interface. This is an interface. Its browser tests are in `ui/e2e`.
- `tests/`: xUnit tests.
- Claude Code and Codex parity: AI features support both clients, as `AGENTS.md` says. The prompts and the policy stay shared (`src/ZeusApps.Git.Core/Drafts`: `DraftPrompt.md`, `StashDraftPrompt.md`, `DraftRunner`). Each client is a thin `IDraftClient` adapter. Reviewers report a per-client copy of one policy, and a parity gap with no verified restriction.
- Windows and macOS: Windows is the daily platform and macOS must keep working, as `AGENTS.md` says. Code outside the window host (`src/ZeusApps.Git.Desktop`) and the platform adapters (paths, opening an editor, finding executables) runs on both.
- Style rules: `docs/development.md`. Architecture rules: `docs/architecture.md`, and the "Shared decisions" of `docs/roadmaps/v1.md`, which apply to every change. Follow and judge against them. Do not restate them. When they change, check that this profile still agrees.

## Product rules

- Roadmaps: the standing roadmap is `docs/roadmaps/v1.md`. It owns the step order (its status column) and the shared decisions. The shared decisions apply to every change; a change records only a justified exception. A wish of the user becomes a step row or a note there as soon as they say it.
- Follow-up list: the step's completion note under "Notes for later changes" in `docs/roadmaps/v1.md`. When a change closes, the PM names its deferred findings there and links the change's ledger. A follow-up that needs its own change gets a step row.
- Mac items that no one tried on a real Mac go on `docs/roadmaps/macos-checklist.md`, and the step's completion note says "The macOS check is open".
- Gate B: the PM prepares a trial package (`./scripts/package.ps1 -AllowDirty -OutputDirectory <a temporary folder>`) and a short trial script. The script covers the scenarios and the choices made in the user's place. The user runs it with a disposable `--data-dir`, beside the installed Switchyard.

## Scope of robustness

Switchyard has one user, on Windows. Help on a real Mac is occasional and not promised, so no step waits for it. Rate findings and fixes by their effect on that use, and prefer the simplest fix.

What always matters:

- No loss of commits, uncommitted work or stashes.
- Other programs, including agents and terminals, using the same repository at the same time.
- The local server staying private to the app's window.
- Preferences surviving a newer build.

What is not supported, so add no code for it and raise no findings about it:

- Data written by older development builds in formats that were never released.
- Attackers who already run programs as the same user.
- Edge cases the user does not hit. A rare path gets a one-line known limitation, not code.

## Tests

- Test rules:
  - One test per behavior. Do not test the same policy again through another layer.
  - Test git behavior with real git in a temporary repository. Set its identity and configuration inside the test, and isolate it from global and system git configuration.
  - Start the real window only for the smoke test. Test policy without it.
  - No wall-clock budgets: inject a clock or time provider. A timeout that only stops a hung test is fine.
  - A review does not request tests for suggestions. A new test needs an acceptance criterion, and a gap in test coverage alone is not a reason for a fix round.
- Systems: a check that ran on one system says which one. A CI run on a hosted Mac, and a browser test in WebKit for Windows, do not count as a trial on a real Mac. The macOS checks in "Settings and extensions" are the steps of Validate's macOS job, so their evidence is a Validate run (or a Mac probe run for named specs, see `docs/development.md`); a real Mac is tried only through `docs/roadmaps/macos-checklist.md`.
- Functional checks for QA, on Windows: the .NET tests and the interface unit tests. "Commands" holds the slow suite, which runs in Edge, and the visible checks. The specs of the changed views also run in WebKit for Windows (`SWITCHYARD_BROWSER=webkit`) when the change touches `ui/`, once per change ("Who runs what"). The browser tests use the real backend with no window. An AI feature uses the fake client executables. A live draft with Claude Code and Codex runs only on a repository that the check created, and only when the acceptance names it.
- Residue patterns: `TODO(review)`, `FIXME`, `manual test:`, `lorem ipsum`
- Screenshots: each changed view or state of the interface, in light and dark, from the browser tests against the real backend, with a disposable data folder and a repository that the test created. Never of the user's screen or repositories. None for a change with no change in `ui/`.

## Safety

- Never run the app or a test against the user's repositories. Read-only git commands on this repository are fine.
- Never use a default data folder (`ZeusApps.Git` and `ZeusApps.Git.Development` under the user's local application data); always pass `--data-dir` with a disposable location.
- Never change global or system git configuration, credentials, or settings in the user profile (`~/.claude`, `~/.codex`).
- Stop only processes you started. Never stop a running Switchyard window, Bell Tower, WorkLog or agent session of the user.
- Never call a real AI provider in an automated test; use a fake client executable.
- Never push, or contact a remote other than package registries and documentation.
- A worktree's `.git` is a file that points at the real repository. A copy of a worktree must not keep it: make copies with `git archive` or from `git ls-files`, check that the copy has no `.git`, and run no git write command in a copy. Git writes belong only in disposable repositories that a test or probe creates in a separate folder.
- When you depend on a library or an API, fetch its current primary documentation. Do not work from memory.

## Settings and extensions

```json
{
  "addons": [],
  "platforms": [
    { "name": "Windows", "checks": ["restore", "build", ".NET tests", "interface tests", "slow suite", "smoke test", "format check"] },
    { "name": "macOS", "checks": ["restore", "build", ".NET tests", "interface unit tests", "browser tests in WebKit", "smoke test", "window check", "second launch"] }
  ],
  "clients": ["claude-code", "codex"],
  "commits": { "defaultBranch": "main", "ciCheck": "Validate", "flow": "merge" },
  "review": { "groups": [], "final": ["qa", "code-analyzer"], "fixRounds": 2 },
  "roles": [],
  "skills": []
}
```
