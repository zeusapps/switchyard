# qa-001: trial results (Windows, Edge, real backend, throwaway repositories)

Each block gives the history before, the sentence that was shown, and what the real action did.

## d11

```text
* c65e1fc m1 (HEAD -> main)
| * 5323697 f1 (feature)
|/  
* cf7380a base
```

- Entry `Merge feature into main`: Every commit stays as it is. One new commit on main joins the two sides.
  - dots: `commit@0,0 commit@1,0 commit@1,1 merge@2,0`
- Entry `Rebase feature onto main (feature will be checked out first)`: feature's commits are copied and put on top of main, in one straight line. The old ones are replaced.
  - dots: `commit@0,0 commit@1,0 replaced@1,1 copy@2,0`

Result of `Merge feature into main`: changed=True, other branch unchanged=True, old tip kept=True, new commits=1, remote branches contained in the new tip=[]

```text
*   afa79b6 Merge branch 'feature' (HEAD -> main)
|\  
| * 0313c70 f1 (feature)
* | 981f5d2 m1
|/  
* 50f87ef base
```

Result of `Rebase feature onto main (feature will be checked out first)`: changed=True, other branch unchanged=True, old tip kept=False, new commits=1, remote branches contained in the new tip=[]

```text
* 2e976c6 f1 (HEAD -> feature)
* 133dad6 m1 (main)
* da16243 base
```

## d23

```text
* 8fbbad6 m2 (HEAD -> main)
* a34374c m1
| * b6f5045 f3 (feature)
| * 9c7930c f2
| * d6e5068 f1
|/  
* cb0cc1e base
```

- Entry `Merge feature into main`: Every commit stays as it is. One new commit on main joins the two sides.
  - dots: `commit@0,0 commit@1,0 commit@2,0 commit@1,1 commit@2,1 commit@3,1 merge@4,0`
- Entry `Rebase feature onto main (feature will be checked out first)`: feature's commits are copied and put on top of main, in one straight line. The old ones are replaced.
  - dots: `commit@0,0 commit@1,0 commit@2,0 replaced@1,1 replaced@2,1 replaced@3,1 copy@3,0 copy@4,0 copy@5,0`

Result of `Merge feature into main`: changed=True, other branch unchanged=True, old tip kept=True, new commits=1, remote branches contained in the new tip=[]

```text
*   9f7d7ef Merge branch 'feature' (HEAD -> main)
|\  
| * 667277d f3 (feature)
| * 163db8a f2
| * c1b3548 f1
* | c696dab m2
* | 1520481 m1
|/  
* 3e51127 base
```

Result of `Rebase feature onto main (feature will be checked out first)`: changed=True, other branch unchanged=True, old tip kept=False, new commits=3, remote branches contained in the new tip=[]

```text
* 0b6e4c2 f3 (HEAD -> feature)
* bd5c189 f2
* a05bf65 f1
* 8b1c993 m2 (main)
* 6746d64 m1
* 9596170 base
```

## many

```text
* 17dba3b m12 (HEAD -> main)
* aed40b9 m11
* 148e75f m10
* c217ff1 m9
* 7c33a2d m8
* 2a64038 m7
* 8ca2e2d m6
* ff106f3 m5
* a8ba56c m4
* ee42b64 m3
* dfdfee0 m2
* 29a4de8 m1
| * 64a9fe6 f15 (feature)
| * c59d0a1 f14
| * 9d2877b f13
| * 54a51d8 f12
| * b135209 f11
| * d8b9329 f10
| * 7e86309 f9
| * 665e074 f8
| * 2e0b357 f7
| * f9bb410 f6
| * e921ae7 f5
| * 4f7d1ba f4
| * 6840e75 f3
| * a78a96c f2
| * 881c557 f1
|/  
* c0ca651 base
```

- Entry `Merge feature into main`: Every commit stays as it is. One new commit on main joins the two sides.
  - dots: `commit@0,0 commit@1,0 commit@2,0 commit@3,0 commit@1,1 commit@2,1 commit@3,1 merge@4,0`
- Entry `Rebase feature onto main (feature will be checked out first)`: feature's commits are copied and put on top of main, in one straight line. The old ones are replaced.
  - dots: `commit@0,0 commit@1,0 commit@2,0 commit@3,0 replaced@1,1 replaced@2,1 replaced@3,1 copy@4,0 copy@5,0 copy@6,0`

Result of `Merge feature into main`: changed=True, other branch unchanged=True, old tip kept=True, new commits=1, remote branches contained in the new tip=[]

```text
*   4664fc2 Merge branch 'feature' (HEAD -> main)
|\  
| * ab6ed12 f15 (feature)
| * a4a07aa f14
| * b1ecc3a f13
| * daa63c5 f12
| * c4a08b6 f11
| * 1ef2353 f10
| * 7c87f1c f9
| * 7b4029c f8
| * a4b73f8 f7
| * 87c9d48 f6
| * e36c6a4 f5
| * 7d69bc0 f4
| * 39460eb f3
| * bb6d53f f2
| * b032218 f1
* | 8fcbd0c m12
* | 6ef56ce m11
* | a3d45ed m10
* | 48f38ee m9
* | facb970 m8
* | b9d8d5b m7
* | fb33285 m6
* | 6e574de m5
* | 516ef30 m4
* | 90d6f9d m3
* | d130b7e m2
* | bd8133d m1
|/  
* b32f697 base
```

