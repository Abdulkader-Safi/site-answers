import json
import os
import sys
import time

sys.path.insert(0, sys.argv[1])
from bot.knowledge import lookup as L
from bot.modules import understand as U

rows = json.load(open(sys.argv[2]))
E = [
    L.entry(
        r["id"],
        tuple(tuple(k) if isinstance(k, list) else k for k in r["key"]),
        r["reply"],
    )
    for r in rows
]
T = [
    ("what services do you offer?", "services"),
    ("what can you help me with", "services"),
    ("wat servises do u offer", "services"),
    ("can you build me a nextjs website?", "websites"),
    ("i need a new site for my shop", "websites"),
    ("how much does a website cost?", "price"),
    ("whats your pricing for an app", "price"),
    ("i want to book a meeting to talk about a project", "book"),
    ("can we schedule a call", "book"),
    ("can we hop on a zoom tomorrow", "book"),
    ("how do i contact you", "contact"),
    ("tell me about private crm", "crm"),
    ("is hetzner cheaper than vercel", "coolify"),
    ("do you know how to roast a chicken", None),
    ("what is the weather", None),
    ("are you hiring", None),
]
ok = 0
for q, w in T:
    m = {}
    try:
        U.observe(q, m)
    except Exception as e:
        print("ERR", e)
    t = time.time()
    f = L.find(m.get("understood") or {"clean": q, "text": q}, entries=E)
    ms = (time.time() - t) * 1000
    g = f.id if f else None
    ok += g == w
    print(
        "ok  " if g == w else "MISS",
        q,
        "->",
        g,
        "" if g == w else f"(want {w})",
        f"{ms:.0f}ms",
    )
print(ok, "/", len(T))
