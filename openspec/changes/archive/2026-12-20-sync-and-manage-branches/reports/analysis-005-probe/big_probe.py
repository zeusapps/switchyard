import random, sys, time
sys.path.insert(0, sys.argv[1])
import layout_probe as L

def realistic(n, rng):
    # Oldest first: a main line, feature branches of 1-8 commits merged back, 3 open branches at the end.
    commits, main, i = [], None, 0
    def add(parents):
        nonlocal i
        h = f"c{i}"; i += 1; commits.append((h, parents, False)); return h
    main = add([])
    while i < n - 30:
        if rng.random() < 0.3:
            b = main
            for _ in range(rng.randint(1, 8)): b = add([b])
            if rng.random() < 0.5: main = add([main])  # main moved meanwhile
            main = add([main, b])
        else:
            main = add([main])
    tips = []
    for _ in range(3):
        b = main
        for _ in range(rng.randint(2, 8)): b = add([b])
        tips.append(b)
    for _ in range(5): main = add([main])
    return list(reversed(commits)), tips

rng = random.Random(5)
nodes, tips = realistic(100_000, rng)
t = time.perf_counter(); normal, w = L.compute(nodes); t1 = time.perf_counter() - t
index = {n[0]: k for k, n in enumerate(nodes)}
for head in tips + [nodes[40][0]]:
    idx = index[head]; hc = normal[idx][0]
    t = time.perf_counter(); wip, w2 = L.compute(nodes, head, hc); t2 = time.perf_counter() - t
    differ = [k for k, (a, b) in enumerate(zip(normal, wip)) if a != b]
    pages = sorted({k // 200 for k in differ})
    print(f"rows={len(nodes)} head_row={idx} head_col={hc} width {w}->{w2} python normal={t1:.2f}s wip={t2:.2f}s rows_differ={len(differ)} last_differing_row={differ[-1] if differ else None} pages_differ={len(pages)}/{(len(nodes)+199)//200}")
