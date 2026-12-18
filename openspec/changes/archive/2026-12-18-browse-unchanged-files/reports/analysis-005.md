# Analysis report: browse-unchanged-files / Analysis 5

## Review target

- Reviewer / role: code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.352, subagent, auto mode / `claude-opus-5-5`
- Date: 2026-12-18T02:21Z
- Change root / assignment: `openspec/changes/browse-unchanged-files/`, Analysis 5 (light docs recheck after Build 5)
- Task and requirement references: task 3.2 (notes that match the code); [ANALYSIS-043](findings.md)
- Scope and relevant neighboring paths: `docs/architecture.md` lines 233 and 252; committable-content hygiene over `git diff --name-only`, `git ls-files --others --exclude-standard` and every file of the change root, pictures included
- Baseline commit: `e58ecef`
- Implementation identity: `./scripts/review-identity.ps1 -Baseline e58ecef -Paths docs,scripts,src,tests,ui` (PowerShell 7) gave HEAD `b0e390a3b75da7821f0fa01e36b6fb21473439b9`, a manifest of 38 files (6 added, 32 modified, none untracked), tracked diff SHA-256 `e648364c90fa66d73a4bcaf30a56c1d324532fdf9739b9820bdda1f27bedb062`, and the summary `head=b0e390a baseline=e58ecef files=38 diff=e648364c90fa untracked=0/e3b0c44298fc`. This matches the assignment.
- Before/after identity: the same command after the analysis gave the same summary line. `git status --short` showed the same 5 modified and 8 untracked paths before and after, so nothing changed apart from this report.
- Prior reports / rechecked findings: [Analysis 4](analysis-004.md), [Analysis 3](analysis-003.md); ANALYSIS-043

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS-043, line 233 | `git diff HEAD -- docs/architecture.md`, then read `GitCommands.TreeEntries`, `IndexEntries` and `OtherEntries` (`src/ZeusApps.Git.Core/Repositories/GitClient.cs:164-174` at the reviewed identity) and the calls in `ListItemsAsync` (`VersionFiles.cs:161-174`) | `ls-tree -z -l` runs without `-r`, so git returns one level. `ls-files -s` and `ls-files --others` run recursively, and the server cuts their output. The line reads the same as the text Analysis 4 verified | Matches |
| ANALYSIS-043, line 252 | The same diff against HEAD, `grep -n "Collapse all\|comes back" docs/architecture.md`, and a comparison with the first sentence that Analysis 4 quoted | See Re-verification | Matches. Only the wrong sentence is gone (see the limitation) |
| Other doc edits | `git diff HEAD -- docs/architecture.md` | Only two hunks differ from the commit, both for ANALYSIS-043 (lines 233 and 252). Nothing else in the file changed after `b0e390a` | No stray edits |
| Hygiene, text | 19 text files: the 5 from `git diff --name-only`, the 4 untracked reports, and every non-picture file of the change root (`.openspec.yaml`, `design.md`, `proposal.md`, `tasks.md`, both spec deltas, all reports). I used a regex search for home-directory paths, `/Users/` and `/home/`, email addresses, IPv4 and MAC addresses, key, token, password, bearer and authorization patterns, private-key headers, `ghp_`, `sk-`, `xox` and webhook hosts, `AppData`, environment dumps, and `.claude/` or `.codex/` contents. A second PowerShell search looked for the local computer name, account name, domain, and git name and email. It reported only counts, so no value was printed | The second search found none of these values in any file. The regex hits are all harmless: loopback `127.0.0.1` and "secret per launch" in the product docs, the test file name `secret.txt` in reports, cancellation tokens and highlighting tokens in code, and earlier QA reports that list `C:\Users` only as a search term. The absolute paths found are `D:/Code/...` checkout and worktree paths in `findings.md:16` and `handoff.md:7,19,27`, plus `C:\Windows` used as a rejected input in `qa-003.md:67`. A checkout path holds no account name and is outside the listed categories. Committed reports already contain the same kind of path (for example `openspec/changes/refine-look-and-feel/reports/qa-011.md` at HEAD) | No hit |
| Hygiene, pictures | I viewed `qa-003-all-files-light/dark` and `qa-003-unchanged-file-light/dark`. `dev-002-*` are byte-identical to `qa-003-*` (same SHA-256 for all four pairs), so viewing one set covered both. I also viewed all five `qa-002-*` pictures and searched every PNG in `screenshots/` for `tEXt`, `iTXt`, `zTXt` and `eXIf` chunks | The pictures show only fixture data: the author "Ada Example", "AE" avatars, repositories named `conf`, `lnk` and `nest`, fixture file names, and the status bar's git version and build hash. There is no window title bar, path, account, host or email. No PNG has a text or EXIF chunk | No hit |

