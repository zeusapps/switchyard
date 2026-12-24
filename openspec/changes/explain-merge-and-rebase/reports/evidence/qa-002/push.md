# qa-002: the Push button after a rebase

Trial: [push.spec.ts.txt](push.spec.ts.txt).

## upstreamMainPushed

- Entry: Rebase feature onto main (feature will be checked out first) main feature feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. 2 of them are also on another remote branch, which keeps the old ones.
- Rebase question: Rebase feature onto main?  2 commits of feature are also on another remote branch, which keeps the old ones.  The rebase rewrites them.  Cancel Rebase
- Push question: Push to a branch of another name?  feature tracks origin/main, a branch of another name.  origin/feature exists. Your commits go to origin/feature, which they update, and feature tracks it from then on. Or they go to origin/main.  Cancel Push to origin/main Push to origin/feature
- Result of the primary button: error: failed to push some refs to '<temp>\push-upstreamMainPushed-origin.git' hint: Updates were rejected because the tip of your current branch is behind hint: its remote counterpart. If you want to integrate the remote changes, hint: use 'git pull' before pushing again. hint: See the 'Note about fast-forwards' in 'git push --help' for details. refs/heads/feature:refs/heads/feature [rejected] (non-fast-forward)
- Refs after: feature 684cc97 main 12718c8 origin/feature 7cd58be origin/main cf7380a 

## upstreamOtherName

- Entry: Rebase feature onto main (feature will be checked out first) main feature feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. 2 of them are already on a remote, so feature will need a force push.
- Rebase question: Rebase feature onto main?  2 commits of feature are already on a remote, so feature will need a force push.  The rebase rewrites them, and others who use that remote branch will have to fetch it again.  Cancel Rebase
- Push question: Push to a branch of another name?  feature tracks origin/review/other-name, a branch of another name.  Your commits go to origin/feature, a new branch that feature tracks from then on. Or they go to origin/review/other-name.  Cancel Push to origin/review/other-name Push to new origin/feature
- Result of the primary button: accepted, no notice
- Refs after: feature 096ed9f main 0e1faed origin/feature 096ed9f origin/main 0e1faed origin/review/other-name d45225a 
