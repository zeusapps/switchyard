"""Alternative: derive the free-HEAD-lane rows from the usual layout by shifting columns >= h one to the right above HEAD."""
import random, sys
import layout_probe as L

def transform(normal, idx, h):
    s = lambda c: c + 1 if c >= h else c
    out = []
    for r, (col, color, lines, miss) in enumerate(normal):
        if r >= idx: out.append((col, color, lines, miss)); continue
        last = r == idx - 1
        out.append((s(col), color, tuple((s(f), t if last else s(t), c, d) for f, t, c, d in lines), miss))
    return out

def invariants(rows, idx, h):
    p = []
    for i in range(idx):
        col, _, lines, _ = rows[i]
        if col == h: p.append("node in head lane")
        for f, t, _, _ in lines:
            if f == h or (i < idx - 1 and t == h): p.append("line in head lane")
    for i in range(len(rows) - 1):
        froms = {l[0] for l in rows[i + 1][2]} | {rows[i + 1][0]}
        if any(t not in froms for _, t, _, _ in rows[i][2]): p.append(f"dangling {i}"); break
    return p

rng = random.Random(31); bad = 0; runs = 4000; below = 0
for _ in range(runs):
    nodes = L.random_history(rng.randint(3, 200), rng)
    head = rng.choice([n for n in nodes if not n[2]])[0]
    normal, _ = L.compute(nodes)
    idx = next(i for i, n in enumerate(nodes) if n[0] == head)
    if idx == 0: continue
    h = normal[idx][0]
    t = transform(normal, idx, h)
    if invariants(t, idx, h): bad += 1
print(f"transform: runs={runs} invariant_failures={bad}; rows at and below HEAD are the usual rows by construction")
nodes = L.repo_nodes(); normal, _ = L.compute(nodes)
fails = sum(bool(invariants(transform(normal, i, normal[i][0]), i, normal[i][0])) for i in range(1, len(nodes)))
print(f"transform on this repository: heads={len(nodes)-1} invariant_failures={fails}")