Result of `Rebase feature onto main (feature will be checked out first)`: changed=True, other branch unchanged=True, old tip kept=False, new commits=15, remote branches contained in the new tip=[]

```text
* cf3ebef f15 (HEAD -> feature)
* e12f019 f14
* 68777b1 f13
* 019cee5 f12
* b3592eb f11
* 443097f f10
* 4ff9012 f9
* e0da7f0 f8
* 25e109b f7
* 1d17d78 f6
* babfc49 f5
* b61b111 f4
* d715c1e f3
* e2afba8 f2
* 5cecde2 f1
* ab7c688 m12 (main)
* 1a78b4f m11
* 8973981 m10
* 52304ee m9
* 4064cf4 m8
* 8984359 m7
* 3b9d390 m6
* f017cf7 m5
* 6fdbadd m4
* dcf32b5 m3
* 1a4f0bf m2
* 3fe9d14 m1
* 27a4399 base
```

## ff

```text
* 87b9256 f2 (feature)
* c878af8 f1
* eb54038 base (HEAD -> main)
```

- Entry `Fast-forward main to feature`: main has nothing of its own, so it just moves up to feature. No new commit.
  - dots: `commit@0,0 commit@1,1 commit@2,1`
- Entry `Merge feature into main`: Every commit stays as it is. One new commit on main joins the two sides.
  - dots: `commit@0,0 commit@1,1 commit@2,1 merge@3,0`
- Entry `Rebase feature onto main (feature will be checked out first)`: feature already has every commit of main, so nothing changes.
  - dots: `commit@0,0 commit@1,1 commit@2,1`

Result of `Fast-forward main to feature`: changed=True, other branch unchanged=True, old tip kept=True, new commits=0, remote branches contained in the new tip=[]

```text
* e8aec61 f2 (HEAD -> main, feature)
* 997bf15 f1
* ffc35b1 base
```

Result of `Merge feature into main`: changed=True, other branch unchanged=True, old tip kept=True, new commits=1, remote branches contained in the new tip=[]

```text
*   f4ffad7 Merge branch 'feature' (HEAD -> main)
|\  
| * 83388fb f2 (feature)
| * 0872c45 f1
|/  
* b546e2a base
```

Result of `Rebase feature onto main (feature will be checked out first)`: changed=False, other branch unchanged=True, old tip kept=True, new commits=0, remote branches contained in the new tip=[]

```text
* 7b10dae f2 (HEAD -> feature)
* 48f2982 f1
* 067b52d base (main)
```

## contained

```text
* 831b997 f2 (feature)
* e2503e5 f1
* cff228b base (HEAD -> main)
```


## sourceContained

```text
* 421d89a m1 (HEAD -> main)
* bd72415 base (old)
```

- Entry `old and main are already together` (disabled)

## mergedMain

```text
* 9b52d8f f2 (feature)
*   f093879 take main
|\  
| * 5fcc09e m1 (HEAD -> main)
* | be5b111 f1
|/  
* 6b0ccbd base
```

- Entry `Fast-forward main to feature`: main has nothing of its own, so it just moves up to feature. No new commit.
  - dots: `commit@0,0 commit@1,1 commit@2,1 commit@3,1`
- Entry `Merge feature into main`: Every commit stays as it is. One new commit on main joins the two sides.
  - dots: `commit@0,0 commit@1,1 commit@2,1 commit@3,1 merge@4,0`
- Entry `Rebase feature onto main (feature will be checked out first)`: feature's commits are copied into one straight line on top of main, without the merge commit. The old ones are replaced.
  - dots: `commit@0,0 replaced@1,1 replaced@2,1 replaced@3,1 copy@1,0 copy@2,0`

Result of `Fast-forward main to feature`: changed=True, other branch unchanged=True, old tip kept=True, new commits=0, remote branches contained in the new tip=[]

```text
* 884080b f2 (HEAD -> main, feature)
*   d1863af take main
|\  
| * e0a8054 m1
* | f427608 f1
|/  
* 6646634 base
```

Result of `Merge feature into main`: changed=True, other branch unchanged=True, old tip kept=True, new commits=1, remote branches contained in the new tip=[]

```text
*   61cfac0 Merge branch 'feature' (HEAD -> main)
|\  
| * 899034a f2 (feature)
| *   ac0fa96 take main
| |\  
| |/  
|/|   
* | 5e2a39f m1
| * 459b966 f1
|/  
* fd78d20 base
```

Result of `Rebase feature onto main (feature will be checked out first)`: changed=True, other branch unchanged=True, old tip kept=False, new commits=2, remote branches contained in the new tip=[]

```text
* 6f195d6 f2 (HEAD -> feature)
* de44dac f1
* a4b321a m1 (main)
* 06d41f1 base
```

## keptPushed

