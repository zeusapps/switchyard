# Project facts for specialists

Shared by the developer, QA, and code-analyzer roles. Role files hold only role-specific rules and link here.

## Commands

Run from the repository root.

- Restore: `dotnet restore --locked-mode`, and `npm ci` in `ui/`
- Build: `dotnet build -c Release --no-restore` (also builds the interface)
- .NET tests: `dotnet test -c Release --no-build --no-restore`
- Interface unit tests: `npm test` in `ui/`
- Browser tests: `npm run test:e2e` in `ui/`
- Format (developer only): `./scripts/format.ps1`. On a tree with unrelated pending edits, run `dotnet format ZeusApps.Git.slnx --no-restore --include <your changed files>` instead.
- Format (reviewers): only `./scripts/format.ps1 -Verify`, or the `dotnet format` command above with `--verify-no-changes`. Report a failure outside your target as unrelated; do not fix it.
- Review identity: `./scripts/review-identity.ps1 -Baseline <commit> -Paths <scoped path> [<scoped path> ...]` (space-separated paths, relative to the current directory). It only reads Git state and prints a manifest, hashes and a summary line.

## Layout

- `src/ZeusApps.Git.Core`: git process runner, executable search, preferences. No ASP.NET or window dependency.
- `src/ZeusApps.Git.Server`: local server, access rules, live hub, embedded interface.
- `src/ZeusApps.Git.Desktop`: the `switchyard` executable: window host, startup and shutdown. The only project that references the window library.
- `ui/`: Angular interface; browser tests in `ui/e2e`.
- `tests/`: xUnit tests.
- Style rules and details are in `docs/development.md` and `docs/architecture.md`. Follow and judge against them; do not restate them. When they change, check that this file still agrees.

## Product rules

The shared decisions in [docs/roadmaps/v1.md](../../docs/roadmaps/v1.md) apply to every change. The parity and platform policies are in [AGENTS.md](../../AGENTS.md).

## Scope of robustness

Switchyard has one main user on Windows, and later one tester on macOS. Rate findings and fixes by their effect on that use, and prefer the simplest fix.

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

- One test per behavior. Do not test the same policy again through another layer.
- Test git behavior with real git in a temporary repository. Set its identity and configuration inside the test, and isolate it from global and system git configuration.
- Start the real window only for the smoke test. Test policy without it.
- No wall-clock budgets: inject a clock or time provider. A timeout that only stops a hung test is fine.
- A review does not request tests for suggestions. A new test needs an acceptance criterion, and a gap in test coverage alone is not a reason for a fix round.

## Safety

- Never run the app or a test against the user's repositories. Read-only git commands on this repository are fine.
- Never use the default data folder (`ZeusApps.Git` under the user's local application data); always pass `--data-dir` with a disposable location.
- Never change global or system git configuration, credentials, or settings in the user profile (`~/.claude`, `~/.codex`).
- Stop only processes you started. Never stop a running Switchyard window, Bell Tower, WorkLog or agent session of the user.
- Never call a real AI provider in an automated test; use a fake client executable.
- Never push, or contact a remote other than package registries and documentation.
- A worktree's `.git` is a file that points at the real repository. A copy of a worktree must not keep it: make copies with `git archive` or from `git ls-files`, check that the copy has no `.git`, and run no git write command in a copy. Git writes belong only in disposable repositories that a test or probe creates in a separate folder.
- Fetch current primary library or API documentation through the repository documentation workflow when you depend on it.

## Committable content hygiene

Everything you write that Git would commit (OpenSpec artifacts, reports, evidence, screenshots, handoffs, findings, docs, and other Markdown or text files that are not ignored) must contain no secrets and no information identifying the user or their machine.

- Secrets: API keys, tokens, passwords, cookies, private keys, signing material, webhook URLs or connection strings with embedded credentials, and authorization headers.
- Machine and personal information: account or user names, home-directory absolute paths (for example `C:\Users\<name>\...`), host or computer names, email addresses, IP or MAC addresses, network names, device or hardware identifiers and serials, environment-variable dumps, and verbatim personal configuration (`~/.claude`, `~/.codex`).
- Use repository-relative paths and placeholders such as `%USERPROFILE%`, `%LOCALAPPDATA%`, `~`, `<user>`, `<host>`, or `<redacted>`. Redact command output, logs, and transcripts before quoting them, and crop or blur screenshots that show such details.
- Public project identities already in the repository, Git commit attribution, and opaque client session IDs used for ledger ownership are allowed.
- Never repeat a found secret or personal value in a report or finding; cite the file, line, and category only.
