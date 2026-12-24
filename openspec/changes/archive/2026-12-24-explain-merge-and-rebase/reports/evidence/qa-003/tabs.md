# qa-003: menus and keyboard

[tabs.spec.ts.txt](tabs.spec.ts.txt). `menusAfter` is the number of open menus after another tab became active through the API. `stays` is the same for a tab or group menu.

```
{"kind":"commit","opened":true,"first":"Copy commit hash","menusAfter":0}
{"kind":"branch","opened":true,"first":"Show in graph","menusAfter":0}
{"kind":"drop","opened":true,"first":"side and wt-one-c are already together","menusAfter":1}
{"kind":"file","opened":true,"first":"Open changes","menusAfter":0}
{"back":["H2 What is the difference?","BUTTON Close","BUTTON Rebase main onto feature","BUTTON Merge feature into main","BUTTON Close"],"forward":["H2 What is the difference?","BUTTON Merge feature into main","BUTTON Rebase main onto feature","BUTTON Close","BUTTON Merge feature into main"]}
{"what":"tab menu: copy path","stays":1,"copied":"wt-one"}
{"what":"tab menu: rename","stays":1,"field":"wt-one"}
{"what":"tab menu: color","stays":1,"colors":["projt=0","wt-one=0","wt-two=0","othert=2"]}
{"what":"group menu: copy project path","stays":1,"copied":"projt"}
{"what":"group menu: rename","stays":1,"field":"projt"}
{"what":"close asks","text":"Close wt-one of projt?  <temp>\\t-trees\\wt-one  The repository itself will not change.  Cancel Close tab"}
{"what":"tab menu: close","stays":1,"left":["projt","wt-two","othert"]}
{"what":"tab menu: its tab goes","menus":0}
{"what":"group menu: one member goes","menus":0}
{"what":"group menu: all members go","menus":0,"left":["othert"]}
{"what":"group menu: close group","left":["othert"]}
```

## Drop menu (QA-041)

```
{"what":"drop menu after another tab became active","open":1,"items":["Merge x into y (y will be checked out first)","Rebase x onto y (x will be checked out first)"],"before":["projd [main]","wt-one [wt-one-d]","wt-two [wt-two-d]"],"after":["projd [main]","wt-one [wt-one-d]","wt-two [y]"],"notices":[]}
```
