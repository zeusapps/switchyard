# qa-003: names in the pictures

[labels.spec.ts.txt](labels.spec.ts.txt). Eight pairs of names (ordinary, long, wide Latin capitals, Japanese, Korean, emoji, Thai and Arabic, full and half width), five histories each. For every picture of the drop menu the test reads the box of each name. "Over" is a name past the edge of the picture, "overlap" two names on each other, "cut count" a commit count that is not whole.

| Engine | Histories | Pictures | Over | Overlap | Cut count |
| --- | --- | --- | --- | --- | --- |
| Edge | 40 | 136 | 0 | 0 | 0 |
| WebKit for Windows | 40 | 136 | 0 | 0 | 0 |
