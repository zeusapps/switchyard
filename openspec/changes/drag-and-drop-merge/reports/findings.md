# Findings: drag-and-drop-merge

## Current orchestrator

- Client: Claude Code, PM session of 2026-12-20. Since: 2026-12-20. Previous owner: none.

## Gates

- Gate A: on 2026-12-20 the user said that once the branches (step 8) are complete the PM can start drag and drop as well, under the same rules as step 8 that night ("Night of 2026-12-20" in the roadmap): the PM approves the plan in the user's place. The PM approved this plan after `openspec validate --strict` passed. Building starts on its own branch from step 8's commit, after step 8 is committed.
- Gate B: open.

## Choices made in the user's place

1. **Merge always makes a merge commit**; Fast-forward is its own entry when it is possible.
2. **The branch that changes is checked out first**, as the roadmap says; the menu entry says so.
3. **Only local branches accept a drop.** Remote branches can be dragged onto them.
4. **From the keyboard, the actions work against the checked-out branch**: merge this into it, rebase it onto this, fast-forward it to this.
5. **Open in editor uses the system's default application** for the file type. Types that would run instead of open are refused.
6. **Mark resolved asks** when conflict markers remain in the file.
7. **Rebasing commits that are already pushed asks first** and says a force push will follow.
8. **Pull when diverged** offers Pull and merge, and Pull and rebase, in the same notice.
9. **Left out:** the raccoon following the dragged branch with his eyes (low priority in the research), and an editor setting.

## Assignments and reservations

| Assignment | Role | Client | Model | Scope | Report | IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |

## Summary

| ID | Source | Task, requirement | Severity | Valid | Status | Fix | Verification |
| --- | --- | --- | --- | --- | --- | --- | --- |

## Finding details and history