```text
*   8b20418 merge side (feature)
|\  
| * b67ec86 s1
* | 9d847d0 A (origin/feature)
|/  
* 985e53c base (HEAD -> main, origin/main)
```

- Entry `Fast-forward main to feature`: main has nothing of its own, so it just moves up to feature. No new commit.
  - dots: `commit@0,0 commit@1,1 commit@2,1 commit@3,1`
- Entry `Merge feature into main`: Every commit stays as it is. One new commit on main joins the two sides.
  - dots: `commit@0,0 commit@1,1 commit@2,1 commit@3,1 merge@4,0`
- Entry `Rebase feature onto main (feature will be checked out first)`: feature's commits are copied into one straight line on top of main, without the merge commit. The old ones are replaced. 1 of them is already on a remote, so feature will need a force push.
  - dots: `commit@0,0 replaced@1,1 replaced@2,1 replaced@3,1 copy@1,0 copy@2,0`

Result of `Fast-forward main to feature`: changed=True, other branch unchanged=True, old tip kept=True, new commits=0, remote branches contained in the new tip=['origin/feature:true', 'origin/main:true']

```text
*   5c4fd20 merge side (HEAD -> main, feature)
|\  
| * 9428f41 s1
* | 7bcce4f A (origin/feature)
|/  
* b5606f9 base (origin/main)
```

Result of `Merge feature into main`: changed=True, other branch unchanged=True, old tip kept=True, new commits=1, remote branches contained in the new tip=['origin/feature:true', 'origin/main:true']

```text
*   c6580f7 Merge branch 'feature' (HEAD -> main)
|\  
| *   73257c7 merge side (feature)
| |\  
| | * a104f53 s1
| |/  
|/|   
| * 386170b A (origin/feature)
|/  
* da9682c base (origin/main)
```

Result of `Rebase feature onto main (feature will be checked out first)`: changed=True, other branch unchanged=True, old tip kept=False, new commits=1, remote branches contained in the new tip=['origin/feature:true', 'origin/main:true']

```text
* ebf7428 s1 (HEAD -> feature)
* 16019a3 A (origin/feature)
* 8764ba8 base (origin/main, main)
```

## innerMerge

```text
* 3eec0b9 m1 (HEAD -> main)
| * 7b44c88 f2 (feature)
| *   cd78d14 merge side
| |\  
| | * fe47543 s1
| |/  
|/|   
| * d870236 f1
|/  
* 6b0089b base
```

- Entry `Merge feature into main`: Every commit stays as it is. One new commit on main joins the two sides.
  - dots: `commit@0,0 commit@1,0 commit@1,1 commit@2,1 commit@3,1 merge@4,0`
- Entry `Rebase feature onto main (feature will be checked out first)`: feature's commits are copied into one straight line on top of main, without the merge commit. The old ones are replaced.
  - dots: `commit@0,0 commit@1,0 replaced@1,1 replaced@2,1 replaced@3,1 copy@2,0 copy@3,0 copy@4,0`

Result of `Merge feature into main`: changed=True, other branch unchanged=True, old tip kept=True, new commits=1, remote branches contained in the new tip=[]

```text
*   d607a33 Merge branch 'feature' (HEAD -> main)
|\  
| * 73f7a54 f2 (feature)
| *   3a5cf5d merge side
| |\  
| | * c5caeca s1
| * | c36227e f1
| |/  
* / c627080 m1
|/  
* b2c0815 base
```

Result of `Rebase feature onto main (feature will be checked out first)`: changed=True, other branch unchanged=True, old tip kept=False, new commits=3, remote branches contained in the new tip=[]

```text
* 9f92d7c f2 (HEAD -> feature)
* efc6407 s1
* 68f6c37 f1
* 97d34b4 m1 (main)
* 1936e31 base
```

## onlyMerge

```text
*   80dbaf9 main merges side (HEAD -> main)
|\  
| | * 281979f feature merges side (feature)
| |/| 
|/|/  
| * b381cf2 s1
* | 2000121 m1
|/  
* 675097c base
```

- Entry `Merge feature into main`: Every commit stays as it is. One new commit on main joins the two sides.
  - dots: `commit@0,0 commit@1,0 commit@1,1 merge@2,0`
- Entry `Rebase feature onto main (feature will be checked out first)`: feature has only a merge commit of its own, and a rebase leaves it out, so feature moves to main's last commit.
  - dots: `commit@0,0 commit@1,0 replaced@1,1`

Result of `Merge feature into main`: changed=True, other branch unchanged=True, old tip kept=True, new commits=1, remote branches contained in the new tip=[]

```text
*   3d40940 Merge branch 'feature' (HEAD -> main)
|\  
| *   cd2a160 feature merges side (feature)
| |\  
* | \   aeb0d1e main merges side
|\ \ \  
| |/ /  
|/| /   
| |/    
| * 3f6bfc7 s1
* | dba2bad m1
|/  
* b3ca059 base
```

Result of `Rebase feature onto main (feature will be checked out first)`: changed=True, other branch unchanged=True, old tip kept=False, new commits=0, remote branches contained in the new tip=[]

```text
*   6bfa178 main merges side (HEAD -> feature, main)
|\  
| * d990f74 s1
* | 3e37606 m1
|/  
* ffc0707 base
```

