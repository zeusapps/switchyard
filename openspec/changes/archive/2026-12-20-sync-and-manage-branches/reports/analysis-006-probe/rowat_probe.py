"""Line-by-line port of rowAt(data, index, wip) and its WeakMap caches (ui/src/app/state/with-graph.ts, Build 9),
checked against the Analysis 5 transform (../analysis-005-probe/transform_probe.py) at several page sizes. Read-only."""
import os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "analysis-005-probe"))
import layout_probe as L
from transform_probe import transform, invariants

class Layout:  # a GraphLayout object; identity matters for the caches
    __slots__ = ("column", "lines")
    def __init__(s, column, lines): s.column, s.lines = column, lines

class Lines(list):  # a GraphLine[] array; identity matters for the caches
    __hash__ = object.__hash__
    def __eq__(s, o): return s is o

shifted_layouts, shifted_line_lists = {}, {}  # id -> (obj, column, last, result); keeps obj alive like a WeakMap key

def shifted_lines(lines, column, last):
    known = shifted_line_lists.get(id(lines))
    if known and known[0] is lines and known[1] == column and known[2] == last: return known[3]
    move = lambda c: c + 1 if c >= column else c
    result = Lines((move(f), t if last else move(t), c, d) for f, t, c, d in lines)
    shifted_line_lists[id(lines)] = (lines, column, last, result)
    return result

def shifted(layout, column, last):
    known = shifted_layouts.get(id(layout))
    if known and known[0] is layout and known[1] == column and known[2] == last: return known[3]
    result = Layout(layout.column + 1 if layout.column >= column else layout.column, shifted_lines(layout.lines, column, last))
    shifted_layouts[id(layout)] = (layout, column, last, result)
    return result

def row_at(data, index, wip=False):
    P = data["P"]
    if index < 0 or index >= data["rowCount"]: return None
    page_index = index // P; page = data["pages"].get(page_index); offset = index - page_index * P
    usual = page["layout"][offset] if page and offset < len(page["layout"]) else None
    if usual is None: return None
    head = (data["headRow"], data["headColumn"]) if wip and data["headRow"] is not None and data["headColumn"] is not None else None
    def at(layout, row_index):
        return shifted(layout, head[1], row_index == head[0] - 1) if layout is not None and head and row_index < head[0] else layout
    nxt_page = data["pages"].get(page_index + 1)
    nxt = at(page["layout"][offset + 1] if offset + 1 < len(page["layout"]) else (nxt_page["layout"][0] if nxt_page else None), index + 1)
    if offset > 0: above = at(page["layout"][offset - 1], index - 1).lines
    elif head and page["linesAbove"] is not None and index - 1 < head[0]: above = shifted_lines(page["linesAbove"], head[1], index == head[0])
    else: above = page["linesAbove"] if page["linesAbove"] is not None else []
    return at(usual, index), list(above), (nxt.column if nxt else None)

def paged(normal, P, head_row, head_col):
    objs = [Layout(col, Lines(lines)) for col, _, lines, _ in normal]
    pages = {s // P: {"layout": objs[s:s + P], "linesAbove": objs[s - 1].lines if s > 0 else None} for s in range(0, len(objs), P)}
    return {"P": P, "rowCount": len(objs), "headRow": head_row, "headColumn": head_col, "pages": pages}

def expected(rows):
    return [((rows[i][0], list(rows[i][2])), list(rows[i - 1][2]) if i else [], rows[i + 1][0] if i + 1 < len(rows) else None) for i in range(len(rows))]

def got(data, wip):
    return [((v[0].column, list(v[0].lines)), v[1], v[2]) for v in (row_at(data, i, wip) for i in range(data["rowCount"]))]

def check(nodes, head_index, P, counters):
    normal, _ = L.compute(nodes)
    h = normal[head_index][0]                     # RepositorySnapshot.HeadColumn = Layout.Rows[HeadRow].Column
    data = paged(normal, P, head_index, h)
    want_wip = expected(transform(normal, head_index, h) if head_index > 0 else normal)
    want_usual = expected(normal)
    # interleave: wip on, off, on (cache reuse and the switch when changes vanish)
    for wip, want in ((True, want_wip), (False, want_usual), (True, want_wip)):
        if got(data, wip) != want: counters["mismatch"] += 1; return
    # invariants of the drawn rows (no node or line in HEAD's lane above HEAD except the bend; no dangling line)
    if head_index > 0 and invariants([(l[0], 0, tuple(l[1]), False) for l, _, _ in want_wip], head_index, h): counters["invariant"] += 1
    # HEAD moves on the same page objects (not done by the app, which reloads; proves the cache key is complete)
    other = (head_index + 3) % len(nodes)
    data["headRow"], data["headColumn"] = other, normal[other][0]
    if got(data, True) != expected(transform(normal, other, normal[other][0]) if other > 0 else normal): counters["moved"] += 1
    # HEAD missing or unborn: no shift
    data["headRow"], data["headColumn"] = None, None
    if got(data, True) != want_usual: counters["missing"] += 1
    counters["runs"] += 1

def run():
    sizes = (1, 2, 3, 7, 200)
    c = dict(runs=0, mismatch=0, invariant=0, moved=0, missing=0)
    rng = random.Random(61)
    for _ in range(1500):
        nodes = L.random_history(rng.randint(2, 120), rng)
        idx = rng.randrange(len(nodes))
        for P in sizes: check(nodes, idx, P, c)
    print("random histories:", c)
    c = dict(runs=0, mismatch=0, invariant=0, moved=0, missing=0)
    nodes = L.repo_nodes()
    for idx in range(len(nodes)):
        for P in sizes: check(nodes, idx, P, c)
    print(f"this repository ({len(nodes)} rows, every row as HEAD):", c)
    # HEAD as the first row of a page, and HEAD on a later page than the rows drawn (only page 0 fetched)
    c = dict(first_of_page=0, first_bad=0, later_page=0, later_bad=0)
    for _ in range(800):
        nodes = L.random_history(rng.randint(10, 120), rng)
        normal, _ = L.compute(nodes)
        P = rng.randint(2, 9)
        heads = [i for i in range(P, len(nodes), P)]
        if not heads: continue
        idx = rng.choice(heads); h = normal[idx][0]
        want = expected(transform(normal, idx, h))
        data = paged(normal, P, idx, h)
        c["first_of_page"] += 1
        if got(data, True) != want: c["first_bad"] += 1
        data = paged(normal, P, idx, h)
        data["pages"] = {0: data["pages"][0]}
        c["later_page"] += 1
        for i in range(P):
            v = row_at(data, i, True); w = want[i]
            nxt = w[2] if i + 1 < P else None   # next page not fetched: nextColumn is null, as before
            if ((v[0].column, list(v[0].lines)), v[1], v[2]) != (w[0], w[1], nxt): c["later_bad"] += 1; break
    print("page boundaries:", c)

if __name__ == "__main__":
    run()
