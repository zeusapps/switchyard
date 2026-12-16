# Analysis report: review-markdown-diffs / Analysis 9

## Review target

- Reviewer / role: independent specialist / code-analyzer.
- Client / version / mode / model (resolved ID): Claude Code 2.1.347, subagent in auto mode, `claude-opus-5-5` (role default, no override). Continued Analysis 8 session.
- Date: 2026-12-15, 10:27 to 10:30 UTC.
- Change root / assignment: `openspec/changes/review-markdown-diffs` / Analysis 9, fix-tier recheck of Build 17.
- Task and requirement references: [task 2.2](../tasks.md); [Passages in document order](../specs/markdown-diff-view/spec.md).
- Scope and relevant neighboring paths: `contextEnd` in `ui/src/app/layout/diff-view/markdown-preview.ts` and its case in `markdown-preview.spec.ts`; removal placement only.
- Baseline commit: `3eb2b871a8a1ada5387ab06e7aa608a91f733770`.
- Prior reports / rechecked findings: [Analysis 8](analysis-008.md); ANALYSIS-142, with regression for ANALYSIS-001, 102 and 122.

### Identity before and after analysis

Command: `./scripts/review-identity.ps1 -Baseline 3eb2b871a8a1ada5387ab06e7aa608a91f733770 -Paths docs,scripts,src,tests,ui`.

```text
HEAD: 4efdacb896e346bdc6e3a3571b537a31ccddaf23
Baseline: 3eb2b871a8a1ada5387ab06e7aa608a91f733770
Paths: docs scripts src tests ui
Manifest (A added, M modified, D deleted, ? untracked):
  ? ui/src/app/layout/diff-view/markdown-change-label.scss
  ? ui/src/app/layout/diff-view/markdown-change-label.ts
  M docs/architecture.md
  M ui/e2e/markdown-diff-view.spec.ts
  M ui/src/app/layout/diff-view/diff-view.html
  M ui/src/app/layout/diff-view/diff-view.scss
  M ui/src/app/layout/diff-view/diff-view.ts
  M ui/src/app/layout/diff-view/markdown-block-view.html
  M ui/src/app/layout/diff-view/markdown-block-view.scss
  M ui/src/app/layout/diff-view/markdown-block-view.ts
  M ui/src/app/layout/diff-view/markdown-inline-view.html
  M ui/src/app/layout/diff-view/markdown-inline-view.scss
  M ui/src/app/layout/diff-view/markdown-inline-view.ts
  M ui/src/app/layout/diff-view/markdown-preview.spec.ts
  M ui/src/app/layout/diff-view/markdown-preview.ts
Tracked diff SHA-256: 2b4170e6fd232c55ab89d45acf39f13c470fa7a751a010e168a81c0a8ce85df8
Untracked file SHA-256:
  3dbd17aab4909478ff2da33628547c7e659fbf59ccbaa412c211bcaa286e869f  ui/src/app/layout/diff-view/markdown-change-label.scss
  b862139a892608dd20964fa20828635e355fbda7870a8deb95434a9912f1c7ed  ui/src/app/layout/diff-view/markdown-change-label.ts
Summary: head=4efdacb baseline=3eb2b87 files=15 diff=2b4170e6fd23 untracked=2/d20475bfad60
```

The summary line after the analysis is identical.

## Verdict

**ANALYSIS-142 is verified. No findings.**

## Analysis performed

Probes ran on Windows only, in Node 24.13.0, on copies outside the repository, with synthetic documents.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Size of the change | Compared with the Analysis 8 copies. In a scratch clone of the target, putting those two copies back gives `diff=c9809dd9fde7` again | One condition deleted at `markdown-preview.ts:550`, one comment line corrected, one test added | Confirmed as the whole difference |
| Model spec copy | Scratch runner from Analysis 8 | 59 of 59 pass | Not the project's test run |
| Generated shapes | Table below, real Git kinds | 0 of 450 documents wrong | |
| Analysis 8 generators | Same seeds: 3,080 and 3,174 line-edit documents, 1,500 sections beside lists | Every count equals the Analysis 8 target column, and no single document breaks a different set of rules | No differences to report |

Documents of 150 where a removed passage stands above unchanged content that it followed:

| Edit | Analysis 8 target | This target |
| --- | ---: | ---: |
| An item is deleted and its nested items stay | 150 | 0 |
| The heading between two lists and the next item are deleted | 150 | 0 |
| The heading between two lists is deleted and an item below is reworded | 150 | 0 |

In the last two shapes, deleted lines also stand in their old order again: 150 wrong before, 0 now.

## Findings

No findings.

## Re-verification

Corrected target for every row: `head=4efdacb … diff=2b4170e6fd23 untracked=2/d20475bfad60`.

| Finding ID | Independent evidence | Outcome |
| --- | --- | --- |
| ANALYSIS-142 | Both inputs show the removal after the merged block, with the heading before its own list. Also correct for two removed parents in a row, a deeper level, a merged quote and a merged paragraph. | Verified |
| ANALYSIS-122 | Both inputs give the same output as in Analysis 8. | Verified |
| ANALYSIS-001 | `A, B, C` to `X, A, B` still gives X, A, B, then C removed. | Verified |
| ANALYSIS-102 | Removed items and rows stay between their siblings. | Verified |

The surviving child still appears inside the removed item, as before this change.

## Assessment and limitations

The fix is the smallest one possible and has no side effect in these checks. ANALYSIS-141 and the deferred items were not rechecked and stay as decided.

- Windows only; nothing was run on macOS.
- No browser, build, format check or project suite was run by this analyzer.
- The only write in the repository was this report.
