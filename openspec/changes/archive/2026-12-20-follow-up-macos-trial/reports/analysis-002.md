# Analysis report: follow-up-macos-trial / Analysis 2

## Review target

- Reviewer / role: code-analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code (Agent SDK subagent; client version not exposed to the agent) / auto mode / `claude-opus-5-5`
- Date: 2026-12-19T23:00Z
- Change root / assignment: `openspec/changes/follow-up-macos-trial`, Analysis 2 (fix tier: recheck after Build 3)
- Task and requirement references: tasks 2.2, 2.3, 3.1, 5.3; [commit-message-drafts](../specs/commit-message-drafts/spec.md) (Finding the clients), [development-builds](../specs/development-builds/spec.md) (Local macOS app, Restore on a Mac); design decisions 1, 3, 4
- Scope and relevant neighboring paths: changed this round: `ui/package.json`, `ui/package-lock.json`, `ui/src/app/state/with-drafts.ts`, `ui/src/app/state/with-drafts.spec.ts`, `scripts/build-macos-app.sh`, `docs/development.md`, `docs/architecture.md`; regression neighbors: `ui/src/app/state/app.store.ts` (the caller), `ui/e2e/draft-after-sign-in.spec.ts`
- Baseline commit: `05cef39`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline 05cef39 -Paths src ui tests scripts README.md docs global.json` → `head=05cef39 baseline=05cef39 files=17 diff=b8e1c5694f47 untracked=3/17072b034456` (matches the assignment)
- Before/after identity: after the analysis, the same command gave `head=05cef39 baseline=05cef39 files=17 diff=b8e1c5694f47 untracked=3/17072b034456`. Identical; no unexpected mutation.
- Prior reports / rechecked findings: [Analysis 1](analysis-001.md): ANALYSIS-001, 002, 003, 004, 008; developer claims from "Build 3" in the [ledger](findings.md)

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Lock: no version moved | Node script that compares every `packages` entry of `git show 05cef39:ui/package-lock.json` with the working lock (version, resolved, integrity, optional, peer, dev) | Added: `node_modules/@emnapi/core`, `node_modules/@emnapi/runtime` (1.11.3); root `devDependencies` gains the two exact pins; the only other change is `@emnapi/wasi-threads` losing `optional: true` (now under a direct dev dependency). No version, URL or integrity changed. | Verified |
| Lock: Windows rewrite keeps the entries | Fresh disposable copies of `ui/package.json` and the lock in the session scratch folder; npm 11.6.2, Node 24.13.0, below-normal priority: `npm install --package-lock-only --ignore-scripts`, the same with `--os=darwin --cpu=arm64`, and `npm ci --dry-run --os=darwin --cpu=arm64` | Both rewrites exit 0 and leave the lock byte-identical to the committed one (SHA-256 equal). The darwin dry run passes (550 packages). | Verified (measured on Windows; the Mac `npm ci` stays a tester item) |
| Trailing look: tests fail without it | Disposable copy of the tracked `ui/` files in the scratch folder, with `node_modules` linked to the real one (link removed afterwards); `npx ng test --watch=false --include src/app/state/with-drafts.spec.ts`, first unchanged, then with both deferrals removed (the `looking` branch returns without `returnedDuringLook = true`; the `wait > 0` branch returns without the timer) | Unchanged: 20/20 passed. Mutated: 2 failed, 18 passed: "looks at most once in 10 seconds, and a return inside the interval looks once when it is over" and "looks again once when a return came during a look and Draft is still unavailable". | The developer's claim holds |
| Trailing look: timers, double looks, Draft available | Read `with-drafts.ts` lines 76–125 and the spec | At most one pending timer (`trailingLook ??=`); the timer clears its handle before calling the check again. A return during any look (including the ones started by choosing a client or by a failed draft) sets one flag, which the end of that look turns into one check; that check either looks (when the look took at least 10 s) or joins the single timer. Traced overlaps (a timer pending plus a return during another look) give one look, at 10 s after the most recent look started. While Draft is available the check returns before any look and clears a pending timer; a timer that fires after Draft became available finds it available and does nothing. The store lives as long as the app, so the single timer is not a leak; the spec's fake timers are dropped by `vi.useRealTimers()` in `afterEach`. Exceptions: `loadDraftClients` catches the service's errors, so the `void` calls cannot reject. | No timer leak, no double look, no look while Draft is available |
| One clock | Read `with-drafts.ts`, the spec, `app.store.ts` | `lastLookAt` and `wait` both use `Date.now()`; `recheckDraftClients` and `loadDraftClients` lost their time parameters; the spec drives time with `vi.useFakeTimers()` / `advanceTimersByTimeAsync`. `app.store.ts` still calls `store.recheckDraftClients()` with no argument. | Verified |
| One client rule | Read `with-drafts.ts` lines 18–39 | `clientReason` holds the rule once; `draftReason` keeps its order (stage check, then "Looking for the AI clients." while null, then the client rule); `clientsNeedUser` is `clients !== null && clientReason(clients) !== null`, which is true in exactly the same states as before. | Verified |
| Script | Read `scripts/build-macos-app.sh` lines 48–57, 102–124; `bash -n` | `refuse_while_running` (lines 49–54) runs before `dotnet restore` (line 56) and again first in the install block (line 103), before `rm -rf "$incoming" "$previous"` (line 107). `exit 1` in a function ends the script (no subshell). Syntax OK. | Verified; `shellcheck` not installed |
| Docs | Read `docs/development.md` line 15, `docs/architecture.md` lines 52, 123–125, 379, 396, 417 | The restore line says why the two packages are listed. Architecture: activation tried on a real Mac, the Dock icon from `switchyard.png` through `ObjectiveCRuntime`, a "macOS menu bar" paragraph matching `MacMenu`, and the stale "not tried by hand" lines updated. | Verified |
| Interface unit tests | `npm test` in `ui/`, below-normal priority | Boundary check and node tests: 13 passed; Vitest: 47 files, 757/757 passed | passed |
| Affected browser specs | `npx playwright test draft-after-sign-in commit-message-drafts --reporter=line`, Edge, `SWITCHYARD_E2E_WORKERS=2`, below-normal priority | 35 passed, 6 skipped (41), 2.5 min | passed |

## Findings

**No findings.** No new finding IDs were used (ANALYSIS-021..030 are unused). As this is a recheck, no new suggestions are raised.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `head=05cef39 … files=17 diff=b8e1c5694f47 untracked=3/17072b034456` | Exact devDependencies `@emnapi/core` and `@emnapi/runtime` 1.11.3 (`ui/package.json` lines 27–28); no version moved (entry-by-entry comparison); a Windows lock rewrite, with or without the darwin flags, is byte-identical and keeps both entries; the darwin dry run passes; the reason is recorded in `docs/development.md` line 15. That the entries fix `npm ci` on a Mac remains the tester's checklist item. | verified |
| ANALYSIS-002 | same | `refuse_while_running` runs before the build and right before the swap (lines 56, 103). The side note on an interrupted swap (only `.old` left, deleted by the next run at line 107) was offered as an optional known limitation and is not recorded; it concerns a bundle that can be rebuilt. | verified |
| ANALYSIS-003 | same | Trailing look after a return during a look or inside the 10 s limit; one clock; the two tests that cover the deferral fail when it is removed (measured in a scratch copy); no timer leak, no double look, no look while Draft is available (by tracing). | verified |
| ANALYSIS-004 | same | `clientReason` is the one rule behind `draftReason` and `clientsNeedUser`; same states as before; unit tests 757/757. | verified |
| ANALYSIS-008 | same | `docs/architecture.md` lines 52, 123–125, 379, 396 and 417 now match the code and the trial. | verified |

## Assessment and limitations

All five assigned findings are fixed, and the touched code shows no regression: interface unit tests 757/757, and the two affected browser specs pass in Edge (35 passed, 6 skipped). The lock fix holds against a Windows rewrite (measured). The trailing look is covered by tests that fail without it (measured by mutation in a disposable copy). The orchestrator may ignore one observation: the `clearTimeout` branch at `with-drafts.ts` line 108 changes nothing in practice, because a timer that fires while Draft is available already does nothing. It is two lines and harmless.

Not performed: WebKit for Windows, the full browser suite, the .NET build and tests (no .NET source changed this round), `shellcheck` (not installed), any Mac run. Writes: this report only in the repository; the npm probes and the mutated `ui/` copy are in the session scratch folder outside the repository, and the linked `node_modules` there was removed (the link only, checked afterwards that the real `ui/node_modules` is intact). `D:\qa1-tmp` was not touched. Identity before and after matches. Triage and ledger status belong to the orchestrator.
