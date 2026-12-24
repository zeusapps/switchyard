# qa-002: random histories and window use

## Random histories

[fuzz.spec.ts.txt](fuzz.spec.ts.txt) built 160 histories (merges of side branches, pushes, force pushes, pushes to another name, a moved target). It compared the kept count, the copy count, the pushed count and the force flag of the read with the result of the real rebase and a real push of `feature` to `origin`. Differences: 0.

- Histories with a merge of their own: 118. With kept commits: 102. With pushed commits: 76.
- Push refused and force flag set: 59. Push accepted and flag not set: 101.
- Limits: every side branch changes its own files, so there are no conflicts and no equal changes. No upstream of another name.

## Window and keyboard

[use.spec.ts.txt](use.spec.ts.txt)

```
{"view":[1440,900],"state":{"scrollTop":0,"scrollHeight":531,"clientHeight":531,"heading":true,"now":true},"focus":"H2   What is the difference?"}
{"view":[1440,600],"state":{"scrollTop":0,"scrollHeight":531,"clientHeight":531,"heading":true,"now":true},"focus":"H2   What is the difference?"}
{"view":[1024,600],"state":{"scrollTop":0,"scrollHeight":531,"clientHeight":531,"heading":true,"now":true},"focus":"H2   What is the difference?"}
{"view":[800,600],"state":{"scrollTop":0,"scrollHeight":564,"clientHeight":564,"heading":true,"now":true},"focus":"H2   What is the difference?"}
{"view":[800,500],"state":{"scrollTop":0,"scrollHeight":564,"clientHeight":466,"heading":true,"now":true},"focus":"H2   What is the difference?"}
{"view":[1440,500],"state":{"scrollTop":0,"scrollHeight":531,"clientHeight":466,"heading":true,"now":true},"focus":"H2   What is the difference?"}
{"view":[420,600],"state":{"scrollTop":0,"scrollHeight":825,"clientHeight":566,"heading":true,"now":true},"focus":"H2   What is the difference?"}
{"view":[720,450],"state":{"scrollTop":0,"scrollHeight":581,"clientHeight":416,"heading":true,"now":true},"focus":"H2   What is the difference?"}
{"forward":["H2   What is the difference?","BUTTON   Merge feature into main","BUTTON   Rebase main onto feature","BUTTON explain-close  Close","BUTTON   Merge feature into main"],"after":"DIV sidebar-tree  Branches, remotes, worktrees, stashes and tags","backFromTitle":"BUTTON   Rebase main onto feature","enterOnTitle":1,"tree":"- dialog \"What is the difference?\":\n  - heading \"What is the difference?\" [level=2]\n  - text: Now\n  - heading \"Merge\" [level=3]\n  - paragraph: Every commit stays as it is. One new commit on main joins the two sides.\n  - paragraph: Only main changes. feature stays as it is.\n  - paragraph: \"Like a wedding: both families keep their history.\"\n  - button \"Merge feature into main\"\n  - heading \"Rebase\" [level=3]\n  - paragraph: main's commits are copied and put on top of feature, in one straight line. The old ones are replaced.\n  - paragraph: Only main changes. feature stays as it is.\n  - paragraph: \"Like moving house: the same things, now in a new place.\"\n  - button \"Rebase main onto feature\"\n  - heading \"Squash merge\" [level=3]\n  - paragraph: \"Like a family photo: many moments become one picture.\"\n  - paragraph: A squash merge puts all commits of a branch into one new commit. Some sites offer it for pull requests. Switchyard has no squash merge.\n  - button \"Close\""}
{"kept":"light","dots":["commit@0,0 commit@1,1 commit@2,1 commit@3,1","commit@0,0 commit@1,1 commit@2,1 commit@3,1 merge@4,0","commit@0,0 commit@1,1 commit@2,1 replaced@3,1 copy@3,0 copy@4,0"]}
{"kept":"dark","dots":["commit@0,0 commit@1,1 commit@2,1 commit@3,1","commit@0,0 commit@1,1 commit@2,1 commit@3,1 merge@4,0","commit@0,0 commit@1,1 commit@2,1 replaced@3,1 copy@3,0 copy@4,0"]}
```