## Findings

**No findings.** This is a recheck with a light review, so no new suggestions are raised. Reserved IDs ANALYSIS-071 to 075 are not used.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-043 | `head=b0e390a baseline=e58ecef files=38 diff=e648364c90fa untracked=0/e3b0c44298fc` | **Line 233** now reads "The server cuts the index and working folder listings to the next level; a tree comes back one level from git." This matches `TreeEntries` (no `-r`) and the recursive `IndexEntries`/`OtherEntries` that `ListItemsAsync` cuts. It is unchanged from the text Analysis 4 verified. **Line 252** now reads "During a conflict, a folder whose only file is conflicted shows in the unstaged group until All files has read it, and then disappears, because it holds nothing there." That is the first sentence Analysis 4 verified ("shows in the unstaged group until All files has read it, and then disappears"), followed by the clause "because it holds nothing there", which was already in the commit's version of the line. "It comes back only after Collapse all and a refresh" no longer appears in `docs/architecture.md`, and the file has no other "Collapse all" text that would contradict line 242. The line agrees with line 242 ("reads again … the folders with a change") and with the store behavior Analysis 4 probed | verified: both lines match the code, and only the wrong sentence went |

## Assessment and limitations

- **Outcome:**
  - ANALYSIS-043 is verified. Line 233 and line 252 of `docs/architecture.md` match the code.
  - Hygiene: there is no secret or personal value in any committable text file or picture on this branch, inside or outside the change root.
- **Limitation of the "only that sentence" check:**
  - Analysis 4 quoted Build 4's line 252 only in fragments, and Build 4's tree was never committed, so a byte-for-byte diff between Builds 4 and 5 is not possible.
  - I rebuilt the tracked diff with the deleted sentence appended in three likely forms. None reproduced Build 4's recorded hash `a31db56671a2`, so the exact Build 4 wording is unknown.
  - The conclusion rests on three facts:
    - the docs file differs from `b0e390a` only in the two ANALYSIS-043 hunks;
    - the current line 252 is the verified first sentence plus a clause already in the commit;
    - the wrong sentence is gone.
  - This check does not prove that the code files are byte-identical to Build 4. The manifest (38 files) and the set of modified paths are the same as Analysis 4 recorded, and Build 5 was assigned docs only.
- **Observations, not findings:**
  - `qa-003-*.png` duplicates `dev-002-*.png` byte for byte. The screenshot spec is deterministic, so this is expected. It adds about 260 KB of duplicate bytes to the commit, which is a PM choice.
  - Checkout paths such as `D:/Code/...` appear in `findings.md` and `handoff.md`. They hold no account name and follow committed practice. Replace them with placeholders only if the PM wants none.
- **Checks:**
  - Ran: `review-identity.ps1` before and after, `git diff`, `git status`, `git ls-files`, `git grep`, the text searches above, SHA-256 of the pictures, and a PNG chunk scan.
  - Not run: build, tests and format, because this is a docs-only recheck. Analysis 4 ran them on the same code.
  - Platform: Windows only.
- **Writes:** this report only. The worktree identity is unchanged. The temporary diff copies in the session scratch folder were deleted.
