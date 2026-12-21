# Analysis report: adopt-crew / analysis-final-1

## Review target

- Reviewer / role: code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code, Agent SDK subagent, auto mode / version not shown to the subagent (the ledger records 2.1.353) / `claude-opus-5-5`, effort high (role default)
- Date: 2026-12-21
- Change root / assignment: `openspec/changes/adopt-crew` / `analysis-final-1`, final review of the finished change
- Task and requirement references: tasks 1.2 to 4.2 ([tasks.md](../tasks.md)); design decisions 3, 4 and 5 ([design.md](../design.md)); the User decisions of [ledger.md](ledger.md) (task 2.2: CMP rows and settings)
- Scope and relevant neighboring paths: `.agents/profile.md`, `AGENTS.md`, `.claude/settings.json`, `docs/development.md`, `openspec/config.yaml`, the removed files, `.agents/skills/` and `.claude/skills/`. Read for context: `docs/roadmaps/v1.md` ("Shared decisions"), `docs/roadmaps/macos-checklist.md`, `.github/workflows/validate.yml`, `scripts/review-identity.ps1`. Crew at `main` (`2b31366`), read only: `roles/developer.md`, `roles/qa.md`, `roles/pm.md`, `roles/workflow.md`, `templates/profile.md`, `docs/how-to.md`.
- Baseline commit: `d3f2782`
- Implementation identity: `pwsh -NoProfile -File ./scripts/review-identity.ps1 -Baseline d3f2782 -Paths .agents .claude .codex AGENTS.md docs openspec/config.yaml` -> `Summary: head=d3f2782 baseline=d3f2782 files=68 diff=f37fd618f7d0 untracked=9/857478a36729`
- Before/after identity: after the analysis, the same command gives `Summary: head=d3f2782 baseline=d3f2782 files=68 diff=f37fd618f7d0 untracked=9/857478a36729`. The two are equal. This run wrote only this report, which is outside the identity paths.
- Prior reports / rechecked findings: [comparison.md](comparison.md) (run `compare-1`, the same role; the source of the profile text). No rechecks.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Architecture: profile against Crew's roles | Read each profile section against the sections each Crew role reads (`roles/developer.md` L24-26, `roles/qa.md` L20-23, `roles/code-analyzer.md`, `roles/pm.md` L11-12, L31, L45, L62, `roles/workflow.md` L36, L53-55, `templates/profile.md` L5, L22, L51) | Specialist rules are in Commands, Layout, Scope of robustness, Tests and Safety. Product rules hold only PM rules (roadmap, follow-up list, macOS checklist, gate B) | Passed, except ANALYSIS-001 (the full browser suite sits inside the "Interface tests" entry) |
| Architecture: user's flow (CMP-007, `review`) | Compared profile L14-17 with Crew `roles/developer.md` L26 and `templates/profile.md` L5, L22; compared the `review` value with `roles/workflow.md` L53-57 and L130 | `review` `{ "groups": [], "final": ["qa", "code-analyzer"], "fixRounds": 2 }` is valid: `final` names `qa`, `fixRounds` is in 1-5, and rechecks still go to the reporting role. The browser suite rule depends on a reading that Crew's rules do not give | ANALYSIS-001; `review` passed |
| Architecture: platforms setting | Compared the `platforms` check names with the profile's Commands and Tests, `docs/development.md` L151 and `docs/roadmaps/v1.md` L183 | "window check" is named nowhere in the profile; "interface tests" on macOS includes browser specs by the profile's own entry, but the macOS browser tests do not block until step 8b | ANALYSIS-002 |
| Duplication | Compared profile Product, Layout and Tests with `AGENTS.md`, the "Shared decisions" of `docs/roadmaps/v1.md`, `docs/development.md` and Crew's `roles/qa.md` L20 | Layout L29-30 and Tests L65 restate `AGENTS.md` L7, L13 and shared decisions 1 and 9, while Layout L31 says not to restate the shared decisions | ANALYSIS-003 |
| Clarity for an agent | Read each profile rule for a clear actor and action | Layout L31, last sentence, has no actor that can act on it | ANALYSIS-004 |
| Contradictions with Crew | Checked each profile rule against `templates/profile.md` L5 (a profile adds, never relaxes) | Only the CMP-007 rule reads as a relaxation (ANALYSIS-001). Tests L64 agrees with Crew's severity gate (`roles/workflow.md` L124, L129). Safety adds to the contract | Passed, except ANALYSIS-001 |
| Leftovers | `Grep` outside `openspec/changes/` for `.agents/roles`, `.agents/templates`, `.agents/workflows`, `findings.md`, `output-style pm`, `project-facts`, `agent-workflow`, `openspec-delegation`, `review tiers`, `.claude/agents`, `.codex/agents`, `output-styles`, `review-identity` | One hit for `findings.md`: `docs/roadmaps/macos-checklist.md` L87 links the archived ledger of `2026-12-19-run-on-macos`, which is history and stays. `scripts/review-identity.ps1` has no user left outside this change | ANALYSIS-005; no other leftover |
| Simplification: OpenSpec skills | Compared each file of `.agents/skills/` with `.claude/skills/` by SHA-256; read `.agents/skills/.openspec-target` and `openspec/config.yaml` | 16 of 16 files equal. `skillsScope: project` present; context and rules unchanged. The two copies are what Crew's how-to L77 asks for, one per client | Passed |
| Configuration | Read `.claude/settings.json`, `AGENTS.md` diff, `docs/development.md` diff | Settings: `$schema` and `outputStyle` `crew:PM` only. `AGENTS.md`: only the workflow section changed; its Codex line matches Crew's how-to L31. No `CLAUDE.md`, so Claude Code keeps reading `AGENTS.md` (Crew how-to L125). `docs/development.md` L3 links `AGENTS.md` | Passed |
| Kit check | `pwsh -NoProfile -File <Crew>/scripts/crew.ps1 check <Switchyard root>` | `crew check: no problems.` | Passed |
| Performance | Not applicable | No product file changed. The only cost effect is the browser suite run in ANALYSIS-001 | Not applicable |

