"""Mutation check: the rowat_probe port must fail when the lower-end exception is dropped or HEAD's row is shifted too. Read-only."""
import sys, io, contextlib
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
with contextlib.redirect_stdout(io.StringIO()):
    import rowat_probe as R
orig = R.shifted_lines
def no_last(lines, column, last): return orig(lines, column, False)
R.shifted_lines = no_last
c = dict(runs=0, mismatch=0, invariant=0, moved=0, missing=0)
nodes = R.L.repo_nodes()
for idx in range(len(nodes)): R.check(nodes, idx, 7, c)
print("mutation (no lower-end exception):", c)
R.shifted_lines = orig; R.shifted_layouts.clear(); R.shifted_line_lists.clear()
orig_row_at = R.row_at
def row_at_le(data, index, wip=False):
    d = dict(data); 
    if d["headRow"] is not None: d["headRow"] = d["headRow"] + 1
    return orig_row_at(d, index, wip)
R.row_at = row_at_le
c = dict(runs=0, mismatch=0, invariant=0, moved=0, missing=0)
for idx in range(len(nodes)): R.check(nodes, idx, 7, c)
print("mutation (shift HEAD's row too):", c)