## onlyMergeBehind

```text
*   e34f585 main merges side (HEAD -> main, feature)
|\  
| * 1f9ec3f s1 (side)
* | e032d28 m1
|/  
* fb9d035 base
```

- Entry `feature and main are already together` (disabled)

## pushedPart

```text
* 4a9c235 f2 (feature)
* 18c2792 f1 (origin/feature)
| * 3691db4 m1 (HEAD -> main, origin/main)
|/  
* a8b1f1f base
```

- Entry `Merge feature into main`: Every commit stays as it is. One new commit on main joins the two sides.
  - dots: `commit@0,0 commit@1,0 commit@1,1 commit@2,1 merge@3,0`
- Entry `Rebase feature onto main (feature will be checked out first)`: feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. 1 of them is already on a remote, so feature will need a force push.
  - dots: `commit@0,0 commit@1,0 replaced@1,1 replaced@2,1 copy@2,0 copy@3,0`

Result of `Merge feature into main`: changed=True, other branch unchanged=True, old tip kept=True, new commits=1, remote branches contained in the new tip=['origin/feature:true', 'origin/main:true']

```text
*   378e35c Merge branch 'feature' (HEAD -> main)
|\  
| * 7478693 f2 (feature)
| * a24cc07 f1 (origin/feature)
* | 4801ad2 m1 (origin/main)
|/  
* 100a64c base
```

Result of `Rebase feature onto main (feature will be checked out first)`: changed=True, other branch unchanged=True, old tip kept=False, new commits=2, remote branches contained in the new tip=['origin/feature:false', 'origin/main:true']

```text
* dfc757f f2 (HEAD -> feature)
* bb5afe2 f1
* 76e8aa6 m1 (origin/main, main)
| * 6db6ddc f1 (origin/feature)
|/  
* d9ca725 base
```

## pushedAll

```text
* a59eadd m1 (HEAD -> main, origin/main)
| * 341f31b f2 (origin/feature, feature)
| * 23a0cdd f1
|/  
* 24d31cb base
```

- Entry `Merge feature into main`: Every commit stays as it is. One new commit on main joins the two sides.
  - dots: `commit@0,0 commit@1,0 commit@1,1 commit@2,1 merge@3,0`
- Entry `Rebase feature onto main (feature will be checked out first)`: feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. 2 of them are already on a remote, so feature will need a force push.
  - dots: `commit@0,0 commit@1,0 replaced@1,1 replaced@2,1 copy@2,0 copy@3,0`

Result of `Merge feature into main`: changed=True, other branch unchanged=True, old tip kept=True, new commits=1, remote branches contained in the new tip=['origin/feature:true', 'origin/main:true']

```text
*   577d654 Merge branch 'feature' (HEAD -> main)
|\  
| * 6b72f99 f2 (origin/feature, feature)
| * d6ca71a f1
* | 41f403b m1 (origin/main)
|/  
* 57db9d5 base
```

Result of `Rebase feature onto main (feature will be checked out first)`: changed=True, other branch unchanged=True, old tip kept=False, new commits=2, remote branches contained in the new tip=['origin/feature:false', 'origin/main:true']

```text
* 6a8895f f2 (origin/feature)
* 4e05d80 f1
| * df81d8f f2 (HEAD -> feature)
| * 1e0cf41 f1
| * 2ab16bb m1 (origin/main, main)
|/  
* b91fb51 base
```

## pushedOtherBranch

```text
* 968d75e m1 (HEAD -> main, origin/main)
| * 1d73b1e f2 (origin/someone-else, feature)
| * 211b7ca f1
|/  
* 3580dbe base
```

- Entry `Merge feature into main`: Every commit stays as it is. One new commit on main joins the two sides.
  - dots: `commit@0,0 commit@1,0 commit@1,1 commit@2,1 merge@3,0`
- Entry `Rebase feature onto main (feature will be checked out first)`: feature's commits are copied and put on top of main, in one straight line. The old ones are replaced. 2 of them are already on a remote, so feature will need a force push.
  - dots: `commit@0,0 commit@1,0 replaced@1,1 replaced@2,1 copy@2,0 copy@3,0`

Result of `Merge feature into main`: changed=True, other branch unchanged=True, old tip kept=True, new commits=1, remote branches contained in the new tip=['origin/main:true', 'origin/someone-else:true']

```text
*   5ee0ae1 Merge branch 'feature' (HEAD -> main)
|\  
| * 68d618c f2 (origin/someone-else, feature)
| * 0faff23 f1
* | efbe284 m1 (origin/main)
|/  
* b23516a base
```

Result of `Rebase feature onto main (feature will be checked out first)`: changed=True, other branch unchanged=True, old tip kept=False, new commits=2, remote branches contained in the new tip=['origin/main:true', 'origin/someone-else:false']

```text
* b6d94fe f2 (origin/someone-else)
* 421f768 f1
| * a0231ec f2 (HEAD -> feature)
| * d315dc9 f1
| * 4b4635f m1 (origin/main, main)
|/  
* 390e0c0 base
```