## Findings

### ANALYSIS-001: The full browser suite is inside the "Interface tests" entry, so the developer's Crew rule includes it

- Severity: warning
- Related task / requirement: task 3.1; CMP-007 (user decision of 2026-12-21T18:17Z); the user's decision of 2026-12-19; design decision 3
- Locations: `.agents/profile.md` L14-17 at the reviewed identity. Crew: `roles/developer.md` L26, `templates/profile.md` L5 and L22.
- Observation: Profile L14 opens the entry with "Interface tests, in `ui/`. The developer runs them when `ui/` changes:", and the full browser suite is the third item under it (L17). L17 then says "It runs once per review target, in QA. No other run asks for it." Crew's developer runs "every test of an interface (the profile's "Interface tests" entry)" (`roles/developer.md` L26), and the template says "The developer runs all of them when an interface changes" (`templates/profile.md` L22). So two lines in the profile disagree with each other, and L17 restricts a Crew rule for the same entry. Crew's profile rule (`templates/profile.md` L5) says the PM follows Crew when a profile contradicts it. A developer or a PM that reads it strictly runs `npm run test:e2e` in each developer run that touches `ui/`: about 8 to 10 minutes each time. That undoes the user's decision of 2026-12-19. The text is the one that the comparison proposed (CMP-007), so this is a defect of the approved wording, not of the build.
- Proposed improvement and benefit: keep the meaning of CMP-007 and remove the contradiction by structure. Make the full suite its own Commands item, outside the entry, for example:
  - "- Interface tests, in `ui/`. The developer runs them when `ui/` changes:" with two items, "Unit tests: `npm test`" and "Browser tests: the specs that the assignment names, ... The developer names the specs it ran."
  - "- Full browser suite (QA only): `npm run test:e2e` in `ui/`. It runs once per review target, in QA. No other run asks for it. Reason: the user's decision of 2026-12-19; the suite takes about 8 to 10 minutes."

  Then the developer's "every test of the "Interface tests" entry" gives the unit tests and the named specs, and nothing in the profile restricts a Crew rule. `roles/workflow.md` L36 ("the full test suite of the profile's "Commands"", QA by default) and profile Tests L66 ("the full browser suite in Edge (see "Commands")") still find it. Benefit: the user's flow no longer depends on a reading. Size: two lines move, one line changes. CMP-008 (the proposal for Crew) stays the lasting fix.
