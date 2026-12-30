# Analysis report: edge-tab-registration-off / analysis-001

## Review target

- Reviewer / role: analysis-001 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-29 22:20 UTC
- Change root / assignment: `openspec/changes/edge-tab-registration-off` / analysis-001
- Task and requirement references: tasks 1.1 to 1.6 in [tasks.md](../tasks.md); design D1 and D2 in [design.md](../design.md); [the delta spec](../specs/local-checks/spec.md)
- Scope and relevant neighboring paths: `ui/playwright.config.ts`, `ui/e2e/edge-tab-registration.ts`, `ui/e2e/sticky-group-headers.spec.ts` line 144, the note in `docs/development.md` (line 442). Neighbors: `ui/e2e/app.ts`, all `test.use` calls in `ui/e2e`, `.github/workflows/validate.yml`, the installed Playwright 1.64.1
- Baseline commit: 61d7a12
- Implementation identity: `head=7b7ffa0 baseline=61d7a12 files=4 diff=3ab59bb8ad46 untracked=1/cd0d74833042` (tracked diff SHA-256 `3ab59bb8ad46ed7738626b7ce61d803d6d085a25b292b55c86b1c8bdf7a33904`; helper file SHA-256 `aeeb9852d851b384f06aa22adeb94c6783cab8c0808d68efabbc13ff3ab36dc2`)
- Before/after identity: the same summary line and hashes before and after. No unexpected change
- Prior reports / rechecked findings: none

## Analysis performed

All results come from reading the source and the developer's evidence. I ran no test and started no browser. "Playwright" means the installed 1.64.1 in `ui/node_modules`.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| The user's limits | Read the diff | The condition is Windows, not WebKit, an `msedge` channel, and headless. No name of Playwright's list is in the repository. `ignoreDefaultArgs` is a list with one entry. The reason is in the helper's comment | All limits are met |
| Size | Looked for a smaller form | `args` alone drops Playwright's list. A worker loads the configuration file again, so a change that the global setup makes to the configuration object does not reach it; an environment variable is needed. I found no public call that gives the default arguments without a start | No smaller form keeps all the limits. `ignoreDefaultArgs` could go without a change in effect, because the last switch wins, but the delta spec asks for one switch. Keep it |
| Order: global setup, then workers | Playwright `runner/index.js`: `runAllTestsWithConfig`, `createGlobalSetupTasks` | The global setup runs before the test files load and before a worker starts | Sound |
| Environment | `runner/index.js`: `startRunner` | A worker is started with a copy of the runner's `process.env` at that time | Sound |
| Exact-match removal | `playwright-core/lib/coreBundle.js`: `_prepareToLaunch` | The filter compares whole strings. The project's `args` come after the default ones. If the match ever fails, Edge gets two switches and the last one still holds both lists | Sound, and a miss is harmless |
| The first start has `--enable-automation` | `coreBundle.js`: `chromiumSwitches`, `_innerDefaultArgs` | The list is a constant. It does not depend on `args`, the channel or headless. Playwright's protocol types say that the command line is given only with this switch | Sound. The test browsers do not get the switch (`command-line-after.txt`) |
| `TEST_WORKER_INDEX` | `worker/workerProcessEntry.js`; [missing-value.txt](evidence/dev-001/missing-value.txt) | The worker sets it in its constructor, before it loads the configuration. The separate loader process does not set it, so `--list` and UI mode do not fail | Sound. Keep the check: it is what fails loudly if Playwright changes the order or the environment |
| Playwright update | Read each step | Loud: no switch or more than one, no command line, a changed order. No effect: new or removed names in the list | Good |
| Edge update | Read each step | Loud: Edge no longer gives its command line. Silent: Edge renames or drops the feature, or stops honoring the last switch | The renamed feature is an accepted risk in the design, and the guide says how to see it |
| `--headed` and `--debug` | `cli/testActions.js`: `overridesFromOptions` | Both set `use.headless` to false in the resolved project, which the setup step reads | Correct |
| `PWDEBUG` | `coreBundle.js`: `debugMode`, `_validateLaunchOptions` | `PWDEBUG=1` alone makes the browser visible without a change of `use.headless`, so the extra check is needed. `console`, `0` and `false` leave it headless, but the helper treats them as visible, so such a run leaks | Known limitation, no code: nothing in the repository uses these values |
| UI mode | `runner/index.js`: `runGlobalSetup`, `_innerRunTests` | The setup step runs once and the visible or headless choice comes with each run. A run switched to visible keeps the feature off, which is harmless. With `--ui --headed`, a later headless run leaks | Known limitation, no code |
| A spec with its own `launchOptions` | Search of `ui/e2e` and of its history | One spec sets it, from one commit. No spec starts a browser itself. The new line keeps the project's options, and [dev-002](evidence/dev-002/measurement.txt) measured no growth | A guard is not worth it. A repeat costs the pages of one file (54 GDI objects here), and the guide has the rule and the example. A guard in `app.ts` would also miss `measure-graph.spec.ts` and `file-icon-rules.spec.ts`, which do not use its `test` |
| Duplication and leftovers | Read the diff | The channel default is in one place. Nothing older became unused | Nothing to remove |
| Guide note | Compared with the code and the evidence | The feature, the file, the time, the exceptions and the rule for specs match | Correct. It holds what task 1.6 and the design ask for, plus the rule for specs, which is needed |
| Architecture | Profile "Layout" | Test infrastructure only. macOS and WebKit take the earlier path | No drift in the code; the planning text differs, see ANALYSIS-001 |
| Performance | dev-001 evidence | The first start takes 611 to 650 ms, once per run | Accepted in the design. I measured nothing |

