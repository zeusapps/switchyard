# qa-002: real rebases, then a normal push

The push goes to the upstream, or to the same name on `origin`, in a throwaway bare remote.

| Case | Entry | Question | Hash changed | Normal push |
| --- | --- | --- | --- | --- |
| d11 | feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. | - | yes | no remote |
| d23 | feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. | - | yes | no remote |
| innerMerge | feature's commits are copied into one straight line on top of main, without the merge commit. The old ones are replaced. | - | yes | no remote |
| onlyMerge | feature has only a merge commit of its own, and a rebase leaves it out, so feature moves to main's last commit. | - | yes | no remote |
| cjkNames | функція/ЩОДЕННИК-ЖУРНАЛ's commits are copied and put on top of メインブランチ開発用の長い名前, in one straight line. The old ones are replaced. | - | yes | no remote |
| longNames | WWWWWWWWWWWWWWWWWWWWWW-WORK's commits are copied and put on top of WWWWWWWWWWWWWWWWWWWWWW-MAIN, in one straight line. The old ones are replaced. | - | yes | no remote |
| many | feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. | - | yes | no remote |
| ff | feature already has every commit of main, so nothing changes. | - | no | no remote |
| mergedMain | feature's commits are copied into one straight line on top of main, without the merge commit. The old ones are replaced. | - | yes | no remote |
| keptPushed | 1 of feature's commits stays as it is. 1 is copied after them, and replaces its old one, without the merge commit. | - | yes | accepted origin refs/heads/feature |
| pushedPart | feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. 1 of them is already on a remote, so feature will need a force push. | Rebase feature onto main?  1 commit of feature is already on a remote, so feature will need a force push.  The rebase rewrites it, and others who use that remote branch will have to fetch it again.  Cancel Rebase | yes | refused origin refs/heads/feature |
| pushedAll | feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. 2 of them are already on a remote, so feature will need a force push. | Rebase feature onto main?  2 commits of feature are already on a remote, so feature will need a force push.  The rebase rewrites them, and others who use that remote branch will have to fetch it again.  Cancel Rebase | yes | refused origin refs/heads/feature |
| pushedOtherBranch | feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. 2 of them are also on another remote branch, which keeps the old ones. | Rebase feature onto main?  2 commits of feature are also on another remote branch, which keeps the old ones.  The rebase rewrites them.  Cancel Rebase | yes | accepted origin refs/heads/feature |
| upstreamOtherName | feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. 2 of them are already on a remote, so feature will need a force push. | Rebase feature onto main?  2 commits of feature are already on a remote, so feature will need a force push.  The rebase rewrites them, and others who use that remote branch will have to fetch it again.  Cancel Rebase | yes | refused origin refs/heads/review/other-name |
| upstreamMainPushed | feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. 2 of them are also on another remote branch, which keeps the old ones. | Rebase feature onto main?  2 commits of feature are also on another remote branch, which keeps the old ones.  The rebase rewrites them.  Cancel Rebase | yes | accepted origin refs/heads/main |
| upstreamMainUnpushed | feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. | - | yes | accepted origin refs/heads/main |
| sameNameNoUpstream | feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. 2 of them are already on a remote, so feature will need a force push. | Rebase feature onto main?  2 commits of feature are already on a remote, so feature will need a force push.  The rebase rewrites them, and others who use that remote branch will have to fetch it again.  Cancel Rebase | yes | refused origin refs/heads/feature |
| twoRemotesForkUpstream | feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. 2 of them are already on a remote, so feature will need a force push. | Rebase feature onto main?  2 commits of feature are already on a remote, so feature will need a force push.  The rebase rewrites them, and others who use that remote branch will have to fetch it again.  Cancel Rebase | yes | refused fork refs/heads/feature |
| twoRemotesForkNoUpstream | feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. 2 of them are also on another remote branch, which keeps the old ones. | Rebase feature onto main?  2 commits of feature are also on another remote branch, which keeps the old ones.  The rebase rewrites them.  Cancel Rebase | yes | accepted origin refs/heads/feature |
| ownAndOther | feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. 3 of them are already on a remote, so feature will need a force push. | Rebase feature onto main?  3 commits of feature are already on a remote, so feature will need a force push.  The rebase rewrites them, and others who use that remote branch will have to fetch it again.  Cancel Rebase | yes | refused origin refs/heads/feature |
| keptThenCopies | 2 of feature's commits stay as they are. 2 are copied after them, and replace their old ones, without the merge commit. | - | yes | accepted origin refs/heads/feature |
| keptManyCopies | 5 of feature's commits stay as they are. 4 are copied after them, and replace their old ones, without the merge commit. | - | yes | no remote |
| olderPushed | 1 of feature's commits stays as it is. 2 are copied after them, and replace their old ones, without the merge commit. | - | yes | accepted origin refs/heads/feature |
| nothingPushed | feature already has every commit of main, so nothing changes. | - | no | accepted origin refs/heads/feature |
| remoteAhead | feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. 1 of them is already on a remote, so feature will need a force push. | Rebase feature onto main?  1 commit of feature is already on a remote, so feature will need a force push.  The rebase rewrites it, and others who use that remote branch will have to fetch it again.  Cancel Rebase | yes | refused origin refs/heads/feature |
| mainOnFeature | main's commits are copied and put on top of feature, in one straight line. The old ones are replaced. | - | yes | no remote |

## Pull and rebase

| Case | Question | Hash changed | Normal push |
| --- | --- | --- | --- |
| pullOwnElsewhere | Rebase feature onto origin/feature?  1 commit of feature is also on another remote branch, which keeps the old one.  The rebase rewrites it.  Cancel Rebase | yes | accepted origin refs/heads/feature |
| pull | - | yes | accepted origin refs/heads/feature |
| pullOtherName | - | yes | accepted origin refs/heads/review/other-name |
| pullNewer | - | yes | accepted origin refs/heads/feature |
| pullStaleMerged | window count 0, notice: The branches changed; look again. | - | - |
| pullStaleReset | window count 0, notice: The branches changed; look again. | - | - |

Trial harness: [trial.spec.ts.txt](trial.spec.ts.txt). `contained` and `localOnRemote` open no menu, as before; the harness waited for one and stopped.
