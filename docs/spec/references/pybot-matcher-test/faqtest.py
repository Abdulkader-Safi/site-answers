import collections
import json
import math
import re
import sys
import time

sys.path.insert(0, sys.argv[1])
from bot.knowledge import lookup as L
from bot.modules import understand as U

F = json.load(open(sys.argv[2]))
rows = json.load(open(sys.argv[3]))
STOP = set(
    "a an the and or but if so as at by for from in into of on to up with about than that this these those it its is are was were be been being am do does did can could should would will may might must not no i me my we you your he she they them their there here when where what which who how why have has had get got any some really actually just when one use using make makes does".split()
)


def words(s):
    return [
        w
        for w in re.findall(r"[a-z0-9][a-z0-9.+#-]*", s.lower().replace("'", ""))
        if w.strip(".-") not in STOP
    ]


def norm(w):
    w = w.strip(".-")
    for e in ("ing", "ies", "es", "ed", "s"):
        if len(w) - len(e) >= 4 and w.endswith(e):
            return w[: -len(e)]
    return w


qs = [
    (f["id"], [norm(w) for w in words(f["q"])], [norm(w) for w in words(f["t"])])
    for f in F
]
df = collections.Counter(w for _, q, t in qs for w in set(q + t))
N = len(qs)
idf = lambda w: math.log(1 + N / df[w]) if w in df else 0


def understood(q):
    m = {}
    U.observe(q, m)
    return m.get("understood") or {"clean": q, "text": q}


def A(q):  # PyBot matcher, generated single-word keys
    e = L.find(understood(q), entries=EA)
    return [e.id] if e else []


def edit1(a, b):
    if abs(len(a) - len(b)) > 1:
        return False
    if a == b:
        return True
    i = 0
    while i < min(len(a), len(b)) and a[i] == b[i]:
        i += 1
    return (
        a[i + 1 :] == b[i + 1 :]
        or a[i:] == b[i + 1 :]
        or a[i + 1 :] == b[i:]
        or (
            a[i + 1 : i + 2] == b[i : i + 1]
            and a[i : i + 1] == b[i + 1 : i + 2]
            and a[i + 2 :] == b[i + 2 :]
        )
    )


def B(
    q, thr=0.45
):  # PyBot idea + rare words count more + share of the question covered
    u = understood(q)
    W = [norm(w) for w in words(u.get("clean") or q)]
    W2 = []
    for w in dict.fromkeys(W):
        if w not in df and len(w) >= 4:
            c = [x for x in df if edit1(w, x)]
            if c:
                w = max(c, key=lambda x: df[x])
        W2.append(w)
    unk = math.log(1 + N)
    tot = sum(idf(w) or unk for w in W2) or 1
    S = []
    for i, ws, ts in qs:
        hit = [w for w in W2 if w in ws]
        th = [w for w in W2 if w in ts and w not in ws]
        s = sum(map(idf, hit)) + 0.5 * sum(map(idf, th))
        n = len(hit) + len(th)
        if n:
            S.append(
                (
                    s
                    / tot
                    * (
                        0.75 + 0.25 * sum(map(idf, hit)) / (sum(map(idf, set(ws))) or 1)
                    ),
                    n,
                    i,
                )
            )
    S.sort(reverse=True)
    return [i for s, n, i in S[:3] if s >= thr and n >= min(2, len(W2))]


EA = [L.entry(i, tuple(dict.fromkeys(q)), "x") for i, q, t in qs if q]
for name, f in (
    ("A PyBot matcher, generated keys", A),
    ("B weighted keys + coverage", B),
):
    top = near = ref = ino = out = wrong = 0
    t = time.time()
    miss = []
    for q, want in rows:
        g = f(q)
        if want is None:
            out += 1
            ref += not g
        else:
            w = want if isinstance(want, list) else [want]
            ino += 1
            top += bool(g and g[0] in w)
            near += any(x in w for x in g)
            if not any(x in w for x in g):
                miss.append((q, g[:1]))
        if want is None and g:
            miss.append((q, g[:1]))
    print(
        f"{name}: right first {top}/{ino}, right in top 3 {near}/{ino}, refused off-topic {ref}/{out}, {(time.time() - t) * 1000 / len(rows):.0f} ms each"
    )
    for m in miss:
        print("    ", m)