## Findings

### ANALYSIS-001: The design says that every spec gets the setting, and one did not

- Severity: suggestion
- Related task / requirement: design D1; proposal "Impact"; task 1.4
- Locations: `openspec/changes/edge-tab-registration-off/design.md`, D1; `openspec/changes/edge-tab-registration-off/proposal.md`, "Impact"
- Observation: D1 puts the setting in the configuration "so that every spec gets it". That is not true for a spec that sets its own `launchOptions`: the spec's value replaces the project's. dev-001 measured this in `sticky-group-headers.spec.ts` (9 proxies, +54 GDI). The fix changed that spec, but "Impact" does not name it, and the risks do not name the case. The archived plan would contradict the code and the guide.
- Proposed improvement and benefit: the PM corrects D1 in one sentence (a spec that sets `launchOptions` must keep the project's) and adds the spec file to "Impact". A later reader then does not trust a wrong rule. No code changes.
- Behavior-preservation risks: none; planning text only.
- Evidence type: source observation, and the developer's measurement in [dev-001](evidence/dev-001/measurement.txt), part C
- Verification / measurement plan: read the two passages again against `ui/e2e/sticky-group-headers.spec.ts` line 144
- Relationship: none

## Re-verification

None. This is the first analysis.

## Assessment and limitations

The change is about as small as the user's limits allow, and its assumptions hold in the installed Playwright. Most breaks at an update stop the run with a message. I recommend no change to the code or to the guide.

- Not performed: any test run, any browser start, a new measurement of Explorer, a run in UI mode, with `--headed` or with `PWDEBUG`. Those results come from Playwright's source.
- I relied on the given fact that Edge honors only the last `--disable-features` switch.
- The Windows job of Validate runs the full browser suite in the hosted machine's Edge, so it runs the new setup step too, possibly with another Edge version. If the step cannot read the switch there, all browser tests of that job fail with its message. That job has not run on this change yet. It does not measure Explorer, so it does not see a returned leak.
- Unexpected writes: none. This report is the only file that I wrote.
- Decision needed: the PM triages ANALYSIS-001.