- Behavior-preservation risks: none for QA. The wording differs from the text the user approved for CMP-007, with the same meaning; the PM decides whether to tell the user. Platform check names "interface tests" and "full browser suite" in the settings keep their meaning.
- Evidence type: source observation
- Verification / measurement plan: read profile L14-17 after the edit; check that no item under "Interface tests" names `npm run test:e2e`; run `crew check` (expect "no problems").
- Relationship: CMP-007, CMP-008 in [comparison.md](comparison.md)

### ANALYSIS-002: The macOS check names do not map to the profile's commands

- Severity: suggestion
- Related task / requirement: task 3.1; settings decision of 2026-12-21T18:17Z (`platforms`)
- Locations: `.agents/profile.md` L88 (`platforms`, macOS); L14 (the "Interface tests" entry); `docs/development.md` L151; `docs/roadmaps/v1.md` L183
- Observation: The macOS checks are "restore", "build", ".NET tests", "interface tests", "smoke test", "window check". "window check" is in no section of the profile; it is `scripts/macos-window-check.ps1`, which only the `Validate` macOS job runs (`docs/development.md` L151). "interface tests" is the profile's entry that includes browser specs (L14-16), but the macOS browser tests do not block until step 8b (`docs/roadmaps/v1.md` L183). The comparison's plan was that the PM reads the macOS checks from the CI run before the merge and QA marks them not performed on Windows. The profile does not say so. A PM or QA that reads only the profile cannot tell where the macOS evidence comes from, or whether failed macOS browser specs block.
- Proposed improvement and benefit: add one item to "Tests", for example: "- macOS checks: the `Validate` job on macOS runs them (the window check is `scripts/macos-window-check.ps1`). QA on Windows marks them not performed. The PM reads them from the CI run before the merge. Until step 8b, macOS "interface tests" means the unit tests; the macOS browser tests do not block." Benefit: one line, and the platform rule of `roles/workflow.md` L152 gets a clear evidence path. Step 8b removes the last sentence.
- Behavior-preservation risks: none; it writes down the practice of steps 7b to 10.
- Evidence type: source observation
- Verification / measurement plan: read the item; check that each macOS check name is in Commands, Tests or the item.
- Relationship: the "`platforms`" bullet of [comparison.md](comparison.md), "Proposed settings"

### ANALYSIS-003: Layout and Tests restate `AGENTS.md`, the shared decisions and a Crew rule

- Severity: suggestion
- Related task / requirement: task 3.1; CMP-005, CMP-006
- Locations: `.agents/profile.md` L29, L30, L31, L65; `AGENTS.md` L7, L13; `docs/roadmaps/v1.md` L43 and L54 (shared decisions 1 and 9); Crew `roles/qa.md` L20, `templates/profile.md` L132
- Observation: The Windows and macOS rule is in four places: shared decision 1, `AGENTS.md` L13, profile Layout L30 and Tests L65. The parity rule is in three: shared decision 9, `AGENTS.md` L7, profile Layout L29. Profile L31 says of the shared decisions "Follow and judge against them. Do not restate them", and L29-30 then restate two of them. The first sentence of Tests L65 ("a check that ran on one system says which one") is Crew's rule in `roles/qa.md` L20 and `templates/profile.md` L132. Each copy can drift from the others, and the drift check of L31 names `docs/development.md`, `docs/architecture.md` and the roadmap, not `AGENTS.md`.
- Proposed improvement and benefit: keep in the profile only what the other places do not hold:
  - L29: "- Claude Code and Codex parity (`AGENTS.md`): the prompts and the policy are in `src/ZeusApps.Git.Core/Drafts` (`DraftPrompt.md`, `StashDraftPrompt.md`, `DraftRunner`); each client is a thin `IDraftClient` adapter. Reviewers report a per-client copy of one policy, and a parity gap with no verified restriction."
  - L30: "- Windows and macOS (`AGENTS.md`): the window host is `src/ZeusApps.Git.Desktop`; the platform adapters are paths, opening an editor and finding executables."
  - L65: "- Systems: a CI run on a hosted Mac, and a browser test in WebKit for Windows, do not count as a trial on a real Mac."
  - Add `AGENTS.md` to the documents of L31.

  Size: about 60 words fewer, and one copy of each rule fewer. `AGENTS.md` stays byte for byte (design decision 4).