## remoteOnLocal

```text
* 6ccbbe0 m1 (HEAD -> main, origin/main)
| * d644851 f2 (origin/feature)
| * 3fda635 f1
|/  
* ac9695b base
```

- Entry `Merge origin/feature into main`: Every commit stays as it is. One new commit on main joins the two sides.
  - dots: `commit@0,0 commit@1,0 commit@1,1 commit@2,1 merge@3,0`

Result of `Merge origin/feature into main`: changed=True, other branch unchanged=True, old tip kept=True, new commits=1, remote branches contained in the new tip=['origin/feature:true', 'origin/main:true']

```text
*   1bb06c5 Merge remote-tracking branch 'origin/feature' (HEAD -> main)
|\  
| * c51f60a f2 (origin/feature)
| * 741e376 f1
* | 717ec48 m1 (origin/main)
|/  
* bee8fc0 base
```

## localOnRemote

```text
* c56031b m1 (HEAD -> main, origin/main)
| * fa4f687 f2 (origin/feature, feature)
| * 5fc6595 f1
|/  
* eaf58a3 base
```


## worktree

```text
* a93b96c m1 (HEAD -> main)
| * 9a00340 f2 (feature)
| * 3cbab72 f1
|/  
* b08b32d base
```

- Entry `Merge feature into main`: Every commit stays as it is. One new commit on main joins the two sides.
  - dots: `commit@0,0 commit@1,0 commit@1,1 commit@2,1 merge@3,0`
- Entry `Rebase feature onto main: feature is checked out in worktree worktree-0-tree` (disabled)
- Entry `Open worktree worktree-0-tree`

Result of `Merge feature into main`: changed=True, other branch unchanged=True, old tip kept=True, new commits=1, remote branches contained in the new tip=[]

```text
*   df62475 Merge branch 'feature' (HEAD -> main)
|\  
| * a7a9241 f2 (feature)
| * e197d53 f1
* | d626c09 m1
|/  
* 9b9ce3c base
```

## mainOnFeature

```text
* 835b55b m1 (HEAD -> main)
| * 4b5fffa f2 (feature)
| * 474beef f1
|/  
* 9b25ab0 base
```

- Entry `Merge main into feature (feature will be checked out first)`: Every commit stays as it is. One new commit on feature joins the two sides.
  - dots: `commit@0,0 commit@1,0 commit@2,0 commit@1,1 merge@3,0`
- Entry `Rebase main onto feature`: main's commits are copied and put on top of feature, in one straight line. The old ones are replaced.
  - dots: `commit@0,0 commit@1,0 commit@2,0 replaced@1,1 copy@3,0`

Result of `Merge main into feature (feature will be checked out first)`: changed=True, other branch unchanged=True, old tip kept=True, new commits=1, remote branches contained in the new tip=[]

```text
*   26704a8 Merge branch 'main' into feature (HEAD -> feature)
|\  
| * 96e9312 m1 (main)
* | 907e14b f2
* | 0a5ed16 f1
|/  
* 33d4bdb base
```

Result of `Rebase main onto feature`: changed=True, other branch unchanged=True, old tip kept=False, new commits=1, remote branches contained in the new tip=[]

```text
* 25a5eae m1 (HEAD -> main)
* d350da1 f2 (feature)
* 438ea44 f1
* 51b4f35 base
```

## longNames

```text
* d437c86 m10 (HEAD -> WWWWWWWWWWWWWWWWWWWWWW-MAIN)
* 50b4eb7 m9
* d86226d m8
* fc62778 m7
* 7796d54 m6
* fdad656 m5
* dd3d8b3 m4
* 7ee4de7 m3
* 59443c4 m2
* 6d0edb1 m1
* 737159d m0
| * b74ddee f11 (WWWWWWWWWWWWWWWWWWWWWW-WORK)
| * 809852e f10
| * efc4d5c f9
| * 6455ffc f8
| * f66d87a f7
| * 00bd068 f6
| * 9c2a93f f5
| * fea23a6 f4
| * 5fcc277 f3
| * e457104 f2
| * 1282a8e f1
| * e60d979 f0
|/  
* 7344041 base
```

- Entry `Merge WWWWWWWWWWWWWWWWWWWWWW-WORK into WWWWWWWWWWWWWWWWWWWWWW-MAIN`: Every commit stays as it is. One new commit on WWWWWWWWWWWWWWWWWWWWWW-MAIN joins the two sides.
  - dots: `commit@0,0 commit@1,0 commit@2,0 commit@3,0 commit@1,1 commit@2,1 commit@3,1 merge@4,0`
- Entry `Rebase WWWWWWWWWWWWWWWWWWWWWW-WORK onto WWWWWWWWWWWWWWWWWWWWWW-MAIN (WWWWWWWWWWWWWWWWWWWWWW-WORK will be checked out first)`: WWWWWWWWWWWWWWWWWWWWWW-WORK's commits are copied and put on top of WWWWWWWWWWWWWWWWWWWWWW-MAIN, in one straight line. The old ones are replaced.
  - dots: `commit@0,0 commit@1,0 commit@2,0 commit@3,0 replaced@1,1 replaced@2,1 replaced@3,1 copy@4,0 copy@5,0 copy@6,0`

