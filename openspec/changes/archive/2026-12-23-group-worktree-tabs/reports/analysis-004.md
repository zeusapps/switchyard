# Analysis report: group-worktree-tabs / 004

Result: ANALYSIS-051 and ANALYSIS-052 are verified. No regression and no new finding.

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.357 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-23T17:23Z
- Change root / assignment: `openspec/changes/group-worktree-tabs` / analysis-004, recheck
- Task and requirement references: tasks 5.1, 5.2 and 5.4; design decision 9 in [design](../design.md); "Group color" and "Close several tabs" in [specs](../specs/worktree-tabs/spec.md)
- Scope and relevant neighboring paths: the diff `96ee8d0..97c5465` only; also `RepositoryManager.CloseAsync`, `themes/color.ts`, `color-pairs.ts`, `tab-bar.scss`
- Baseline commit: `be0992e`
- Implementation identity (before): `head=97c5465 baseline=be0992e files=71 diff=60bbafb495a4 untracked=0/e3b0c44298fc`; tracked diff SHA-256 `60bbafb495a417afce1a05f46a08b4f260f2b5c99331eef1465f52ec6487e063`
- Before/after identity: the same summary line after the analysis
- Prior reports / rechecked findings: [analysis-003](analysis-003.md); ANALYSIS-051, ANALYSIS-052

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Is the Release build of this code | Compared the SHA-256 of each source file with the checksum that the compiler wrote in the `.pdb` files | Server 31, Core 57 and Desktop 15 files are the same, none is different. The app serves the new light colors and not the old ones. | Yes. The version text of the build says `96ee8d0`, because it was made before the commit. |
| A group that closes while its worktrees open | Probe C | See "Re-verification" | Passes |
| Names in every theme | Probe D | See "Re-verification" | Passes |
| Regressions of the server fix | Read, and probe C | The new check is under `gate`, before any tab is made, so nothing needs to be disposed. `opening` is released in `finally`. | No finding |
| Regressions of the color fix | Read, and probe D | In all 65 themes no other color changed. No use of `laneText` is left. The backgrounds in `LANE_TEXT_ON` are those in `tab-bar.scss`. | No finding |
| `docs/architecture.md` and design decision 9 | Compared with the code | Both say that only the lightness changes, as far as readable contrast needs, by the rule of the other text colors. | They agree with the code |

Not run: test suites, build, format, macOS. The ledger has the developer's results.

**The probes** ran through `scripts/quiet.ps1`.

- **C.** A copy of the Release build with `--no-window`, disposable data folders, and repositories that the probe created: main and 15 linked worktrees, with one worktree as a tab. The probe asked for Open all worktrees, closed the tab during that request, and read the list 1.5 s after the answer. `GIT_TRACE2_EVENT` shows that git still read worktrees after the close, so the close came at the right time.
- **D.** The project's own color functions, run on Switchyard's two themes and on all 65 VS Code themes of the package. The version before the fix ran beside it.

## Findings

**No findings.** ANALYSIS-071 to ANALYSIS-075 are not used.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-051 | `97c5465`, `RepositoryManager.cs:490-494` | Probe C, table below. The list and the saved list stay empty after the group was closed. | verified |
| ANALYSIS-052 | `97c5465`, `theme-mapping.ts:141`, `_tokens.scss:87-95` | Probe D, table below. All names reach 4.5:1 on both backgrounds in every theme. The 16 fixed tokens are equal to the result of `correctColor`. `laneText` is removed. | verified |

Probe C:

| Case | Closed after | Git reads that started after the close | Tabs at the end |
| --- | --- | --- | --- |
| Close group | 100 ms | 16 | 0, saved 0 |
| Close group | 400 ms | 14 | 0, saved 0 |
| Close group | 800 ms | 12 | 0, saved 0 |
| Close the one tab with `DELETE` | 400 ms | 14 | 0, saved 0 |
| Close group, another project is open | 400 ms | 14 | 1, the other project, active |
| Close one of the two tabs of the group | 400 ms | 12 | 15, the tab that stayed is active |

After each of the first three cases, the worktree was opened again and Open all worktrees opened all 16 tabs with one active.

Probe D. The difference is the smallest one between two of the eight names; about 2 is the smallest visible step.

| Themes | Lowest contrast | Difference before | Difference now |
| --- | --- | --- | --- |
| Switchyard light | 4.51 | 4.2 (analysis-003) | 8.7 |
| Switchyard dark | 4.62 | 7.1 (analysis-003) | 7.1 |
| Light VS Code themes (21) | 4.50 | median 5.9, lowest 4.2 | median 8.8, lowest 8.2 |
| Dark VS Code themes (44) | 4.50 | median 7.1, lowest 5.8 | median 7.1, lowest 5.9 |

The hue moves by less than 1 degree, and no name becomes black or white. In one theme, `material-theme`, the difference is a little smaller (6.2 before, 6.0 now). This cannot be seen.

## Assessment and limitations

- Both fixes can go to the trial. The stronger names in light themes are for the user to judge there.
- The probes ran on Windows only.
- The probe data and the copy of the build are deleted. No process of the probes is left. No unexpected writes. Triage belongs to the orchestrator.