- Behavior-preservation risks: Claude Code reads `AGENTS.md` only while no `CLAUDE.md` exists (Crew `docs/how-to.md` L125). Whether a specialist subagent gets `AGENTS.md` in its context was not checked; the pointer "(`AGENTS.md`)" keeps the rule one read away. The wording differs from the text the user approved for CMP-005 and CMP-006. A deferral is reasonable.
- Evidence type: source observation
- Verification / measurement plan: read the three items; check that each fact removed is in `AGENTS.md`, the shared decisions or Crew's `roles/qa.md` L20.
- Relationship: none

### ANALYSIS-004: The drift check in Layout has no actor that can act on it

- Severity: suggestion
- Related task / requirement: task 3.1; CMP-003
- Locations: `.agents/profile.md` L31, last sentence: "When they change, check that this profile still agrees."
- Observation: Layout is read by the specialists. The developer is the role that changes `docs/development.md` and `docs/architecture.md`, but it does not own `.agents/profile.md` unless an assignment names it. The PM changes the roadmap's shared decisions. The sentence names no role and no output, so a developer may skip it, or edit the profile outside its assigned paths.
- Proposed improvement and benefit: name the actor and the output, for example: "When a change edits one of them, the developer names in its handoff each profile line that no longer agrees, and the PM updates the profile." Benefit: one sentence that a role can act on; it stays in Layout so the developer reads it.
- Behavior-preservation risks: none.
- Evidence type: source observation
- Verification / measurement plan: read the sentence.
- Relationship: ANALYSIS-003 (adds `AGENTS.md` to the same list)

### ANALYSIS-005: `scripts/review-identity.ps1` is a second copy of Crew's identity script

- Severity: suggestion
- Related task / requirement: CMP-016 (Drop)
- Locations: `scripts/review-identity.ps1` (178 lines); Crew `plugin/bin/review-identity.ps1`; users: only `openspec/changes/adopt-crew/brief.md` L39 and this change's reports
- Observation: After this change, no rule, test or CI step outside `openspec/changes/` uses the local script (`Grep` for `review-identity`: hits only in the change folder and in the script's own help text). Crew's role contract names the kit's copy. CMP-016 found the two equal apart from Crew's "Generated by" line. The brief forbids changes to scripts, so it stays in this change. The ledger's Follow-ups table is empty, so nothing records its removal.
- Proposed improvement and benefit: record a follow-up in the step 8f completion note of `docs/roadmaps/v1.md`: remove `scripts/review-identity.ps1` in a later change, after this change's archive. Removing it breaks nothing in the product; archived changes keep the name as history. Benefit: one mechanism for one job, 178 lines fewer.
- Behavior-preservation risks: the brief of this change runs the local copy; remove it only after this change closes.
- Evidence type: source observation
- Verification / measurement plan: in the later change, `Grep` for `scripts/review-identity` outside `openspec/changes/archive/` gives no hit.
- Relationship: CMP-016

## Re-verification

None: this is not a recheck.

## Assessment and limitations

- Scope covered: the profile against the sections each Crew role reads; the profile against Crew's rule that a profile only adds; the CMP-007 rule and the `review` value against Crew's developer and workflow; duplication across the profile, `AGENTS.md`, `docs/development.md`, the roadmap's shared decisions and Crew's QA role; leftovers of the old workflow outside `openspec/changes/`; the two OpenSpec skill copies; `crew check`.
- Result: one warning (ANALYSIS-001) that puts the user's browser suite decision at risk, and four suggestions. The `review` value keeps the user's flow: with `groups: []` the full browser suite runs once per change in QA, plus a QA recheck of a fix, as before. No leftover of the old role names, `findings.md`, `/output-style pm` or `.agents/roles/` remains outside the change folder, apart from one history link in `docs/roadmaps/macos-checklist.md` L87, which stays.
- `docs/architecture.md` was not changed by this change and was read only for the Launcher line.
- Not performed: a probe of whether a Claude Code specialist subagent gets `AGENTS.md` in its context (ANALYSIS-003 says so). No build or test suite ran: no product file changed.
- Unexpected writes: none. Identity before and after are equal.
- Decisions for the PM: ANALYSIS-001 and ANALYSIS-003 change wording that the user approved, with the same meaning. The PM decides whether to tell the user.