Result of `Merge WWWWWWWWWWWWWWWWWWWWWW-WORK into WWWWWWWWWWWWWWWWWWWWWW-MAIN`: changed=True, other branch unchanged=True, old tip kept=True, new commits=1, remote branches contained in the new tip=[]

```text
*   37d6eb1 Merge branch 'WWWWWWWWWWWWWWWWWWWWWW-WORK' into WWWWWWWWWWWWWWWWWWWWWW-MAIN (HEAD -> WWWWWWWWWWWWWWWWWWWWWW-MAIN)
|\  
| * 651122c f11 (WWWWWWWWWWWWWWWWWWWWWW-WORK)
| * 14ac75b f10
| * 4e35993 f9
| * 838f828 f8
| * 4fcaf06 f7
| * 2714b13 f6
| * 23759d8 f5
| * b0e4fbd f4
| * 2158528 f3
| * e4dd741 f2
| * 96aa994 f1
| * e6b5618 f0
* | b4fdc65 m10
* | 9cd5e81 m9
* | 19607fa m8
* | 737765f m7
* | f52a0f6 m6
* | 19fe8b1 m5
* | 0c859d0 m4
* | 87ad292 m3
* | eb07eb0 m2
* | 0e3a702 m1
* | 6980c6f m0
|/  
* 55e09c0 base
```

Result of `Rebase WWWWWWWWWWWWWWWWWWWWWW-WORK onto WWWWWWWWWWWWWWWWWWWWWW-MAIN (WWWWWWWWWWWWWWWWWWWWWW-WORK will be checked out first)`: changed=True, other branch unchanged=True, old tip kept=False, new commits=12, remote branches contained in the new tip=[]

```text
* fcff751 f11 (HEAD -> WWWWWWWWWWWWWWWWWWWWWW-WORK)
* 7b1b3ee f10
* 6da81a5 f9
* ee5f122 f8
* c09a8a9 f7
* 9792725 f6
* b1e7b8e f5
* cee0691 f4
* 2ff9a1d f3
* 2c05169 f2
* 4ce9462 f1
* a8fb71f f0
* 06eb82c m10 (WWWWWWWWWWWWWWWWWWWWWW-MAIN)
* d7e8e89 m9
* ee3babe m8
* 8163253 m7
* 49771c0 m6
* 685e73e m5
* ceef7ae m4
* b977fc7 m3
* 03a6a12 m2
* 4f43581 m1
* ec8bd6e m0
* bd45046 base
```

## pull: Pull and merge

- pictures: `['commit@0,0 commit@1,0 commit@1,1', 'commit@0,0 commit@1,0 commit@1,1 merge@2,0', 'commit@0,0 replaced@1,0 commit@1,1 copy@2,1']`
- changed: True; notice after: []

Before:

```text
* 69732d0 mine (HEAD -> feature)
| * f460429 Pushed from pull-0-sam (origin/feature)
|/  
* 0a70747 started
* fe83720 base (origin/main, origin/HEAD, main)
```

After:

```text
*   f672a49 Merge remote-tracking branch 'origin/feature' into feature (HEAD -> feature)
|\  
| * f460429 Pushed from pull-0-sam (origin/feature)
* | 69732d0 mine
|/  
* 0a70747 started
* fe83720 base (origin/main, origin/HEAD, main)
```

Window text:

```text
What is the difference?
Now
feature
origin/feature

Both buttons get the newest commits from the remote first.

Merge
feature
origin/feature

Every commit stays as it is. One new commit on feature joins the two sides.

Only feature changes. origin/feature stays as it is.

Like a wedding: both families keep their history.

Pull and merge
Rebase
feature
origin/feature

feature's commits are copied and put on top of origin/feature, in one straight line. The old ones are replaced.

Only feature changes. origin/feature stays as it is.

Like moving house: the same things, now in a new place.

Pull and rebase
Squash merge

Like a family photo: many moments become one picture.

A squash merge puts all commits of a branch into one new commit. Some sites offer it for pull requests. Switchyard has no squash merge.

Close
```

## pull: Pull and rebase

- pictures: `['commit@0,0 commit@1,0 commit@1,1', 'commit@0,0 commit@1,0 commit@1,1 merge@2,0', 'commit@0,0 replaced@1,0 commit@1,1 copy@2,1']`
- changed: True; notice after: []

Before:

```text
* aa7ef35 mine (HEAD -> feature)
| * 33f4233 Pushed from pull-1-sam (origin/feature)
|/  
* 51c1d81 started
* 44e4c12 base (origin/main, origin/HEAD, main)
```

After:

```text
* f493ea6 mine (HEAD -> feature)
* 33f4233 Pushed from pull-1-sam (origin/feature)
* 51c1d81 started
* 44e4c12 base (origin/main, origin/HEAD, main)
```

Window text:

