# qa-003: the Push button after a rebase

Trial: [push.spec.ts.txt](push.spec.ts.txt). "Pushed" says whether `origin/feature` has the new tip after the first choice.

| Case | Words before the rebase | First choice | Pushed |
| --- | --- | --- | --- |
| caseA | Rebase feature onto main? 2 commits of feature are already on a remote, so feature will need a force push. The rebase rewrites them, and others who use that remote branch will have to fetch it again. Cancel Rebase | Push to origin/feature | no: rejected (non-fast-forward) |
| caseAOtherName | Rebase feature onto main? 2 commits of feature are already on a remote, so feature will need a force push. The rebase rewrites them, and others who use that remote branch will have to fetch it again. Cancel Rebase | Push to origin/feature | no: rejected (non-fast-forward) |
| caseAPart | Rebase feature onto main? 1 commit of feature is already on a remote, so feature will need a force push. The rebase rewrites it, and others who use that remote branch will have to fetch it again. Cancel Rebase | Push to origin/feature | no: rejected (non-fast-forward) |
| neverPushed | no question | Push to new origin/feature | yes |
| ownNameOld | Rebase feature onto main? 1 commit of feature is also on another remote branch, which keeps the old one. The rebase rewrites it. Cancel Rebase | Push to origin/feature | yes |

- `caseA`: `feature` tracks `origin/main`, two commits pushed as `origin/feature`, `main` moved.
- `caseAOtherName`: the same with the upstream `origin/review/x`.
- `caseAPart`: one of the two commits pushed.
- `neverPushed`: tracks `origin/main`, never pushed.
- `ownNameOld`: `origin/feature` holds only the start point; the commit is on the upstream of another name.
