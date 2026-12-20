import random, layout_variant as L
rng = random.Random(23); diff = 0; runs = 4000; left_children = 0; ex = None
for r in range(runs):
    nodes = L.random_history(rng.randint(3, 400), rng)
    head = rng.choice([n for n in nodes if not n[2]])[0]
    normal, _ = L.compute(nodes)
    idx = next(i for i, n in enumerate(nodes) if n[0] == head)
    hc = normal[idx][0]
    L.NO_RIGHT_RULE = False; a = L.compute(nodes, head, hc)
    L.NO_RIGHT_RULE = True; b = L.compute(nodes, head, hc)
    if hc > 0 and idx > 0: left_children += 1
    if a != b:
        diff += 1
        if ex is None or len(nodes) < len(ex[0]): ex = (nodes, head, hc, a[0], b[0])
print(f"runs={runs} head_column_above_zero={left_children} layouts_differ={diff}")
if ex:
    nodes, head, hc, a, b = ex
    print("smallest:", nodes, "head", head, "col", hc)
    print(" with rule   :", [(r[0], r[2]) for r in a])
    print(" without rule:", [(r[0], r[2]) for r in b])