```text
What is the difference?
Now
feature
origin/feature

Both buttons get the newest commits from the remote first.

Merge
feature
origin/feature

Every commit stays as it is. One new commit on feature joins the two sides.

Only feature changes. origin/feature stays as it is.

Like a wedding: both families keep their history.

Pull and merge
Rebase
feature
origin/feature

feature's commits are copied and put on top of origin/feature, in one straight line. The old ones are replaced.

Only feature changes. origin/feature stays as it is.

Like moving house: the same things, now in a new place.

Pull and rebase
Squash merge

Like a family photo: many moments become one picture.

A squash merge puts all commits of a branch into one new commit. Some sites offer it for pull requests. Switchyard has no squash merge.

Close
```

## pullOtherName: Pull and merge

- pictures: `['commit@0,0 commit@1,0 commit@1,1', 'commit@0,0 commit@1,0 commit@1,1 merge@2,0', 'commit@0,0 replaced@1,0 commit@1,1 copy@2,1']`
- changed: True; notice after: []

Before:

```text
* 696a60e mine (HEAD -> feature)
| * feaada3 Pushed from pullOtherName-0-sam (origin/review/other-name)
|/  
* ff47138 started
* dadddd3 base (origin/main, origin/HEAD, main)
```

After:

```text
*   906f24a Merge remote-tracking branch 'origin/review/other-name' into feature (HEAD -> feature)
|\  
| * feaada3 Pushed from pullOtherName-0-sam (origin/review/other-name)
* | 696a60e mine
|/  
* ff47138 started
* dadddd3 base (origin/main, origin/HEAD, main)
```

Window text:

```text
What is the difference?
Now
feature
origin/review/other…

Both buttons get the newest commits from the remote first.

Merge
feature
origin/review/other…

Every commit stays as it is. One new commit on feature joins the two sides.

Only feature changes. origin/review/other-name stays as it is.

Like a wedding: both families keep their history.

Pull and merge
Rebase
feature
origin/review/other…

feature's commits are copied and put on top of origin/review/other-name, in one straight line. The old ones are replaced.

Only feature changes. origin/review/other-name stays as it is.

Like moving house: the same things, now in a new place.

Pull and rebase
Squash merge

Like a family photo: many moments become one picture.

A squash merge puts all commits of a branch into one new commit. Some sites offer it for pull requests. Switchyard has no squash merge.

Close
```

## pullOtherName: Pull and rebase

- pictures: `['commit@0,0 commit@1,0 commit@1,1', 'commit@0,0 commit@1,0 commit@1,1 merge@2,0', 'commit@0,0 replaced@1,0 commit@1,1 copy@2,1']`
- changed: True; notice after: []

Before:

```text
* c6881eb mine (HEAD -> feature)
| * d9cfcb3 Pushed from pullOtherName-1-sam (origin/review/other-name)
|/  
* 0a4feac started
* 02fb7b7 base (origin/main, origin/HEAD, main)
```

After:

```text
* cc3dee0 mine (HEAD -> feature)
* d9cfcb3 Pushed from pullOtherName-1-sam (origin/review/other-name)
* 0a4feac started
* 02fb7b7 base (origin/main, origin/HEAD, main)
```

Window text:

```text
What is the difference?
Now
feature
origin/review/other…

Both buttons get the newest commits from the remote first.

Merge
feature
origin/review/other…

Every commit stays as it is. One new commit on feature joins the two sides.

Only feature changes. origin/review/other-name stays as it is.

Like a wedding: both families keep their history.

Pull and merge
Rebase
feature
origin/review/other…

feature's commits are copied and put on top of origin/review/other-name, in one straight line. The old ones are replaced.

Only feature changes. origin/review/other-name stays as it is.

Like moving house: the same things, now in a new place.

Pull and rebase
Squash merge

Like a family photo: many moments become one picture.

A squash merge puts all commits of a branch into one new commit. Some sites offer it for pull requests. Switchyard has no squash merge.

Close
```

## pullNewer: Pull and merge

- pictures: `['commit@0,0 commit@1,0 commit@1,1', 'commit@0,0 commit@1,0 commit@1,1 merge@2,0', 'commit@0,0 replaced@1,0 commit@1,1 copy@2,1']`
- changed: True; notice after: []

Before:

```text
* 6d51b09 mine (HEAD -> feature)
| * f12d982 Pushed from pullNewer-0-sam (origin/feature)
|/  
* b3e8fac started
* dcc1d95 base (origin/main, origin/HEAD, main)
```

After:

```text
*   06e877e Merge remote-tracking branch 'origin/feature' into feature (HEAD -> feature)
|\  
| * 04b2040 Pushed from pullNewer-0-lee (origin/feature)
| * f12d982 Pushed from pullNewer-0-sam
* | 6d51b09 mine
|/  
* b3e8fac started
* dcc1d95 base (origin/main, origin/HEAD, main)
```

Window text:

```text
What is the difference?
Now
feature
origin/feature

Both buttons get the newest commits from the remote first.

Merge
feature
origin/feature

Every commit stays as it is. One new commit on feature joins the two sides.

Only feature changes. origin/feature stays as it is.

Like a wedding: both families keep their history.

Pull and merge
Rebase
feature
origin/feature

feature's commits are copied and put on top of origin/feature, in one straight line. The old ones are replaced.

Only feature changes. origin/feature stays as it is.

Like moving house: the same things, now in a new place.

Pull and rebase
Squash merge

Like a family photo: many moments become one picture.

A squash merge puts all commits of a branch into one new commit. Some sites offer it for pull requests. Switchyard has no squash merge.

Close
```

