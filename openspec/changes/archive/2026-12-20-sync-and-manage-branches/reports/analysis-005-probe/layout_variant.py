"""Port of GraphLayout.Compute (with free HEAD lane) for invariant probes. Read-only."""
import random, subprocess, sys, time

class Lane:
    __slots__ = ("waiting", "color", "dashed")
    def __init__(s, w, c, d): s.waiting, s.color, s.dashed = w, c, d

RESERVED = Lane("", 0, False)
NO_RIGHT_RULE = False
COLORS = 8

def first_free(lanes, frm=0):
    for i in range(frm, len(lanes)):
        if lanes[i] is None: return i
    return max(len(lanes), frm)

def occupy(lanes, col, lane):
    while len(lanes) <= col: lanes.append(None)
    lanes[col] = lane

def compute(nodes, head=None, head_col=0):
    known = {h for h, _, _ in nodes}
    lanes, column_of, colors, rows, widest = [], {}, 0, [], 0
    head_index = -1
    if head is not None:
        for i, (h, _, _) in enumerate(nodes):
            if h == head: head_index = i; break
    if head_index > 0:
        head_col = min(max(head_col, 0), 8191)
        occupy(lanes, head_col, RESERVED)
    for index, (h, parents, stash) in enumerate(nodes):
        into_head = head_index > 0 and index + 1 == head_index
        if index == head_index and head_index > 0:
            lanes[head_col] = None
            column = head_col
            if h in column_of:
                frm = column_of.pop(h); color = lanes[frm].color; lanes[frm] = None
            else:
                color = colors % COLORS; colors += 1
        elif h in column_of:
            column = column_of.pop(h); color = lanes[column].color; lanes[column] = None
        else:
            column = first_free(lanes); color = colors % COLORS; colors += 1; occupy(lanes, column, None)
        lines = []
        for c, lane in enumerate(lanes):
            if lane is not None and lane is not RESERVED:
                lines.append((c, head_col if into_head and lane.waiting == head else c, lane.color, lane.dashed))
        missing = False; first = True
        for p in parents:
            if p not in known:
                missing = True; first = False; continue
            if p in column_of:
                existing = column_of[p]; lane = lanes[existing]
                dashed = stash
                if not stash: lane.dashed = False
                lines.append((column, head_col if into_head and p == head else existing, color if first else lane.color, dashed))
            else:
                right = head_index > 0 and p == head and not NO_RIGHT_RULE
                into = head_index > 0 and p == head
                if first and len(lanes) > column and lanes[column] is None and not (right and column <= head_col):
                    target = column
                else:
                    target = first_free(lanes, head_col + 1 if right else 0)
                if first: lane_color = color
                else: lane_color = colors % COLORS; colors += 1
                occupy(lanes, target, Lane(p, lane_color, stash))
                column_of[p] = target
                lines.append((column, head_col if into_head and into else target, lane_color, stash))
            first = False
        widest = max(widest, max(len(lanes), column + 1))
        rows.append((column, color, tuple(lines), missing))
        while lanes and lanes[-1] is None: lanes.pop()
    return rows, widest

def random_history(n, rng, branchiness=0.15, merges=0.1, stashes=0.03):
    # Build commits oldest first, then emit newest first (a topological, date-like order).
    commits = []  # (hash, parents, stash)
    plain = []
    tips = []
    for i in range(n):
        h = f"c{i}"
        if not commits: parents = []
        else:
            if tips and rng.random() > branchiness: base = rng.choice(tips)
            else: base = rng.choice(plain)
            parents = [base]
            if rng.random() < merges and len(commits) > 2:
                other = rng.choice(plain)
                if other != base: parents.append(other)
            if base in tips: tips.remove(base)
        is_stash = bool(commits) and rng.random() < stashes
        if is_stash: parents = parents[:1]
        commits.append((h, parents, is_stash))
        if not is_stash: tips.append(h); plain.append(h)
    return list(reversed(commits))

