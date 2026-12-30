# Analysis report: release-without-macos / 1 (final, light)

Result: the design is sound and is the simplest one that is safe with what GitHub documents. No critical finding, no warning, two suggestions about documents.

## Review target

- Reviewer / role: Analysis 1 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 (from the ledger, not observed again) / subagent, reads only / claude-opus-5-6
- Date: 2026-12-30 23:10 UTC
- Change root / assignment: `openspec/changes/release-without-macos` / Analysis 1
- Task and requirement references: tasks 1.1 to 1.3 of [tasks.md](../tasks.md); D1 and D2 of [design.md](../design.md); "Publishing from a tag" in [the spec delta](../specs/release-publishing/spec.md)
- Scope: `.github/workflows/validate.yml`, `.github/workflows/release.yml`, `docs/releases.md`, `README.md`. Neighbours read: `.github/workflows/mac-probe.yml` (its triggers), and the lines of `docs/`, `.agents/` and `openspec/specs/` that a search for Validate, "every push" and macOS with release found
- Baseline commit: `3a953b5`
- Identity before: `head=6496c93 baseline=3a953b5 files=4 diff=1fe772485d1f untracked=0/e3b0c44298fc`
- Identity after: `head=6496c93 baseline=3a953b5 files=4 diff=1fe772485d1f untracked=0/e3b0c44298fc`. Same as before, and as expected
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method | Outcome |
| --- | --- | --- |
| Conditions of the two jobs | Read the diff and both workflows; compared with GitHub's documentation | Sound; see answers 1 and 2 |
| Simplification | Compared simpler forms and the rejected alternative | None is simpler with the same guarantees; see answers 2 and 4 |
| Documents | Read the changed sentences; searched for other sentences on the same rule | ANALYSIS-001, ANALYSIS-002 |
| Performance | Not applicable | |
| Run on GitHub, YAML parse | Not performed: this review only reads | The next version tag is the proof (D2) |

GitHub pages used, under `docs.github.com/en/actions/`. They were read through a tool that extracts passages, not in full:

- **[S]** `reference/workflows-and-actions/workflow-syntax`
- **[C]** `reference/workflows-and-actions/contexts`
- **[E]** `reference/workflows-and-actions/expressions`
- **[R]** `reference/workflows-and-actions/reusing-workflow-configurations`
- **[J]** `how-tos/write-workflows/choose-when-workflows-run/control-jobs-with-conditions`

Also read: issue 2205 of `actions/runner`. It holds reports of users, not documentation.

## Answers

### 1. The condition on the `macos` job

It is the right condition in the right place.

| Run | `github.ref_type` | `macos` job |
| --- | --- | --- |
| Push to a branch | `branch` | runs |
| Call from `release.yml` for a tag `v*` | `tag` | skipped |
| Push to a `mac-probe/**` branch | Validate does not start | none, as before |

- The only values are `branch` and `tag` [C]. In a called workflow the `github` context is the one of the caller [R].
- A tag does not start Validate by its own `push` trigger, because that trigger has only a branch filter [S].
- I found no case that skips the Mac job by mistake or runs it for a tag.
- The "Release package" step of the same file already decides by `github.ref_type`, so the change adds no second mechanism.

### 2. The condition on the `publish` job

It is sound and minimal.

- `needs.validate.result` is `success`, `failure`, `cancelled` or `skipped` [C]. The condition accepts only `success`, so `publish` cannot start after a failed, cancelled or skipped Validate.
- `!cancelled()` is needed. Without a status function GitHub adds `success()` to the condition [E]. That is the check that a skipped job before it may turn false. The comparison alone would therefore keep the risk that this condition removes.
- `!cancelled()` also stops `publish` when the run is cancelled after Validate succeeded. `always()` would not, so it is worse here.
- `!cancelled() && !failure()` is not better: it would accept a skipped Validate.
- No condition at all is simpler, but it is safe only if a skip inside a called workflow does not reach the caller's next job. The documentation does not settle that. It says that a skip applies to the whole chain of dependent jobs [S], and issue 2205 has reports of this with called workflows.

**Hypothesis:** the result of the call is `success` when `windows` passed and `macos` was skipped. The documentation says that a skipped job reports its status as "Success" [J], but no page that I read names the result of the call. If the hypothesis is false, `publish` does not start and nothing is published. The fault is on the safe side.

### 3. The two comments

Both say why, briefly and truly. The comment in `release.yml` says "could", which fits what is known. It does not say that `!cancelled()` is the part that removes the implicit `success()`. This is a note, not a finding.

### 4. The rejected alternative

The rejection is right. An input needs a declaration, a value in `release.yml` and a condition on the job, for a fact that the context already holds. It would also skip the Mac job, so `publish` would need its own condition all the same. The reason in D1 ("text in two files") is now weaker, because the chosen design also touches two files, but the conclusion holds.

### 5. The changed sentences

I found no wrong sentence. `docs/releases.md` says one thing twice (ANALYSIS-001).

## Findings

### ANALYSIS-001: `docs/releases.md` says twice that a tag runs the Windows checks only

- Severity: suggestion
- Related task / requirement: 1.2
- Locations: `docs/releases.md:3` and `docs/releases.md:76` (step 4 of the checklist)
- Observation: the first paragraph says that a tag runs the Windows checks of Validate. Step 4 says it again. The last sentence of step 4, on a push to a branch, repeats `docs/development.md:452` and is not a step of a release.
- Proposed improvement and benefit: remove the last sentence of step 4. Keep the sentence before it, because it holds the reason. One sentence less to keep true.
- Behavior-preservation risks: none. `docs/development.md` keeps the fact.
- Evidence type: source observation
- Verification: read step 4 after the edit.

### ANALYSIS-002: the description of Validate does not say that a tag skips the macOS job

- Severity: suggestion
- Related task / requirement: 1.2
- Locations: `docs/development.md:452`; the same idea in `docs/roadmaps/macos-checklist.md:51`
- Observation: `docs/development.md` describes Validate on Windows and macOS, then says that the workflow "also runs when `release.yml` calls it". A reader concludes that the call runs both jobs. That was true before this change. The checklist says "on every push", the words that this change corrected in `README.md`.
- Proposed improvement and benefit: in `docs/development.md`, add to the sentence on the call that it runs the Windows job only. In the checklist, write "every push to a branch".
- Behavior-preservation risks: none. Both files are outside the permitted paths of the brief, so the orchestrator must widen them or make the edit.
- Evidence type: source observation
- Verification: search `docs/` for "every push" and "workflow_call".

## Re-verification

None assigned.

## Assessment and limitations

- Verdict: accept. The rule that only a successful Validate leads to a release is not weakened. What Validate checks for a tag is smaller, as the user decided.
- Not verified: the path of a tag on GitHub, and the hypothesis in answer 2. D2 covers both.
- No unexpected writes. No decision is needed beyond the triage of the two suggestions.