## pullNewer: Pull and rebase

- pictures: `['commit@0,0 commit@1,0 commit@1,1', 'commit@0,0 commit@1,0 commit@1,1 merge@2,0', 'commit@0,0 replaced@1,0 commit@1,1 copy@2,1']`
- changed: True; notice after: []

Before:

```text
* 5691e7a mine (HEAD -> feature)
| * 10f9af6 Pushed from pullNewer-1-sam (origin/feature)
|/  
* e14d175 started
* bec0801 base (origin/main, origin/HEAD, main)
```

After:

```text
* edfd1fd mine (HEAD -> feature)
* a19f19f Pushed from pullNewer-1-lee (origin/feature)
* 10f9af6 Pushed from pullNewer-1-sam
* e14d175 started
* bec0801 base (origin/main, origin/HEAD, main)
```

Window text:

```text
What is the difference?
Now
feature
origin/feature

Both buttons get the newest commits from the remote first.

Merge
feature
origin/feature

Every commit stays as it is. One new commit on feature joins the two sides.

Only feature changes. origin/feature stays as it is.

Like a wedding: both families keep their history.

Pull and merge
Rebase
feature
origin/feature

feature's commits are copied and put on top of origin/feature, in one straight line. The old ones are replaced.

Only feature changes. origin/feature stays as it is.

Like moving house: the same things, now in a new place.

Pull and rebase
Squash merge

Like a family photo: many moments become one picture.

A squash merge puts all commits of a branch into one new commit. Some sites offer it for pull requests. Switchyard has no squash merge.

Close
```

## pullStaleMerged: Pull and merge (button absent)

- pictures: `['commit@0,0 commit@1,0 commit@2,0', 'commit@0,0 replaced@1,0 replaced@2,0 copy@1,1']`

Window text:

```text
What is the difference?
Now
feature
origin/feature

Both buttons get the newest commits from the remote first.

Rebase
feature
origin/feature

feature's commits are copied into one straight line on top of origin/feature, without the merge commit. The old ones are replaced.

Only feature changes. origin/feature stays as it is.

Like moving house: the same things, now in a new place.

Pull and rebase
Squash merge

Like a family photo: many moments become one picture.

A squash merge puts all commits of a branch into one new commit. Some sites offer it for pull requests. Switchyard has no squash merge.

Close
```

## pullStaleMerged: Pull and rebase

- pictures: `['commit@0,0 commit@1,0 commit@2,0', 'commit@0,0 replaced@1,0 replaced@2,0 copy@1,1']`
- changed: False; notice after: []

Before:

```text
*   2d26172 merged in a terminal (HEAD -> feature)
|\  
| * deeb76e Pushed from pullStaleMerged-1-sam (origin/feature)
* | 10b7aaa mine
|/  
* 72d97b0 started
* ee83a39 base (origin/main, origin/HEAD, main)
```

After:

```text
*   2d26172 merged in a terminal (HEAD -> feature)
|\  
| * deeb76e Pushed from pullStaleMerged-1-sam (origin/feature)
* | 10b7aaa mine
|/  
* 72d97b0 started
* ee83a39 base (origin/main, origin/HEAD, main)
```

Window text:

```text
What is the difference?
Now
feature
origin/feature

Both buttons get the newest commits from the remote first.

Rebase
feature
origin/feature

feature's commits are copied into one straight line on top of origin/feature, without the merge commit. The old ones are replaced.

Only feature changes. origin/feature stays as it is.

Like moving house: the same things, now in a new place.

Pull and rebase
Squash merge

Like a family photo: many moments become one picture.

A squash merge puts all commits of a branch into one new commit. Some sites offer it for pull requests. Switchyard has no squash merge.

Close
```

## pullStaleReset: Pull and merge (button absent)

- pictures: `['commit@0,0']`

Window text:

```text
What is the difference?
Now
feature
origin/feature

Both buttons get the newest commits from the remote first.

Squash merge

Like a family photo: many moments become one picture.

A squash merge puts all commits of a branch into one new commit. Some sites offer it for pull requests. Switchyard has no squash merge.

Close
```

## pullStaleReset: Pull and rebase (button absent)

- pictures: `['commit@0,0']`

Window text:

```text
What is the difference?
Now
feature
origin/feature

Both buttons get the newest commits from the remote first.

Squash merge

Like a family photo: many moments become one picture.

A squash merge puts all commits of a branch into one new commit. Some sites offer it for pull requests. Switchyard has no squash merge.

Close
```


## Rebase that changes nothing, commits pushed

```json
{"sentence":"feature already has every commit of main, so nothing changes.","question":"Rebase feature onto main?\n\n2 commits of feature are already on a remote branch. The rebase rewrites them.\n\nfeature will need a force push afterwards, and others who use that remote branch will have to fetch it again.\n\nCancel\nRebase","unchanged":true}
```