def check(nodes, head):
    normal, _ = compute(nodes)
    idx = next(i for i, n in enumerate(nodes) if n[0] == head)
    hc = normal[idx][0]
    wip, widest = compute(nodes, head, hc)
    problems = []
    if idx <= 0:
        if wip != normal: problems.append("differs at top")
        return problems, 0, 0
    # colors identical
    for i, (a, b) in enumerate(zip(normal, wip)):
        if a[1] != b[1]: problems.append(f"color row {i}"); break
    crossings = 0
    for i in range(idx):
        col, _, lines, _ = wip[i]
        if col == hc: problems.append(f"node in head lane row {i}")
        for f, t, _, _ in lines:
            if i < idx - 1 and (f == hc or t == hc): problems.append(f"line in head lane row {i}")
            if i == idx - 1 and f == hc: problems.append(f"line from head lane row {i}")
            if min(f, t) < hc < max(f, t): crossings += 1
    if wip[idx][0] != hc: problems.append("head not in its column")
    # line continuity: every line's to column is a node column or a from column of the next row
    for i in range(len(wip) - 1):
        nxt_col, _, nxt_lines, _ = wip[i + 1]
        froms = {l[0] for l in nxt_lines} | {nxt_col}
        for f, t, _, _ in wip[i][2]:
            if t not in froms: problems.append(f"dangling line row {i} to {t}"); break
    differ = sum(1 for a, b in zip(normal, wip) if a != b)
    return problems, crossings, differ

def fuzz(runs=3000, seed=7):
    rng = random.Random(seed)
    bad = 0; total_cross = 0; cross_cases = 0; example = None
    for r in range(runs):
        nodes = random_history(rng.randint(3, 60), rng)
        commit_rows = [n for n in nodes if not n[2]]
        head = rng.choice(commit_rows)[0]
        problems, cross, _ = check(nodes, head)
        if problems:
            bad += 1
            if bad <= 5: print("PROBLEM", problems[:3], "head", head, nodes if len(nodes) < 15 else len(nodes))
        if cross:
            cross_cases += 1; total_cross += cross
            if example is None or len(nodes) < len(example[0]): example = (nodes, head, cross)
    print(f"fuzz runs={runs} problem_runs={bad} runs_with_head_lane_crossings={cross_cases} crossings={total_cross}")
    if example: print("smallest crossing example:", example)

def repo_nodes():
    out = subprocess.run(["git", "log", "--branches", "--remotes", "--tags", "HEAD", "--date-order", "--format=%H %P"], capture_output=True, text=True, check=True).stdout
    return [(p[0], p[1:], False) for p in (l.split() for l in out.splitlines())]

def repo_probe():
    nodes = repo_nodes()
    worst = 0; cases = 0; tot = 0
    for i in range(1, len(nodes)):
        problems, cross, differ = check(nodes, nodes[i][0])
        assert not problems, problems
        cases += 1; tot += differ; worst = max(worst, differ)
    print(f"repo rows={len(nodes)} heads_tried={cases} rows_differing_mean={tot/cases:.1f} max={worst}")

def big_probe(n=100_000, seed=3):
    rng = random.Random(seed)
    nodes = random_history(n, rng, branchiness=0.05, merges=0.05, stashes=0.0)
    t = time.perf_counter(); normal, w = compute(nodes); t1 = time.perf_counter() - t
    head = nodes[n // 2][0]
    hc = normal[n // 2][0]
    t = time.perf_counter(); wip, w2 = compute(nodes, head, hc); t2 = time.perf_counter() - t
    differ = [i for i, (a, b) in enumerate(zip(normal, wip)) if a != b]
    pages = len({i // 200 for i in differ})
    print(f"big n={n} width normal={w} wip={w2} python normal={t1:.2f}s wip={t2:.2f}s rows_differ={len(differ)} last_differ={differ[-1] if differ else None} pages_differ={pages}/{(n+199)//200}")

def spec(*lines):
    out=[]
    for l in lines:
        st=l.startswith('*'); a,b=l.lstrip('*').split(':'); out.append((a,[x for x in b.split(',') if x],st))
    return out

def unit():
    r,w=compute(spec("T3:T2","T2:T1","T1:H","H:B","B:"),"H",0)
    assert [x[0] for x in r]==[1,1,1,0,0] and r[2][2]==((1,0,0,False),) and r[3][1]==0 and w==2, r
    r,_=compute(spec("T:H","H:A,B","A:R","B:R","R:"),"H",0)
    assert [x[0] for x in r]==[1,0,0,1,0] and r[1][2]==((0,0,0,False),(0,1,1,False)), r
    r,_=compute(spec("U:V","H:P","P:"),"H",0); assert [x[0] for x in r]==[1,0,0]
    r,_=compute(spec("*S:A","X:A","A:B","B:"),"A",0); assert [x[0] for x in r]==[1,2,0,0]
    print("port reproduces the five C# test expectations")


if __name__ == "__main__":
    import sys
    unit()
    fuzz()
    NO_RIGHT_RULE = True
    globals()["NO_RIGHT_RULE"] = True
    print("variant without the right-of-HEAD placement rule:")
    try: unit()
    except AssertionError as e: print("unit expectations differ:", e)
    fuzz()
