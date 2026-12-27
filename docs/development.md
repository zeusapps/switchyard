# Development

How to set up, build and test Switchyard. For how it is put together, see [architecture.md](architecture.md); for the agent workflow, see [AGENTS.md](../AGENTS.md).

## Setup

Needed: the .NET 10 SDK, 10.0.115 or a later 10.0.1xx patch (`global.json`), Node.js 24, git, and PowerShell 7 for the scripts. On Windows the app also needs the WebView2 runtime, which comes with Windows 11. Browser tests use the installed Microsoft Edge on Windows. On macOS run `npx playwright install webkit` in `ui/` once.

## Commands

Run from the repository root unless it says `ui/`.

| What | Command |
|---|---|
| Restore | `dotnet restore --locked-mode`, and `npm ci` in `ui/` (`ui/package.json` lists `@emnapi/core` and `@emnapi/runtime` only so that npm on Windows keeps them in the lock file; without them a Mac's `npm ci` fails with "Missing: @emnapi/... from lock file") |
| Build (also builds the interface) | `dotnet build -c Release --no-restore` |
| .NET tests | `dotnet test -c Release --no-build --no-restore` |
| Interface unit tests | `npm test` in `ui/` |
| Browser tests | `npm run test:e2e` in `ui/` (needs the build above; they start the real backend without a window) |
| Format | `./scripts/format.ps1`, and `./scripts/format.ps1 -Verify` to only check |
| Self-contained Windows build | `./scripts/build.ps1`: a folder and a zip under `artifacts/` |
| macOS app | `./scripts/build-macos-app.sh [--install]`: `Switchyard.app` under `artifacts/`, copied to `/Applications` with `--install` (a shell script, so no PowerShell is needed on the Mac) |
| Release package | `./scripts/package.ps1 [-Version x.y.z] [-OutputDirectory <folder>] [-AllowDirty]`: the installable ZIP (only without `-AllowDirty` and `-TrialFeed` is it a release, see "Kinds of build"), its `.sha256` and its description under `artifacts/releases/`; it refuses a dirty tree (`-AllowDirty` is for trial packages) and a version that differs from `Directory.Build.props`; see [releases.md](releases.md) |
| Smoke test | `./scripts/smoke-test.ps1 -Executable <path to switchyard>`: opens the real window and returns 0 when the interface connects. It sets `SWITCHYARD_BELL_TOWER` to a path that does not exist, so that the app never runs the user's Bell Tower |
| Smoke test of a package | `./scripts/smoke-package.ps1 -Package <the ZIP> [-ExpectedKind development]`: extracts it into a temporary folder, starts it through its launcher and checks that it ran as the expected kind (`release` by default) |
| Release signing key | `./scripts/new-release-key.ps1 -PrivateKeyPath <outside the repository>`, see [releases.md](releases.md#publisher-signature) |
| Measure the graph | `./scripts/measure-graph.ps1 -Repository <disposable clone>`, and the interface probe `ui/e2e/measure-graph.spec.ts`, see [Measuring the graph](#measuring-the-graph) |
| README pictures | `./scripts/readme-screenshots.ps1`: builds the Release app and takes the eight pictures of the README into `docs/images/readme/`, see [README pictures](#readme-pictures) |
| Run for development | `dotnet run -c Release --project src/ZeusApps.Git.Desktop -- --data-dir <a disposable folder>` |

Always pass `--data-dir` with a disposable folder when you run the app by hand or in a test. Without it a release uses your real preferences, and a development build uses the data folder that all your development builds share (see "Kinds of build"). `--no-window` runs only the server, prints its connect address when standard output is redirected, and ends when standard input closes. The app is a GUI program on Windows: start it with `Start-Process -Wait -PassThru` to get its exit code.

`dotnet restore --locked-mode` together with `-r` fails (NU1004), which is why `build.ps1` restores first and then publishes with `--no-restore`.

## Quiet runs

Put `./scripts/quiet.ps1` before a build or test command to keep the computer usable while it runs, from the repository root or any other folder:

```
./scripts/quiet.ps1 dotnet test -c Release --no-build --no-restore
../scripts/quiet.ps1 npm run test:e2e          # in ui/
```

GitHub does not use it. The command's arguments, output and exit code stay as without the script, except for `-low:true` and `-m:2` below.

What a quiet run limits, for the command and every process that it starts:

- **Priority** below normal. `dotnet build`, `test`, `publish`, `pack`, `msbuild` and `restore` also get `-low:true`, unless you give `-low` or `-lowPriority` yourself: without it an MSBuild worker process raises itself to normal priority, and the test processes and their `git` inherit that. A `dotnet` command inside a script or an `npm` command does not get the switch, so its build and test processes can run at normal priority. Known limitation: Edge sets the priority of some of its own processes. In a browser test run its page processes are at normal and its graphics process above normal, within the processor limit.
- **Processors** (Windows only): half of the logical processors, rounded down, at least one (the highest numbered ones).
- **Browser tests**: two workers (`SWITCHYARD_E2E_WORKERS=2`, unless you set it).
- **Build processes**: `-m:2` for `dotnet build`, `test`, `publish`, `pack`, `msbuild` and `restore`, unless you give `-m` yourself. `dotnet run` would pass these switches to the app, so it gets neither `-m:2` nor `-low:true`. A `dotnet` command inside a script or an `npm` command does not get `-m:2` either; the processor limit still holds for it.
- **No build server stays behind**: `MSBUILDDISABLENODEREUSE=1`, `DOTNET_CLI_USE_MSBUILD_SERVER=0`, `UseSharedCompilation=false` and `UseRazorBuildServer=false`. A build is slower for it. Servers that are already running are left alone.

On **macOS** a process has no processor limit, so a quiet run there only lowers the priority (`nice -n 10`) and sets the worker and process limits.

**One quiet run at a time** works for a user, across all checkouts and worktrees. A second one names the command, folder and start time of the running one, waits, and starts when it ends. The lock is a file in the temporary folder (`switchyard-quiet.lock`) that the running script holds open; the system releases it however the script ends, so a file left behind does not block. A quiet run started from inside a quiet run starts at once, under the same limits. Known limitation: if only the script's process is ended from outside, the processes that it started may still work while the next run starts.

**Full speed**, for an idle computer: `./scripts/quiet.ps1 -Full <command>` runs at normal priority on all processors, without the other limits and without waiting. `-Full` goes before the command. Inside a quiet run it also takes the limits off for its command, except that on macOS the priority stays low (a process cannot raise its own again).

## Measuring the graph

`scripts/measure-graph.ps1` measures the speed targets of the commit graph (see "Speed of the graph" in [architecture.md](architecture.md)). It needs the Release build (`dotnet build -c Release --no-restore`) and runs on Windows and macOS.

```
git clone https://github.com/git/git <a new folder in the system's temporary folder>
./scripts/measure-graph.ps1 -Repository <that folder> -Runs 5
```

The script **makes commits** in the repository (one empty commit per run), so give it a disposable clone, never one of your own repositories. It refuses a folder outside the system's temporary folder unless `-AllowOutsideTemp` is given. Delete the clone afterwards. Other parameters: `-Executable` (default: the Release build of `src/ZeusApps.Git.Desktop`), `-SearchTerms` (default `fix`, `rebase`), `-TimeoutSeconds` (default 120).

Each run starts the backend with `--no-window` and a new disposable data folder, opens the repository through the server API, and stops only the process it started. Git runs with an empty configuration. Nothing in your user profile or the default data folder is used. A run takes about 6 seconds on the git/git clone. At the end the script prints a table with the median, minimum and maximum of every measurement:

- the open request, the first page of the graph (which includes the full history read), a page from the snapshot, and the references request;
- the same `git log` and `git for-each-ref` on their own, as the floor for the numbers above;
- the time and the number of matches of a message search for each term;
- the time from an outside `git commit --allow-empty` to the change notice on the live connection, and to the refreshed first page (the clock starts when git is launched);
- the backend's memory (working set, and private bytes where the system offers them; where the system has no peak value, the largest value seen while polling), at the start, after the first read and at the end.

Times are in milliseconds and memory in megabytes. The interface is not involved, so this script does not measure rendering, scrolling or the interface's memory; the interface probe below does. The numbers are in architecture.md. No test has a time limit.

### The interface probe

`ui/e2e/measure-graph.spec.ts` measures the interface on the same kind of clone. It is a Playwright spec that is skipped in the normal suite and runs only when `SWITCHYARD_MEASURE_REPOSITORY` names the clone. It needs the Release build and Chromium (the installed Edge on Windows); on macOS it is skipped, because the heap is read through the DevTools protocol.

```
cd ui
$env:SWITCHYARD_MEASURE_REPOSITORY = "<the clone>"   # PowerShell. SWITCHYARD_MEASURE_RUNS sets the runs, 3 by default.
npx playwright test e2e/measure-graph.spec.ts
```

The probe makes one empty commit per run, so it refuses a folder outside the system's temporary folder (`SWITCHYARD_MEASURE_ALLOW_OUTSIDE_TEMP` overrides). Every run starts its own backend (`--no-window`, a disposable data folder) and a headless browser, and prints its numbers and, at the end, the median, minimum and maximum. It asserts nothing about time. It reports: first rows (from sending the open request to the first row that has a subject), the outside commit (from launching git to the new subject in the rows), the search (from the text entered to a result that is not "Searching"), the longest wait for filled rows and the number of empty rows after scrolling through the whole history in steps, and the JavaScript heap after reading every page and a garbage collection through the DevTools protocol. `SWITCHYARD_EXECUTABLE` selects another build, for example a copy of an older one to compare.

## Measuring changed files and diffs

`scripts/measure-diffs.ps1` generates a disposable repository and runs `ui/e2e/measure-diffs.spec.ts` against the Release build. It measures the first visible file entry for 5,000 added files and then 5,000 modified files, the first visible line and completed highlighting for a 10,000-line C# diff, scrolling a 100,000-line diff from top to bottom, and the response to a changed 6 MiB file. It does not assert a time budget; the numbers and the empty-row counts are printed for the architecture record.

On Windows, build and run:

```
dotnet build -c Release --no-restore
./scripts/measure-diffs.ps1 -Runs 3
```

The script creates all commits inside its own repository under the system temporary folder, uses an empty global Git configuration, gives the backend a disposable data directory, and removes the generated repository when it finishes. Playwright keeps its usual test results in `ui/test-results/measure-diffs`. The script does not clone or contact a remote. The `-Executable` parameter can select another Release build, for example a separate output directory when another test is using the default build. The Playwright probe uses a dedicated `SWITCHYARD_MEASURE_DIFFS_REPOSITORY` variable, so it cannot be activated by the graph probe's repository setting. The default is three runs; `-Runs` accepts 1 through 10.

## Versions

`Version` in `Directory.Build.props` is the version number. The app and the build folder add the commit, and "modified" when the working tree is not clean. This works in any `dotnet build`, and falls back to the plain number outside a git checkout. A release is published from a tag `vVERSION` that equals it ([releases.md](releases.md)).

## Kinds of build

A build is a development build unless `scripts/package.ps1` marked it as a release (the MSBuild property `SwitchyardRelease`, set only without `-AllowDirty`, `-TrialFeed` and `-TrialKey`). A marked build is a release only when it runs from an installation. A development build has its own data folder (`ZeusApps.Git.Development`), the title "Switchyard (development build)" and the badged icon (`switchyard-dev.ico` and `.png`). A package made with `-AllowDirty` or for a trial feed is a development build: smoke-test it with `./scripts/smoke-package.ps1 -Package <the ZIP> -ExpectedKind development`. Windows caches program-file icons, so Explorer may keep showing the old icon of a rebuilt program; the window and the taskbar take theirs from the running app.

## Trying updates

Automated tests use a feed that answers from memory (`FakeFeed` in the .NET tests); none of them reaches a network. To see an update happen in real windows, build a **trial package**: the app is built to look for updates at a feed on this computer and to trust a throwaway key. A release build has no setting for this; only `scripts/package.ps1 -TrialFeed <http://127.0.0.1:PORT> -TrialKey <public key PEM>` (the MSBuild properties `SwitchyardTrialFeed` and `SwitchyardTrialKey`) compiles it in, and it accepts only a plain `http` loopback address (`127.0.0.1`, `localhost`, `[::1]`) with a port. Such a build says "trial feed" next to its version in the status bar, its description says `trialFeed`, and neither `Validate` nor `Release` will publish it (`scripts/assert-release-description.ps1` reads the description, not the switches). A trial package needs `-OutputDirectory`, so it never lands among the real ones.

A trial package may take `-Version` other than the one in `Directory.Build.props` (the script passes `-p:Version=...` to the build); this is allowed only together with a trial feed, so that one tree builds 0.1.0, 0.1.1 and 0.1.2 without editing any file. Every step below uses temporary folders, never the default data folder, `%LOCALAPPDATA%\Programs` or the real Start menu, and never touches a Switchyard that you are using. A trial package is a development build, so without `--data-dir` it would use the development data folder, not the installed app's.

~~~powershell
$t = Join-Path ([IO.Path]::GetTempPath()) "switchyard-trial-$([guid]::NewGuid().ToString('N'))"; New-Item -ItemType Directory $t | Out-Null
# 1. A throwaway key pair; the private half never leaves this folder.
$k = [Security.Cryptography.ECDsa]::Create([Security.Cryptography.ECCurve]::CreateFromFriendlyName('nistP256'))
[IO.File]::WriteAllText("$t/priv.pem", $k.ExportPkcs8PrivateKeyPem()); [IO.File]::WriteAllText("$t/pub.pem", $k.ExportSubjectPublicKeyInfoPem())
# 2. Two packages from this tree (0.1.2 is made later, for the fallback). -AllowDirty because the tree is usually not committed.
$feed = 'http://127.0.0.1:5871'
foreach ($v in '0.1.0', '0.1.1') { ./scripts/package.ps1 -Version $v -AllowDirty -OutputDirectory "$t/pkg" -TrialFeed $feed -TrialKey "$t/pub.pem" }
# 3. The feed folder holds 0.1.1, signed with the trial key. Install 0.1.0, not 0.1.1.
./scripts/sign-trial-release.ps1 -Package "$t/pkg/switchyard-0.1.1-win-x64.zip" -PrivateKey "$t/priv.pem" -FeedFolder "$t/feed"
# 4. Serve it (loopback only; Ctrl+C or -ForSeconds stops it). Run this in a second terminal.
./scripts/serve-trial-feed.ps1 -Folder "$t/feed" -Port 5871
# 5. Install 0.1.0 and start it, with a disposable data folder and Start menu.
Expand-Archive "$t/pkg/switchyard-0.1.0-win-x64.zip" "$t/install"
& "$t/install/switchyard.exe" --data-dir "$t/data" --start-menu "$t/menu"
~~~

In the window (it opens without a repository; to open one, start `$t/install/switchyard.exe` a second time with the folder and the same `--data-dir`, which hands the folder to the running window, or use Open repository): the status bar says `Version 0.1.0 (trial feed)` and "development build", and within a moment the update panel offers 0.1.1 (the first check runs at once). Then:

1. **Offer and install.** Click "Update 0.1.1 available" in the status bar, then "Install update". The download is too fast to see on loopback (about a second); the panel goes to "ready" at once; `$t/install/versions/0.1.1/` exists and `current.json` names 0.1.1 as `version` and 0.1.0 as `previous`, with `pending` set.
2. **At next start (Later).** Choose "At next start" and keep working; nothing restarts. Close the window and start `$t/install/switchyard.exe` again with the same arguments: it starts 0.1.1, because the selection was already written.
3. **Restart now.** To see the other path, repeat from step 5 with a fresh `$t/install` and `$t/data`, and choose Restart now instead: the window closes, the launcher starts 0.1.1 in a new window, and `pending` clears once its page has loaded.
4. **Fallback.** With 0.1.1 running, package 0.1.2 the same way and sign it into the feed folder (the feed always offers the highest version in it). 0.1.1 does not offer it by itself, because its daily check has already run; choose Check for updates (command panel, Ctrl+P) and the panel offers it. Install it, which stages `$t/install/versions/0.1.2/`. Before choosing Restart now, empty `$t/install/versions/0.1.2/switchyard.exe` by hand, so that it cannot start. Restart now: the launcher cannot run 0.1.2, selects 0.1.1 again and starts it, and 0.1.1 says "Update to 0.1.2 failed and was undone" once in the status bar. A later check for updates says that 0.1.2 failed to start and was undone instead of offering it again; only a newer version is offered. To try a missing program instead of an empty one, delete `switchyard.exe` or `release.json` of 0.1.2: it is undone the same way.

Stop the feed, close your windows by their own close button (or by process id for the ones you started), and delete `$t` by its exact path.

## Code conventions

- Style comes from `.editorconfig` (LF line endings, warnings as errors). Run the formatter before you hand over.
- Projects keep to the dependencies in [architecture.md](architecture.md). Platform-specific code stays in the window host and small adapters.
- Git is run through the process runner with an argument list, never a shell string.

### Interface

- Angular standalone components with signals and SCSS. No component library and no web fonts. Icons are inline SVG, only where they help.
- Every component has its own folder with `.ts`, `.html` and `.scss` files, and its unit spec next to it when it has logic of its own.
- Container components inject `AppStore` and call its methods. Presentational components (`shared/`, and parts of `layout/`) use only `input()` and `output()`. The root component only arranges areas.
- State that one component needs alone (an open menu, a drag in progress) stays in that component.
- Shared state is NgRx SignalStore: one `with-*` feature per concern in `state/`, composed in `AppStore`. State is protected; derived values are `computed`. HTTP and the live connection live in `core/` services that features call, never in components.
- A failing part shows its own state and does not block the others.
- Sizes and control styles come from `ui/src/styles/_controls.scss` (size properties and button, switch group and heading mixins); do not set a new font size, height or corner radius in a component when one of them fits.
- Colors come from the tokens in `ui/src/styles/_tokens.scss`. Text must keep a contrast of 4.5:1 in Switchyard's two themes and in every color theme (unit tests check it). A text color that is drawn on a new kind of background goes into the table in `ui/src/app/core/themes/color-pairs.ts` first, and no text color has an opacity of its own. Keyboard focus must stay visible.
- Color themes come from the highlighter's package. The package supplies the list directly. The interface build also maps each theme to its startup page color. Choose a theme in the command panel (the palette button) to look at it; `ui/e2e/theme-screenshots.spec.ts` takes pictures of eight themes when `SWITCHYARD_SCREENSHOT_DIR` names a folder.
- Empty states say what is true. Do not add buttons for features that do not exist yet, and no placeholder data.

## Tests

- One test per behavior, at the lowest layer that shows it. Test git with real git in a temporary repository that sets its own identity and ignores global and system configuration.
- Store features have unit tests with fake services. Browser tests cover what a user sees; they may intercept requests for states that are hard to produce (git missing), but use the real backend where practical.
- No wall-clock budgets: inject a clock. Only the smoke test starts the real window.
- Never run tests against your own repositories, and never against the default data folder.
- A browser test that writes (stage, discard, commit) uses `Sandbox` from `ui/e2e/repository.ts` for its repositories, and `ui/e2e/app.ts` gives the backend its own git configuration (identity, `core.autocrlf=false`, no system file). Do not point either at a repository the test did not create. Picture specs (`*-screenshots.spec.ts`) write only when `SWITCHYARD_SCREENSHOT_DIR` names a folder.

The browser tests run on a quarter of the logical processors (`os.availableParallelism() / 4`, at least one worker; that is about half of the cores with hyper-threading, 6 workers on a 12-core, 24-thread machine, where 12 workers were slower and made timing-sensitive tests fail). Each worker has its own backend, data folder, fake AI clients and temporary repositories, so workers share nothing. Set `SWITCHYARD_E2E_WORKERS=1` to run one test at a time, for example to debug a failure: in PowerShell, `$env:SWITCHYARD_E2E_WORKERS = 1; npx playwright test file-icons`. The heavy tests (20,000-file lists, large Markdown diffs) are marked `test.slow()` or have their own timeout, because they take longer when workers share the processor.

Set `SWITCHYARD_E2E_CPU_THROTTLE` to a number above 1 to run the browser tests under load: it slows every Chromium page down by that factor (`Emulation.setCPUThrottlingRate`), so a test that only passes on a fast machine fails. A value of 6 is about the speed of the slower GitHub Windows runner. It is off by default and has no effect in WebKit. For example, in PowerShell: `$env:SWITCHYARD_E2E_CPU_THROTTLE = 6; npm run test:e2e`.

Set `SWITCHYARD_BROWSER=webkit` to run the browser tests in WebKit instead of Edge on any system (on macOS it is the default). On Windows that is WebKit for Windows, a check of the engine only and not of macOS; install it once with `npx playwright install webkit` in `ui/`. For example, in PowerShell: `$env:SWITCHYARD_BROWSER = "webkit"; npx playwright test file-icons`. `SWITCHYARD_BROWSER_CHANNEL` names another installed Chromium channel in place of `msedge`.

## README pictures

`docs/images/readme/` holds the eight pictures of the README: the graph, a side-by-side code diff, a rendered Markdown diff and the working tree with a drafted message, each in light and dark (`<view>-<light|dark>.png`). `./scripts/readme-screenshots.ps1` builds the Release app and runs `ui/e2e/readme-screenshots.spec.ts`, which writes them only when `SWITCHYARD_SCREENSHOT_DIR` names a folder (the script sets it). They show the interface of the browser-test harness without a window frame, 1280 x 800 at device scale 2 (the script takes them again at scale 1 when the eight files total more than 4 MB), with the default themes. The spec builds the demo repository of `createReadmeDemoRepository` in `ui/e2e/repository.ts` in a temporary folder: made-up authors at `example.test`, and one commit with a `Claude <noreply@anthropic.com>` co-author, which shows the built-in mark. It uses a disposable data folder and the fake AI client, and never a real repository or the default data folder.

Nothing leaves the machine during the capture. The browser may reach only the backend (any other request is refused and fails the spec). The backend fetches an author picture only when the page asks it at `/api/avatars/lookup`, so the spec answers that request itself with no picture for every email but Claude's, which the backend answers with its built-in mark and no outside request. Take the pictures again when the look of the app changes, on Windows, and read each one for paths, names and addresses before committing them.

## Continuous integration

`.github/workflows/validate.yml` runs on every push to any branch except a `mac-probe/**` branch (see "Mac probe" below), on Windows and macOS: locked restore, build, .NET and interface tests, browser tests and the smoke test. Only Windows checks the formatting. The first runs passed on both systems, and the macOS window check ran without being refused. Windows also runs `build.ps1` and smoke-tests the built folder (the folder directly under `artifacts/`, not `artifacts/releases/`, whose top is the launcher), then runs `package.ps1` without `-AllowDirty` (for a tag `vX.Y.Z`, for version X.Y.Z; otherwise for `Directory.Build.props`), smoke-tests the package through its launcher with `smoke-package.ps1`, and uploads it as the `windows-release` artifact. The workflow also runs when `release.yml` calls it (`workflow_call`); `release.yml` publishes that package for a tag `v*` ([releases.md](releases.md)). macOS also runs `scripts/macos-window-check.ps1` (window on the screen, and one key press that the page must report). Logs and Playwright output are uploaded when a job fails. Each browser spec runs once, so a spec that fails fails its job.

### Mac probe

A Mac probe runs a few browser specs in WebKit on the hosted Mac in about a quarter of the time of a full Validate. Use it to check a fix for a Mac failure before the merge. `workflow_dispatch` cannot do this, because it starts only workflows that exist on the default branch.

To start one:

1. List the specs in `ui/e2e/mac-probe.txt`, one path relative to `ui/` per line (for example `e2e/overlays.spec.ts`). Blank lines and lines that start with `#` are ignored.
2. Push a branch named `mac-probe/<change>` that has the list. Validate does not run for such a branch; `.github/workflows/mac-probe.yml` does.

The workflow fails with a message when the list is missing, has no spec, or names a file that does not exist. Its build and WebKit install are the same as in Validate's macOS job, with 2 workers. It uploads the Playwright report and `ui/test-results` as `mac-probe-logs`, also when the specs pass. A green probe proves the hosted Mac only, not a real Mac. Delete a probe branch on GitHub when its change closes.
